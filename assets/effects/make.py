"""恐怖音效都是这里算出来的，没有用任何录音。改完重跑：python assets/effects/make.py（要 numpy 和 ffmpeg）"""
import subprocess
import sys
from pathlib import Path

import numpy as np

R = 48000
rng = np.random.default_rng(47)
HERE = Path(__file__).parent


def time(sec):
    return np.arange(int(sec * R)) / R


def sine(freq, sec, phase=0.0):
    """freq 可以是一个数，也可以是每个采样点一个"""
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(freq, int(sec * R))) / R + phase)


def saw(freq, sec, top=40):
    """一个个泛音加起来，不会有折叠的杂音"""
    f = np.broadcast_to(np.asarray(freq, float), int(sec * R))
    turn = 2 * np.pi * np.cumsum(f) / R + rng.uniform(0, 6.28)
    out = np.zeros(len(turn))
    for n in range(1, min(top, int(15000 / f.max())) + 1):
        out += np.sin(n * turn) / n
    return out * 0.6


def band(x, low=0, high=R / 2, soft=0.35):
    """只留一段频率，边上平滑过渡"""
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / R), 1e-3)
    keep = np.ones(len(f))
    if low:
        keep *= 1 / (1 + (low / f) ** (2 / soft))
    if high < R / 2:
        keep *= 1 / (1 + (f / high) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x) * keep, len(x))


def noise(sec, low=0, high=R / 2):
    x = band(rng.standard_normal(int(sec * R)), low, high)
    return x / np.abs(x).max()


def sweep(x, cuts):
    """低通的截止频率跟着时间走：几份滤好的叠着淡入淡出。cuts 是 [(秒, 频率)]"""
    at = np.array([c[0] for c in cuts])
    out, t = np.zeros(len(x)), time(len(x) / R)[: len(x)]
    for i, (_, hz) in enumerate(cuts):
        weight = np.interp(t, at, np.eye(len(cuts))[i])
        out += band(x, high=hz) * weight
    return out


def room(x, sec, wet, dark=2500, pre=0.012):
    """假的大空间：左右各一份慢慢散掉的噪声，高频先散"""
    size = len(x) + int((sec + pre) * R)
    n = 1 << int(np.ceil(np.log2(size + R * sec)))
    sides = []
    for _ in range(2):
        t = time(sec)
        tail = band(rng.standard_normal(len(t)), 60, dark) * np.exp(-6.9 * t / sec)
        tail += band(rng.standard_normal(len(t)), dark, 9000) * np.exp(-6.9 * t / (sec * 0.35)) * 0.6
        tail = np.concatenate([np.zeros(int(pre * R)), tail / np.sqrt((tail**2).sum())])
        far = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(tail, n), n)[:size]
        sides.append(np.pad(x, (0, size - len(x))) * (1 - wet * 0.4) + far * wet)
    return np.stack(sides)


def warm(x, push):
    return np.tanh(x * push) / np.tanh(push)


def small(x, amount, low=160, high=620):
    """小喇叭放不出超低频。补一层它的泛音，耳朵会自己把低音补回来"""
    top = band(np.tanh(x * 7) + 0.6 * np.abs(np.tanh(x * 4)), low, high)
    return x + top / np.abs(top).max() * np.abs(x).max() * amount


def hum():
    """嗡：低音铜管加一记超低频"""
    sec = 3.2
    t = time(sec)
    fall = 1 - 0.018 * np.clip(t / sec, 0, 1)
    body = sum(saw(hz * d * fall, sec) * g for hz, g in ((41.2, 1), (61.7, 0.55), (82.4, 0.8), (87.3, 0.35), (123.5, 0.3)) for d in (0.996, 1, 1.0045))
    body = sweep(body / 5, [(0, 180), (0.09, 1900), (0.6, 900), (1.6, 330), (sec, 120)])
    body *= np.minimum(t / 0.018, 1) * np.exp(-t / 1.05) * (1 + 0.16 * np.sin(2 * np.pi * 6.3 * t))
    low = sine(36 + 34 * np.exp(-t / 0.09), sec) * np.minimum(t / 0.006, 1) * np.exp(-t / 0.9)
    return room(small(warm(body * 1.5 + low * 0.8, 1.7), 0.25), 3.4, 0.5, 1500)


