"""Narration (edge-tts with word timings), an original synthesized tension bed, sound effects and the final mix.

Everything here is generated, so there are no third-party audio rights to worry about. The music bed is
procedural and varies per video (tempo, key, pattern), which keeps uploads from sounding identical.
"""
import asyncio
import json
import os
import re
import subprocess
import wave

import numpy as np

SR = 48000
FPS = 30
# The channel's narrator (same voice as the still-image era), sped up to about 190 wpm for the 3D format.
VOICE = os.environ.get("FS_VOICE", "en-US-AndrewMultilingualNeural")
RATE = os.environ.get("FS_RATE", "+18%")
PITCH = os.environ.get("FS_PITCH", "-2Hz")
LINE_GAP = 0.12


def _run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def _read_wav(path):
    with wave.open(path, "rb") as w:
        n, ch = w.getnframes(), w.getnchannels()
        a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    return a.reshape(-1, ch).mean(axis=1) if ch > 1 else a


def _write_wav(path, a, stereo=False):
    a = np.clip(a, -1, 1)
    data = (a * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2 if stereo else 1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


# Some voices (the Multilingual ones) often refuse word-boundary requests. Fallback order: our voice with word
# timings, our voice with timings estimated from the audio, then the plain Andrew voice with word timings.
FALLBACK_VOICE = os.environ.get("FS_FALLBACK_VOICE", "en-US-AndrewNeural")


async def _tts_once(text, mp3_path, voice, boundary):
    import edge_tts
    com = edge_tts.Communicate(text, voice, rate=RATE, pitch=PITCH, boundary=boundary)
    bounds = []
    with open(mp3_path, "wb") as f:
        async for chunk in com.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                bounds.append((chunk["offset"] / 1e7, chunk["duration"] / 1e7, chunk["text"]))
    if os.path.getsize(mp3_path) < 1000:
        raise RuntimeError("empty tts result")
    return bounds


async def _tts_line(text, mp3_path):
    """Returns word bounds, or None when the audio came without them (estimate from the audio)."""
    plan = [(VOICE, "WordBoundary", 2), (VOICE, "SentenceBoundary", 2), (FALLBACK_VOICE, "WordBoundary", 3)]
    last = None
    for voice, boundary, tries in plan:
        for k in range(tries):
            try:
                bounds = await _tts_once(text, mp3_path, voice, boundary)
                if boundary == "WordBoundary" and not bounds:
                    raise RuntimeError("no word timings")
                return bounds if boundary == "WordBoundary" else None
            except Exception as e:  # noqa: BLE001
                last = e
                await asyncio.sleep(4 * (k + 1))
    raise RuntimeError(f"edge-tts failed: {str(last)[:160]}")


def _estimate(toks, a):
    """Spread the words over the voiced part of a line, weighted by length (pauses after punctuation)."""
    nz = np.where(np.abs(a) > 0.02)[0]
    s0 = nz[0] / SR if len(nz) else 0.0
    s1 = nz[-1] / SR if len(nz) else len(a) / SR
    wts = [len(re.sub(r"[^A-Za-z0-9]", "", w)) + 2 + (2 if re.search(r"[,.!?;:]$", w) else 0) for w in toks]
    span, tot, out, acc = max(0.2, s1 - s0), sum(wts), [], 0.0
    for w, x in zip(toks, wts):
        d = span * x / tot
        out.append((s0 + acc, d * 0.85, w))
        acc += d
    return out


def narrate(lines, run_dir):
    """Speak each line, join them with short gaps. Returns (voice_wav_path, words)."""
    chunks, words, t = [], [], 0.0
    for i, line in enumerate(lines):
        mp3 = os.path.join(run_dir, f"line{i}.mp3")
        wav = os.path.join(run_dir, f"line{i}.wav")
        bounds = asyncio.run(_tts_line(line, mp3))
        _run(["ffmpeg", "-y", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), wav])
        a = _read_wav(wav)
        # trim trailing silence (keep a hair), leading silence is part of the boundary offsets
        nz = np.where(np.abs(a) > 0.01)[0]
        end = min(len(a), (nz[-1] + int(0.06 * SR)) if len(nz) else len(a))
        a = a[:end]
        toks = line.split()
        if bounds is None:
            bounds = _estimate(toks, a)
        use_toks = len(toks) == len(bounds)
        for j, (off, dur, txt) in enumerate(bounds):
            words.append({"w": toks[j] if use_toks else txt, "line": i,
                          "s": round(t + off, 3), "e": round(t + off + dur, 3)})
        chunks.append(a)
        t += len(a) / SR
        gap = np.zeros(int(LINE_GAP * SR), dtype=np.float32)
        chunks.append(gap)
        t += LINE_GAP
    voice = np.concatenate(chunks)
    path = os.path.join(run_dir, "voice.wav")
    _write_wav(path, voice)
    return path, words


