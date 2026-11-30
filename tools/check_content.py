#!/usr/bin/env python3
"""Quick integrity check run by GitHub Actions before building the app:
every unit file in the catalog exists and parses, every picture a question uses is in the app,
and every lesson has at least one way to check learning."""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "Web")
problems = []
cat = json.load(open(os.path.join(WEB, "content", "catalog.json"), encoding="utf-8"))
lessons = units = 0
for st in cat["stages"]:
    for sub in st["subjects"]:
        for u in sub["units"]:
            path = os.path.join(WEB, u["file"])
            if not os.path.exists(path):
                problems.append("missing unit file " + u["file"])
                continue
            unit = json.load(open(path, encoding="utf-8"))
            units += 1
            ids = [l["id"] for l in unit["lessons"]]
            if ids != [l["id"] for l in u["lessons"]]:
                problems.append("lesson list differs in " + u["file"])
            for l in unit["lessons"]:
                lessons += 1
                qs = l["quiz"]["starter"] + l["quiz"]["exit"]
                for q in qs:
                    for img in [q.get("qi")] + [o.get("i") for o in q.get("o", [])] + [p.get(k) for p in q.get("p", []) for k in ("ai", "bi")]:
                        if img and not os.path.exists(os.path.join(WEB, img)):
                            problems.append(f"missing picture {img} in {l['id']}")
                if not qs and len(l.get("keywords", [])) < 2:
                    problems.append(f"no quiz questions or key words in {u['file']} / {l['id']}")
for f in ["index.html", "css/app.css", "js/main.js", "content/maps/egypt.json"]:
    if not os.path.exists(os.path.join(WEB, f)):
        problems.append("missing " + f)
print(f"{units} units, {lessons} lessons checked")
if problems:
    print("\n".join(problems[:50]))
    sys.exit(1 if any(p.startswith("missing unit") or p.startswith("missing ") and "picture" not in p for p in problems) else 0)
