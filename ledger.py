"""The posting ledger: topics.json (unused plans), state.json and logs/history.csv, as they are on origin/main.

A plan is claimed BEFORE its video is uploaded: the claim takes it out of the bank, writes it to the history and
pushes that to main. No push, no upload. So a stale checkout, two overlapping runs, a bank edit merged during a
render or a run that dies after the upload can cost a post, but can never post the same plan twice.

Commits are built on a separate index, so the code of a running job is never swapped under it.
"""
import csv
import io
import json
import os
import re
import subprocess
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REMOTE, BRANCH = "origin", "main"
TOPICS, STATE, HISTORY = "topics.json", "state.json", "logs/history.csv"
HEADER = ["date", "topic_id", "privacy"]
PUSH_TRIES = 6


class LedgerError(RuntimeError):
    """The ledger could not be read or saved. Nothing may be uploaded."""


class AlreadyPosted(RuntimeError):
    """The plan was posted (or claimed) before."""


def _git(*args, env=None, check=True):
    r = subprocess.run(["git", *args], cwd=HERE, capture_output=True, text=True, encoding="utf-8",
                       env={**os.environ, **(env or {})})
    if check and r.returncode != 0:
        raise LedgerError(f"git {args[0]} failed: {r.stderr.strip()[-300:]}")
    return r


def _fetch():
    for k in range(4):
        r = _git("fetch", "--quiet", REMOTE, BRANCH, check=False)
        if r.returncode == 0:
            return _git("rev-parse", "FETCH_HEAD").stdout.strip()
        time.sleep(2 ** k)
    raise LedgerError(f"git fetch failed: {r.stderr.strip()[-300:]}")


def _read(commit):
    def show(path):
        return _git("show", f"{commit}:{path}").stdout
    return {"topics": json.loads(show(TOPICS)), "state": json.loads(show(STATE)),
            "history": [r for r in csv.reader(io.StringIO(show(HISTORY))) if r]}


def _write(led):
    """Save the ledger to the working files, so what is on disk always matches main."""
    rows = io.StringIO()
    csv.writer(rows, lineterminator="\n").writerows(led["history"])
    texts = {TOPICS: json.dumps(led["topics"], ensure_ascii=False, indent=1),
             STATE: json.dumps(led["state"], ensure_ascii=False, indent=1), HISTORY: rows.getvalue()}
    for path, text in texts.items():
        full = os.path.join(HERE, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full + ".tmp", "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        os.replace(full + ".tmp", full)


def _commit(parent, message):
    who = {f"GIT_{role}_{k}": v for role in ("AUTHOR", "COMMITTER")
           for k, v in (("NAME", "autopost"), ("EMAIL", "autopost@users.noreply.github.com"))}
    with tempfile.TemporaryDirectory() as tmp:
        env = {**who, "GIT_INDEX_FILE": os.path.join(tmp, "index")}
        _git("read-tree", parent, env=env)
        for path in (TOPICS, STATE, HISTORY):
            blob = _git("hash-object", "-w", path).stdout.strip()
            _git("update-index", "--add", "--cacheinfo", f"100644,{blob},{path}", env=env)
        tree = _git("write-tree", env=env).stdout.strip()
        return _git("commit-tree", tree, "-p", parent, "-m", message, env=env).stdout.strip()


def _change(edit, message):
    """Apply edit(ledger) to the newest main and push it. If main moved meanwhile, start over from the new main."""
    for k in range(PUSH_TRIES):
        parent = _fetch()
        led = _read(parent)
        edit(led)
        _write(led)
        commit = _commit(parent, message + " [skip ci]")
        r = _git("push", "--quiet", REMOTE, f"{commit}:refs/heads/{BRANCH}", check=False)
        # A push can land even though its reply got lost, so ask the remote before trying again.
        if r.returncode == 0 or _git("merge-base", "--is-ancestor", commit, _fetch(), check=False).returncode == 0:
            return led
        time.sleep(2 ** k)
    _write(_read(_fetch()))
    raise LedgerError(f"could not push the ledger: {r.stderr.strip()[-300:]}")


def load():
    led = _read(_fetch())
    _write(led)
    return led


def title_key(title):
    return re.sub(r"[^a-z0-9]+", " ", re.sub(r"#shorts\b", "", title.lower())).strip()


def is_posted(topic, led):
    ids = {r[1] for r in led["history"] if len(r) >= 2} | set(led["state"].get("used", []))
    titles = {title_key(t) for t in led["state"].get("titles", [])}
    return topic["id"] in ids or title_key(topic["title"]) in titles


def claim(topic, privacy, day, advance_cycle):
    """Mark a plan as posted on main. Must succeed before the upload starts."""
    def edit(led):
        if is_posted(topic, led):
            raise AlreadyPosted(topic["id"])
        led["topics"] = [t for t in led["topics"] if t.get("id") != topic["id"]]
        st = led["state"]
        st.setdefault("used", []).append(topic["id"])
        st.setdefault("titles", []).append(topic["title"])
        st["cycle_i"] = st.get("cycle_i", 0) + (1 if advance_cycle else 0)
        led["history"] = (led["history"] or [HEADER]) + [[day, topic["id"], privacy]]
    return _change(edit, f"claim: {topic['id']}")


def release(topic, privacy, day, advance_cycle):
    """Undo a claim. Only for an upload that certainly did not happen."""
    def edit(led):
        row = [day, topic["id"], privacy]
        if row not in led["history"]:
            return
        led["history"].remove(row)
        st = led["state"]
        st["used"].remove(topic["id"])
        st["titles"].remove(topic["title"])
        st["cycle_i"] -= 1 if advance_cycle else 0
        if not any(t.get("id") == topic["id"] for t in led["topics"]):
            led["topics"].insert(0, topic)
    return _change(edit, f"release: {topic['id']}")
