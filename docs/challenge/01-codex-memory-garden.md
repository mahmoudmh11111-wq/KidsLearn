# Kids Learn — Challenge Response

## What changed

### Ollie's Memory Garden: private spaced retrieval
- Ordinary multiple-choice and short-answer lesson questions that a child misses are saved to that child's existing local progress record.
- The review card appears on that child's home screen when practice is due.
- A short session presents up to eight missed questions, with the original lesson wording and answer choices.
- Correct answers move the next review farther away (1 → 3 → 7 → 14 → 30 days); incorrect answers return to a one-day interval.
- The review queue is per child profile, bounded to 80 items, and remains on the iPad in the app's existing local progress storage. No network calls, accounts, analytics, or external services were added.
- Legacy progress records are upgraded lazily when read; existing lesson progress is retained.

## Why this should help learning

The feature adds retrieval practice: children try to recall an answer rather than only reread a lesson card. Revisiting an item after a delay, and spacing later successful reviews farther apart, is intended to strengthen long-term recall. The queue is built from the child's own missed questions, so practice is targeted rather than identical for every sibling.

## Files changed

- `Web/js/store.js` — per-profile review queue and review scheduling.
- `Web/js/games/common.js` — records missed multiple-choice / short-answer questions.
- `Web/js/games/basic.js` — updates review scheduling after each review answer.
- `Web/js/games/index.js` — passes the lesson key into game context.
- `Web/js/views/lesson.js` — supplies the lesson key to games and checks.
- `Web/js/views/kid.js` — adds Ollie's Memory Garden to the child's home screen and launches review sessions.
- `Web/css/theme.css` — styles the review card.

## Checks run

- `python3 tools/check_content.py` — passed: 86 units, 638 lessons.
- `node --check` on every `Web/js/**/*.js` file — passed.
- `node --experimental-default-type=module tests/review-store.test.mjs` — passed (profile isolation, immediate due state, successful interval growth, and incorrect-answer reset).

A full interactive iPad/WebKit test and an automated every-game/every-age browser suite have **not** been completed in this package. Playwright is not installed in the supplied environment. Please test the review flow on the target iPad before treating this as release-ready.

## How to test manually

1. Run the app offline and create/select a child profile.
2. Open a lesson with a multiple-choice or short-answer quiz.
3. Deliberately miss a question until the game advances.
4. Return to that child's home screen. `Ollie's Memory Garden` should appear.
5. Open it and answer the saved question. The review item should be scheduled for a later day if correct, or tomorrow if incorrect.
6. Switch to another child profile. The first child's review items should not appear in the other child's queue.
7. Repeat with ages 3, 4 and 6 to verify read-aloud and choice-count behaviour.

## Next priorities

1. Add Playwright/WebKit end-to-end coverage for every game engine and age group.
2. Expand review capture to matching, ordering and other activity types, not only multiple-choice / short-answer questions.
3. Add keyword-level mastery and a Parent Zone summary of what to practise.
4. Complete Arabic UI, right-to-left layout and Arabic speech support.
