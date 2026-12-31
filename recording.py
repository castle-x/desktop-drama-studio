"""Rebuild recorded frames and render edits. Every function works inside a folder the caller owns."""
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STYLE = re.compile(r"[a-z0-9][a-z0-9/-]{0,60}\Z")
VIDEO = ["-c:v", "libx264", "-crf", "14", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-g", "30"]
# Untagged HD video is guessed at by players, so say which colours these are.
# Without accurate rounding a neutral grey comes out tinted, a little more with every pass.
COLOR = ("scale=out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd+full_chroma_int,"
         "setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709")
SOUND = ["-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"]
# Scenes that will be joined keep plain PCM, so sound is only compressed once.
PLAIN = ["-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le"]
# Peaks stay under -1 dBTP once compressed. A film may be raised until its peaks are held back this many dB.
CEILING, HOLD, RAISE = -1.5, 6, 14


def size(data):
    """Logical size of a take and how many film pixels one of its pixels becomes."""
    width, height, scale = data["width"], data["height"], data.get("scale", 1)
    if (type(width) is not int or type(height) is not int or type(scale) not in (int, float)
            or not 320 <= width <= 1440 or not 320 <= height <= 1440 or not 1 <= scale <= 5
            or any(abs(v - round(v)) > 1e-6 or round(v) % 2 or v > 4096 for v in (width * scale, height * scale))):
        raise ValueError("画面尺寸不对")
    return width, height, scale


def check(data):
    """Reject anything the renderer cannot replay."""
    frames = data["frames"]
    size(data)
    if any(not isinstance(s, str) or not STYLE.match(s) for s in data.get("styles", [])):
        raise ValueError("画面样式不对")
    if any(not isinstance(p, str) or not p.startswith("data:image/") for p in data.get("pictures", [])):
        raise ValueError("画面里的图片不对")
    if type(frames) is not int or not 1 <= frames <= 9000:
        raise ValueError("录制时长不对")
    last = -1
    for at, pointer, patch in data["states"]:
        if type(at) is not int or not last < at < frames or (last == -1 and (at != 0 or not patch)):
            raise ValueError("画面记录不连续")
        last = at
    if last < 0 or not 8000 <= data["rate"] <= 96000:
        raise ValueError("录制是空的")


def capture(server, data, pcm, folder, still=False):
    """Replay the recorded page states in a headless browser. `pcm` is a path, or None for silence."""
    check(data)
    # A snapshot older than the server's memory is replayed with the current styles.
    key = data["build"]
    if server.releases.read(key, "stage.html")[0] != 200:
        key = server.releases.publish()
    data = {**data, "base": f"http://127.0.0.1:{server.server_port}/__preview/{key}/"}
    with (folder / "frames.json").open("w+", encoding="utf-8") as source:
        json.dump(data, source, ensure_ascii=False)
        source.seek(0)
        with subprocess.Popen(["node", str(HERE / "capture.mjs")], stdin=source, stdout=subprocess.PIPE,
                              cwd=folder) as renderer:
            try:
                if still:
                    image = renderer.stdout.read()
                    if renderer.wait(timeout=30) or not image:
                        raise RuntimeError("出图失败")
                    return image
                if not pcm:
                    pcm = folder / "silence.raw"
                    pcm.write_bytes(bytes(4096))
                subprocess.run(["ffmpeg", "-v", "error", "-f", "image2pipe", "-framerate", "30",
                                "-c:v", "mjpeg", "-i", "pipe:0", "-f", "s16le", "-ar", str(data["rate"]),
                                "-ac", "2", "-i", str(pcm), "-vf", COLOR, "-af", f"apad,atrim=end={data['frames']/30}",
                                *VIDEO, *SOUND, "result.mp4"], stdin=renderer.stdout, cwd=folder, check=True,
                               timeout=1200)
                if renderer.wait(timeout=10):
                    raise RuntimeError("画面重建失败")
            finally:
                if renderer.poll() is None:
                    renderer.kill()
    return folder / "result.mp4"


def frames_of(clips):
    """How many frames these clips become."""
    return sum(max(1, int((b-a)/speed + .5)) for a, b, speed in clips)


def check_effects(effects, count=9000 * 60):
    if not isinstance(effects, list) or len(effects) > 200:
        raise ValueError("音效不对")
    for e in effects:
        if (not isinstance(e, dict) or not isinstance(e.get("id"), str) or not re.fullmatch(r"[a-z0-9-]{1,40}", e["id"])
                or not (HERE / f"assets/effects/{e['id']}.mp3").is_file()):
            raise ValueError("没有这个音效")
        if type(e.get("at")) is not int or not 0 <= e["at"] < count or type(e.get("volume")) not in (int, float) or not 0 < e["volume"] <= 1:
            raise ValueError("音效的位置或音量不对")
    return effects


def lay(effects, first, count, sound):
    """Put effects over a finished soundtrack of `count` frames. `first` is the number of the first input they get.
    Returns the inputs, the filters, and the name of the result."""
    if not effects:
        return [], [], sound
    inputs, filters, end = [], [f"[{sound}]aformat=sample_rates=48000:channel_layouts=stereo[under]"], count / 30
    for i, e in enumerate(check_effects(effects, count)):
        inputs += ["-i", str(HERE / f"assets/effects/{e['id']}.mp3")]
        # What still rings when the film ends goes out softly.
        filters.append(f"[{first+i}:a]asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume={e['volume']},"
                       f"adelay={e['at']*1600}S:all=1,atrim=end={end},afade=t=out:st={max(0, end-.3)}:d=0.3[e{i}]")
    filters.append("[under]" + "".join(f"[e{i}]" for i in range(len(effects))) +
                   f"amix=inputs={len(effects)+1}:duration=first:normalize=0,alimiter=limit=0.97:level=false[mixed]")
    return inputs, filters, "mixed"


def motion_edit(motion, filters, folder, count, output, sound, effects):
    width, height, plan, *look = motion
    scale = look[0].get("scale", 1) if look else 1
    size({"width": width, "height": height, "scale": scale})
    if len(plan) != count:
        raise ValueError("镜头和片段对不上")
    last = 0
    for row in plan:
        f, zoom, x, y, mx, my, pulse = row
        if (not all(math.isfinite(v) and abs(v) < 20000 for v in row)
                or type(f) is not int or not last <= f < 9000 or not 1 <= zoom <= 3
                or not 0 <= pulse <= 1):
            raise ValueError("镜头数据不对")
        last = f
    audio = filters[1::2]
    audio.append(''.join(f"[a{i}]" for i in range(len(audio)))+f"concat=n={len(audio)}:v=0:a=1[a]")
    more, layers, heard = lay(effects, 2, count, "a")
    python = os.environ.get("XP_CAMERA_PYTHON")
    if not python:
        python = next((str(p) for p in (HERE / ".venv/bin/python", HERE / ".venv/Scripts/python.exe",
                      Path.home()/".cache/video-depth-anything/.venv/bin/python") if p.is_file()), sys.executable)
    with (folder / "motion.json").open("w+", encoding="utf-8") as src:
        json.dump(motion, src)
        src.seek(0)
        with subprocess.Popen([python, str(HERE / "camera.py")], cwd=folder, stdin=src,
                              stdout=subprocess.PIPE) as worker:
            try:
                subprocess.run(["ffmpeg", "-v", "error", "-protocol_whitelist", "file", "-f", "mov",
                    "-i", "original.mp4", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{round(width*scale)}x{round(height*scale)}",
                    "-framerate", "30", "-i", "pipe:0", *more, "-filter_complex", ";".join(audio + layers),
                    "-map", "1:v", "-map", f"[{heard}]", "-vf", COLOR, *VIDEO, *sound, output],
                    cwd=folder, stdin=worker.stdout, check=True, timeout=1200)
                if worker.wait(timeout=10):
                    raise RuntimeError("镜头合成失败")
            finally:
                if worker.poll() is None:
                    worker.kill()


def edit(data, source, folder, plain=False):
    """Apply cuts, speeds, camera moves and effects to one take. Returns the new file.
    A plain part leaves its effects to `join`, so they can ring on into the next scene."""
    if isinstance(source, bytes):
        (folder / "original.mp4").write_bytes(source)
    else:
        shutil.copyfile(source, folder / "original.mp4")
    output, sound = ("result.mov", PLAIN) if plain else ("result.mp4", SOUND)
    filters, inputs = [], []
    clips = data["clips"]
    count = 0
    if not 1 <= len(clips) <= 60:
        raise ValueError("片段数量不对")
    last = 0
    for i, (a, b, speed) in enumerate(clips):
        if not (type(a) is type(b) is int and last <= a < b <= 9000 and speed in (.5, .75, 1, 1.25, 1.5, 2, 3, 4)):
            raise ValueError("片段范围不对")
        last = b
        length = max(1, int((b-a)/speed + .5))
        count += length
        tempo = f"atempo={speed}" if speed <= 2 else f"atempo=2,atempo={speed/2}"
        filters.extend([
            f"[0:v]trim=start_frame={a}:end_frame={b},setpts=(PTS-STARTPTS)/{speed},"
            f"tpad=stop_mode=clone:stop_duration=0.2,fps=30,trim=end_frame={length},setpts=N/(30*TB)[v{i}]",
            f"[0:a]atrim=start={a/30}:end={b/30},asetpts=PTS-STARTPTS,{tempo},"
            f"apad,atrim=end={length/30}[a{i}]"])
        inputs.append(f"[v{i}][a{i}]")
    effects = [] if plain else data.get("effects") or []
    if data.get("motion"):
        motion_edit(data["motion"], filters, folder, count, output, sound, effects)
        return folder / output
    filters.append(''.join(inputs)+f"concat=n={len(clips)}:v=1:a=1[raw][a];[raw]{COLOR}[v]")
    more, layers, heard = lay(effects, 1, count, "a")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file", "-f", "mov",
                    "-i", "original.mp4", *more, "-filter_complex", ";".join(filters + layers), "-map", "[v]", "-map", f"[{heard}]",
                    "-r", "30", *VIDEO, *sound, output], cwd=folder, check=True, timeout=600)
    return folder / output


