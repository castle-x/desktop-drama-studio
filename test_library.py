"""Episodes and takes through the real HTTP interface, in a temporary folder."""
import gzip
import json
import re
import shutil
import subprocess
import tempfile
import threading
import time
import unittest
from unittest import mock
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

from library import Library, check_post, load_raw, save_raw, write
from serve import make_server

LOCAL = {"X-XP-Studio": "1"}
ROOT = Path(__file__).resolve().parent


class LibraryTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = root = Path(directory.name).resolve()
        for name in ["web/index.html", "stage.html", "src/stage.js"]:
            (root / name).parent.mkdir(exist_ok=True)
            (root / name).write_bytes(b"<head></head>")
        server = make_server(root, 0, root / "works", root / "renders")
        self.library = server.library
        self.addCleanup(server.server_close)
        worker = threading.Thread(target=server.serve_forever, args=(0.03,))
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(server.shutdown)
        self.base = f"http://127.0.0.1:{server.server_port}"
        self.client = build_opener(ProxyHandler({}))
        self.make("p1", 0, name="一个项目")
        self.save("e1", 0, "第一集")

    def make(self, project, base, **values):
        return self.call(f"/api/projects/{project}", {"base": base, "project": {
            "name": "项目", "year": 2008, "system": "windows", "apps": ["ooPanel"], "characters": [{"id": "me", "name": "甲"}], **values}})

    def call(self, path, data=None, headers=LOCAL):
        body = data if data is None or isinstance(data, bytes) else json.dumps(data).encode()
        try:
            response = self.client.open(Request(self.base + path, data=body, headers=headers), timeout=20)
        except HTTPError as error:
            response = error
        with response:
            raw = response.read()
            return response.status, json.loads(raw) if "json" in response.headers["Content-Type"] else raw

    def save(self, episode, base, name, **scene):
        return self.call(f"/api/episodes/p1/{episode}", {"base": base, "episode": {"name": name, "scenes": [
            {"id": "s1", "name": "开场", "lines": [{"id": "l1", "do": "say", "who": "yi", "text": "在吗"}], **scene}]}})

    def film(self, **more):
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=1", "-f", "lavfi",
                        "-i", "sine=d=1:r=48000", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
                        str(self.root / "a.mp4")], check=True)
        meta = json.dumps({"width": 1280, "height": 720, "frames": 30, "clips": [[0, 30, 1]], "marks": [3],
                           "motion": {"smooth": 0, "pulse": False, "shots": []}, **more}).encode()
        status, take = self.call("/api/takes?project=p1&episode=e1&scene=s1&kind=film&by=x",
                                 len(meta).to_bytes(4, "little") + meta + (self.root / "a.mp4").read_bytes())
        self.assertEqual(status, 200)
        self.wait(lambda: self.call("/api/episodes/p1/e1")[1]["scenes"][0]["takes"][0]["state"] == "ready")
        return take["id"]

    def wait(self, done):
        end = time.time() + 20
        while not done():
            self.assertLess(time.time(), end)
            time.sleep(.05)

    def test_revisions(self):
        self.assertEqual(self.save("e1", 1, "改名"), (200, {"rev": 2}))
        self.assertEqual(self.save("e1", 1, "过期的页面")[0], 409)
        self.assertEqual(self.call("/api/episodes/p1/e1")[1]["name"], "改名")
        self.assertEqual(self.save("../e9", 0, "x")[0], 404)
        self.assertEqual(self.save("E9", 0, "x")[0], 400)
        self.assertEqual(self.save("e1", 2, "x", id="../x")[0], 400)

    def test_projects(self):
        self.assertEqual(self.make("p1", 1, name="改名", rules="不能联网"), (200, {"rev": 2}))
        self.assertEqual(self.make("p1", 1)[0], 409)
        self.assertEqual(self.make("p2", 0, characters=[])[0], 400)
        self.assertEqual(self.make("p2", 0, year="2008")[0], 400)
        self.assertEqual(self.make("p2", 0, system="../x")[0], 400)
        self.assertEqual(self.make("p2", 0, ratio="../x")[0], 400)
        self.assertEqual(self.make("p2", 0, quality="8k")[0], 400)
        self.make("p2", 0, ratio="16:9", quality="ultra")
        self.assertEqual(self.call("/api/projects/p2")[1]["quality"], "ultra")
        self.assertEqual([(p["id"], p.get("ratio")) for p in self.call("/api/projects")[1]["projects"]], [("p2", "16:9"), ("p1", None)])
        self.call("/api/projects", {"order": ["p1", "p2"]})
        first = self.call("/api/projects")[1]["projects"][0]
        self.assertEqual((first["name"], first["rules"], len(first["episodes"])), ("改名", "不能联网", 1))
        self.assertEqual(self.call("/api/projects/p1/delete", {})[0], 200)
        self.assertEqual([p["id"] for p in self.call("/api/projects")[1]["projects"]], ["p2"])
        self.assertEqual(self.make("p1", 2)[0], 200)
        self.assertEqual(self.call("/api/projects/p1")[1]["episodes"][0]["name"], "第一集")

    def test_notes(self):
        self.call("/api/notes/p1/n1", {"note": {"text": "慢一点", "at": {"kind": "field", "field": "story"}}})
        self.call("/api/notes/p1/n2", {"note": {"text": "再短一点"}})
        self.call("/api/notes/p1/n1", {"note": {"text": "慢一点", "done": True}})
        notes = self.call("/api/projects/p1")[1]["notes"]
        self.assertEqual([(n["id"], n.get("done")) for n in notes], [("n1", True), ("n2", None)])
        self.assertEqual(notes[0]["at"]["field"], "story")
        self.call("/api/notes/p1/n1", {"note": None})
        self.assertEqual([n["id"] for n in self.call("/api/projects/p1")[1]["notes"]], ["n2"])
        self.assertEqual(self.call("/api/notes/p1/n3", {"note": {"text": 1}})[0], 400)

    def test_raw_keeps_each_picture_once(self):
        photo = "data:image/jpeg;base64," + "Ab0+/9" * 5000 + "=="
        data = {"system": "ios", "states": [[at, [0, 0], [0, 0, f'<img src="{photo}">picture:0; picture:7;']] for at in range(40)]}
        path = self.root / "raw.json.gz"
        save_raw(path, data)
        with gzip.open(path, "rt", encoding="utf-8") as raw:
            self.assertEqual(raw.read().count(photo), 1)
        self.assertEqual(load_raw(path), data)
        with gzip.open(path, "wt", encoding="utf-8") as raw:  # recorded before pictures were kept apart
            json.dump(data, raw)
        self.assertEqual(load_raw(path), data)

    def test_examples_come_once(self):
        examples = self.root / "shipped"
        write(examples / "projects.json", {"order": ["a", "b"]})
        for name in "ab":
            write(examples / name / "project.json", {"name": name, "year": 2026, "system": "macos", "apps": None, "example": True, "rev": 1, "episodes": []})
        works = self.root / "fresh"
        library = Library(works, self.root, examples)
        self.assertEqual([p["name"] for p in library.everything()["projects"]], ["a", "b"])
        library.delete_project("a")
        library = Library(works, self.root, examples)
        self.assertEqual([p["name"] for p in library.everything()["projects"]], ["b"])
        self.assertEqual(library.project("guide")["name"], "a")
        library.save_project("b", {"name": "改过名", "year": 2026, "system": "macos", "characters": [{"id": "me", "name": "我"}]}, 1)
        self.assertTrue(library.project("b")["example"])
        self.assertEqual(self.call("/api/projects/guide/delete", {})[0], 400)

    def test_only_local_pages(self):
        path, body = "/api/projects", {"order": []}
        self.assertEqual(self.call(path, body, {})[0], 403)
        self.assertEqual(self.call(path, body, {**LOCAL, "Origin": "http://example.com"})[0], 403)
        self.assertEqual(self.call(path, body, {**LOCAL, "Host": "example.com"})[0], 403)
        self.assertEqual(self.call(path, headers={"Host": "example.com"})[0], 403)

    def test_agent_address(self):
        ping = {"jsonrpc": "2.0", "id": 1, "method": "ping"}
        url = self.call("/api/agents", {"app": "codex"})[1]["url"].removeprefix(self.base)
        self.assertEqual(self.call("/api/agents")[1], {"agents": {"codex": 0}})
        self.assertEqual(self.call(url, ping, {"Origin": "http://example.com"})[0], 403)
        self.assertEqual(self.call("/mcp/nope", ping, {})[0], 401)
        self.assertNotIn(self.call(url, ping, {})[0], (401, 403))
        self.assertGreater(self.call("/api/agents")[1]["agents"]["codex"], 0)
        self.call("/api/agents", {"app": "codex", "drop": True})
        self.assertEqual(self.call(url, ping, {})[0], 401)

    def test_agent_connects_itself(self):
        run = lambda *more: subprocess.run(["node", "agent.mjs", "connect", *more], cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
        self.assertIn("workbuddyAi", run().stdout)
        self.assertEqual(run("nobody").returncode, 1)
        made = run("codex", "--port", self.base.rpartition(":")[2])
        url = re.search(r"http://\S+/mcp/[\w-]+", made.stdout)[0].removeprefix(self.base)
        self.assertEqual(self.call(url, {"jsonrpc": "2.0", "id": 1, "method": "ping"}, {})[0], 200)

    def test_delete_and_undo(self):
        self.save("e2", 0, "第二集")
        self.assertEqual(self.call("/api/episodes/p1/e1/delete", {})[0], 200)
        names = lambda: [e["id"] for e in self.call("/api/projects/p1")[1]["episodes"]]
        self.assertEqual(names(), ["e2"])
        self.assertEqual(self.save("e1", 1, "第一集")[0], 200)
        self.make("p1", 1, episodes=["e1", "e2"])
        self.assertEqual(names(), ["e1", "e2"])

    def test_agent_needs_a_workbench(self):
        status, answer = self.call("/api/ask", {"op": "screen"})
        self.assertEqual(status, 400)
        self.assertIn("工作台", answer["error"])
        box = self.library.join("page")

        def page():
            call = box.get()["call"]
            self.call("/api/reply", {"call": call, "reply": {"ok": 7}})
        threading.Thread(target=page).start()
        self.assertEqual(self.call("/api/ask", {"op": "screen"}), (200, {"ok": 7}))

    @unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg required")
    def test_a_film_keeps_how_loud_each_sound_is(self):
        mix = check_post({"shots": [], "effects": [], "mix": {"sms": -3.5, "key": 0, "fx-hum": 12}, "film": -14}, {}, [])[0]
        self.assertEqual((mix["mix"], mix["film"]), ({"sms": -3.5, "fx-hum": 12}, -14))
        self.assertNotIn("film", check_post({"shots": [], "effects": [], "film": -16}, {}, [])[0])
        for wrong in ({"mix": {"sms": 13}}, {"mix": {"sms": True}}, {"mix": {"a b": 1}}, {"mix": [1]}, {"film": -3}, {"film": True}):
            with self.assertRaises(ValueError):
                check_post({"shots": [], "effects": [], **wrong}, {}, [])

    def test_script_sounds_come_with_the_take(self):
        self.save("e1", 0, "第一集")
        hum = {"id": "hum", "at": 3, "volume": .7}
        take = self.film(effects=[hum])
        self.assertEqual(self.call(f"/api/takes/p1/e1/{take}")[1]["effects"], [hum])

    def test_take_to_film(self):
        take = self.film()
        scene = self.call("/api/episodes/p1/e1")[1]["scenes"][0]
        self.assertEqual(scene["pick"], take)
        # A page that has not heard of the take must not lose it.
        self.assertEqual(self.save("e1", 1, "第一集")[0], 200)
        self.assertEqual(self.call("/api/episodes/p1/e1")[1]["scenes"][0]["pick"], take)
        media = f"/media/p1/e1/{take}/original.mp4"
        whole = self.call(media)[1]
        self.assertEqual(self.call(media, headers={"Range": "bytes=4-7"}), (206, b"ftyp"))
        self.assertEqual(self.call(media, headers={"Range": "bytes=-5"}), (206, whole[-5:]))
        self.assertEqual(self.call(media, headers={"Range": f"bytes={len(whole)}-"})[0], 416)
        self.assertEqual(self.call(f"/media/p1/e1/{take}/take.json")[0], 404)

        part = {"take": take, "clips": [[0, 10, 1], [10, 30, 2]], "motion": None}
        job = self.call("/api/export", {"project": "p1", "episode": "e1", "items": [part, part], "name": "a/b", "save": True,
                                        "whole": True})[1]["job"]
        self.wait(lambda: self.call("/api/exports/" + job)[1]["state"] in ("done", "failed"))
        done = self.call("/api/exports/" + job)[1]
        self.assertEqual(done["state"], "done", done)
        self.assertLess(abs(done["loud"]["lufs"] + 16), 1)
        film = self.root / done["saved"]
        frames = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-count_packets",
                                          "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(film)])
        self.assertEqual(int(frames), 40)
        self.assertIn("out", self.call("/api/episodes/p1/e1")[1])

        self.call(f"/api/takes/p1/e1/{take}/edit", {"clips": part["clips"], "motion": {"shots": []}})
        self.assertNotIn("out", self.call("/api/episodes/p1/e1")[1])
        hum = {"id": "hum", "at": 3, "volume": .7}
        edit = {"clips": part["clips"], "motion": {"shots": []}}
        self.assertEqual(self.call(f"/api/takes/p1/e1/{take}/edit", {**edit, "effects": [hum]})[0], 200)
        self.assertEqual(self.call(f"/api/takes/p1/e1/{take}/edit", {**edit, "effects": [{**hum, "id": "nope"}]})[0], 400)
        # A page that has not heard of effects must not lose them.
        self.call(f"/api/takes/p1/e1/{take}/edit", edit)
        self.assertEqual(self.call(f"/api/takes/p1/e1/{take}")[1]["effects"], [hum])
        self.call(f"/api/takes/p1/e1/{take}/delete", {})
        self.assertEqual(self.call("/api/episodes/p1/e1")[1]["scenes"][0]["takes"], [])
        self.call(f"/api/takes/p1/e1/{take}/restore", {})
        self.assertEqual(self.call(f"/api/takes/p1/e1/{take}")[1]["clips"], part["clips"])

    def test_redraw_at_another_size(self):
        take = self.film()
        folder = self.library.take_folder("p1", "e1", take)
        film, look = folder / "original.mp4", lambda: self.call(f"/api/takes/p1/e1/{take}")[1]
        redo = lambda scale: self.call(f"/api/takes/p1/e1/{take}/render", {"scale": scale})[0]
        self.assertEqual(redo(2), 400, "nothing to draw it from")
        save_raw(folder / "raw.json.gz", {"width": 1280, "height": 720, "frames": 30, "rate": 48000, "states": [[0, [0, 0], [0, 0, "x"]]]})
        self.assertEqual(redo(9), 400)
        before, asked = film.read_bytes(), []

        def draw(server, data, pcm, tmp):
            asked.append(data["scale"])
            if data["scale"] == 3:
                raise RuntimeError("画面重建失败")
            shutil.copyfile(film, tmp / "result.mp4")
            return tmp / "result.mp4"
        with mock.patch("recording.capture", draw):
            self.assertEqual(redo(2), 200)
            self.wait(lambda: look()["state"] == "ready")
            self.assertEqual(look()["scale"], 2)
            # Failing leaves the last good film in use.
            self.assertEqual(redo(3), 200)
            self.wait(lambda: look()["state"] == "ready")
        self.assertEqual((asked, look()["scale"], film.read_bytes() == before), ([2, 3], 2, True))
        self.assertNotIn("scaling", look())


if __name__ == "__main__":
    unittest.main()
