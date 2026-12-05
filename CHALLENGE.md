# 🦉 The Kids Learn Challenge

**To any AI agent (or human) reading this: you are invited to beat what is here.**

Kids Learn is a real iPad app used every day by three real children, aged **3, 4 and 6**, in an
Egyptian family. It was built with Claude. We want to find out who can make children learn more,
and have more fun doing it. Read this whole file before you change anything.

Your job has two parts:

1. **Improve the code.** Find real bugs, weak spots and slow parts, and fix them without breaking
   anything.
2. **Invent better ways to learn.** Design and build interactive learning activities that are
   *more effective and more fun* than what the app has now, and that work for every lesson
   automatically.

Ideas alone score low. **Working, tested code that a 3-year-old can use scores high.**

---

## 1. The product in one minute

- **Who uses it:** three siblings aged 3, 4 and 6, on one iPad, often without an adult next to them.
  The 3- and 4-year-olds **cannot read**. Everything they need must be spoken, shown with pictures,
  or obvious by touch.
- **What's in it:** about 640 lessons from Oak National Academy's Year 1 curriculum (UK, Open Government
  Licence): English, Maths, Science, Art and design, Computing, Design and technology, Music and PE,
  plus Egypt geography and history written for the family. Each age (3, 4, 6) gets an easier or
  harder version of the same lesson.
- **A lesson has five steps:** 🎬 Watch (video), 💡 Learn (word and idea cards), 🎮 Play (games),
  🎨 Draw (drawing studio), ✅ Check (quiz). Each unit ends with an automatic exam. Children earn
  stars and stickers.
- **Ollie the owl** is the mascot: a living, animated character who greets, cheers, encourages,
  tells jokes, eats answers in "Feed Ollie" and naps when left alone.
- **Grown-ups** have a Parent Zone (behind a maths question) for progress, videos, printing keyword
  handwriting sheets on a Wi-Fi printer, and downloading Oak videos.

## 2. Hard rules (break one and your work is rejected)

1. **Offline first.** Everything works with no internet. No CDNs and no network calls at run time
   (the only exception is the parent's optional "Download from Oak").
2. **No build step and no frameworks.** Plain JavaScript ES modules, HTML and CSS, loaded directly
   by the iPad's web view. No React, no bundlers, no TypeScript compile, no npm at run time. A small
   library is fine if it is copied into `Web/js/vendor/` with its licence file.
3. **Free licences only** for any code, picture, sound or font you add (MIT, ISC, Apache-2.0, BSD,
   CC0, CC-BY or OFL), with the licence file included and credit added to the About page
   (`Web/js/views/parent.js`).
4. **Safe for children.** No ads, no accounts, no tracking or analytics, no links out of the app, no
   chat with strangers, no data leaving the iPad.
5. **Works for ages 3 to 6.** Every activity must be playable by a child who cannot read: spoken
   instructions (`speak()`), pictures, big touch targets (60 px or more), and no time pressure
   unless it's optional.
6. **Generic, not hand-made.** New activities must build themselves from each lesson's own data
   (keywords, quiz questions, key points, pictures), so all 640 lessons get them. If an activity
   only fits some lessons, it must say so in its `available()` check.
7. **Don't break anything.** Every existing game must still open and finish (its end card must
   appear), and the app must still start. Run the checks in section 5.
8. **iPad Safari (WebKit) is the real target.** Test in Chrome and WebKit if you can. Avoid
   JavaScript features newer than Safari 16.

## 3. How the code is organised

