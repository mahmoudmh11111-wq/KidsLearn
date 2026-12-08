# Kids Learn

An iPad learning app for young children, built on **Oak National Academy's Year 1 curriculum**,
with three age levels (**3, 4 and 6 years**), interactive games in every lesson, an automatic
quiz at the end of every unit, and lesson videos you add yourself.

| Subject | Units | Lessons | Source |
|---|---|---|---|
| English | 21 | 150 | Oak Year 1 |
| Maths | 18 | 185 | Oak Year 1 |
| Science | 6 | 38 | Oak Year 1 |
| Geography of Egypt | 6 | 30 | written for this app |
| History of Egypt | 5 | 28 | written for this app |
| Art & Design | 7 | 40 | Oak Year 1 |
| Computing | 3 | 18 | Oak Year 1 |
| Design & Technology | 3 | 24 | Oak Year 1 |
| Music | 6 | 36 | Oak Year 1 |
| PE | 11 | 90 | Oak Year 1 |

## How a lesson works

1. **Watch** — the Oak lesson video (once you have added it), or a read-aloud **Story** for the Egypt lessons.
2. **Learn** — big cards for the lesson goal, key words (with pictures) and key points, read aloud.
3. **Play** — 2 to 5 games made from that lesson (sorting, matching, memory, yes/no, put in order,
   maths games, letter tracing, painting, colour mixing, rhythm and pitch games, movement challenges,
   robot programming, a map of Egypt, hieroglyph names…).
4. **Check** — questions from Oak's own lesson quiz, at the child's level. Finishing earns a sticker.

After all lessons in a unit, the **Unit quiz** (exam) opens: questions from every lesson, a score,
stars and a certificate.

## Age levels

| | Age 3 · Little Star 🐣 | Age 4 · Explorer 🐥 | Age 6 · Champion 🦉 |
|---|---|---|---|
| Answer choices | 2 | 3 | all |
| Read aloud | always | always | 🔊 on request |
| Numbers | to 5 | to 10 | to 20 / 100 |
| Reading games (typing, sentences) | — | — | ✓ |
| Unit quiz | 5 questions | 8 questions | 12 questions |

## Videos and captions

Oak's videos can't be streamed from inside an app, so you add the files you downloaded —
together with their caption files (`.vtt` or `.srt`):

* **Parent Zone › Videos › 🗂️ A whole folder** — pick a folder such as `Oak Year 1 Science`
  (as made by `oak_video_downloader.py`). Every video and caption file inside is imported.
* **📁 Videos + captions** — choose any mix of video and caption files. **🖼️ From Photos** for
  videos saved in Photos.
* Files named like the lesson (`02 - Naming mammals.mp4` + `02 - Naming mammals.vtt`, or
  `Naming_mammals_Oak_National_Academy.mp4`) are matched to the right lesson automatically;
  you can change any match before saving. A lesson keeps one video and one caption file.
* Or copy files into **Files › On My iPad › Kids Learn › Videos › Inbox** (or with iTunes File
  Sharing from a Windows PC), then tap **Refresh**.
* Each lesson also has its own **Add / Replace video** and **Add / Replace CC** buttons.

When a lesson video plays:

* **Captions** are shown in large, rounded letters over the video. If there is no caption file
  but the video has captions built in (some Oak downloads do), they are found and used
  automatically.
* **Read along** shows the whole transcript beside the video; the line being spoken lights up,
  and tapping a line jumps the video there.
* Both can be switched on/off with the buttons at the top of the player. Their defaults are in
  **Parent Zone › Settings › Lesson videos**: *Auto* = on for age 6, off for ages 3 and 4
  (Always / Never also available), plus caption size.
* The video remembers where the child stopped.

Lessons with captions show **Lesson video · CC** on the Watch step. Videos and captions are
kept in the app's own folder, so they stay when you install a new version of the app.

## Look and feel

* **3D pictures:** every emoji in the app is shown as a glossy 3D picture (Microsoft Fluent Emoji
  3D, MIT licence) bundled in `Web/img/emoji`, so it works offline. `Web/js/emoji.js` swaps emoji
  characters for pictures as screens are drawn. After adding new emoji to lessons or code, run
  `sh tools/bundle_emoji.sh` to bundle their pictures.
