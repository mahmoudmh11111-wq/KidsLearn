#!/usr/bin/env python3
"""Builds the app's lesson content (Web/content + Web/img/q) from Oak National Academy data.

Usage:
    python3 tools/build_content.py path/to/oak_year1_data.json

The data file is made by tools/oak_extract.js (run in a browser tab on thenational.academy).
Geography and History are replaced by the Egypt units written in tools/egypt.py.
Content: Oak National Academy (thenational.academy), Open Government Licence v3.0.
"""
import base64
import hashlib
import io
import json
import os
import re
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from lexicon import EMOJI, MOVES, ORDERS, PAIRS, SORTS, emoji_for  # noqa: E402
import egypt  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "Web")
OUT = os.path.join(WEB, "content")
IMG_DIR = os.path.join(WEB, "img", "q")

STAGE = {"id": "y1", "title": "Year 1", "short": "Y1", "ages": "Ages 5–6 (with easier modes for 3 and 4)", "emoji": "🎒",
         "source": "Oak National Academy, Year 1 (KS1)"}

# id, title, emoji, colour, where the content comes from
SUBJECTS = [
    ("english", "English", "📚", "#EF476F", "oak"),
    ("maths", "Maths", "🔢", "#118AB2", "oak"),
    ("science", "Science", "🔬", "#06B48A", "oak"),
    ("geography", "Geography of Egypt", "🏜️", "#E09F3E", "egypt"),
    ("history", "History of Egypt", "🏺", "#9C6644", "egypt"),
    ("art", "Art & Design", "🎨", "#FF7F11", "oak"),
    ("computing", "Computing", "💻", "#7B61FF", "oak"),
    ("design-technology", "Design & Technology", "🛠️", "#4D908E", "oak"),
    ("music", "Music", "🎵", "#F4B400", "oak"),
    ("physical-education", "PE", "🤸", "#E63946", "oak"),
]

used_images = {}


# ---------------------------------------------------------------------------
# text helpers

def clean(s):
    if not s:
        return ""
    s = str(s).replace(" ", " ").replace("​", "")
    s = re.sub(r"\{\{\s*\}\}|\{\{\s*\}|_{2,}", "___", s)
    s = re.sub(r"\s+", " ", s).strip()
    # "Tick"/"Circle" make sense on paper; on an iPad you tap.
    s = re.sub(r"(^|[.!?:]\s+)(Tick|Circle)\b", lambda m: m.group(1) + "Tap", s)
    s = re.sub(r"\b(tick|circle) (the|all|two|three|one|which)\b", r"tap \2", s)
    return s


KP_PREFIX = re.compile(r"^(understand|know|recognise|appreciate|be aware|learn|see)\s+(that|how)\s+", re.I)
TEACHER_VERB = re.compile(r"^(recite|represent|explain|use|count|identify|compare|describe|say|write|draw|find|solve|make|show|"
                          r"know|understand|practise|learn|demonstrate|discuss|apply|explore|create|perform|develop|sing|play|listen)\b", re.I)


def kidify(s):
    """Key points written for teachers ("Understand that zero is…") read better without the opener."""
    s = KP_PREFIX.sub("", s).strip()
    return s[0].upper() + s[1:] if s else s


def sentence_split(s):
    return [x.strip() for x in re.split(r"(?<=[.!?])\s+", s or "") if x.strip()]


def word_count(s):
    return len((s or "").split())


# ---------------------------------------------------------------------------
# images

def image_path(url):
    """Saves an Oak quiz picture (data URL captured in the extract) as a small JPEG; returns its web path."""
    if not url:
        return None
    if url in used_images:
        return used_images[url]
    data_url = IMAGES.get(url) or IMAGES.get(url.replace("https://", "http://"))
    if not data_url:
        return None
    name = hashlib.md5(url.encode()).hexdigest()[:12] + ".jpg"
    dest = os.path.join(IMG_DIR, name)
    if not os.path.exists(dest):
        raw = base64.b64decode(data_url.split(",", 1)[1])
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        im.thumbnail((480, 480))
        im.save(dest, "JPEG", quality=72, optimize=True, progressive=True)
    used_images[url] = "img/q/" + name
    return used_images[url]


def parts(arr):
    """Oak text/image parts -> (text, image path)."""
    texts, img = [], None
    for p in arr or []:
        if p.get("type") == "text" and p.get("text"):
            texts.append(clean(p["text"]))
        elif p.get("type") == "image" and img is None:
            io_ = p.get("imageObject") or p.get("image_object") or {}
            img = image_path(io_.get("url") or io_.get("secureUrl") or p.get("url"))
    return " ".join(texts).strip(), img


