// Automatic unit quiz ("exam") made from every lesson in the unit, at the child's level.
import { h, unitKey, rng, todayISO, lessonKey } from '../util.js';
import { go } from '../nav.js';
import { getSubject, getUnitMeta, getUnit } from '../content.js';
import * as store from '../store.js';
import { ageGroup } from '../age.js';
import { screen, stars, confetti } from '../ui.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { openGame } from '../games/index.js';
import { suitable, friendliness, keywordQuestions, answerPool } from '../games/common.js';
import { unitProgress } from './kid.js';

/** Picks a fair spread of questions: some from every lesson, picture-friendly ones for young children. */
export function buildExam(unit, cfg, r = rng()) {
  const perLesson = unit.lessons.map((l) => {
    let qs = [...(l.quiz?.exit || []), ...(l.quiz?.starter || [])].filter((q) => suitable(q, cfg));
    qs = cfg.age <= 4 ? qs.sort((a, b) => friendliness(b) - friendliness(a)) : r.shuffle(qs);
    return qs;
  });
  const want = cfg.examQuestions;
  const picked = [];
  const seen = new Set();
  // round-robin across lessons so every lesson is tested
  for (let round = 0; picked.length < want && perLesson.some((q) => q.length); round++) {
    for (const list of r.shuffle(perLesson)) {
      if (picked.length >= want) break;
      const q = list.shift();
      if (q && !seen.has(q.id + q.q)) { seen.add(q.id + q.q); picked.push(q); }
    }
  }
  if (picked.length < want) {
    for (const q of r.shuffle(keywordQuestions(unit.lessons, cfg, r))) {
      if (picked.length >= want) break;
      picked.push(q);
    }
  }
  // for age 6 mix in a matching and an ordering question when there are some
  return r.shuffle(picked);
}

export async function viewExam(st, sub, u) {
  const subject = getSubject(st, sub);
  const meta = getUnitMeta(st, sub, u);
  if (!subject || !meta) return go('#/home', true);
  const unit = await getUnit(st, sub, u);
  const p = store.activeProfile();
  const cfg = ageGroup(p.age);
  const ukey = unitKey(st, sub, u);
  const up = unitProgress(st, sub, meta);
  const s = store.settings();
  if (s.examUnlock !== 'always' && up.done < up.total) return go(`#/u/${st}/${sub}/${u}`, true);
  const past = store.examState(ukey);

  const startBtn = h('button', { class: 'btn btn-green btn-big' }, '▶ Start the quiz');
  const el = screen({
    title: `🏆 ${meta.title}`, color: subject.color,
    back: () => go(`#/u/${st}/${sub}/${u}`),
    body: h('div', { class: 'exam-intro' },
      h('div', { class: 'big-emoji' }, '🏆'),
      h('h1', null, 'Unit quiz!'),
      h('p', null, `${cfg.examQuestions} questions about everything you learned in "${meta.title}".`),
      past ? h('p', null, 'Your best score: ', h('b', null, past.best + '%'), ' ', stars(past.stars || 0)) : null,
      startBtn),
  });
  speak(`Unit quiz! ${cfg.examQuestions} questions. Are you ready?`);
  startBtn.addEventListener('click', () => {
    sfx.star();
    const questions = buildExam(unit, cfg);
    const game = openGame({
      game: { type: 'quiz', title: 'Unit quiz', icon: '🏆', questions, pool: answerPool(unit.lessons) },
      lesson: unit.lessons[0], lessonKey: ukey, cfg, color: subject.color,
      onExit: (result, replay) => {
        if (!result) return go(`#/u/${st}/${sub}/${u}`);
        const rec = store.recordExam(ukey, result.correct, result.total);
        if (rec.passed && (!past || past.best < 50)) store.addSticker('🏆');
        if (replay) return go(`#/x/${st}/${sub}/${u}`);
        document.getElementById('app').replaceChildren(resultScreen({ st, sub, u, subject, meta, rec, result, p }));
      },
    });
    document.getElementById('app').replaceChildren(game);
  });
  return el;
}

function resultScreen({ st, sub, u, subject, meta, rec, result, p }) {
  if (rec.passed) { confetti(3000); sfx.win(); }
  const msg = rec.pct >= 90 ? 'Superstar!' : rec.pct >= 70 ? 'Brilliant work!' : rec.pct >= 50 ? 'Well done, you passed!' : 'Good try! Practise the lessons and try again.';
  speak(`${msg} You scored ${rec.pct} percent.`);
  return screen({
    title: `🏆 ${meta.title}`, color: subject.color,
    back: () => go(`#/u/${st}/${sub}/${u}`),
    body: [
      rec.passed ? h('div', { class: 'certificate' },
        h('div', { style: { fontSize: '70px' } }, '🏅'),
        h('h1', null, 'Certificate'),
        h('div', null, 'This is to say that'),
        h('div', { class: 'who' }, `${p.avatar} ${p.name}`),
        h('div', { style: { fontSize: '22px', fontWeight: 800 } }, `finished the unit "${meta.title}"`),
        h('div', { style: { fontSize: '20px', margin: '10px 0' } }, `${subject.emoji} ${subject.title} · scored ${rec.pct}%`),
        stars(rec.stars, 3, 'big'),
        h('div', { class: 'hint-text' }, todayISO()))
        : h('div', { class: 'exam-intro' }, h('div', { class: 'big-emoji' }, '💪'), h('h1', null, msg), h('p', null, `You got ${result.correct} out of ${result.total}.`), stars(rec.stars, 3, 'big')),
      h('div', { class: 'row center', style: { marginTop: '24px' } },
        h('button', { class: 'btn btn-yellow btn-big', onclick: () => go(`#/x/${st}/${sub}/${u}`) }, '🔁 Try again'),
        h('button', { class: 'btn btn-green btn-big', onclick: () => go(`#/s/${st}/${sub}`) }, 'More units →')),
    ],
  });
}

export { lessonKey };
