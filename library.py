"""Projects, scripts and takes, kept as plain files so they travel with the repository.

works/
  projects.json                    the order of the projects
  agents.json                      who may use the agent interface (not committed)
  <project>/project.json           name, year, system, apps, story, episode order
  <project>/characters.json        who appears
  <project>/notes.json             remarks left on the script, the screen and the films
  <project>/episodes/<id>/episode.json     scenes and lines
  <project>/episodes/<id>/takes/<id>/      take.json (edits), track.json (pointer, clicks), raw.json.gz, original.mp4
"""
import atexit
import base64
import gzip
import json
import math
import os
import queue
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path

import recording

HERE = Path(__file__).resolve().parent
NAME = re.compile(r"[a-z0-9][a-z0-9-]{0,40}\Z")
LOOK = ("scale", "touch", "system")
TRACK = ("path", "marks", "clicks", "launches", "peaks", "lines")
PICTURE = re.compile(r"data:image/[\w.+-]+;base64,[A-Za-z0-9+/=]{2000,}")


class Conflict(Exception):
    pass


def write(path, data, compact=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    text = (json.dumps(data, ensure_ascii=False, separators=(",", ":")) if compact
            else json.dumps(data, ensure_ascii=False, indent=2))
    draft = path.with_name(f".{path.name}.{uuid.uuid4().hex[:6]}")
    draft.write_text(text + "\n", encoding="utf-8")
    os.replace(draft, path)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save_raw(path, data):
    """A picture on screen is part of every state it appears in. Keep each one once.
    JSON never has a bare control character in it, so \\x01 is safe to mark the place."""
    found = {}
    text = PICTURE.sub(lambda m: f"\x01{found.setdefault(m[0], len(found))}\x01", json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    with gzip.open(path, "wt", encoding="utf-8") as raw:
        raw.write(json.dumps(list(found)) + "\n" + text)


def load_raw(path):
    with gzip.open(path, "rt", encoding="utf-8") as raw:
        text = raw.read()
    if text.startswith("["):
        first, text = text.split("\n", 1)
        pictures = json.loads(first)
        text = re.sub("\x01(\\d+)\x01", lambda m: pictures[int(m[1])], text)
    return json.loads(text)


def named(value):
    if not isinstance(value, str) or not NAME.match(value):
        raise ValueError("编号不对")
    return value


GUIDE = "guide"
FILM = -16  # the same as in src/loudness.js


def check_mix(mix):
    """How much louder or softer than usual this film plays each sound, in dB. Only what was changed is kept."""
    if not isinstance(mix, dict) or len(mix) > 80 or any(not re.fullmatch(r"[\w-]{1,40}", k) or type(v) not in (int, float) or not -20 <= v <= 12 for k, v in mix.items()):
        raise ValueError("声音的响度不对")
    return {k: v for k, v in mix.items() if v}


def check_post(post, took, scenes):
    """Zooms and sounds hang on lines of the script. What hung on a line that is gone goes with it."""
    lines = {l.get("id") for s in scenes for l in s["lines"]} | {"m-" + s["id"] for s in scenes}
    number = lambda v: type(v) in (int, float) and math.isfinite(v)
    if post is not None:
        shots, effects = post["shots"], post["effects"]
        for one in [*shots, *effects]:
            if not isinstance(one["id"], str) or not isinstance(one["line"], str) or not number(one["off"]) or one["off"] < 0:
                raise ValueError("缩放或音效的位置不对")
        if any(not all(number(o[k]) for k in ("sec", "z", "ramp")) or not o["sec"] > 0 or not 1 <= o["z"] <= 3
               or not o["follow"] and not all(number(o.get(k)) for k in ("x", "y")) for o in shots):
            raise ValueError("缩放的数值不对")
        recording.check_effects([{"id": o["fx"], "at": 0, "volume": o["volume"]} for o in effects])
        mix, film = check_mix(post.get("mix") or {}), post.get("film", FILM)
        if type(film) is not int or film not in (FILM, -14, 0):
            raise ValueError("成片响度不对")
        post = {"shots": [o for o in shots if o["line"] in lines], "effects": [o for o in effects if o["line"] in lines],
                "pulse": bool(post.get("pulse", True)), **({"mix": mix} if mix else {}), **({"film": film} if film != FILM else {})}
    if any(not number(v[0]) or not 0 <= v[0] <= 600 or not isinstance(v[1], str) for v in took.values()):
        raise ValueError("句子的时长不对")
    return post, {k: v for k, v in took.items() if k in lines}


class Library:
    def __init__(self, root, renders, examples=None):
        self.root, self.renders, self.examples = root, renders, examples
        self.lock = threading.RLock()
        self.jobs = queue.Queue()
        self.clients = {}
        self.asked = {}
        self.progress = {}
        self.server = None
        self.exports = Path(tempfile.mkdtemp(prefix="studio-export-"))
        atexit.register(shutil.rmtree, self.exports, True)
        # The very first start puts the examples in. After that they belong to the user and stay deleted.
        if examples and examples.is_dir() and not (root / "projects.json").is_file() and not self.order():
            found = load(examples / "projects.json")["order"]
            for name in found:
                if not (root / name).exists():
                    shutil.copytree(examples / name, root / name)
            write(root / "projects.json", {"order": found})

    # Files

    def home(self, project):
        # The tour plays on the first example as it ships, whatever became of the user's own copy.
        if project == GUIDE and self.examples:
            return self.examples / load(self.examples / "projects.json")["order"][0]
        return self.root / named(project)

    def folder(self, project, episode):
        return self.home(project) / "episodes" / named(episode)

    def take_folder(self, project, episode, take):
        return self.folder(project, episode) / "takes" / named(take)

    def order(self):
        path = self.root / "projects.json"
        order = load(path)["order"] if path.is_file() else []
        found = {p.parent.name for file in ("project.json", "series.json") for p in self.root.glob(f"*/{file}")}
        return [p for p in order if p in found] + sorted(p for p in found - set(order) if NAME.match(p))

    def head(self, project):
        """Everything about a project except its episodes."""
        home = self.home(project)
        if (home / "project.json").is_file():
            data = load(home / "project.json")
        else:  # Written before there were several projects.
            old = load(home / "series.json")
            data = {"name": old["title"], "year": 2008, "system": "windows", "apps": None, "story": "", "rules": "",
                    "rev": 0, "episodes": old["episodes"]}
        people = load(home / "characters.json") if (home / "characters.json").is_file() else []
        if data["rev"] == 0 and any(p["id"] == "model" for p in people):
            people = [{**p, "screen": True} if p["id"] == "model" else p for p in people]
        if not any(p["id"] == "me" for p in people):
            people.insert(0, {"id": "me", "name": "主角"})
        found = {p.parent.name for p in (home / "episodes").glob("*/episode.json")}
        order = [e for e in data["episodes"] if e in found]
        return {**data, "id": project, "characters": people, "episodes": order + sorted(found - set(order))}

    def takes(self, project, episode):
        rows = [load(p) for p in (self.folder(project, episode) / "takes").glob("*/take.json")]
        return sorted(rows, key=lambda t: t["at"], reverse=True)

    def episode(self, project, episode):
        data = load(self.folder(project, episode) / "episode.json")
        takes = self.takes(project, episode)
        for scene in data["scenes"]:
            scene["takes"] = [t for t in takes if t["scene"] == scene["id"]]
            if scene.get("pick") not in {t["id"] for t in scene["takes"]}:
                scene["pick"] = scene["takes"][0]["id"] if scene["takes"] else None
        return data

    def project(self, project):
        with self.lock:
            data = self.head(project)
            return {**data, "episodes": [self.episode(project, e) for e in data["episodes"]],
                    "notes": self.notes(project), **({"shows": self.home(project).name} if project == GUIDE else {})}

    def everything(self):
        with self.lock:
            return {"projects": [self.project(p) for p in self.order()]}

    def arrange(self, order):
        with self.lock:
            write(self.root / "projects.json", {"order": [named(p) for p in order]})

    def save_project(self, project, data, base):
        """`base` is the revision the writer started from; a stale writer is told to reload."""
        text = lambda key, limit: str(data.get(key) or "").strip()[:limit]
        year, apps, people = data["year"], data.get("apps"), data["characters"]
        if type(year) is not int or not 1980 <= year <= 2100 or not re.fullmatch(r"[a-z]{2,20}", data["system"]):
            raise ValueError("年份或系统不对")
        ratio = data.get("ratio")
        if ratio is not None and (not isinstance(ratio, str) or not re.fullmatch(r"[\w:]{1,10}", ratio)):
            raise ValueError("画面比例不对")
        quality = data.get("quality")
        if quality not in (None, "standard", "high", "ultra"):
            raise ValueError("清晰度不对")
        if apps is not None and any(not isinstance(a, str) or not re.fullmatch(r"\w{1,30}", a) for a in apps):
            raise ValueError("应用不对")
        ids = [p["id"] for p in people]
        if len(set(ids)) != len(ids) or "me" not in ids or any(not isinstance(p.get("name"), str) or not re.fullmatch(r"[\w-]{1,40}", p["id"]) for p in people):
            raise ValueError("角色不完整")
        with self.lock:
            home, trash = self.home(project), self.root / ".trash" / project
            exists = home.is_dir()
            if not exists and trash.is_dir():
                shutil.move(trash, home)
                base = self.head(project)["rev"]
                exists = True
            old = self.head(project) if exists else {"rev": 0, "episodes": []}
            if old["rev"] != base:
                raise Conflict()
            new = {"name": text("name", 60) or "未命名", "year": year, "system": data["system"], "apps": apps,
                   "story": text("story", 40000), "rules": text("rules", 40000), "rev": base + 1,
                   **({"ratio": ratio} if ratio else {}), **({"quality": quality} if quality else {}),
                   **({"example": True} if old.get("example") else {}),  # came with the workbench, stays so after edits
                   "episodes": [named(e) for e in data.get("episodes", old["episodes"])]}
            write(home / "characters.json", people)
            write(home / "project.json", new)
            if not exists:
                self.arrange([project] + [p for p in self.order() if p != project])
            return new["rev"]

    def delete_project(self, project):
        with self.lock:
            self.discard(self.root, self.home(project), project)

    def save_episode(self, project, episode, data, base):
        scenes = data["scenes"]
        if not isinstance(data["name"], str) or not isinstance(scenes, list) or len(scenes) > 200:
            raise ValueError("剧本不完整")
        clean, seen = [], set()
        for s in scenes:
            if named(s["id"]) in seen or not isinstance(s["name"], str) or not isinstance(s["lines"], list):
                raise ValueError("场不完整")
            seen.add(s["id"])
            if any(not isinstance(l, dict) or not isinstance(l.get("do"), str) for l in s["lines"]):
                raise ValueError("句子不完整")
            clean.append({k: s[k] for k in ("id", "name", "open", "world", "lines", "pick", "manual") if s.get(k) is not None})
        with self.lock:
            home = self.home(project)
            if not home.is_dir():
                raise FileNotFoundError()
            folder, path = self.folder(project, episode), self.folder(project, episode) / "episode.json"
            trash = home / ".trash" / episode
            if not path.is_file() and trash.is_dir():
                folder.parent.mkdir(parents=True, exist_ok=True)
                shutil.move(trash, folder)
                base = load(path)["rev"]
            old = load(path) if path.is_file() else {"rev": 0}
            if old["rev"] != base:
                raise Conflict()
            # A take that arrived while the writer was typing keeps its place.
            chosen = {s["id"]: s.get("pick") for s in old.get("scenes", [])}
            for s in clean:
                if not s.get("pick") and chosen.get(s["id"]):
                    s["pick"] = chosen[s["id"]]
            # A writer that has not heard of the edit must not lose it.
            post, took = check_post(data.get("post", old.get("post")), data.get("took") or old.get("took") or {}, clean)
            film = lambda e: ([{k: v for k, v in s.items() if k != "pick"} for s in e.get("scenes", [])], e.get("post"))
            out = old.get("out") if film(old) == film({"scenes": clean, "post": post}) else None
            new = {"id": episode, "name": data["name"].strip()[:60] or "未命名",
                   "about": str(data.get("about") or "").strip()[:2000], "rev": base + 1,
                   **({"out": out} if out else {}), "scenes": clean,
                   **({"post": post} if post else {}), **({"took": took} if took else {})}
            write(path, new)
            return new["rev"]

    def touch(self, project, episode, **values):
        with self.lock:
            path = self.folder(project, episode) / "episode.json"
            data = load(path)
            for key, value in values.items():
                if value is None:
                    data.pop(key, None)
                else:
                    data[key] = value
            write(path, data)

    def discard(self, home, source, name):
        if not source.is_dir():
            raise FileNotFoundError()
        trash = home / ".trash" / name
        shutil.rmtree(trash, ignore_errors=True)
        trash.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(source, trash)

    def delete_episode(self, project, episode):
        with self.lock:
            self.discard(self.home(project), self.folder(project, episode), episode)

    def delete_take(self, project, episode, take):
        with self.lock:
            self.discard(self.home(project), self.take_folder(project, episode, take), f"{episode}_{take}")
            self.touch(project, episode, out=None)

    def restore_take(self, project, episode, take):
        with self.lock:
            shutil.move(self.home(project) / ".trash" / f"{named(episode)}_{named(take)}", self.take_folder(project, episode, take))

    # Notes

    def notes(self, project):
        path = self.home(project) / "notes.json"
        return load(path) if path.is_file() else []

    def note(self, project, note, value):
        """Write one note, or drop it when `value` is None. One at a time, so the page and an agent can both work."""
        if value is not None and (not isinstance(value, dict) or not isinstance(value.get("text"), str)):
            raise ValueError("批注不完整")
        with self.lock:
            if not self.home(project).is_dir():
                raise FileNotFoundError()
            notes = self.notes(project)
            at = next((i for i, n in enumerate(notes) if n["id"] == note), len(notes))
            notes[at:at + 1] = [] if value is None else [{**(notes[at] if at < len(notes) else {}), **value, "id": named(note)}]
            write(self.home(project) / "notes.json", notes)

    # Agents allowed in from outside. Each gets an address of its own, so one can be shut out alone.

    def agents(self):
        path = self.root / "agents.json"
        return load(path) if path.is_file() else {}

    def invite(self, app):
        with self.lock:
            agents, key = self.agents(), secrets.token_urlsafe(18)
            agents[key] = {"app": str(app)[:40], "made": int(time.time())}
            write(self.root / "agents.json", agents)
            return key

    def dismiss(self, app):
        with self.lock:
            write(self.root / "agents.json", {k: a for k, a in self.agents().items() if a["app"] != app})

    def admit(self, key):
        """Whether this address is still good. Remembers when it was used."""
        with self.lock:
            agents = self.agents()
            if key not in agents:
                return False
            if time.time() - agents[key].get("used", 0) > 30:
                agents[key]["used"] = int(time.time())
                write(self.root / "agents.json", agents)
                self.tell({"type": "agents"})
            return True

    # Takes

    def update_take(self, project, episode, take, announce=None, **values):
        with self.lock:
            path = self.take_folder(project, episode, take) / "take.json"
            data = {**load(path), **values}
            write(path, {k: v for k, v in data.items() if v is not None})
        if announce is not None:
            self.tell({"type": "take", "project": project, "episode": episode, "take": data}, but=announce or None)
        return data

    def edit_take(self, project, episode, take, clips, motion, by, effects=None):
        if not isinstance(clips, list) or not isinstance(motion, dict) or not isinstance(motion.get("shots"), list):
            raise ValueError("剪辑内容不对")
        extra = {} if effects is None else {"effects": recording.check_effects(effects)}
        self.update_take(project, episode, take, clips=clips, motion=motion, **extra, announce=by)
        self.touch(project, episode, out=None)

    def add_take(self, project, episode, scene, by, meta, media, kind):
        """`kind` is "raw" for a fresh recording (media is PCM) or "film" for a finished MP4."""
        with self.lock:
            if scene not in {s["id"] for s in load(self.folder(project, episode) / "episode.json")["scenes"]}:
                raise ValueError("这一场已经不在了")
            now = datetime.now()
            take = now.strftime("%m%d-%H%M%S-") + uuid.uuid4().hex[:4]
            folder = self.take_folder(project, episode, take)
            folder.mkdir(parents=True)
        info = {"id": take, "scene": scene, "by": str(by)[:20],
                "at": meta.pop("at", None) or now.isoformat(timespec="seconds"),
                "width": meta["width"], "height": meta["height"], "frames": meta["frames"],
                "clips": meta.pop("clips"), "motion": meta.pop("motion"), "state": "rendering",
                **({"of": str(meta.pop("of"))[:40]} if meta.get("of") else {}),
                **{k: meta[k] for k in LOOK if meta.get(k)}, **({"film": True} if kind == "film" else {})}
        try:
            # Sounds written in the script arrive with the recording and are editable from there on.
            effects = recording.check_effects(meta.pop("effects", None) or [], max(1, info["frames"]))
            if effects:
                info["effects"] = effects
            track = {k: meta.pop(k, None) for k in TRACK}
            if kind == "raw":
                recording.check(meta)
                # The pointer is drawn while editing, so the rebuilt film stays pointer-free.
                track["path"] = [[at, *pointer] for at, pointer, _ in meta["states"]]
                meta["states"] = [[at, [-40, -40], patch] for at, _, patch in meta["states"] if patch]
                save_raw(folder / "raw.json.gz", meta)
                (folder / "sound.raw").write_bytes(media)
            else:
                (folder / "original.mp4").write_bytes(media)
            write(folder / "track.json", {k: v for k, v in track.items() if v is not None}, compact=True)
            write(folder / "take.json", info)
        except Exception:
            shutil.rmtree(folder, ignore_errors=True)
            raise
        with self.lock:
            scenes = load(self.folder(project, episode) / "episode.json")["scenes"]
            for s in scenes:
                if s["id"] == scene and (info.get("of") or not (s.get("pick") and self.take_folder(project, episode, s["pick"]).is_dir())):
                    s["pick"] = take
            self.touch(project, episode, out=None, scenes=scenes)
        self.tell({"type": "take", "project": project, "episode": episode, "take": info})
        self.jobs.put(("render", project, episode, take))
        return info

    def full_take(self, project, episode, take):
        folder = self.take_folder(project, episode, take)
        track = folder / "track.json"
        return {**load(folder / "take.json"), **(load(track) if track.is_file() else {})}

    def redo(self, project, episode, take, scale=None):
        """Draw a take again from its record. `scale` makes it larger or smaller than last time."""
        if not (self.take_folder(project, episode, take) / "raw.json.gz").is_file():
            raise ValueError("这条没有原始记录，不能重新合成")
        if scale is not None:
            recording.size({**load(self.take_folder(project, episode, take) / "take.json"), "scale": scale})
        self.update_take(project, episode, take, state="rendering", scaling=scale, error=None, announce="")
        self.jobs.put(("render", project, episode, take))

    # Work queue

    def start(self, server):
        self.server = server
        for path in self.root.glob("[a-z0-9]*/episodes/*/takes/*/take.json"):
            if load(path).get("state") == "rendering":
                self.jobs.put(("render", path.parents[4].name, path.parents[2].name, path.parent.name))
        threading.Thread(target=self.work, daemon=True).start()

    def work(self):
        while True:
            kind, *args = self.jobs.get()
            try:
                getattr(self, "run_" + kind)(*args)
            except Exception as error:
                print(kind, args[:3], repr(error), flush=True)
            finally:
                self.jobs.task_done()

    def run_render(self, project, episode, take):
        folder = self.take_folder(project, episode, take)
        if not folder.is_dir():
            return
        info = load(folder / "take.json")
        scale = info.get("scaling") or info.get("scale", 1)
        try:
            film = folder / "original.mp4"
            if (folder / "raw.json.gz").is_file():
                data = {**load_raw(folder / "raw.json.gz"), "scale": scale}
                with tempfile.TemporaryDirectory(prefix="studio-take-") as tmp:
                    tmp = Path(tmp)
                    sound = folder / "sound.raw"
                    if not sound.is_file():
                        sound = tmp / "sound.raw"
                        subprocess.run(["ffmpeg", "-v", "error", "-i", str(film), "-ac", "2", "-ar", str(data["rate"]),
                                        "-f", "s16le", str(sound)], check=True, timeout=300)
                    shutil.move(recording.capture(self.server, data, sound, tmp), film)
                (folder / "sound.raw").unlink(missing_ok=True)
            frames = load(folder / "take.json")["frames"]
            recording.pictures(film, frames, folder)
            done = self.update_take(project, episode, take, state="ready", scale=scale, scaling=None,
                                    rendered=int(time.time()), error=None, announce="")
            if done.get("of"):
                # Recorded for an export. The one it replaces can always be made again.
                with self.lock:
                    for old in self.takes(project, episode):
                        if old["scene"] == done["scene"] and old.get("of") and old["id"] != take and old["at"] <= done["at"]:
                            shutil.rmtree(self.take_folder(project, episode, old["id"]), ignore_errors=True)
        except Exception as error:
            print("合成失败", take, repr(error), flush=True)
            if folder.is_dir() and info.get("scaling") and (folder / "original.mp4").is_file():
                # The film of the old size is still there and still good.
                self.update_take(project, episode, take, state="ready", scaling=None, announce="")
            elif folder.is_dir():
                self.update_take(project, episode, take, state="failed", announce="",
                                 error=str(error) if isinstance(error, (ValueError, RuntimeError)) else "本机合成失败")

    def export(self, project, episode, items, name, save, whole):
        if not items or len(items) > 200:
            raise ValueError("没有可以导出的录制")
        for item in items:
            if load(self.take_folder(project, episode, item["take"]) / "take.json")["state"] != "ready":
                raise ValueError("有录制还没合成好")
        job = uuid.uuid4().hex[:10]
        name = re.sub(r"[\\/:*?\"<>|\x00-\x1f]+", " ", str(name)).strip(" .")[:80] or "成片"
        self.progress[job] = {"state": "waiting"}
        self.jobs.put(("export", job, project, episode, items, name, bool(save), bool(whole)))
        return job

    def run_export(self, job, project, episode, items, name, save, whole):
        try:
            with tempfile.TemporaryDirectory(prefix="studio-export-") as tmp:
                parts, effects, count = [], [], 0
                for i, item in enumerate(items):
                    self.tell({"type": "export", "job": job, "state": "running", "step": i + 1, "of": len(items)})
                    folder = Path(tmp) / str(i)
                    folder.mkdir()
                    parts.append(recording.edit(item, self.take_folder(project, episode, item["take"]) / "original.mp4",
                                                folder, plain=True))
                    effects += [{**e, "at": e["at"] + count} for e in recording.check_effects(item.get("effects") or [])]
                    count += recording.frames_of(item["clips"])
                target_loudness = (load(self.folder(project, episode) / "episode.json").get("post") or {}).get("film", FILM)
                film, loud = recording.master(recording.join(parts, Path(tmp), effects, count, plain=True), Path(tmp), target_loudness)
                if save:
                    self.renders.mkdir(parents=True, exist_ok=True)
                    target = self.renders / f"{name}-{datetime.now():%m%d-%H%M%S}.mp4"
                else:
                    target = self.exports / f"{job}.mp4"
                shutil.move(film, target)
            if whole:
                self.touch(project, episode, out=datetime.now().isoformat(timespec="seconds"))
                self.tell({"type": "episode", "project": project, "episode": episode})
            self.tell({"type": "export", "job": job, "state": "done", "name": name + ".mp4", **({"loud": loud} if loud else {}),
                       **({"saved": f"renders/{target.name}"} if save else {"url": f"/exports/{target.name}"})})
        except Exception as error:
            print("导出失败", repr(error), flush=True)
            self.tell({"type": "export", "job": job, "state": "failed",
                       "error": str(error) if isinstance(error, (ValueError, RuntimeError)) else "导出失败"})

    # Open workbenches, and questions an agent asks one of them

    def join(self, client):
        box = queue.Queue()
        with self.lock:
            self.clients[client] = {"box": box, "seen": time.time()}
        return box

    def leave(self, client, box):
        with self.lock:
            if self.clients.get(client, {}).get("box") is box:
                del self.clients[client]

    def here(self, client):
        with self.lock:
            if client in self.clients:
                self.clients[client]["seen"] = time.time()

    def tell(self, event, but=None):
        with self.lock:
            if event["type"] == "export":
                self.progress[event["job"]] = event
            for client, entry in self.clients.items():
                if client != but:
                    entry["box"].put(event)

    def ask(self, op, args, timeout):
        """Hand one operation to the workbench used last and wait for its answer."""
        call = uuid.uuid4().hex
        with self.lock:
            if not self.clients:
                raise ValueError("没有打开的工作台，先在浏览器里打开它")
            entry = max(self.clients.values(), key=lambda c: c["seen"])
            waiting = self.asked[call] = {"done": threading.Event(), "reply": None}
            entry["box"].put({"type": "ask", "call": call, "op": op, "args": args})
        try:
            if not waiting["done"].wait(timeout):
                raise ValueError("工作台没有回应，看看它的页面是不是在后台")
            return waiting["reply"]
        finally:
            with self.lock:
                self.asked.pop(call, None)

    def reply(self, call, reply):
        with self.lock:
            waiting = self.asked.get(call)
        if waiting:
            waiting["reply"] = reply
            waiting["done"].set()


def peaks(film, frames):
    """Loudness per frame, 0–255. Fresh recordings bring their own; films brought in from outside need it."""
    from array import array
    pcm = array("h", subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(film), "-ac", "1", "-ar", "30000",
                                              "-f", "s16le", "-"]))
    top = [max(map(abs, pcm[f*1000:(f+1)*1000]), default=0) for f in range(frames)]
    return base64.b64encode(bytes(min(255, round((p/32768)**.5*255)) for p in top)).decode()