def join(parts, folder, effects=(), count=0, plain=False):
    """Put finished scenes one after another. Scenes of another size are fitted into the first one's frame.
    `effects` are placed on the whole film, `count` frames long. A plain one still has to go through `master`."""
    output, sound = ("joined.mov", PLAIN) if plain else ("result.mp4", SOUND)
    sizes = [tuple(map(int, subprocess.check_output(
        ["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height",
         "-of", "csv=p=0", str(p)], text=True).strip().split(","))) for p in parts]
    width, height = sizes[0]
    same = len(set(sizes)) == 1
    (folder / "list.txt").write_text("".join(f"file '{p}'\n" for p in parts), encoding="utf-8")
    if same:
        more, layers, heard = lay(effects, 1, count, "0:a")
        mixed = ["-filter_complex", ";".join(layers), "-map", "0:v", "-map", f"[{heard}]"] if layers else []
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-f", "concat", "-safe", "0", "-i", "list.txt", *more, *mixed,
                        "-c:v", "copy", *sound, output], cwd=folder, check=True, timeout=1200)
    else:
        n = len(parts)
        fit = ";".join(f"[{i}:v]scale={width}:{height}:flags=bicubic+accurate_rnd+full_chroma_int:force_original_aspect_ratio=decrease,"
                       f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1[v{i}]" for i in range(n))
        chain = "".join(f"[v{i}][{i}:a]" for i in range(n))
        more, layers, heard = lay(effects, n, count, "a")
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *sum((["-i", str(p)] for p in parts), []), *more,
                        "-filter_complex", ";".join([f"{fit};{chain}concat=n={n}:v=1:a=1[raw][a];[raw]{COLOR}[v]", *layers]),
                        "-map", "[v]", "-map", f"[{heard}]",
                        *VIDEO, *sound, output], cwd=folder, check=True, timeout=1200)
    return folder / output


