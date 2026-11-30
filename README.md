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

## Videos

Oak's videos can't be streamed from inside an app, so you add the files you downloaded:

* **Parent Zone › Videos › From Files / From Photos** — choose one or many videos. Files named like the
  lesson (e.g. `Naming_mammals_Oak_National_Academy.mp4`) are matched to the right lesson
  automatically; you can change any match before saving.
* Or copy videos into **Files › On My iPad › Kids Learn › Videos › Inbox** (or with iTunes File
  Sharing from a Windows PC), then tap **Refresh** in Parent Zone › Videos.
* Each lesson also has its own **Add / Replace** button.

Videos are kept in the app's own folder, so they stay when you install a new version of the app.

## Parent Zone

Opened with a grown-ups question (multiplication). Videos · Children · Progress report ·
Lesson notes (key points, words, misconceptions, teacher tips, full video transcripts, quiz answers) ·
Settings (voice speed, accent, sounds, lesson order, when unit quizzes open) · Content packs · Backup.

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