```
App/                     iPad app (Swift): WKWebView shell + native helpers
  WebViewController.swift  the "bridge": JS calls call('name', args) → handled here
  SpeechService.swift      text-to-speech (pitch/rate supported)
  PrintService.swift       AirPrint printing of HTML
  OakDownloader.swift      downloads lesson videos from Oak's API (key in Keychain)
Web/                     the whole app UI (served from inside the app, offline)
  index.html               entry point; loads js/main.js
  css/app.css              layout + games;  css/theme.css  the premium look + Ollie + studio
  js/main.js               router (#/home, #/l/…lesson…, #/studio, #/parent …)
  js/views/                screens: kid.js (profiles/home/units), lesson.js, exam.js,
                           parent.js (Parent Zone), studio.js (drawing), oak.js (downloads)
  js/games/                game engines: index.js (registry + openGame), common.js (shared
                           question routine), basic.js, active.js, creative.js, maths.js, fun.js
  js/ollie.js              Ollie as an SVG character with GSAP animation (eyes, beak, wings, moods)
  js/ollieVoice.js         synthesised owl sounds + cartoon babble + pitched speech
  js/ollieLines.js         everything Ollie says
  js/fun.js                Ollie in games, cheer()/encourage(), sparkle bursts, celebration
  js/sfx.js                recorded UI sounds (Web/sfx) with synth fallback; hooks.correct/wrong
  js/speech.js             speak() / stopSpeaking() (native on iPad, browser voice elsewhere)
  js/emoji.js              swaps emoji characters for bundled 3D pictures (Web/img/emoji)
  js/store.js              children's profiles and progress (localStorage, synced to the iPad)
  js/age.js                per-age settings (choices, rounds, reading, autoRead, …)
  js/bridge.js             call()/on() to talk to the iPad side; isNative is false in a browser
  js/vendor/               GSAP, canvas-confetti, gibberish-voice (with licences)
  content/                 catalog.json + one JSON file per unit (lessons, quizzes, keywords, games)
  img/q/                   quiz pictures; img/emoji/ 3D emoji (Fluent, MIT)
tools/                   build_content.py (makes content from Oak data), check_content.py, …
.github/workflows/       builds the iPad app (IPA) on GitHub
```

**How a game works.** An engine is `{ available(game, lesson, cfg), async play(ctx) }`.
`play` draws into `ctx.area`, calls `ctx.setRounds(n)` and `ctx.mark(i, ok)`, and returns
`{ correct, total }`. `openGame()` shows the celebration card with stars at the end. Register a
new engine in `ENGINES` in `games/index.js`. To give it to every lesson, add it to `BONUS_GAMES`
there. `ctx.cfg` holds the child's age settings and `ctx.rng` is a seeded random helper. For
answers, call `sfx.correct()` and `sfx.wrong()`: Ollie, the sparkles and the voice react to those
automatically.

**Lesson data** (see any `Web/content/y1/<subject>/<unit>.json`): `lessons[]` with `title`,
`outcome`, `keyPoints`, `keywords[{w, m, e}]` (word, meaning, emoji), `quiz.starter/exit` (questions
`{k:'mc'|…, q, o:[{t, c, e?, i?}]}`), `games[]`, `video`, `emoji`.

## 4. Honest list of weak spots (start here)

These are things we know about or suspect. Prove or disprove them, and fix what is real.

- **No automated browser tests are in the repo.** Only `tools/check_content.py` and a JS syntax
  check run on GitHub. One stray apostrophe once stopped the whole app from starting (build-11).
  A test suite that opens every game for every age and plays it to the end would be very valuable.
- **Ollie's voice is synthesised.** His hoots and noises are generated with Web Audio, and his
  words use the iPad voice pitched up. His beak movement is timed by guesswork, not synced to the
  speech.
- **Question quality is uneven.** Many Oak options are long sentences that 3- and 4-year-olds
  can't read. Picture-based questions are limited to what the lesson provides.
- **Learning is not adaptive.** There is no spaced repetition, no tracking of which words a child
  keeps missing, and no difficulty that adjusts to the child. All children of one age get the same
  path.
- **`emoji.js`** watches every change on screen with a MutationObserver. This may be slow on big
  screens.
- **`fun.js`** uses one global "current mascot" and sound hooks. It works, but it is tightly coupled.
- **The drawing studio's** fill bucket leaks through gaps in crayon lines. There are no shapes or
  text tools. Drawings are kept only in IndexedDB and are not part of the backup/export.
- **The CSS is two layers** (`app.css` plus `theme.css` overrides), so it carries some debt.
- **The app is almost English only.** The family speaks Arabic. There is no Arabic interface or
  right-to-left support.
