#!/usr/bin/env python3
"""Makes a Kids Learn content pack (one .json file) that adds a new stage to the app
without reinstalling it — e.g. Year 2 from Oak, or KG1/KG2/KG3 later.

    python3 tools/make_pack.py oak_year2_data.json --stage y2 --title "Year 2" --ages "Ages 6–7"

Then copy the .json to the iPad (Files, AirDrop…) and add it in Parent Zone › Content packs.
Quiz pictures are stored inside the pack, so the file works on its own.

To add a stage permanently instead, build it into the app: extend STAGE/SUBJECTS in build_content.py.
"""
import argparse
import base64
import io
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import build_content as bc  # noqa: E402

_cache = {}


def inline_image(url):
    """Small JPEG as a data URL (kept inside the pack)."""
    if not url:
        return None
    if url in _cache:
        return _cache[url]
    data_url = bc.IMAGES.get(url) or bc.IMAGES.get(url.replace("https://", "http://"))
    if not data_url:
        return None
    im = Image.open(io.BytesIO(base64.b64decode(data_url.split(",", 1)[1]))).convert("RGB")
    im.thumbnail((400, 400))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=68, optimize=True)
    _cache[url] = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    return _cache[url]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data", help="oak_yearN_data.json from tools/oak_extract.js")
    ap.add_argument("--stage", required=True, help="short id, e.g. y2 or kg1")
    ap.add_argument("--title", required=True, help='e.g. "Year 2"')
    ap.add_argument("--ages", default="")
    ap.add_argument("--emoji", default="🎒")
    ap.add_argument("--subjects", default="", help="comma list; default = every subject in the data")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    with open(args.data, encoding="utf-8") as f:
        data = json.load(f)
    bc.IMAGES = data.get("images") or {}
    bc.image_path = inline_image
    bc.STAGE = {"id": args.stage, "title": args.title}
    wanted = [s for s in args.subjects.split(",") if s] or list(data["units"].keys())

    stage = {"id": args.stage, "title": args.title, "ages": args.ages, "emoji": args.emoji, "subjects": []}
    known = {s[0]: s for s in bc.SUBJECTS}
    lessons = 0
    for sub_id in wanted:
        if sub_id not in data["units"]:
            print("skip (not in data):", sub_id)
            continue
        _, title, emoji, color, _ = known.get(sub_id, (sub_id, sub_id.replace("-", " ").title(), "📘", "#118AB2", "oak"))
        units = bc.build_oak_subject(sub_id, emoji, data)
        for u in units:
            u["stage"] = args.stage
            lessons += len(u["lessons"])
        stage["subjects"].append({"id": sub_id, "title": title, "emoji": emoji, "color": color, "source": "Oak National Academy",
                                  "units": [{"id": u["id"], "title": u["title"], "order": u["order"], "emoji": u["emoji"],
                                             "lessons": [{"id": l["id"], "title": l["title"], "emoji": l["emoji"], "video": l["video"]["oak"]} for l in u["lessons"]],
                                             "data": u} for u in units]})
    pack = {"format": "kidslearn-pack", "version": 1, "name": args.title, "built": data.get("extracted"),
            "credit": "Lesson content © Oak National Academy, Open Government Licence v3.0", "stages": [stage]}
    out = args.out or f"KidsLearn-{args.stage}.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{out}: {len(stage['subjects'])} subjects, {lessons} lessons, {os.path.getsize(out) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