def thud():
    """闷响：很远的地方有什么砸在地上"""
    sec = 1.4
    t = time(sec)
    hit = sine(38 + 95 * np.exp(-t / 0.045), sec) * np.minimum(t / 0.003, 1) * np.exp(-t / 0.28)
    skin = noise(sec, 70, 420) * np.exp(-t / 0.055) * 1.1
    rattle = noise(sec, 500, 1700) * np.exp(-t / 0.02) * 0.35
    return room(small(warm(hit + skin + rattle, 2.2), 0.6), 3.0, 0.62, 900, 0.02)


def drone():
    """低鸣：垫在整场底下，头尾都是慢慢来的"""
    sec = 14
    t = time(sec)
    x = np.zeros(len(t))
    for hz, g, speed in ((36.7, 1, 0.07), (55, 0.8, 0.11), (58.3, 0.5, 0.05), (110.4, 0.28, 0.13), (116.5, 0.2, 0.09), (220.9, 0.06, 0.17)):
        drift = hz * (1 + 0.004 * np.sin(2 * np.pi * speed * t + hz))
        x += band(saw(drift, sec, 12), high=hz * 4) * g * (0.65 + 0.35 * np.sin(2 * np.pi * speed * t + hz * 2))
    x += noise(sec, 90, 260) * 0.7 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.12 * t) ** 2)
    x += sine(622 + 5 * np.sin(2 * np.pi * 0.21 * t), sec) * 0.035 * np.clip(np.sin(2 * np.pi * 0.09 * t), 0, 1)
    x *= np.clip(t / 2.5, 0, 1) ** 1.5 * np.clip((sec - t) / 3, 0, 1) ** 1.5
    return room(small(warm(x / 2.4, 1.2), 0.42, 170, 480), 2.5, 0.45, 1200)


def heart():
    """心跳：八下，越来越快"""
    beats, at = [], 0.05
    for i in range(8):
        beats.append((at, 0.75 + 0.25 * i / 7))
        at += 0.98 - 0.062 * i
    x = np.zeros(int((at + 0.4) * R))
    for start, size in beats:
        for lag, top, g in ((0, 78, 1), (0.25, 96, 0.62)):
            t = time(0.3)
            one = sine(44 + (top - 44) * np.exp(-t / 0.035), 0.3) * np.minimum(t / 0.008, 1) * np.exp(-t / 0.062)
            one += noise(0.3, 90, 300) * np.exp(-t / 0.028) * 0.35
            i = int((start + lag) * R)
            x[i : i + len(one)] += one * g * size
    return room(small(warm(x, 2.6), 0.55, 150, 480), 0.5, 0.25, 900)


def rise():
    """逼近：越来越近，然后突然没了"""
    sec = 4.0
    t = time(sec)
    k = t / sec
    air = sweep(noise(sec, 200), [(0, 300), (2, 900), (3.2, 3200), (sec, 9000)]) * k**2.6
    tone = sum(saw(hz * 2 ** (k**2 * 1.1), sec, 14) * g for hz, g in ((110, 0.5), (116.5, 0.45), (164.8, 0.3), (233.1, 0.22), (246.9, 0.2)))
    tone = sweep(tone, [(0, 260), (2.4, 900), (sec, 5000)]) * k**1.9
    shake = 1 - 0.45 * k * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(4 + 16 * k**2) / R))
    x = warm((air * 1.1 + tone * 0.75) * shake, 1.5)
    wide = room(x, 1.2, 0.35, 3000)[:, : len(t)]
    return wide * np.minimum((sec - t) / 0.006, 1)


def screech():
    """尖刺：一把琴弓狠狠干拉一下"""
    sec = 1.15
    t = time(sec)
    x = np.zeros(len(t))
    for hz in (1245, 1319, 1397, 1760, 1865, 1976, 2637):
        wobble = band(rng.standard_normal(len(t)), high=14)
        bend = hz * (1 - 0.05 * np.exp(-t / 0.03) + 0.012 * wobble / np.abs(wobble).max() + 0.007 * np.sin(2 * np.pi * 7.5 * t + hz))
        x += saw(bend, sec, 9)
    x = band(x / 5, 700, 9000) * (1 + 0.5 * noise(sec, 40, 160))
    x += noise(sec, 2500, 8000) * (0.35 * np.exp(-t / 0.05) + 0.08)
    x *= np.minimum(t / 0.007, 1) * (0.55 + 0.45 * np.exp(-t / 0.12)) * np.clip((sec - t) / 0.35, 0, 1) ** 1.4
    return room(warm(x, 1.8), 2.0, 0.36, 4200)