* **Fonts:** Fredoka (English) and Baloo Bhaijaan 2 (Arabic), SIL Open Font Licence, in `Web/fonts`.
* **Style:** `Web/css/theme.css` (colours, cards, 3D buttons, frosted top bar, animations) sits on
  top of `Web/css/app.css` (layout and games).
* **Celebrations:** canvas-confetti (ISC licence) in `Web/js/vendor`.
* **Sounds:** recorded effects (uisfx, MIT licence) in `Web/sfx`, played through Web Audio by
  `Web/js/sfx.js` (falls back to the old synthesised beeps until loaded). Music games still use tones.
* **Ollie the owl:** `Web/js/fun.js` puts Ollie in every game. Every right/wrong answer sound makes
  him cheer or encourage (speech bubble + voice, streaks at 3/5/8 in a row) with sparkle bursts
  where the child tapped. Motion uses GSAP (`Web/js/vendor/gsap.min.js`).
* **Ollie is a living character** (`Web/js/ollie.js`): a drawn owl with blinking eyes that follow
  the child's finger, a beak that talks, eats and spits, flapping wings, happy/grumpy/surprised/
  sleepy faces, hops, dances and spins. He greets the child on the home screen, introduces each
  lesson, cheers in every game, tells owl jokes and facts when tapped, and naps when left alone.
* **Ollie's voice** (`Web/js/ollieVoice.js`): synthesised owl hoots, happy trills, munching,
  grumbles and spits, cartoon babble for giggles (gibberish-voice, MIT, in `Web/js/vendor/gibberish`),
  and real words via the iPad's voice pitched up. His lines are in `Web/js/ollieLines.js`.
* **Drawing studio** (`Web/js/views/studio.js`): a 🎨 Draw step in every lesson with drawing ideas
  from the lesson, plus free drawing. Pencil, crayon, paint, rainbow, sparkles, fill, eraser, 3D
  stickers and undo. Finished drawings earn a star, are kept in 🎨 My drawings on the iPad and can
  be printed.
* **Bonus games in every lesson:** 🎈 Balloon pop and 🦉 Feed Ollie (`Web/js/games/fun.js`), made
  from each lesson's own questions and key words.
* **App icon:** `App/Assets.xcassets/AppIcon.appiconset/AppIcon.png` (owl reading, 1024 px).

## Natural voice

The app no longer relies on the iPad's built-in voice. It reads aloud with **Kokoro-82M** (Apache 2.0),
a neural voice that runs fully on the iPad, offline:

- **Recorded clips** (`Web/voice/`, made during the GitHub build by `tools/voice-pack.py` on 16 machines):
  everything that is read aloud — questions, answer choices, titles, aims, key words and meanings,
  stories, praise and Ollie's lines — one sentence per clip, so they play instantly. A sentence with a
  name in it plays its recorded parts with only the name made live. Only new phrases are
  recorded on later builds (cached). The list comes from `tools/voice-corpus.mjs`.
- **Live voice** (`Web/js/voice/`): any other sentence is spoken by Kokoro in a background worker
  (onnxruntime-web + phonemizer.js), sentence by sentence. Recently spoken sentences are kept, so a
  second tap is instant.
- Voices: **Emma** (British, lessons), **Heart** (American accent setting), **Ollie** (a bright voice
  pitched up like a little owl).
- The model (`Web/tts/model.onnx`, 92 MB) is downloaded during the build and checked against its
  fingerprint; it is not stored in the repository.
- Parent Zone → Settings → Reading voice can switch back to the iPad voice. If the natural voice
  cannot start, the app uses the iPad voice automatically.

## Talk to Ollie