# ---------------------------------------------------------------------------
# quiz questions

def convert_question(q):
    stem, stem_img = parts(q.get("stem"))
    kind = q.get("type")
    ans = q.get("answers") or {}
    out = {"id": str(q.get("id")), "q": stem}
    if stem_img:
        out["qi"] = stem_img
    if q.get("hint"):
        out["h"] = clean(q["hint"])
    if q.get("feedback"):
        out["f"] = clean(q["feedback"])

    if kind == "multiple-choice":
        opts = []
        for a in ans.get("multiple-choice") or []:
            t, i = parts(a.get("answer"))
            if not t and not i:
                continue
            o = {"t": t}
            if i:
                o["i"] = i
            elif word_count(t) <= 3:
                e = emoji_for(t)
                if e:
                    o["e"] = e
            if a.get("answerIsCorrect"):
                o["c"] = 1
            opts.append(o)
        if len(opts) < 2 or not any(o.get("c") for o in opts):
            return None
        out.update(k="mc", o=opts)
    elif kind == "short-answer":
        accepted = []
        for a in ans.get("short-answer") or []:
            t, _ = parts(a.get("answer"))
            if t and t not in accepted:
                accepted.append(t)
        if not accepted:
            return None
        out.update(k="short", a=accepted)
    elif kind == "match":
        pairs = []
        for m in ans.get("match") or []:
            left, li = parts(m.get("matchOption"))
            right, ri = parts(m.get("correctChoice"))
            if not (left or li) or not (right or ri):
                continue
            p = {"a": left, "b": right}
            if li:
                p["ai"] = li
            if ri:
                p["bi"] = ri
            pairs.append(p)
        if len(pairs) < 2:
            return None
        out.update(k="match", p=pairs)
    elif kind == "order":
        items = sorted(ans.get("order") or [], key=lambda x: x.get("correctOrder") or 0)
        steps = [parts(x.get("answer"))[0] for x in items]
        steps = [s for s in steps if s]
        if len(steps) < 2:
            return None
        out.update(k="order", s=steps)
    else:
        return None
    if not out["q"] and not stem_img:
        return None
    return out


# ---------------------------------------------------------------------------
# yes/no statements for the "Yes or No?" game

MISC_PREFIX = re.compile(r"^(some\s+)?(pupils|children|learners|they)\s+(may|might|often|can|could|will)\s+"
                         r"(think|believe|assume|say|confuse|suggest)\s+(that\s+)?", re.I)


def true_false(keypoints, misconceptions, keywords):
    out = []
    for kp in keypoints:
        if 3 <= word_count(kp) <= 18 and ":" not in kp[:25] and not TEACHER_VERB.match(kp):
            out.append({"s": kp, "a": 1})
    for m in misconceptions:
        first = sentence_split(m.get("wrong", ""))[:1]
        if not first:
            continue
        s = MISC_PREFIX.sub("", first[0]).strip()
        if s and s[0].islower():
            s = s[0].upper() + s[1:]
        if 3 <= word_count(s) <= 16 and not re.search(r"\b(pupils|children|learners)\b", s, re.I):
            out.append({"s": s if s.endswith((".", "!", "?")) else s + ".", "a": 0})
    good = [k for k in keywords if 2 <= word_count(k["m"]) <= 20]
    for i, k in enumerate(good):
        out.append({"w": k["w"], "m": k["m"], "e": k.get("e"), "a": 1})
        if len(good) > 1:
            other = good[(i + 1) % len(good)]
            if other["m"] != k["m"]:
                out.append({"w": k["w"], "m": other["m"], "e": k.get("e"), "a": 0})
    return out


# ---------------------------------------------------------------------------
# games for each lesson

def g_sort(name):
    s = SORTS[name]
    return {"type": "sort", "title": s["title"], "icon": "🧺", "bins": s["bins"], "items": s["items"]}


def g_pairs(name):
    p = PAIRS[name]
    return {"type": "match", "title": p["title"], "icon": "🔗", "pairs": [{"a": a, "b": b, "e": e} for a, b, e in p["pairs"]]}


def g_order(name):
    title, steps = ORDERS[name]
    return {"type": "order", "title": title, "icon": "🔢", "items": steps}