# ----------------------------------------------------------------------------- music
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def _hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def _env(n, decay):
    x = np.arange(n) / SR
    return np.minimum(1, x / 0.004) * np.exp(-x * decay)


def music_bed(seconds, seed):
    """A tense original bed: a low drone, a heartbeat pulse and a ticking clock that speeds up toward the end."""
    rng = np.random.default_rng(seed)
    bpm = float(rng.choice([72, 78, 84, 90]))
    root = 36 + int(rng.choice([0, 1, 3, 5, -2]))
    n = int(seconds * SR) + SR
    out = np.zeros(n, dtype=np.float32)
    x = np.arange(n) / SR

    def add(sig, at, g=1.0):
        s0 = int(at * SR)
        if s0 >= n:
            return
        e = min(n, s0 + len(sig))
        out[s0:e] += sig[: e - s0] * g

    # drone: root + fifth + a slowly beating minor third, swelling over the video
    swell = 0.55 + 0.45 * np.clip(x / max(1.0, seconds), 0, 1)
    drone = (np.sin(2 * np.pi * _hz(root) * x) + 0.6 * np.sin(2 * np.pi * _hz(root + 7) * x * 1.002)
             + 0.25 * np.sin(2 * np.pi * _hz(root + 15) * x) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.21 * x)))
    out += (drone * swell * 0.22).astype(np.float32)

    def thump(f0, dur=0.22):
        k = int(dur * SR)
        t = np.arange(k) / SR
        f = f0 * (1 + 1.5 * np.exp(-t * 35))
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(k, 16)).astype(np.float32)

    def tick(f0):
        k = int(0.03 * SR)
        nz = np.diff(rng.standard_normal(k), prepend=0).astype(np.float32)
        t = np.arange(k) / SR
        return (nz * 0.25 + np.sin(2 * np.pi * f0 * t)) * _env(k, 160).astype(np.float32) * 0.35

    t, beat, i = 0.0, 60.0 / bpm, 0
    while t < seconds:
        prog = t / max(1.0, seconds)
        add(thump(58), t, 0.9)                 # lub
        add(thump(52), t + beat * 0.28, 0.6)  # dub
        add(tick(2400 if i % 2 else 1800), t + beat * 0.5)
        if prog > 0.6:
            add(tick(3000), t + beat * 0.75, 0.7)
        t += beat * (1 - 0.18 * prog)  # the pulse quickens
        i += 1
    out = out[: int(seconds * SR)]
    return out / max(1e-6, np.abs(out).max()) * 0.8


# ----------------------------------------------------------------------------- sfx
def _sfx(kind, rng):
    def tt(d):
        return np.arange(int(d * SR)) / SR
    if kind == "pop":
        x = tt(0.16); f = 900 * np.exp(-x * 9) + 380
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(x), 20) * 0.8
    if kind == "whoosh":
        x = tt(0.22); nz = rng.standard_normal(len(x))
        k = np.exp(-((x - 0.11) / 0.06) ** 2)
        sm = np.convolve(nz, np.ones(12) / 12, mode="same")
        return sm * k * 0.5
    if kind == "thump":
        x = tt(0.45); f = 70 * (1 + 2 * np.exp(-x * 30))
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(x), 7) * 1.1
    if kind == "impact":
        x = tt(0.6); nz = rng.standard_normal(len(x)) * _env(len(x), 12) * 0.5
        f = 60 * (1 + 3 * np.exp(-x * 25))
        return nz + np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(x), 5)
    if kind == "ding":
        x = tt(0.7)
        return (np.sin(2 * np.pi * 1320 * x) + 0.4 * np.sin(2 * np.pi * 2650 * x)) * _env(len(x), 5) * 0.5
    if kind == "rumble":
        x = tt(1.2); nz = np.convolve(rng.standard_normal(len(x)), np.ones(200) / 200, mode="same") * 8
        return (nz + 0.6 * np.sin(2 * np.pi * 38 * x)) * np.minimum(1, x / 0.1) * np.exp(-x * 2.2) * 0.9
    if kind == "splash":
        x = tt(0.5); nz = np.diff(rng.standard_normal(len(x)), prepend=0)
        return nz * _env(len(x), 8) * 0.6
    if kind == "boing":
        x = tt(0.5); f = 220 + 160 * np.sin(2 * np.pi * 9 * x) * np.exp(-x * 5)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(len(x), 5) * 0.6
    return np.zeros(1)


