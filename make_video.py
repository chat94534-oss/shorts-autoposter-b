#!/usr/bin/env python3
"""Final Seconds Shorts: survival plan -> narration -> blocky 3D render -> scheduled upload.

Each topic in topics.json is a full plan (lines + shots, see STORY_GUIDE.md and scene/src/engine/plan.ts). The
renderer is three.js inside Remotion with software GL (no GPU), so it runs on a stock GitHub Actions runner.

Usage:
  python make_video.py --fill-day            # build and schedule every remaining slot today
  python make_video.py --no-upload --id X    # build one video locally and keep it in out/
  python make_video.py --no-upload --plan p.json --words w.json   # skip TTS (local test)
"""
import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
from zoneinfo import ZoneInfo

import audio
import ledger

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass

HERE = os.path.dirname(os.path.abspath(__file__))
SCENE = os.path.join(HERE, "scene")
TOPICS_FILE = os.path.join(HERE, "topics.json")
STATE_FILE = os.path.join(HERE, "state.json")
LOGS_DIR = os.path.join(HERE, "logs")
OUT_DIR = os.path.join(HERE, "out")
TOKEN_EXPIRED_FLAG = os.path.join(LOGS_DIR, "TOKEN_EXPIRED.txt")
TZ = ZoneInfo("America/New_York")
# A render takes 15-30 min on the runner. Never publish outside 10:30 AM - 9:30 PM ET.
PUBLISH_SLOTS = [(11, 30), (14, 0), (16, 30), (19, 0), (21, 0)]  # ET, 5 a day
WINDOW = ((10, 30), (21, 30))
CYCLE = ["scenario", "choice", "scenario", "myth"]
FPS = 30
REDACT = os.environ.get("REDACT_LOGS", "") == "1"
DEFAULT_TAGS = ["would you survive", "survival", "survival tips", "animation", "what would you do"]
# No end card: the video stops shortly after the last word so it loops. Keep TAIL in sync with nothing else:
# the composition length is computed here.
TAIL = 0.45
TARGET_SECONDS = (28, 36)


class UploadUncertain(RuntimeError):
    """The upload broke off and the video may be on the channel, so its plan must not be used again."""


def safe(text):
    return "[redacted]" if REDACT else text


def log(msg):
    print(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)


