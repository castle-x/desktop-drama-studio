"""Local workbench. Each published URL serves exactly one set of bytes."""
import argparse
import hashlib
import json
import mimetypes
import os
import queue
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import uuid
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

import recording
from library import Conflict, GUIDE, Library

ROOT = Path(__file__).resolve().parent
# Address → file. The workbench is built into web/, the stage is served as written.
ENTRIES = {"": "web/index.html", "stage.html": "stage.html"}
# Songs people drop into assets/music. The folder ships empty.
SONGS = (".mp3", ".m4a", ".aac", ".wav", ".ogg", ".flac")
# Windows reads file types from its registry, where other programs may have changed them. A wrong one is a blank page.
for kind, end in (("text/javascript", ".js"), ("text/javascript", ".mjs"), ("text/css", ".css"), ("image/svg+xml", ".svg"),
                  ("image/webp", ".webp"), ("audio/mpeg", ".mp3"), ("video/mp4", ".mp4")):
    mimetypes.add_type(kind, end)
REQUIRED = {"web/index.html", "stage.html", "src/stage.js"}
LIMIT = 256 * 1024 * 1024


class Releases:
    def __init__(self, root, capacity=6):
        self.root = root
        self.capacity = capacity
        self.lock = threading.Lock()
        self.versions = OrderedDict()
        self.signature = {}
        self.latest = None

    def inventory(self):
        result = {}
        for pattern in ("*.html", "web/**/*", "src/**/*", "assets/**/*"):
            for path in sorted(self.root.glob(pattern)):
                if not path.is_file() or self.root not in path.resolve().parents:
                    continue
                stat = path.stat()
                result[path.relative_to(self.root).as_posix()] = (
                    stat.st_ino, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns
                )
        return result

    def publish(self):
        with self.lock:
            for _ in range(3):
                try:
                    signature = self.inventory()
                    if signature == self.signature:
                        return self.latest
                    # Unchanged files share their bytes with the last version: songs can be large.
                    old = self.versions.get(self.latest, {})
                    files = {name: old[name] if name in old and self.signature.get(name) == mark
                             else (self.root / name).read_bytes() for name, mark in signature.items()}
                    files["assets/music/list.json"] = json.dumps(
                        [name.split("/", 2)[2] for name in files if name.startswith("assets/music/") and name.lower().endswith(SONGS)],
                        ensure_ascii=False).encode()
                    if self.inventory() != signature:
                        continue  # The editor was still writing. Never publish a torn read.
                except FileNotFoundError:
                    continue
                if not REQUIRED.issubset(files):
                    break
                digest = hashlib.sha256(b"studio-v3")
                for name, data in files.items():
                    digest.update(name.encode() + b'\0' + hashlib.sha256(data).digest())
                key = digest.hexdigest()[:16]
                self.versions[key] = files
                self.versions.move_to_end(key)
                while len(self.versions) > self.capacity:
                    self.versions.popitem(last=False)
                self.latest, self.signature = key, signature
                return key
            raise OSError("Preview sources not ready")

    def read(self, key, path):
        with self.lock:
            if key not in self.versions:
                return 410, b"Snapshot expired. Reload the workbench."
            if path not in self.versions[key]:
                return 404, b"Missing resource"
            return 200, self.versions[key][path]