def g_maths(mode, title=None, **kw):
    names = {"count": "Count them!", "sequence": "Missing numbers", "compare": "Which has more?", "comparenum": "Bigger or smaller?",
             "onemore": "One more, one less", "bonds": "Part and whole", "add": "Adding", "sub": "Taking away", "tens": "Counting in tens",
             "teens": "Ten and some more", "skip": "Skip counting", "oddeven": "Odd or even?", "double": "Doubles and halves",
             "shapes2d": "Find the shape", "shapes3d": "3D shapes", "pattern": "What comes next?", "coins": "Counting coins",
             "ordinal": "1st, 2nd, 3rd", "length": "Long and short", "weight": "Heavy and light", "capacity": "Full and empty",
             "position": "Where is it?", "turns": "Turns", "clock": "What time is it?", "subitise": "Quick look!", "zero": "Nothing at all!"}
    icons = {"count": "🍎", "sequence": "🔢", "compare": "⚖️", "comparenum": "🐊", "onemore": "➕", "bonds": "🧩", "add": "➕", "sub": "➖",
             "tens": "🔟", "teens": "🔟", "skip": "🐸", "oddeven": "🧦", "double": "✌️", "shapes2d": "🔷", "shapes3d": "🧊",
             "pattern": "🔁", "coins": "🪙", "ordinal": "🏁", "length": "📏", "weight": "🏋️", "capacity": "🫙", "position": "📍",
             "turns": "🔄", "clock": "🕰️", "subitise": "🎲", "zero": "0️⃣"}
    g = {"type": "maths", "mode": mode, "title": title or names.get(mode, "Maths game"), "icon": icons.get(mode, "🔢")}
    g.update(kw)
    return g


def g_trace(chars, title=None):
    return {"type": "trace", "chars": chars, "title": title or "Trace the letters", "icon": "✍️"}


def g_paint(prompt, title="Paint it!"):
    return {"type": "paint", "prompt": prompt, "title": title, "icon": "🖌️"}


def g_music(mode):
    names = {"pulse": ("Tap the beat", "🥁"), "echo": ("Copy my rhythm", "🔁"), "pitch": ("High or low?", "🎼"),
             "tempo": ("Fast or slow?", "🐇"), "dynamics": ("Loud or quiet?", "📢"), "compose": ("Make a rhythm", "🎹")}
    t, i = names[mode]
    return {"type": "music", "mode": mode, "title": t, "icon": i}


def g_move(name, title="Move your body!"):
    return {"type": "move", "moves": [{"e": e, "t": t, "d": d, "s": s} for (e, t, d, s) in MOVES[name]], "title": title, "icon": "🤸"}


def maths_range(unit):
    u = unit.lower()
    if "0-to-5" in u:
        return 5
    if "11-to-19" in u:
        return 19
    if "20-to-100" in u or "tens-decade" in u:
        return 100
    if "to-and-from-20" in u or "0-to-20" in u:
        return 20
    return 10