def load_json(path, default):
    if not os.path.exists(path):
        return default
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save_json(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def is_plan(t):
    return isinstance(t, dict) and isinstance(t.get("lines"), list) and isinstance(t.get("shots"), list)


def pick_topic(led):
    """Next plan in the format rotation that was never posted. A series part waits while a lower part is still
    in the bank."""
    state = led["state"]
    plans = [t for t in led["topics"] if is_plan(t) and not ledger.is_posted(t, led)]
    held = set()
    for t in plans:
        if t.get("series") and any(o.get("series") == t["series"] and o.get("part", 1) < t.get("part", 1) for o in plans):
            held.add(t["id"])
    ok = [t for t in plans if t["id"] not in held]
    want = CYCLE[state.get("cycle_i", 0) % len(CYCLE)]
    for t in ok:
        if t.get("format", "scenario") == want:
            return t
    return ok[0] if ok else None


def clean_title(title):
    """Titles go up without #shorts (YouTube files vertical videos under Shorts on its own)."""
    t = re.sub(r"\s*#shorts\b", "", title, flags=re.I)
    return re.sub(r"\s{2,}", " ", t).strip()


def render(plan, words, mix_rel, out_path):
    total = int((words[-1]["e"] + TAIL) * FPS) + 1
    props_path = os.path.join(SCENE, "public", "run", "props.json")
    save_json(props_path, {"plan": plan, "words": words, "total": total, "audio": mix_rel})
    cmd = ["npx", "remotion", "render", "src/index.ts", "Survive", out_path, f"--props={props_path}",
           "--gl=swangle", f"--concurrency={os.environ.get('RENDER_CONCURRENCY', os.cpu_count() or 4)}",
           "--crf=20", f"--x264-preset={os.environ.get('X264_PRESET', 'medium')}", "--timeout=240000", "--log=error"]
    if os.environ.get("CHROME_BIN"):
        cmd.append(f"--browser-executable={os.environ['CHROME_BIN']}")
    log(f"Rendering {total} frames ({total / FPS:.1f}s)...")
    t0 = dt.datetime.now()
    subprocess.run(cmd, cwd=SCENE, check=True)
    log(f"  render took {(dt.datetime.now() - t0).seconds}s")
    return total


def build(plan, words=None):
    run_dir = os.path.join(SCENE, "public", "run")
    shutil.rmtree(run_dir, ignore_errors=True)
    os.makedirs(run_dir, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    if words is None:
        log("Narration (edge-tts)...")
        voice, words = audio.narrate(plan["lines"], run_dir)
    else:
        voice = os.path.join(run_dir, "voice.wav")
        n = int((words[-1]["e"] + 0.2) * audio.SR)
        audio._write_wav(voice, __import__("numpy").zeros(n, dtype="float32"))
    seconds = words[-1]["e"] + TAIL + 0.05
    log(f"  {len(words)} words, {seconds:.1f}s")
    lo, hi = TARGET_SECONDS
    if seconds < lo or seconds > hi:
        log(f"  NOTE: {seconds:.1f}s is outside the {lo}-{hi}s target (see STORY_GUIDE.md)")
    seed = sum(map(ord, plan["id"]))
    audio.mix(plan, words, voice, seconds, os.path.join(run_dir, "mix.wav"), seed)
    out = os.path.join(OUT_DIR, f"{plan['id']}.mp4")
    render(plan, words, "run/mix.wav", out)
    save_json(os.path.join(OUT_DIR, f"{plan['id']}.words.json"), words)
    return out


def upload(video, plan, publish_at=None, privacy="public"):
    desc = (plan.get("description") or plan["lines"][0]).strip()
    desc = re.sub(r"\s*#shorts\b", "", desc, flags=re.I) + "\n\nWould you survive? A new survival scenario every day.\n#survival #wouldyousurvive"
    tags = list(dict.fromkeys((plan.get("tags") or []) + DEFAULT_TAGS))
    cmd = [sys.executable, "youtube_upload.py", video, "--title", clean_title(plan["title"]), "--description", desc,
           "--tags", ",".join(tags), "--privacy", privacy]
    if publish_at:
        cmd += ["--publish-at", publish_at]
    r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
    out = (r.stdout or "") + (r.stderr or "")
    if r.returncode != 0:
        low = out.lower()
        if "uploadlimitexceeded" in low or "exceeded the number of videos" in low:
            raise RuntimeError("DAILY UPLOAD LIMIT reached; the plan stays queued and a later run retries.")
        if any(k in low for k in ("invalid_grant", "refresherror", "token has been expired", "re-run: python youtube_authorize")):
            os.makedirs(LOGS_DIR, exist_ok=True)
            with open(TOKEN_EXPIRED_FLAG, "w", encoding="utf-8") as f:
                f.write(dt.datetime.now().isoformat() + "\nYouTube token expired. Run youtube_authorize.py and update the TOKEN_JSON secret.\n")
            raise RuntimeError("TOKEN EXPIRED: run youtube_authorize.py")
        if r.returncode != 1:  # youtube_upload.py exits 1 only when the video is certainly not on YouTube
            raise UploadUncertain(safe(out[-500:]))
        raise RuntimeError(f"upload failed: {safe(out[-500:])}")
    if os.path.exists(TOKEN_EXPIRED_FLAG):
        os.remove(TOKEN_EXPIRED_FLAG)


def slots_filled_today(led):
    today = dt.datetime.now(TZ).date().isoformat()
    return sum(1 for r in led["history"] if len(r) >= 3 and r[0] == today and r[2] in ("public", "scheduled"))


def _at(hm):
    now = dt.datetime.now(TZ)
    return now.replace(hour=hm[0], minute=hm[1], second=0, microsecond=0)


def in_window(spare_minutes=0):
    """Is posting allowed now? Pass spare_minutes=30 before a render, which takes that long."""
    now = dt.datetime.now(TZ)
    return _at(WINDOW[0]) <= now <= _at(WINDOW[1]) - dt.timedelta(minutes=spare_minutes)


def slot_publish_time(idx):
    when = _at(PUBLISH_SLOTS[idx])
    if when <= dt.datetime.now(TZ) + dt.timedelta(minutes=30):  # leave time for the render
        return None
    return when.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def still_ahead(publish_at):
    when = dt.datetime.strptime(publish_at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    return when > dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=2)


def produce_one(args, publish_at):
    if args.no_upload:
        led = {"topics": load_json(TOPICS_FILE, []), "state": load_json(STATE_FILE, {}), "history": []}
    else:
        led = ledger.load()  # always the newest main, never the files this job was checked out with
    topic = next((t for t in led["topics"] if t.get("id") == args.id), None) if args.id else pick_topic(led)
    if not topic:
        os.makedirs(LOGS_DIR, exist_ok=True)
        open(os.path.join(LOGS_DIR, "BANK_EMPTY.txt"), "w").write(dt.datetime.now().isoformat())
        raise SystemExit("Topic bank has no unused 3D plans.")
    if not args.no_upload and ledger.is_posted(topic, led):
        raise SystemExit(f"{topic['id']} was already posted.")
    log(f"Topic: {topic['id']} ({topic.get('format', 'scenario')}) {safe(topic.get('title', ''))}")
    video = build(topic)
    if args.no_upload:
        log(f"--no-upload: kept {video}")
        return
    if publish_at and not still_ahead(publish_at):
        log("The slot passed during the render; posting now instead.")
        publish_at = None
    if not publish_at and not in_window():
        log("The posting window closed during the render; nothing was posted and the plan stays in the bank.")
        os.remove(video)
        return
    privacy = "scheduled" if publish_at else args.privacy
    day = dt.datetime.now(TZ).date().isoformat()
    advance = topic.get("format", "scenario") == CYCLE[led["state"].get("cycle_i", 0) % len(CYCLE)]
    led = ledger.claim(topic, privacy, day, advance)
    log(f"Uploading, scheduled for {publish_at}..." if publish_at else "Uploading...")
    try:
        upload(video, topic, publish_at=publish_at, privacy=args.privacy)
    except UploadUncertain:
        log(f"The upload of {topic['id']} broke off, so it may or may not be on the channel. It will not be used "
            "again; check YouTube Studio.")
        raise
    except Exception:
        ledger.release(topic, privacy, day, advance)
        raise
    os.remove(video)
    log(f"Uploaded. {sum(1 for t in led['topics'] if is_plan(t))} plans left in the bank.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--privacy", default="public", choices=["public", "unlisted", "private"])
    ap.add_argument("--no-upload", action="store_true")
    ap.add_argument("--id")
    ap.add_argument("--plan", help="render a plan file directly (local test)")
    ap.add_argument("--words", help="use these word timings instead of TTS (local test)")
    ap.add_argument("--fill-day", action="store_true")
    ap.add_argument("--count", type=int, default=1, help="without --fill-day: post this many now")
    args = ap.parse_args()
    if args.plan:
        plan = load_json(args.plan, None)
        if isinstance(plan, list):
            plan = next(p for p in plan if not args.id or p["id"] == args.id)
        words = load_json(args.words, None) if args.words else None
        log(f"Built {build(plan, words)}")
        return
    if args.no_upload:
        produce_one(args, None)
        return
    if not args.fill_day:
        if not in_window(30):
            raise SystemExit("Refusing to post now: outside the 10:30 AM - 9:30 PM ET posting window.")
        for _ in range(max(1, args.count)):
            produce_one(args, None)
        return
    total = len(PUBLISH_SLOTS)
    done = slots_filled_today(ledger.load())
    if done >= total:
        log("All slots for today are already filled.")
        return
    for idx in range(done, total):
        publish_at = slot_publish_time(idx)
        if publish_at is None and not in_window(30):
            log(f"slot {idx + 1} has passed and it is outside the posting window; skipping it.")
            continue
        try:
            produce_one(args, publish_at)
        except SystemExit:
            raise
        except Exception as e:  # noqa: BLE001
            log(f"slot {idx + 1} failed ({safe(str(e))}); a later run will retry.")
            sys.exit(1)


if __name__ == "__main__":
    main()