Home → **Talk to Ollie**: the child taps the big microphone (or a picture button) and talks. Speech
becomes text **on the iPad only** (`App/ListenService.swift`, Apple's on-device recognition). Nothing is
sent anywhere.

- **Offline brain** (`Web/js/ollieChat.js`, knowledge in `Web/js/ollieKnowledge.js`): chat, feelings,
  jokes, facts, animals (sounds, homes, food, babies), colours, shapes, opposites, rhymes, spelling,
  counting, sums, the day, answers to common children's questions, and the **lesson dictionary**
  ("what does *observe* mean?").
- **Talking games**: quiz from the child's own recent lessons (spoken answers or big buttons), maths
  (by age), guess the animal, rhymes, opposites, say the word (lesson key words), Ollie says, and
  stories (the child picks the topic). Right answers earn stars. Ollie listens again by himself when
  he has asked a question.
- **Remembers** each child's favourites, pets and friends (on this iPad; Parent Zone can make him forget).
- **Smart brain** (`App/SmartBrain.swift`): on iPads with Apple Intelligence (iPadOS 26+), questions the
  offline brain doesn't know go to Apple's **on-device** model — still no internet or API. Fixed
  child-safety rules live in the app code. Parent Zone shows whether it is available and can switch it off.
- Data: `tools/talk-data.mjs` builds `Web/content/talk.json` (dictionary, quiz bank, key words).
- Everything Ollie says from his lines and knowledge is pre-recorded in his voice.

## Ollie

Ollie is a fluffy 3D owl made from picture layers in `Web/img/ollie/` (body, head, wings, eyes, beak,
furry eyelids), animated with GSAP in `Web/js/ollie.js`: blinking, eyes that follow the child's finger,
head turns, a talking/eating beak, flapping wings, happy / grumpy / surprised / sleepy faces and naps.

## Download from Oak (inside the app)

Parent Zone › **⬇️ Download from Oak** gets lesson videos and their captions straight from Oak
National Academy's official API into each lesson. No computer or importing needed.

* The first time, paste your own free Oak API key (request one at
  open-api.thenational.academy › "Request an API key"). The app checks it with Oak, then keeps it
  **only in this iPad's Keychain**. The key is never in the app's code or in this GitHub project.
* Choose a subject and its units, then tap **Download**. Videos already on the iPad are skipped,
  and lessons Oak doesn't share (for example Year 1 English) are listed as not shared.
* Keep Kids Learn open while it downloads (the iPad stays awake by itself). Tap Download again
  later to carry on or retry anything that failed.

## Keywords worksheets (print)

Every lesson can print a **Keywords** handwriting sheet: each key word gets a colourful hint
picture, the word, one line to trace over and four lines to copy it again (school handwriting
lines: top line, dashed middle line, blue base line). About 3 words fit on a page.

* Lesson screen › **🖨️ Print keywords** (after the grown-up check), or
  **📋 For grown-ups** › Key words › **🖨️ Print keywords worksheet**.
* The iPad's printer screen opens straight away: pick any AirPrint printer on the Wi-Fi,
  choose copies and tap **Print**. Nothing is saved as a PDF.
* Pictures come from the lesson's own key-word emoji, or from `Web/js/keywordPics.js`
  for words that have none (edit that file to change a picture).

## Parent Zone

Opened with a grown-ups question (multiplication). Videos and captions · Children · Progress report ·
Lesson notes (key points, words, misconceptions, teacher tips, full video transcripts, quiz answers) ·
Settings (voice speed, accent, sounds, lesson order, when unit quizzes open, captions, read along, caption size) · Content packs · Backup.

## Building the app (GitHub Actions)

Every push to `main` builds an unsigned `KidsLearn.ipa` and publishes it as a GitHub Release:

* Newest IPA: <https://github.com/mahmoudmh11111-wq/KidsLearn/releases/latest/download/KidsLearn.ipa>
* SideStore source (add once, then update from SideStore):
  `https://github.com/mahmoudmh11111-wq/KidsLearn/releases/latest/download/sidestore-source.json`

Install it with Sideloadly or SideStore like your other apps. Videos and progress stay on the iPad
when you install a newer build (keep the same bundle ID: `com.kidslearn.app`).

## Adding more stages later (KG1, KG2, KG3, Year 2…)

The app is organised as **stages → subjects → units → lessons**, so a new stage is just new content:

* **Content pack (no reinstall):** run `tools/oak_extract.js` in a browser on thenational.academy for
  the year you want, then `python3 tools/make_pack.py oak_year2_data.json --stage y2 --title "Year 2"`.
  Add the `.json` in Parent Zone › Content packs.
* **Built in:** add the stage to `tools/build_content.py` and run it; the app shows a stage picker on
  the home screen as soon as there is more than one stage.

## Project layout

```
App/            Swift shell: web view, video storage + player, iPad voices, file pickers
Web/            the learning app (HTML/CSS/JavaScript, no build step)
  js/games/     game engines         js/views/   screens
  content/      catalog.json + one JSON file per unit     img/q/   quiz pictures
tools/          build_content.py, egypt.py (Egypt units), lexicon.py (pictures & game sets),
                oak_extract.js, make_pack.py, check_content.py
```

Lesson content © Oak National Academy (thenational.academy), shared under the
[Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
