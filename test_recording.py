"""Verify the local export contract with a tiny, synthetic recording."""
import base64
import json
import shutil
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path

from recording import capture, edit, join
from serve import make_server

HERE = Path(__file__).resolve().parent


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg required")
class RecordingTest(unittest.TestCase):
    def test_frame_count_and_sound(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=160x90:r=30:d=2",
                            "-f", "lavfi", "-i", "sine=d=2:r=48000", "-c:v", "libx264", "-c:a", "aac",
                            "test.mp4"], cwd=folder, check=True)
            source = (folder / "test.mp4").read_bytes()
            edit({"clips": [[0, 15, .5], [20, 40, 2], [40, 60, 1.25]]}, source, folder)
            streams = json.loads(subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_streams", "-of", "json", "result.mp4"],
                cwd=folder))["streams"]
            video, audio = streams
            self.assertEqual(int(video["nb_frames"]), 30 + 10 + 16)
            self.assertEqual(video["codec_name"], "h264")
            self.assertEqual(audio["codec_name"], "aac")
            self.assertLess(abs(float(audio["duration"]) - float(video["duration"])), 1 / 30)

    def test_effects_ring_on_into_the_next_scene(self):
        def loud(film, start, seconds):
            pcm = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(seconds), "-i", str(film), "-f", "s16le",
                                  "-ac", "1", "-"], capture_output=True, check=True).stdout
            return max(abs(v) for v in memoryview(pcm).cast("h"))
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp).resolve()
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=320x320:r=30:d=2", "-f", "lavfi", "-i",
                            "anullsrc=r=48000:cl=stereo", "-shortest", "-c:v", "libx264", "-c:a", "aac", "quiet.mp4"], cwd=folder, check=True)
            source = folder / "quiet.mp4"
            still = [320, 320, [[f, 1, 0, 0, -40, -40, 0] for f in range(60)]]
            item = {"clips": [[0, 60, 1]], "effects": [{"id": "hum", "at": 45, "volume": 1}]}
            for name, data in (("plan", {**item, "motion": still}), ("cuts", item)):
                (folder / name).mkdir()
                film = edit(data, source, folder / name)
                self.assertLess(loud(film, 0, 1.4), 200)
                self.assertGreater(loud(film, 1.5, .4), 8000)
            parts = []
            for name in ("one", "two"):
                (folder / name).mkdir()
                parts.append(edit(item, source, folder / name, plain=True))
                self.assertLess(loud(parts[-1], 0, 2), 200)
            film = join(parts, folder, item["effects"], 120)
            self.assertLess(loud(film, 0, 1.4), 200)
            self.assertGreater(loud(film, 2.2, .5), 3000)
            for wrong in ({"id": "../music", "at": 0, "volume": 1}, {"id": "hum", "at": 60, "volume": 1}, {"id": "hum", "at": 0, "volume": 3}):
                (folder / "wrong").mkdir(exist_ok=True)
                with self.assertRaises(ValueError):
                    edit({**item, "effects": [wrong]}, source, folder / "wrong")

    @unittest.skipUnless((HERE / "node_modules/playwright-core").exists(), "Playwright required")
    def test_old_recordings_find_their_pictures(self):
        """A recording names the snapshot and port it was made on. Both are gone the next day."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            for name in ["web/index.html", "stage.html", "src/stage.js", "src/interactive.js",
                         "src/styles.css", "src/desktop.css", "src/classic.css", "src/stage.css"]:
                (root / name).parent.mkdir(exist_ok=True)
                (root / name).write_bytes(b"")
            (root / "assets").mkdir()
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=red:s=8x8", "-frames:v", "1",
                            str(root / "assets/red.png")], check=True)
            with make_server(root, 0, root / "series", root / "renders") as server:
                worker = threading.Thread(target=server.serve_forever, args=(0.03,))
                worker.start()

                def still(picture, **more):
                    src = picture if more else f"http://127.0.0.1:9/__preview/0123456789abcdef/assets/{picture}"
                    html = f'<img style="position:fixed;inset:0;width:100%;height:100%" src="{src}">'
                    return capture(server, {**more, "width": 1280, "height": 720, "frames": 1, "rate": 48000,
                                            "build": "0123456789abcdef", "states": [[0, [-40, -40], [0, 0, html]]]},
                                   None, root, still=True)
                try:
                    # 画面里的大图只记一份，states 里留的是 \x01 夹着的号码
                    inline = "data:image/png;base64," + base64.b64encode((root / "assets/red.png").read_bytes()).decode()
                    for image in (still("red.png"), still("\x011\x01", pictures=["data:image/png;base64,", inline])):
                        pixel = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-vf", "scale=1:1", "-f", "rawvideo",
                                                "-pix_fmt", "rgb24", "-"], input=image, capture_output=True)
                        self.assertGreater(pixel.stdout[0], 240)
                        self.assertLess(pixel.stdout[1], 15)
                    with self.assertRaises(RuntimeError):
                        still("gone.png")
                finally:
                    server.shutdown()
                    worker.join()

    def test_invalid_cuts(self):
        with tempfile.TemporaryDirectory() as tmp:
            for clips in ([], [[1, 1, 1]], [[0, 50, 0]], [[0, 10, 1], [9, 20, 1]]):
                with self.assertRaises(ValueError):
                    edit({"clips": clips}, b"", Path(tmp))