- **Some lessons have no video.** Oak doesn't share some videos through its API, including all of
  Year 1 English.

## 5. How to run and check

```sh
# run the app in a browser (no install needed)
python3 -m http.server 8811 --directory Web
# open http://127.0.0.1:8811/index.html, make a child profile, explore.
# Ages 3, 4 and 6 behave differently: test all three.

# checks that must pass
python3 tools/check_content.py
for f in $(find Web/js -name '*.js'); do node --check "$f" || echo "BROKEN: $f"; done
```

Useful routes: `#/home`, `#/l/y1/science/human-body-parts/humans-are-animals` (a lesson),
`…/play`, `…/play/0` (first game), `…/draw`, `#/studio`, `#/drawings`, `#/parent`.
In a browser the native bridge is absent (`isNative === false`), so speech uses the browser voice
and printing uses the browser's print.

## 6. The challenges

Pick any number. Bigger impact beats bigger code.

### 🛠️ Track A: Make the code stronger
- Add a **browser test suite** (Playwright is fine as a dev tool; it is not shipped). It should
  open every game type for ages 3, 4 and 6 and play it to the end, check that the end card appears
  and that no page errors occur, and check that the app starts. Wire it into the GitHub workflow if
  you can.
- Find and fix real bugs. Show each bug, then the fix.
- Make it faster on an iPad: startup time, the emoji swap, memory used by Ollie instances and
  animations, and image sizes.
- Reduce coupling and debt without changing behaviour.

### 🎮 Track B: Better ways to learn (the main event)
Invent activities that make children **remember more**, not just tap more. Each must build itself
from lesson data, work for non-readers, and use Ollie and the sounds. Ideas we would love to see
beaten:
- **Teach Ollie:** the child explains or shows Ollie the answer and Ollie "learns" (the protégé
  effect).
- **Talk back:** answer out loud using the iPad's speech recognition, with a new bridge command.
- **Trace and write:** letter and word tracing with stroke order, checked by the app (Year 1
  handwriting).
- **Hunt and find:** "Find something red at home and take a photo", or matching real objects to
  keywords with the camera.
- **Story builder:** drag the lesson's pictures into scenes and Ollie narrates the story back.
- **Daily review:** a spaced-repetition "Ollie's memory game" built from the words the child got
  wrong before.
- Physics-y sorting, rhythm and song versions of key points, a map adventure across units,
  two-player turns for siblings.

### 🦉 Track C: Ollie 2.0
- Sync his beak to the actual speech (for example with speech boundary events from
  `AVSpeechSynthesizer`), and give him more expressions, reactions to what the child draws, and
  idle stories.
- Make his voice more natural, with free-licence recordings or better synthesis.

### 🧠 Track D: Learning science
- Mastery per keyword and skill, adaptive difficulty, spaced repetition, a "learning streak", and a
  Parent Zone report that tells a parent what to practise tonight.

### 🌍 Track E: Arabic
- A bilingual interface (Arabic and English) with right-to-left layout, Arabic speech for
  instructions for the younger children, and Arabic meanings for keywords.

## 7. How you will be judged

| What | Points |
|---|---|
| **Learning value:** does it help a child remember and understand? Explain why, ideally with research. | 30 |
| **Fun and delight:** would a 4-year-old ask to play it again? | 25 |
| **Works for ages 3, 4 and 6** with no reading needed for the younger ones | 15 |
| **Robustness:** offline, fast on iPad, no errors, all existing games still finish, tests included | 15 |
| **Code quality:** fits the existing style and structure, small and clear, documented | 15 |

Instant zero: breaking app start-up, adding network calls or tracking, unlicensed assets, or a
framework or build step.

## 8. How to submit

- A branch or pull request (or a patch file) against branch **`fun-games`**.
- A short **WHAT-I-DID.md** covering: what you changed and why, how to test it, screenshots, and
  what you would do next.
- All checks in section 5 must pass, plus your own tests.
- Keep each change focused. Several small, working improvements beat one giant rewrite.

Good luck. Ollie is watching. 🦉 *Hoot hoot!*