def ringing():
    """耳鸣：周围忽然安静，只剩一根线"""
    sec = 5.5
    t = time(sec)
    x = sine(5230 + 4 * np.sin(2 * np.pi * 0.7 * t), sec) + 0.6 * sine(5243, sec) + 0.18 * sine(7850, sec)
    x *= np.clip(t / 0.35, 0, 1) ** 2 * np.clip((sec - t) / 3.2, 0, 1) ** 1.8
    under = noise(sec, 60, 190) * np.clip(t / 0.3, 0, 1) * np.clip((sec - t) / 3, 0, 1) ** 2
    return room(x * 0.3 + under * 0.55, 0.8, 0.25, 4000)


def static():
    """电流：画面抖一下、信号断一下"""
    sec = 1.3
    t = time(sec)
    gate = np.zeros(len(t))
    for a, b, g in ((0, 0.07, 1), (0.1, 0.13, 0.7), (0.17, 0.42, 1), (0.47, 0.5, 0.5), (0.56, 0.6, 0.9), (0.63, 0.95, 0.8), (1.02, 1.05, 0.6), (1.12, 1.15, 0.35)):
        gate[int(a * R) : int(b * R)] = g
    gate = np.convolve(gate, np.ones(60) / 60, "same")
    mains = np.sign(sine(100, sec)) * 0.4 + saw(50, sec, 60) * 0.7
    hiss = noise(sec, 900, 11000)
    hold = np.repeat(hiss[::9], 9)[: len(t)]
    crackle = np.where(rng.random(len(t)) > 0.9975, rng.uniform(-1, 1, len(t)), 0)
    x = (band(mains, 120, 6000) * 0.8 + hold * 0.75) * gate + band(crackle, 600) * 1.6 * np.clip(1.2 - t, 0, 1)
    return room(warm(x, 1.6), 0.35, 0.16, 5000)


def knock():
    """敲门：指关节在铁门上不紧不慢敲三下，声音留在楼道里"""
    x = np.zeros(int(1.5 * R))
    t = time(0.45)
    for start, g in ((0.02, 0.85), (0.44, 1.0), (0.86, 0.92)):
        # 门板是空的：一下闷的，带几个很快就没了的铁皮声
        one = sine(92 + 60 * np.exp(-t / 0.012), 0.45) * np.exp(-t / 0.05)
        for hz, a, fall in ((187, 0.5, 0.05), (311, 0.34, 0.035), (523, 0.2, 0.028), (847, 0.13, 0.02), (1390, 0.07, 0.014)):
            one += a * sine(hz, 0.45, hz) * np.exp(-t / fall)
        one += noise(0.45, 700, 3600) * np.exp(-t / 0.004) * 0.5
        i = int(start * R)
        x[i : i + len(one)] += one[: len(x) - i] * g
    return room(warm(x, 1.4), 0.7, 0.2, 2600)


ALL = {"hum": hum, "thud": thud, "drone": drone, "heart": heart, "rise": rise, "screech": screech, "ringing": ringing, "static": static, "knock": knock}
PEAK = {"drone": 0.5, "ringing": 0.28, "static": 0.5, "screech": 0.5}

if __name__ == "__main__":
    for name in sys.argv[1:] or ALL:
        sound = ALL[name]()
        live = np.flatnonzero(np.abs(sound).max(0) > np.abs(sound).max() * 0.0025)
        sound = sound[:, : live[-1] + 1]
        fade = min(sound.shape[1], int(0.004 * R) if name == "rise" else int(0.12 * R))
        sound[:, -fade:] *= np.linspace(1, 0, fade)
        sound *= PEAK.get(name, 0.8) / np.abs(sound).max()
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-c:a", "libmp3lame",
                        "-b:a", "160k", "-map_metadata", "-1", str(HERE / f"{name}.mp3")], input=sound.T.astype("<f4").tobytes(), check=True)
        print(name, round(sound.shape[1] / R, 2), "秒")
