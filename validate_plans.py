#!/usr/bin/env python3
"""Check topics.json plans against the names the renderer knows (sets, spots, cast, cams, poses, props, fx).

Usage: python validate_plans.py [topics.json]   -> prints problems, exits 1 if any.
The name lists are read from scene/src/engine/*.ts so they stay in sync with the renderer.
"""
import csv
import json
import os
import re
import sys

import ledger

HERE = os.path.dirname(os.path.abspath(__file__))
ENG = os.path.join(HERE, "scene", "src", "engine")


def src(name):
    return open(os.path.join(ENG, name), encoding="utf-8").read()


def union(text, type_name):
    m = re.search(rf"export type {type_name} = ([^;]+);", text, re.S)
    return set(re.findall(r'"([a-z_]+)"', m.group(1))) if m else set()


world, chars, plan_ts, props_ts = src("world.ts"), src("chars.ts"), src("plan.ts"), src("props.ts")
SPOTS = {}
for name in re.findall(r"\n  (\w+)\(g: THREE.Group\) \{", world):
    body = world.split(f"\n  {name}(g: THREE.Group) {{", 1)[1].split("\n  }\n", 1)[0]
    m = re.search(r"spots: \{([^}]*)\}", body)
    if m:
        SPOTS[name] = set(re.findall(r"(\w+): \[", m.group(1)))
CAST = set(re.findall(r"^  (\w+): \{ skin", world.split("export const CAST_LOOKS", 1)[1].split("};", 1)[0], re.M))
POSES, EXPRS = union(chars, "Pose"), union(chars, "Expr") | {"scared"}  # director maps expr "scared" to shocked
CAMS, FX = union(plan_ts, "CamType"), union(plan_ts, "Fx")
PROPS = set(re.findall(r"^  (\w+): \(g\)", props_ts, re.M))
MOODS = set(re.findall(r'"(\w+)"', re.search(r"mood\?: ([^;]+);", plan_ts).group(1)))


def check(p):
    errs = []
    pid = p.get("id", "?")
    for k in ("id", "title", "lines", "shots"):
        if not p.get(k):
            errs.append(f"missing {k}")
    if errs:
        return [f"{pid}: {e}" for e in errs]
    if "#shorts" in p["title"].lower() or "roblox" in json.dumps(p).lower():
        errs.append("title has #shorts or the plan says Roblox")
    words = sum(len(l.split()) for l in p["lines"])
    if not 80 <= words <= 125:
        errs.append(f"{words} words (aim 90-110)")
    cur, last = None, (-1, -1)
    for i, s in enumerate(p["shots"]):
        cur = s.get("set", cur)
        where = f"shot {i}"
        if cur not in SPOTS:
            errs.append(f"{where}: unknown set {cur}")
            continue
        if not 0 <= s.get("line", -1) < len(p["lines"]):
            errs.append(f"{where}: bad line {s.get('line')}")
        pos = (s.get("line", 0), s.get("w", 0))
        if pos < last:
            errs.append(f"{where}: shots out of order")
        last = pos
        if s.get("cam") and s["cam"] not in CAMS:
            errs.append(f"{where}: unknown cam {s['cam']}")
        for f in s.get("fx", []):
            if f not in FX:
                errs.append(f"{where}: unknown fx {f}")
        for who in [s.get("on"), s.get("with")] + list((s.get("acts") or {}).keys()):
            if who and who != "crowd" and who not in CAST:
                errs.append(f"{where}: unknown cast {who}")
        for who, a in (s.get("acts") or {}).items():
            at = a.get("at")
            if isinstance(at, str) and at not in SPOTS[cur]:
                errs.append(f"{where}: {who} at unknown spot {at} in {cur}")
            if a.get("pose") and a["pose"] not in POSES:
                errs.append(f"{where}: unknown pose {a['pose']}")
            if a.get("expr") and a["expr"] not in EXPRS:
                errs.append(f"{where}: unknown expr {a['expr']}")
            pr = a.get("prop")
            if pr and not pr.startswith("sign:") and pr not in PROPS:
                errs.append(f"{where}: unknown held prop {pr}")
        for pr in s.get("props", []):
            if pr.get("name") not in PROPS:
                errs.append(f"{where}: unknown set prop {pr.get('name')}")
            for k in ("at", "to"):
                if isinstance(pr.get(k), str) and pr[k] not in SPOTS[cur]:
                    errs.append(f"{where}: prop {k} unknown spot {pr[k]} in {cur}")
        mood = (s.get("crowd") or {}).get("mood")
        if mood and mood not in MOODS:
            errs.append(f"{where}: unknown crowd mood {mood}")
    return [f"{pid}: {e}" for e in errs]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "topics.json")
    plans = [t for t in json.load(open(path, encoding="utf-8")) if isinstance(t, dict) and "shots" in t]
    errs = [e for p in plans for e in check(p)]
    ids = [p.get("id") for p in plans]
    errs += [f"duplicate id {i}" for i in set(ids) if ids.count(i) > 1]
    titles = [ledger.title_key(p.get("title", "")) for p in plans]
    errs += [f"duplicate title: {t}" for t in set(titles) if titles.count(t) > 1]
    led = {"state": json.load(open(os.path.join(HERE, ledger.STATE), encoding="utf-8")),
           "history": list(csv.reader(open(os.path.join(HERE, ledger.HISTORY), encoding="utf-8", newline="")))}
    errs += [f"{p['id']}: this id or title was already posted, so it would never be picked"
             for p in plans if p.get("id") and p.get("title") and ledger.is_posted(p, led)]
    print("\n".join(errs) if errs else f"OK: {len(plans)} plans")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