def maths_games(unit, title):
    t = title.lower()
    mx = maths_range(unit)
    g = []

    def add(*items):
        for it in items:
            if len(g) < 2 and all(x["mode"] != it["mode"] for x in g if x.get("type") == "maths"):
                g.append(it)

    if "zero" in t: add(g_maths("zero", max=5), g_maths("count", max=10))
    if "subitis" in t: add(g_maths("subitise", max=6))
    if "ordinal" in t: add(g_maths("ordinal"))
    if re.search(r"chronolog|sequence (events|everyday)|school day", t): g.append(g_order("school-day"))
    if "days of the week" in t: g.append(g_order("days"))
    if "months" in t: g.append(g_order("months"))
    if re.search(r"clock|time to the|hour", t): add(g_maths("clock", half="half" in t or "half" in unit))
    if re.search(r"turn", t): add(g_maths("turns"))
    if re.search(r"direction|positional", t): add(g_maths("position"))
    if re.search(r"\bp\b|pence|coin|amounts|afford", t): add(g_maths("coins", max=20 if "20" in t else 10))
    if re.search(r"twos|fives|tens|in 2s|in 5s|in 10s|groups of (two|five|ten)|multiples", t) and "decade" not in t:
        step = 2 if re.search(r"two|2s", t) else 5 if re.search(r"five|5s", t) else 10
        add(g_maths("skip", step=step))
    if re.search(r"decade|in 10s to|groups of 10", t): add(g_maths("tens", max=100))
    if re.search(r"11 to 19|10 and a bit|ten and a bit", t): add(g_maths("teens"))
    if re.search(r"odd|even", t): g.append(g_sort("odd-even")); add(g_maths("oddeven", max=mx if mx <= 20 else 20))
    if re.search(r"doubl|halv|near-double", t): add(g_maths("double", max=10))
    if re.search(r"length|height|ruler|centimetre|\bcm\b|measure", t): add(g_maths("length"))
    if re.search(r"weight|mass", t): add(g_maths("weight"))
    if "capacity" in t: add(g_maths("capacity"))
    if re.search(r"3d|cube|cubes", t): add(g_maths("shapes3d"))
    if re.search(r"2d|circle|triangle|rectangle|shape", t): add(g_maths("shapes2d"))
    if re.search(r"pattern|tangram|tetromino|pentomino|radiating", t) and "counting" not in t: add(g_maths("pattern"))
    if re.search(r"one more|one less", t): add(g_maths("onemore", max=min(mx, 20)))
    if re.search(r"compar|more than|fewer|greater|less than|inequality|equality", t):
        add(g_maths("compare", max=min(mx, 10)), g_maths("comparenum", max=min(mx, 20), symbols=bool(re.search(r"symbol|equality", t))))
    if re.search(r"missing number|finding the missing|tens boundary|within a decade|counting patterns", t):
        add(g_maths("sequence", max=mx, start=20 if mx == 100 else 0))
    if re.search(r"part|whole|partition|bar model|pairs of numbers that sum|number pairs|missing part", t):
        add(g_maths("bonds", max=10 if mx >= 10 else 5))
    if re.search(r"subtract|decreas|taking away|difference|inverse|minus", t): add(g_maths("sub", max=min(mx, 20)))
    if re.search(r"add|sum|plus|combine|commutative|equals sign|increas|equation|stories", t): add(g_maths("add", max=min(mx, 20)))
    if re.search(r"count|numeral|number", t): add(g_maths("count", max=min(mx, 20)), g_maths("sequence", max=mx, start=20 if mx == 100 else 0))
    if not g:
        add(g_maths("count", max=min(mx, 20)), g_maths("add", max=min(mx, 10)))
    return g


def english_games(unit, title):
    t = title.lower()
    g = []
    m = re.search(r"formation of (.+)$", title, re.I)
    if unit.startswith("writing-lower-case"):
        if m:
            chars = "".join(re.findall(r"\b([a-z])\b", m.group(1)))
            g.append(g_trace(chars, "Trace: " + ", ".join(chars)))
        elif "x-height" in t: g.append(g_trace("acemnorsuvwxz", "Short letters"))
        elif "descender" in t: g.append(g_trace("gjpqy", "Letters with tails"))
        elif "ascender" in t: g.append(g_trace("bdfhklt", "Tall letters"))
        else: g.append(g_trace("lco", "Lines and curves"))
        return g
    if unit.startswith("capital-letters"):
        if m:
            chars = "".join(re.findall(r"\b([A-Z])\b", m.group(1)))
            g.append(g_trace(chars, "Trace: " + ", ".join(chars)))
        if "days of the week" in t: g.append(g_order("days"))
        if "matching" in t: g.append(g_pairs("upper-lower"))
        return g
    if unit.startswith("numerals"):
        g.append(g_trace("012345" if "0-5" in t else "678910", "Trace the numbers"))
        g.append(g_maths("count", max=5 if "0-5" in t else 10))
        return g
    if unit == "word-class":
        if "common and proper" in t: g.append(g_sort("common-proper"))
        elif "singular" in t: g.append(g_pairs("singular-plural"))
        elif "adjective" in t: g.append(g_sort("adjective-noun"))
        elif "verb" in t and "adverb" not in t: g.append(g_sort("noun-verb"))
        elif "adverb" in t: g.append(g_sort("adverb-adjective"))
        g.append({"type": "sentence", "title": "Build a sentence", "icon": "🧱"})
        return g
    if unit == "simple-sentences":
        if "tense" in t: g.append(g_pairs("past-tense"))
        if "statements" in t: g.append(g_sort("statement-question"))
        if "commands" in t: g.append(g_sort("question-command"))
        g.append({"type": "sentence", "title": "Build a sentence", "icon": "🧱"})
        return g
    if unit == "speaking-and-listening":
        if "retelling" in t: g.append(g_order("story-parts"))
        if "instructions" in t: g.append(g_order("sandwich"))
        if "questions" in t: g.append(g_sort("statement-question"))
        return g
    stories = {"billy-goats": "billy-goats", "porridge": "porridge-pot", "little-pigs": "three-pigs", "beanstalk": "jack-beanstalk"}
    for key, order in stories.items():
        if key in unit:
            if re.search(r"sequenc|retell|reading and responding|story mountain", t) or len(g) == 0:
                g.append(g_order(order))
            if re.search(r"describ|character|imagin|perspective", t):
                g.append(g_paint("Draw a character from the story and say one describing word about them."))
            return g
    if "sandwich" in unit:
        g.append(g_order("sandwich"))
        if "designing" in t: g.append(g_paint("Draw the sandwich you would like to make. What fillings will you choose?"))
        return g
    if "recount" in unit: return [g_order("recount"), g_order("school-day")]
    if "nursery-rhymes" in unit or "zim-zam" in unit:
        g.append(g_pairs("rhymes"))
        if "hickory" in t: g.append(g_maths("clock", half=False))
        if "ducks" in t: g.append(g_maths("onemore", max=5))
        return g
    if "superhero" in unit:
        g.append(g_pairs("jobs-helpers"))
        if re.search(r"describ|yourself|future", t): g.append(g_paint("Draw yourself as a superhero who helps people!"))
        return g
    if "pets" in unit:
        g.append(g_sort("fiction-nonfiction") if re.search(r"fiction|facts|information", t) else g_sort("pets-wild"))
        return g
    if re.search(r"describ|setting|character|postcard|yourself|family member", t):
        g.append(g_paint("Draw it! " + title.split(":")[0] + "."))
    if re.search(r"sequenc|story mountain|retell", t):
        g.append(g_order("story-parts"))
    if not g:
        g.append({"type": "sentence", "title": "Build a sentence", "icon": "🧱"})
    return g