class Agent:
    """The tools in agent.mjs, kept running and spoken to over its standard input. One process serves every caller."""

    def __init__(self, server):
        self.server, self.lock, self.waiting, self.process = server, threading.Lock(), {}, None

    def listen(self, process):
        for line in process.stdout:
            message = json.loads(line)
            with self.lock:
                box = self.waiting.pop(message.get("id"), None)
            if box:
                box.put(message)
        with self.lock:
            left, self.waiting = self.waiting, {}
        for box in left.values():
            box.put(None)

    def call(self, message):
        call, box = uuid.uuid4().hex, queue.Queue()
        with self.lock:
            if not self.process or self.process.poll() is not None:
                self.process = subprocess.Popen(
                    ["node", str(ROOT / "agent.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
                    encoding="utf-8", env={**os.environ, "STUDIO_URL": f"http://127.0.0.1:{self.server.server_port}"})
                threading.Thread(target=self.listen, args=(self.process,), daemon=True).start()
            self.waiting[call] = box
            self.process.stdin.write(json.dumps({**message, "id": call}) + "\n")
            self.process.stdin.flush()
        answer = box.get(timeout=960)
        if answer is None:
            raise RuntimeError("agent stopped")
        return {**answer, "id": message["id"]}

    def close(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()


class Preview(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def respond(self, status, data, mime="text/plain", immutable=False):
        self.send_response(status)
        self.send_header("Cache-Control", "private, max-age=31536000, immutable" if immutable else "no-store")
        self.send_header("Content-Type", mime)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def json(self, data, status=200):
        self.respond(status, json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def media(self, path, name=None):
        """Films are read from disk in ranges, so the player can seek without loading them whole."""
        if not path.is_file():
            return self.respond(404, b"Missing file")
        size = path.stat().st_size
        first, last, status = 0, size - 1, 200
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        if match and any(match.groups()):
            a, b = match.groups()
            first, last = (int(a), min(int(b), size - 1) if b else size - 1) if a else (max(0, size - int(b)), size - 1)
            status = 206
            if first > last:
                return self.respond(416, b"")
        self.send_response(status)
        self.send_header("Content-Type", mimetypes.guess_type(path.name)[0] or "application/octet-stream")
        self.send_header("Cache-Control", "private, no-cache")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(last - first + 1))
        if status == 206:
            self.send_header("Content-Range", f"bytes {first}-{last}/{size}")
        if name:
            self.send_header("Content-Disposition", "attachment")
        self.end_headers()
        if self.command == "HEAD":
            return
        with path.open("rb") as source:
            source.seek(first)
            left = last - first + 1
            while left > 0 and (chunk := source.read(min(left, 1 << 18))):
                self.wfile.write(chunk)
                left -= len(chunk)

    def local(self):
        """Only pages this server sent, or a tool on this machine, may use the interface."""
        host = f"127.0.0.1:{self.server.server_port}"
        return (self.headers.get("Host") == host and self.headers.get("X-XP-Studio") == "1"
                and self.headers.get("Origin", "http://" + host) == "http://" + host)

    def do_GET(self):
        url = urlsplit(self.path)
        path = unquote(url.path).removeprefix("/")
        try:
            if path.startswith("__preview/"):
                _, key, name = path.split("/", 2) if path.count("/") >= 2 else ("", "", "")
                status, data = self.server.releases.read(key, name)
                mime = mimetypes.guess_type(name)[0] or "application/octet-stream"
                return self.respond(status, data, mime if status == 200 else "text/plain", status == 200)
            if path.startswith(("api/", "media/", "exports/")):
                if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                    return self.respond(403, b"Forbidden")
                return self.read_library(path, parse_qs(url.query))
            if path.startswith("mcp/"):
                return self.respond(405, b"POST only")
            return self.page(path)
        except (BrokenPipeError, ConnectionResetError):
            self.close_connection = True

    do_HEAD = do_GET

    def page(self, path):
        if path not in ENTRIES and path != "__version":
            return self.respond(404, b"Unknown workbench route")
        try:
            key = self.server.releases.publish()
        except OSError:
            return self.respond(503, b"Preview sources not ready. Retry shortly.")
        if path == "__version":
            return self.respond(200, key.encode())
        file = ENTRIES[path]
        html = self.server.releases.read(key, file)[1]
        base = f"/__preview/{key}/" + (file.rpartition("/")[0] + "/" if "/" in file else "")
        head = f'<head><base href="{base}"><meta name="build" content="{key}">'
        return self.respond(200, html.replace(b"<head>", head.encode(), 1), "text/html; charset=utf-8")

    def read_library(self, path, query):
        library = self.server.library
        parts = path.split("/")
        try:
            if path == "api/projects":
                return self.json(library.everything())
            if path == "api/events":
                return self.events(query["client"][0])
            if path == "api/agents":
                agents = {}
                for agent in library.agents().values():
                    agents[agent["app"]] = max(agents.get(agent["app"], 0), agent.get("used", 0))
                return self.json({"agents": agents})
            if parts[:2] == ["api", "projects"] and len(parts) == 3:
                return self.json(library.project(parts[2]))
            if parts[:2] == ["api", "episodes"] and len(parts) == 4:
                return self.json(library.episode(*parts[2:]))
            if parts[:2] == ["api", "takes"] and len(parts) == 5:
                return self.json(library.full_take(*parts[2:]))
            if parts[:2] == ["api", "exports"] and len(parts) == 3:
                return self.json(library.progress[parts[2]])
            if parts[0] == "media" and len(parts) == 5 and parts[4] in ("original.mp4", "strip.jpg", "cover.jpg"):
                return self.media(library.take_folder(*parts[1:4]) / parts[4])
            if parts[0] == "exports" and len(parts) == 2 and re.fullmatch(r"[0-9a-f]+\.mp4", parts[1]):
                return self.media(library.exports / parts[1], name=True)
        except (FileNotFoundError, KeyError, ValueError):
            pass
        return self.respond(404, b"Not found")

    def events(self, client):
        library = self.server.library
        box = library.join(client)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(b"retry: 1000\n\n")
            self.wfile.flush()
            while not self.server.closing:
                try:
                    event = json.dumps(box.get(timeout=5), ensure_ascii=False)
                    self.wfile.write(f"data: {event}\n\n".encode())
                except queue.Empty:
                    self.wfile.write(b": still here\n\n")
                self.wfile.flush()
        except OSError:
            pass
        finally:
            library.leave(client, box)
            self.close_connection = True

    def mcp(self, key):
        """Agents outside connect here. The key in the address is made in the settings and can be taken back."""
        host = f"127.0.0.1:{self.server.server_port}"
        if self.headers.get("Host") not in (host, host.replace("127.0.0.1", "localhost")) or self.headers.get("Origin"):
            return self.respond(403, b"Forbidden")
        length = int(self.headers.get("Content-Length", 0))
        if not 0 < length <= 4 << 20:
            self.close_connection = True
            return self.respond(413, b"Too large")
        body = self.rfile.read(length)
        if not self.server.library.admit(key):
            return self.respond(401, b"This address was disconnected. Copy a new one from the settings.")
        try:
            message = json.loads(body)
            if not isinstance(message, dict):
                raise ValueError()
        except ValueError:
            return self.json({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}, 400)
        if message.get("id") is None:
            return self.respond(202, b"")
        try:
            return self.json(self.server.agent.call(message))
        except (OSError, RuntimeError, queue.Empty) as error:
            print("Agent failed", repr(error), flush=True)
            return self.json({"jsonrpc": "2.0", "id": message["id"],
                              "error": {"code": -32603, "message": "工具没有启动，确认本机装了 Node.js 20 以上"}})

    def do_POST(self):
        if self.path.startswith("/mcp/"):
            return self.mcp(self.path.removeprefix("/mcp/"))
        if not self.local():
            return self.respond(403, b"Forbidden")
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 <= length <= LIMIT:
                self.close_connection = True
                return self.json({"error": "录制超过 256 MB"}, 413)
            self.connection.settimeout(120)
            body = self.rfile.read(length)
            if len(body) != length:
                raise ValueError("上传不完整")
            url = urlsplit(self.path)
            answer = self.change(url.path.removeprefix("/api/").split("/"), body,
                                 {k: v[0] for k, v in parse_qs(url.query).items()})
            if isinstance(answer, bytes):
                return self.respond(200, answer, "image/jpeg")
            return self.json(answer if answer is not None else {})
        except Conflict:
            return self.json({"error": "别处刚改过这里"}, 409)
        except FileNotFoundError:
            return self.json({"error": "已经不在了"}, 404)
        except (KeyError, TypeError, ValueError) as error:
            text = str(error) if type(error) is ValueError else "内容不对"
            return self.json({"error": text}, 400)
        except (OSError, RuntimeError, subprocess.SubprocessError) as error:
            print("Request failed", repr(error), flush=True)
            return self.json({"error": "本机处理失败"}, 500)

    def change(self, parts, body, query):
        library, client = self.server.library, self.headers.get("X-Client", "")

        def package():
            size = int.from_bytes(body[:4], "little")
            if not 0 < size <= len(body) - 4:
                raise ValueError("上传不完整")
            return json.loads(body[4:4+size]), body[4+size:]
        if parts == ["takes"]:
            meta, media = package()
            kind = query.get("kind", "raw")
            if kind == "film" and media[4:8] != b"ftyp":
                raise ValueError("不是 MP4 文件")
            return library.add_take(query["project"], query["episode"], query["scene"], query.get("by", "手动"),
                                    meta, media, kind)
        data = json.loads(body or b"{}")
        if parts[1:2] == [GUIDE] or data.get("project") == GUIDE:
            raise ValueError("引导用的示例不能改")
        if parts == ["projects"]:
            library.arrange(data["order"])
            return library.tell({"type": "projects"}, but=client)
        if parts[0] == "projects" and len(parts) == 2:
            rev = library.save_project(parts[1], data["project"], data["base"])
            library.tell({"type": "project", "project": parts[1]}, but=client)
            return {"rev": rev}
        if parts[0] == "projects" and parts[2:] == ["delete"]:
            library.delete_project(parts[1])
            return library.tell({"type": "projects"}, but=client)
        if parts[0] == "episodes" and len(parts) == 3:
            rev = library.save_episode(parts[1], parts[2], data["episode"], data["base"])
            library.tell({"type": "episode", "project": parts[1], "episode": parts[2]}, but=client)
            return {"rev": rev}
        if parts[0] == "episodes" and parts[3:] == ["delete"]:
            library.delete_episode(parts[1], parts[2])
            return library.tell({"type": "project", "project": parts[1]}, but=client)
        if parts[0] == "notes" and len(parts) == 3:
            library.note(parts[1], parts[2], data["note"])
            return library.tell({"type": "notes", "project": parts[1], "notes": library.notes(parts[1])}, but=client)
        if parts[0] == "takes" and len(parts) == 5:
            _, project, episode, take, action = parts
            if action == "edit":
                return library.edit_take(project, episode, take, data["clips"], data["motion"], client, data.get("effects"))
            if action == "render":
                library.redo(project, episode, take, data.get("scale"))
            else:
                {"delete": library.delete_take, "restore": library.restore_take}[action](project, episode, take)
            return library.tell({"type": "episode", "project": project, "episode": episode},
                                but=client if action != "render" else None)
        if parts == ["agents"]:
            if data.get("drop"):
                return library.dismiss(data["app"])
            return {"url": f"http://127.0.0.1:{self.server.server_port}/mcp/{library.invite(data['app'])}"}
        if parts == ["export"]:
            return {"job": library.export(data["project"], data["episode"], data["items"], data["name"], data.get("save"), data.get("whole"))}
        if parts == ["still"]:
            with tempfile.TemporaryDirectory(prefix="studio-still-") as tmp:
                return recording.capture(self.server, data, None, Path(tmp), still=True)
        if parts == ["here"]:
            return library.here(client)
        if parts == ["ask"]:
            return library.ask(data["op"], data.get("args", {}), min(900, float(data.get("timeout", 60))))
        if parts == ["reply"]:
            return library.reply(data["call"], data["reply"])
        raise FileNotFoundError()


class Server(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"  # on Windows this would let two servers share one port
    request_queue_size = 128  # one frame of a recording can ask for dozens of files at once
    daemon_threads = True
    closing = False

    def shutdown(self):
        self.closing = True
        super().shutdown()

    def server_close(self):
        self.agent.close()
        super().server_close()


def make_server(root=ROOT, port=4188, works=ROOT / "works", renders=ROOT / "renders"):
    releases = Releases(root)
    releases.publish()
    server = Server(("127.0.0.1", port), Preview)
    server.releases = releases
    server.library = Library(Path(works), Path(renders), root / "examples")
    server.agent = Agent(server)
    server.library.start(server)
    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=4188)
    parser.add_argument("--works", type=Path, default=ROOT / "works", help="放项目的文件夹")
    options = parser.parse_args()
    # On Windows a log read by another program is not UTF-8, and the first Chinese line would stop the server.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    signal.signal(signal.SIGTERM, lambda *_: sys.exit())
    if not (ROOT / "web/index.html").is_file():
        print("第一次启动，先打包工作台界面…", flush=True)
        # On Windows pnpm is a .cmd file, which only starts by its full path.
        pnpm = shutil.which("pnpm")
        if not pnpm or subprocess.run([pnpm, "build"], cwd=ROOT).returncode:
            sys.exit("打包失败。先运行 pnpm install --frozen-lockfile，再重新启动。")
    with make_server(port=options.port, works=options.works) as server:
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
