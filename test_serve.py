"""Run with python3 -m unittest test_serve."""
import os
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import ProxyHandler, build_opener

from serve import make_server


class PreviewTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name).resolve()
        (root / "src").mkdir()
        (root / "web").mkdir()
        for name in ["web/index.html", "stage.html", "src/stage.js", "src/interactive.js"]:
            (root / name).write_bytes(b"<head></head>")
        self.script = root / "src/interactive.js"
        self.script.write_bytes(b"old")
        server = make_server(root, 0, root / "works", root / "renders")
        self.addCleanup(server.server_close)
        worker = threading.Thread(target=server.serve_forever, args=(0.03,))
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(server.shutdown)
        self.base = f"http://127.0.0.1:{server.server_port}"
        self.client = build_opener(ProxyHandler({}))

    def get(self, path):
        try:
            response = self.client.open(self.base + path, timeout=2)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers["Cache-Control"], response.read()

    def test_isolation(self):
        old = self.get("/__version")[2].decode()
        url = f"/__preview/{old}/src/interactive.js"
        st = self.script.stat()
        replacement = self.script.with_suffix(".tmp")
        replacement.write_bytes(b"new")
        os.utime(replacement, ns=(st.st_atime_ns, st.st_mtime_ns))
        replacement.replace(self.script)
        new = self.get("/__version")[2].decode()
        self.assertNotEqual(old, new)
        for entry, folder in [("/", "web/"), ("/stage.html?v=" + old, "")]:
            status, cache, body = self.get(entry)
            self.assertEqual((status, cache), (200, "no-store"))
            self.assertIn(f'<base href="/__preview/{new}/{folder}">'.encode(), body)
        self.assertEqual(self.get(url)[2], b"old")
        self.assertIn("immutable", self.get(url)[1])
        self.assertEqual(self.get(url.replace(old, new))[2], b"new")
        self.assertEqual(self.get(url + ".missing")[0], 404)
        self.assertEqual(self.get("/src/interactive.js")[0], 404)
        for i in range(6):
            self.script.write_text("x" * (i + 1))  # another size each time: some systems keep coarse file times
            self.assertEqual(self.get("/")[0], 200)
        self.assertEqual(self.get(url)[:2], (410, "no-store"))

    def test_incomplete_release(self):
        old = self.get("/__version")[2].decode()
        stage = self.script.with_name("stage.js")
        stage.unlink()
        self.assertEqual(self.get("/")[0], 503)
        self.assertEqual(self.get(f"/__preview/{old}/src/interactive.js")[2], b"old")
        stage.write_bytes(b"<head></head>")
        self.assertEqual(self.get("/__version")[2].decode(), old)