def science_games(unit, title):
    t = title.lower()
    rules = [
        ("familiar", [g_sort("pets-wild"), g_sort("animal-groups")]), ("mammal", [g_sort("mammals"), g_pairs("animal-babies")]),
        ("birds and reptiles", [g_sort("birds-reptiles")]), ("fish and amphibians", [g_sort("fish-amphibians")]),
        ("animal structure", [g_pairs("animal-parts"), g_sort("animal-groups")]), ("what animals eat", [g_sort("diet")]),
        ("weather in autumn", [g_pairs("weather-symbols"), g_sort("weather-clothes")]), ("weather in winter", [g_pairs("weather-symbols"), g_sort("weather-clothes")]),
        ("weather in spring", [g_pairs("weather-symbols"), g_sort("weather-clothes")]), ("weather in summer", [g_pairs("weather-symbols"), g_sort("weather-clothes")]),
        ("autumn", [g_sort("autumn-winter")]), ("winter", [g_sort("autumn-winter"), g_order("seasons-order")]),
        ("spring", [g_sort("spring-summer")]), ("summer", [g_sort("spring-summer"), g_order("seasons-order")]),
        ("humans are animals", [g_sort("mammals"), g_pairs("animal-babies")]), ("outside", [g_sort("body-inside-outside")]),
        ("inside", [g_sort("body-inside-outside")]), ("senses", [g_pairs("body-sense"), g_sort("senses")]),
        ("sight", [g_sort("senses"), g_pairs("body-sense")]), ("taste", [g_sort("senses"), g_pairs("body-sense")]),
        ("around our school", [g_sort("plant-or-not")]), ("structure of a tree", [g_pairs("plant-parts")]),
        ("naming trees", [g_sort("trees")]), ("deciduous", [g_sort("trees")]), ("flowering plant", [g_pairs("plant-parts"), g_order("plant-growth")]),
        ("wildflowers", [g_sort("plant-or-not"), g_order("plant-growth")]), ("everyday objects", [g_sort("materials")]),
        ("recycling", [g_sort("recycle")]), ("3 rs", [g_sort("recycle")]), ("properties", [g_sort("natural-manmade"), g_sort("materials")]),
        ("new materials", [g_sort("materials")]), ("waterproof", [g_sort("waterproof")]), ("transparent", [g_sort("transparent")]),
    ]
    for key, games in rules:
        if key in t:
            return games
    return []