def resolve_frames(plan, words, total):
    """Shot start frames, same rule as the renderer (engine/director.ts resolveShots)."""
    def wf(line, w=0):
        ws = [x for x in words if x["line"] == line]
        if not ws:
            return 0
        return round(ws[min(max(0, w), len(ws) - 1)]["s"] * FPS)
    starts = []
    for i, s in enumerate(plan["shots"]):
        a = 0 if i == 0 else max(0, wf(s["line"], s.get("w", 0)) - 2)
        if starts and a <= starts[-1]:
            a = starts[-1] + 6
        starts.append(a)
    return starts, wf


def mix(plan, words, voice_path, seconds, out_path, seed):
    rng = np.random.default_rng(seed)
    voice = _read_wav(voice_path)
    n = int(seconds * SR)
    v = np.zeros(n, dtype=np.float32); v[: min(n, len(voice))] = voice[:n]
    m = music_bed(seconds, seed)
    # duck the music under the voice
    env = np.convolve(np.abs(v), np.ones(int(0.15 * SR)) / int(0.15 * SR), mode="same")
    duck = np.where(env > 0.02, 0.16, 0.30).astype(np.float32)
    duck = np.convolve(duck, np.ones(int(0.08 * SR)) / int(0.08 * SR), mode="same")
    fx = np.zeros(n, dtype=np.float32)

    def put(kind, frame, g=1.0):
        s = int(frame / FPS * SR)
        sig = _sfx(kind, rng).astype(np.float32) * g
        if s >= n:
            return
        e = min(n, s + len(sig)); fx[s:e] += sig[: e - s]

    starts, wf = resolve_frames(plan, words, int(seconds * FPS))
    for i, s in enumerate(plan["shots"]):
        a = starts[i]
        if i > 0:
            put("whoosh", a, 0.35)
        f = s.get("fx", [])
        if "shake" in f: put("thump", a, 0.9)
        if "flash" in f: put("impact", a, 0.9)
        if "lightning" in f: put("impact", a, 1.0); put("impact", a + 22, 0.7)
        if any(k in f for k in ("quake", "fire", "waterrise")): put("rumble", a, 0.9)
        if "underwater" in f: put("splash", a, 0.8)
        if "zoom" in f: put("whoosh", a, 0.7)
        if any((x or {}).get("grow") for x in (s.get("acts") or {}).values()): put("boing", a + 3, 0.7)
        for k in s.get("stickers", []):
            at = max(a, wf(s["line"], k["w"])) if "w" in k else a + 3
            put("pop", at, 0.8)
    out = v * 1.0 + m * duck + fx * 0.55
    out = out / max(1e-6, np.abs(out).max()) * 0.95
    k = min(len(out), int(0.08 * SR))  # tiny fade so the loop point doesn't click
    out[-k:] *= np.linspace(1, 0, k, dtype=np.float32)
    raw = out_path + ".raw.wav"
    _write_wav(raw, out)
    _run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), "-ac", "2", out_path])
    os.remove(raw)
    return out_path


if __name__ == "__main__":  # quick local test: python audio.py plan.json words.json voice.wav out.wav
    import sys
    p = json.load(open(sys.argv[1])); w = json.load(open(sys.argv[2]))
    mix(p, w, sys.argv[3], w[-1]["e"] + 1.0, sys.argv[4], 1)