def loudness(film, through="anull"):
    """Integrated loudness (LUFS) and true peak (dBTP). None for silence."""
    said = subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-i", str(film), "-map", "0:a", "-af",
                           f"{through},ebur128=peak=true:framelog=quiet", "-f", "null", "-"],
                          capture_output=True, text=True, check=True, timeout=600).stderr.split("Summary:")[-1]
    value = lambda name: float(re.search(name + r":\s+(-?inf|nan|-?[\d.]+)", said)[1])
    loud, peak = value("I"), value("Peak")
    return None if not math.isfinite(peak) or loud <= -69 else (loud, peak)


def master(film, folder, target):
    """Bring a film with plain sound to `target` LUFS, compress the sound and say how loud it came out.
    Without a target the level is left alone."""
    now, ceiling, gain = loudness(film), CEILING, 0
    # Look at peaks between the samples too.
    through = lambda: (f"volume={gain:.2f}dB,aresample=192000,alimiter=limit={10 ** (ceiling / 20):.4f}:level=false:attack=2:release=80,"
                       "aresample=48000") if target and now else "anull"
    if target and now:
        most = min(RAISE, CEILING - now[1] + HOLD)
        gain = min(target - now[0], most)
        for _ in range(3):
            # Give back what holding the peaks took.
            short = target - loudness(film, through())[0]
            if short < .3 or gain >= most:
                break
            gain = min(gain + short, most)
    for _ in range(4):
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(film), "-map", "0:v", "-map", "0:a", "-c:v", "copy",
                        "-af", through(), *SOUND, "master.mp4"], cwd=folder, check=True, timeout=1200)
        done = loudness(folder / "master.mp4")
        # Compression lets short clicks spring back up, by more than a decibel. Hold them lower and try again.
        if not (target and done) or done[1] <= -1:
            break
        ceiling -= done[1] + 1.2
    return folder / "master.mp4", done and {"lufs": round(done[0], 1), "peak": round(done[1], 1)}


def pictures(film, frames, folder):
    """A 24-cell strip for the timeline and one still for the episode card."""
    step = max(1, frames // 24)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(film), "-vf",
                    f"select=not(mod(n\\,{step})),scale=160:-2,tile=24x1", "-frames:v", "1", "-q:v", "5",
                    str(folder / "strip.jpg")], check=True, timeout=300)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", str(frames/30*.6), "-i", str(film),
                    "-vf", "scale=960:-2", "-frames:v", "1", "-q:v", "4", str(folder / "cover.jpg")],
                   check=True, timeout=300)