def art_games(unit, title):
    t = title.lower()
    if "secondary" in t or "colour mixing" in t:
        return [{"type": "mix", "title": "Mix the colours", "icon": "🧪"}, g_pairs("colour-mix")]
    if "hot and cold" in t:
        return [g_sort("hot-cold-colours"), g_paint("Paint with hot colours on one side and cold colours on the other.")]
    prompts = {
        "mark": "Make lots of different marks: dots, dashes, zigzags, swirls and wavy lines!", "water": "Paint some water: waves, ripples and reflections.",
        "weav": "Draw a weaving pattern: lines going over and under.", "season": "Paint your favourite season.", "flower": "Draw a flower garden full of shapes and lines.",
        "moon": "Draw the moon, planets and stars in space.", "planet": "Create a colourful planet.", "print": "Make a repeating print pattern.",
        "walking line": "Paint a walking line: let your line go for a walk around the page!", "clay": "Draw a picture you could make out of clay.",
        "music": "Listen to music in your head and paint how it feels.", "sea": "Paint a sea pattern in blues.", "marbling": "Make swirly marbling patterns.",
        "collage": "Make a picture with lots of different shapes and colours.", "textile": "Design a pattern for a piece of cloth.",
    }
    for key, p in prompts.items():
        if key in t:
            return [g_paint(p)]
    return [g_paint("Draw and paint: " + title + ".")]


def computing_games(unit, title):
    t = title.lower()
    if unit == "digital-painting":
        return [g_paint("Use the digital paint tools to make a picture." if "artist" not in t else "Make a picture in the style of an artist: bold shapes and colours.", "Digital painting")]
    if unit == "digital-writing":
        g = [{"type": "typing", "title": "Type the words", "icon": "⌨️"}]
        if re.search(r"keyboard|removing|changes|toolbar", t): g.append(g_pairs("keys"))
        return g
    return [{"type": "bot", "title": "Program the robot", "icon": "🤖"}, g_order("program")]


def dt_games(unit, title):
    t = title.lower()
    if "bridge" in unit:
        g = [g_pairs("bridge-types") if re.search(r"bridges$|exploring|collage", t) else g_order("bridge-make"), g_sort("strong-weak")]
        if re.search(r"ideas|drawing", t): g.append(g_paint("Draw your own bridge design. What will make it strong?"))
        return g
    if "windmill" in unit:
        g = [g_order("windmill-make")]
        if re.search(r"material|sails", t): g.append(g_sort("waterproof") if "material" in t else g_paint("Design some windmill sails."))
        return g
    g = [g_order("puppet-make"), g_sort("natural-manmade")]
    if "sketch" in t: g.append(g_paint("Sketch your hand puppet idea."))
    return g


def music_games(unit, title):
    t = title.lower()
    g = []
    if re.search(r"pulse|beat|steady", t): g.append(g_music("pulse"))
    if re.search(r"echo|call and response|rhythm", t): g.append(g_music("echo"))
    if re.search(r"high and low|pitch|melod", t): g.append(g_music("pitch"))
    if re.search(r"tempo|fast|slow|excitement", t): g.append(g_music("tempo"))
    if re.search(r"dynamic|strong|soft|softly|loud|mood", t): g.append(g_music("dynamics"))
    if re.search(r"compos|reading rhythms|pictures", t): g.append(g_music("compose"))
    if re.search(r"timbre|percussion", t): g.append(g_pairs("instruments"))
    if not g:
        g.append(g_music("pulse") if "pulse" in unit or "singing" in unit else g_music("echo"))
    extra = {"tempo": g_sort("fast-slow"), "dynamics": g_sort("loud-quiet"), "pitch": g_sort("high-low-sounds")}
    for mode, sort in extra.items():
        if any(x.get("mode") == mode for x in g) and len(g) < 3:
            g.append(sort)
    return g[:3]


def pe_games(unit, title):
    t = title.lower()
    if "jump" in t: name = "jump"
    elif re.search(r"hop|skip", t): name = "skip"
    elif "run" in t or "locomotion" in unit and "balance" not in t: name = "run"
    elif "health" in unit: name = "heart"
    elif "dance" in unit and ("animal" in t or "zoo" in t or "jungle" in t): name = "animals"
    elif "dance" in unit and ("journey" in unit or "pathway" in t or "transport" in t): name = "travel"
    elif "dance" in unit: name = "dance"
    elif "striking" in unit or "pushing" in unit: name = "bat"
    elif "ball" in unit: name = "ball"
    elif "target" in unit: name = "target"
    elif "gymnastics" in unit or "balance" in t: name = "gym"
    else: name = "team"
    g = [g_move(name)]
    if "health" in unit: g.append(g_sort("healthy"))
    if "gymnastics" in unit and re.search(r"wide|narrow|curled", t): g.append(g_sort("wide-narrow-curled"))
    if "warm" in t: g.append(g_order("warm-up"))
    return g


SUBJECT_GAMES = {"english": english_games, "maths": maths_games, "science": science_games, "art": art_games,
                 "computing": computing_games, "design-technology": dt_games, "music": music_games, "physical-education": pe_games}


def general_games(lesson):
    """Games every lesson can have, built from its own words and quiz."""
    g = []
    kws = lesson["keywords"]
    if len(kws) >= 3:
        g.append({"type": "match", "title": "Word match", "icon": "🔗", "src": "keywords"})
    if len(lesson["quiz"]["starter"]) >= 3:
        g.append({"type": "quiz", "title": "Warm-up quiz", "icon": "❓", "src": "starter"})
    if len(lesson["tf"]) >= 4:
        g.append({"type": "truefalse", "title": "Yes or no?", "icon": "👍"})
    pics = [k for k in kws if k.get("e")]
    if len(pics) >= 3:
        g.append({"type": "memory", "title": "Memory cards", "icon": "🃏", "src": "keywords"})
    return g


def with_memory_from(specific):
    """A picture memory game made from a sorting/matching set (great for age 3)."""
    for s in specific:
        items = []
        if s["type"] == "sort":
            items = [{"t": it["t"], "e": it["e"]} for it in s["items"] if it.get("e")]
        elif s["type"] == "match" and s.get("pairs"):
            items = [{"t": p["a"], "e": p["e"]} for p in s["pairs"] if p.get("e") and len(p["e"]) <= 4]
        seen, uniq = set(), []
        for it in items:
            if it["e"] not in seen:
                seen.add(it["e"])
                uniq.append(it)
        if len(uniq) >= 3:
            return {"type": "memory", "title": "Memory cards", "icon": "🃏", "items": uniq[:8]}
    return None


def lesson_emoji(lesson, subject_emoji):
    for k in lesson["keywords"]:
        if k.get("e"):
            return k["e"]
    for w in re.findall(r"[a-zA-Z']+", lesson["title"].lower()):
        if w in EMOJI and len(w) > 3:
            return EMOJI[w]
    return subject_emoji


# ---------------------------------------------------------------------------

def convert_lesson(L, subject, unit_slug, subject_emoji):
    keywords = []
    for k in L.get("keywords") or []:
        w = clean(k.get("keyword")).strip()
        m = clean(k.get("description"))
        if not w:
            continue
        kw = {"w": w, "m": m}
        e = emoji_for(w)
        if e:
            kw["e"] = e
        keywords.append(kw)
    misconceptions = [{"wrong": clean(m.get("misconception")), "right": clean(m.get("response"))}
                      for m in (L.get("misconceptions") or []) if m.get("misconception")]
    key_points = [kidify(clean(x)) for x in L.get("keyPoints") or [] if x]
    starter = [q for q in (convert_question(x) for x in L.get("starterQuiz") or []) if q]
    exit_ = [q for q in (convert_question(x) for x in L.get("exitQuiz") or []) if q]
    guidance = []
    for cg in L.get("contentGuidance") or []:
        label = cg.get("contentGuidanceLabel") or cg.get("contentguidanceLabel")
        if label:
            guidance.append(clean(label))

    lesson = {
        "id": L["slug"],
        "title": clean(L["title"]),
        "order": L.get("order") or 0,
        "outcome": clean(L.get("outcome")),
        "keyPoints": key_points,
        "keywords": keywords,
        "misconceptions": misconceptions,
        "outline": [clean(x) for x in L.get("outline") or [] if x],
        "equipment": [clean(x) for x in L.get("equipment") or [] if x],
        "tips": [clean(x) for x in L.get("teacherTips") or [] if x],
        "guidance": guidance,
        "supervision": clean(L.get("supervisionLevel")),
        "transcript": [clean(s) for s in L.get("transcript") or [] if s and s.strip()],
        "video": {"oak": bool(L.get("hasVideo")), "name": L.get("videoTitle") or ""},
        "quiz": {"starter": starter, "exit": exit_},
        "source": "oak",
    }
    lesson["tf"] = true_false(key_points, misconceptions, keywords)
    lesson["emoji"] = lesson_emoji(lesson, subject_emoji)
    specific = SUBJECT_GAMES[subject](unit_slug, L["title"])
    games = list(specific)
    memory = with_memory_from(specific)
    for g in general_games(lesson):
        if g["type"] == "memory" and memory:
            continue
        if g["type"] == "match" and any(x["type"] == "match" and not x.get("src") for x in games) and len(games) >= 3:
            continue
        games.append(g)
    if memory:
        games.append(memory)
    lesson["games"] = games[:5]
    return lesson


def build_oak_subject(sub_id, emoji, data):
    units_meta = data["units"][sub_id]["units"]
    lessons = data["lessons"].get(sub_id, {})
    units = []
    for order, u in enumerate(sorted(units_meta, key=lambda x: x.get("order") or 0), start=1):
        slug = u["slug"]
        got = lessons.get(slug, {})
        ordered = [l["slug"] for l in u.get("lessons") or [] if l.get("slug") in got]
        converted = [convert_lesson(got[s], sub_id, slug, emoji) for s in ordered]
        if not converted:
            continue
        for i, l in enumerate(converted, start=1):
            l["order"] = i
        unit = {
            "format": "kidslearn-unit", "stage": STAGE["id"], "subject": sub_id, "id": slug,
            "title": clean(u["title"]), "order": order,
            "description": clean(u.get("description")),
            "whyThisWhyNow": clean(u.get("why_this_why_now")),
            "priorKnowledge": [clean(x) for x in (u.get("prior_knowledge_requirements") or []) if isinstance(x, str)],
            "lessons": converted,
            "source": "Oak National Academy",
        }
        unit["emoji"] = converted[0]["emoji"]
        units.append(unit)
    return units


def write_unit(unit):
    path = os.path.join(OUT, unit["stage"], unit["subject"])
    os.makedirs(path, exist_ok=True)
    fname = os.path.join(path, unit["id"] + ".json")
    with open(fname, "w", encoding="utf-8") as f:
        json.dump(unit, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.relpath(fname, WEB).replace(os.sep, "/")


def unit_summary(unit, file):
    return {"id": unit["id"], "title": unit["title"], "order": unit["order"], "emoji": unit["emoji"], "file": file,
            "lessons": [{"id": l["id"], "title": l["title"], "emoji": l["emoji"], "video": l["video"]["oak"] or l["video"].get("custom", False)}
                        for l in unit["lessons"]]}


def main():
    global IMAGES
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "tools", "cache", "oak_year1_data.json")
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    IMAGES = data.get("images") or {}
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(IMG_DIR, exist_ok=True)

    stage = dict(STAGE)
    stage["subjects"] = []
    totals = {"units": 0, "lessons": 0, "games": 0, "questions": 0}
    for sub_id, title, emoji, color, source in SUBJECTS:
        if source == "oak":
            units = build_oak_subject(sub_id, emoji, data)
        else:
            units = egypt.build(sub_id, STAGE["id"])
            for u in units:
                for l in u["lessons"]:
                    l["tf"] = l.get("tf") or true_false(l["keyPoints"], l.get("misconceptions", []), l["keywords"])
                    l.setdefault("games", [])
                    for g in general_games(l):
                        if len(l["games"]) < 5 and not any(x["type"] == g["type"] and not x.get("pairs") and not x.get("items") for x in l["games"]):
                            l["games"].append(g)
        summaries = []
        for u in units:
            summaries.append(unit_summary(u, write_unit(u)))
            totals["units"] += 1
            totals["lessons"] += len(u["lessons"])
            totals["games"] += sum(len(l["games"]) for l in u["lessons"])
            totals["questions"] += sum(len(l["quiz"]["starter"]) + len(l["quiz"]["exit"]) for l in u["lessons"])
        stage["subjects"].append({"id": sub_id, "title": title, "emoji": emoji, "color": color,
                                  "source": "Oak National Academy" if source == "oak" else "Kids Learn (Egypt)",
                                  "units": summaries})

    catalog = {"format": "kidslearn-catalog", "version": 1, "built": data.get("extracted"),
               "credit": "Lesson content © Oak National Academy (thenational.academy), Open Government Licence v3.0. Egypt units written for this app.",
               "stages": [stage]}
    with open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=1)
    os.makedirs(os.path.join(OUT, "maps"), exist_ok=True)
    with open(os.path.join(OUT, "maps", "egypt.json"), "w", encoding="utf-8") as f:
        json.dump(egypt.map_data(), f, ensure_ascii=False)
    totals["images"] = len(used_images)
    print(json.dumps(totals))


IMAGES = {}

if __name__ == "__main__":
    main()
