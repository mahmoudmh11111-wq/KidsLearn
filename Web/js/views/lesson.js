// A lesson: Watch (or Story) → Learn → Play → Check, then a sticker.
import { h, lessonKey, plural, rng } from '../util.js';
import { go } from '../nav.js';
import { getSubject, getUnitMeta, getUnit } from '../content.js';
import * as store from '../store.js';
import { ageGroup } from '../age.js';
import { screen, sayBtn, stars, modal, toast, celebrate, emojiOrImage } from '../ui.js';
import { speak, speakAll, stopSpeaking } from '../speech.js';
import { sfx } from '../sfx.js';
import { call, on } from '../bridge.js';
import { videoKeys, captionKeys, openVideo } from '../videos.js';
import { canPlay, openGame, lessonGames } from '../games/index.js';
import { suitable, friendliness, keywordQuestions } from '../games/common.js';
import { parentGate, lessonNotes, addVideoForLesson } from './parent.js';
import { printKeywordsSheet, hasKeywords } from '../worksheet.js';
import { attachMascot, greet } from '../fun.js';
import { studioScreen } from './studio.js';

export const STICKERS = {
  english: ['📚', '✏️', '🦄', '🐉', '🧚', '📖', '🖍️', '🦸'], maths: ['🔢', '🧮', '📐', '🎲', '🧩', '🔷', '🪙', '⏰'],
  science: ['🐞', '🦋', '🌻', '🐸', '🔬', '🌈', '🐝', '🍄'], geography: ['🐫', '🏜️', '🌍', '🐠', '⛵', '🌴', '🗺️', '🧭'],
  history: ['🏺', '👑', '🔺', '🦅', '📜', '🗿', '🏛️', '🐈'], art: ['🎨', '🖌️', '🌈', '🖼️', '🌸', '✨'], computing: ['🤖', '💻', '🕹️', '🚀', '⌨️'],
  'design-technology': ['🛠️', '🌉', '🧸', '🌬️', '🪡', '🏗️'], music: ['🎵', '🥁', '🎸', '🎹', '🎺', '🎤'], 'physical-education': ['⚽', '🏅', '🤸', '🏃', '🎯', '🥇'],
};

let videoListenerOff = null;

export async function viewLesson(st, sub, u, l, step, n) {
  const subject = getSubject(st, sub);
  const meta = getUnitMeta(st, sub, u);
  if (!subject || !meta) return go('#/home', true);
  const unit = await getUnit(st, sub, u);
  const lesson = unit.lessons.find((x) => x.id === l);
  if (!lesson) return go(`#/u/${st}/${sub}/${u}`, true);
  const ctx = { st, sub, u, l, subject, meta, unit, lesson, key: lessonKey(st, sub, u, l), cfg: ageGroup(store.activeProfile().age), base: `#/l/${st}/${sub}/${u}/${l}` };
  if (step === 'learn') return learnScreen(ctx);
  if (step === 'story') return storyScreen(ctx);
  if (step === 'play' && n != null) return gameScreen(ctx, Number(n));
  if (step === 'play') return playScreen(ctx);
  if (step === 'check') return checkScreen(ctx);
  if (step === 'draw') return studioScreen(ctx);
  return lessonHome(ctx, step === 'complete');
}

function playableGames(ctx) {
  return lessonGames(ctx.lesson).map((g, i) => ({ g, i })).filter(({ g }) => canPlay(g, ctx.lesson, ctx.cfg));
}

// ---- lesson home ---------------------------------------------------------------
async function lessonHome(ctx, justCompleted) {
  const { lesson, subject, key, cfg } = ctx;
  const rec = store.lessonState(key) || {};
  const hasVideo = (await videoKeys()).has(key);
  const hasCaptions = (await captionKeys()).has(key);
  const games = playableGames(ctx);
  const played = games.filter(({ i }) => rec.games && rec.games[i] != null).length;
  const steps = [];

  if (hasVideo) {
    const sub = (rec.video >= 0.6 ? 'Watched!' : 'Lesson video') + (hasCaptions ? ' · CC' : '');
    steps.push(step('🎬', 'Watch', sub, rec.video >= 0.6, () => playVideo(ctx)));
  }
  if (lesson.story && lesson.story.length) {
    steps.push(step('📖', 'Story', 'Listen and read', rec.video >= 0.6 && !hasVideo, () => go(ctx.base + '/story')));
  }
  if (!hasVideo && !(lesson.story && lesson.story.length)) {
    steps.push(step('🎬', 'Watch', lesson.video && lesson.video.oak ? 'Video not added yet' : 'No video', false, () => noVideo(ctx), !lesson.video?.oak));
  }
  steps.push(step('💡', 'Learn', 'Words and ideas', rec.learn, () => go(ctx.base + '/learn')));
  steps.push(step('🎮', 'Play', games.length ? `${played}/${games.length} games` : 'No games', games.length && played === games.length, () => go(ctx.base + '/play')));
  steps.push(step('🎨', 'Draw', rec.draw ? `${rec.draw} drawing${rec.draw > 1 ? 's' : ''}` : 'Draw and design', !!rec.draw, () => go(ctx.base + '/draw')));
  steps.push(step('✅', 'Check', rec.check ? '' : 'Show what you know', !!rec.check, () => go(ctx.base + '/check'), false, rec.check ? stars(rec.check.stars) : null));

  const idx = ctx.meta.lessons.findIndex((x) => x.id === lesson.id);
  const next = ctx.meta.lessons[idx + 1];
  const nav = h('div', { class: 'row center', style: { marginTop: '26px' } },
    rec.done && next ? h('button', { class: 'btn btn-green btn-big', onclick: () => go(`#/l/${ctx.st}/${ctx.sub}/${ctx.u}/${next.id}`) }, 'Next lesson →') : null,
    rec.done && !next ? h('button', { class: 'btn btn-yellow btn-big', onclick: () => go(`#/x/${ctx.st}/${ctx.sub}/${ctx.u}`) }, '🏆 Unit quiz') : null,
    hasKeywords(lesson) ? h('button', { class: 'btn btn-white btn-small', onclick: () => parentGate(() => printKeywordsSheet(ctx)) }, '🖨️ Print keywords') : null,
    h('button', { class: 'btn btn-white btn-small', onclick: () => parentGate(() => lessonNotes(ctx)) }, '📋 For grown-ups'));

  const el = screen({
    title: `${subject.emoji} ${ctx.meta.title}`, color: subject.color,
    back: () => go(`#/u/${ctx.st}/${ctx.sub}/${ctx.u}`),
    right: [rec.done ? h('span', { class: 'star-chip', style: { background: '#C7F9E5' } }, '✅ Done') : null],
    body: [
      h('div', { class: 'lesson-hero' },
        h('span', { class: 'big-emoji' }, lesson.emoji || subject.emoji),
        h('h1', null, lesson.title),
        lesson.outcome ? h('div', { class: 'goal' }, h('span', null, '🎯'), h('span', null, lesson.outcome), sayBtn(`${lesson.title}. ${lesson.outcome}`, 'small')) : null),
      h('div', { class: 'steps' }, steps),
      nav,
    ],
  });
  // Ollie introduces the lesson the first time it's opened in this visit.
  const ollie = attachMascot(el, { role: 'lesson' });
  const introKey = 'kl.intro.' + key;
  if (!justCompleted && !sessionStorage.getItem(introKey)) { sessionStorage.setItem(introKey, '1'); greet(ollie, 'lesson', { title: lesson.title }); }
  else if (cfg.autoRead && !justCompleted) setTimeout(() => speak(lesson.title), 350);
  if (justCompleted) setTimeout(() => lessonComplete(ctx), 300);
  return el;
}

function step(icon, name, sub, done, onClick, disabled, extra) {
  return h('button', { class: 'step' + (done ? ' done' : '') + (disabled ? ' disabled' : ''), onclick: () => { sfx.tap(); onClick(); } },
    h('span', { class: 'step-icon' }, icon), h('span', { class: 'step-name' }, name), sub ? h('span', { class: 'step-sub' }, sub) : null, extra || null);
}

async function playVideo(ctx) {
  stopSpeaking();
  if (videoListenerOff) videoListenerOff();
  videoListenerOff = on('videoClosed', ({ key, fraction }) => {
    if (key !== ctx.key) return;
    videoListenerOff();
    videoListenerOff = null;
    store.markVideo(ctx.key, fraction);
    if (fraction >= 0.6) { sfx.star(); toast('🎬 Great watching!'); }
    if (location.hash === ctx.base) go(ctx.base);
  });
  openVideo(ctx.key, ctx.lesson.title).catch((e) => toast('Could not play the video: ' + e.message));
}

function noVideo(ctx) {
  const oak = ctx.lesson.video && ctx.lesson.video.oak;
  modal({
    title: oak ? '🎬 Video not added yet' : '🎬 No video for this lesson',
    body: h('p', null, oak
      ? 'This lesson has an Oak National Academy video. A grown-up can add it in the Parent Zone (Videos), or right now from this iPad.'
      : 'This lesson has no video. You can still Learn, Play and Check! A grown-up can add any video for it.'),
    actions: [
      { label: 'OK', cls: 'btn-grey' },
      { label: '🔒 Add a video', cls: 'btn-blue', onClick: () => parentGate(() => addVideoForLesson(ctx.key, () => go(ctx.base))) },
    ],
  });
  if (ctx.cfg.autoRead) speak('Ask a grown-up to add the video.');
}

// ---- story (Egypt lessons) ----------------------------------------------------------
function storyScreen(ctx) {
  const { lesson, subject } = ctx;
  const paras = lesson.story.map((s) => h('p', null, s));
  let reading = false;
  const readBtn = h('button', { class: 'btn btn-yellow btn-big' }, '🔊 Read to me');
  readBtn.addEventListener('click', async () => {
    if (reading) { reading = false; stopSpeaking(); readBtn.textContent = '🔊 Read to me'; return; }
    reading = true;
    readBtn.textContent = '⏸ Stop';
    for (let i = 0; i < paras.length && reading; i++) {
      paras.forEach((p, k) => p.classList.toggle('reading', k === i));
      paras[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
      const ok = await speak(lesson.story[i]);
      if (!ok) break;
    }
    paras.forEach((p) => p.classList.remove('reading'));
    reading = false;
    readBtn.textContent = '🔊 Read to me';
  });
  const el = screen({
    title: `📖 ${lesson.title}`, color: subject.color,
    back: () => { stopSpeaking(); go(ctx.base); },
    body: [
      h('div', { class: 'lesson-hero' }, h('span', { class: 'big-emoji' }, lesson.emoji)),
      h('div', { class: 'story-box' }, paras),
      h('div', { class: 'row center', style: { marginTop: '20px' } }, readBtn,
        h('button', { class: 'btn btn-green btn-big', onclick: () => { stopSpeaking(); store.markVideo(ctx.key, 1); sfx.star(); go(ctx.base); } }, '✓ Finished')),
    ],
  });
  if (ctx.cfg.autoRead) setTimeout(() => readBtn.click(), 500);
  return el;
}

// ---- learn cards ------------------------------------------------------------------
function learnScreen(ctx) {
  const { lesson, subject, cfg } = ctx;
  const cards = [];
  cards.push({ kind: 'Today we will learn', emoji: lesson.emoji, word: lesson.title, text: lesson.outcome, say: `${lesson.title}. ${lesson.outcome || ''}` });
  const kws = (lesson.keywords || []).filter((k) => k.w).slice(0, cfg.keywords);
  for (const k of kws) cards.push({ kind: 'Key word', emoji: k.e || '🔤', word: k.w, text: k.m, say: `${k.w}. ${k.m}` });
  const points = (lesson.keyPoints || []).filter((p) => cfg.age >= 6 || p.split(' ').length <= (cfg.age === 3 ? 14 : 20)).slice(0, cfg.keyPoints);
  for (const p of points) cards.push({ kind: 'Remember', emoji: '💡', text: p, say: p });
  cards.push({ kind: 'Well done!', emoji: '🌟', word: 'You learned it!', text: 'Now let\'s play some games!', say: 'Well done! Now let\'s play some games!', end: true });

  let i = 0;
  const holder = h('div', { style: { width: '100%' } });
  const dots = h('div', { class: 'dots' });
  const prev = h('button', { class: 'btn btn-grey btn-big', onclick: () => show(i - 1) }, '◀');
  const nextBtn = h('button', { class: 'btn btn-accent btn-big', onclick: () => show(i + 1) }, 'Next ▶');
  function show(k) {
    if (k < 0) return;
    if (k >= cards.length) { store.markLearn(ctx.key); go(ctx.base + '/play'); return; }
    i = k;
    sfx.flip();
    const c = cards[i];
    holder.replaceChildren(h('div', { class: 'learn-card' },
      h('div', { class: 'lc-kind' }, c.kind),
      h('div', { class: 'lc-emoji' }, c.emoji),
      c.word ? h('div', { class: 'lc-word' }, c.word) : null,
      c.text ? h('div', { class: 'lc-text' + (c.word ? ' small' : '') }, c.text) : null,
      sayBtn(c.say)));
    dots.replaceChildren(...cards.map((_, k2) => h('div', { class: 'dot' + (k2 === i ? ' on' : '') })));
    prev.disabled = i === 0;
    nextBtn.textContent = c.end ? '🎮 Play!' : 'Next ▶';
    if (c.end) store.markLearn(ctx.key);
    if (cfg.autoRead || i > 0) speak(c.say);
  }
  // swipe left/right
  let sx = null;
  holder.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  holder.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (dx < -60) show(i + 1); else if (dx > 60) show(i - 1); });
  const el = screen({
    title: `💡 ${lesson.title}`, color: subject.color,
    back: () => go(ctx.base),
    body: h('div', { class: 'learn-stage' }, holder, dots, h('div', { class: 'learn-nav' }, prev, nextBtn)),
  });
  setTimeout(() => show(0), 50);
  return el;
}

// ---- games ---------------------------------------------------------------------------
function playScreen(ctx) {
  const { subject, lesson, key } = ctx;
  const rec = store.lessonState(key) || { games: {} };
  const games = playableGames(ctx);
  const cards = games.map(({ g, i }) => h('button', { class: 'game-card', onclick: () => { sfx.tap(); go(`${ctx.base}/play/${i}`); } },
    h('span', { class: 'gi' }, g.icon || '🎮'), h('span', { class: 'gn' }, g.title || 'Game'),
    rec.games && rec.games[i] != null ? stars(rec.games[i]) : h('span', { class: 'hint-text' }, 'New!')));
  const el = screen({
    title: `🎮 Games: ${lesson.title}`, color: subject.color,
    back: () => go(ctx.base),
    body: [
      games.length ? h('div', { class: 'games-grid' }, cards) : h('p', { class: 'empty-note' }, 'No games for this lesson at your level. Try the Check!'),
      h('div', { class: 'row center', style: { marginTop: '26px' } }, h('button', { class: 'btn btn-green btn-big', onclick: () => go(ctx.base + '/check') }, '✅ Check time!')),
    ],
  });
  if (ctx.cfg.autoRead) setTimeout(() => speak('Pick a game to play!'), 300);
  return el;
}

function gameScreen(ctx, index) {
  const game = lessonGames(ctx.lesson)[index];
  if (!game || !canPlay(game, ctx.lesson, ctx.cfg)) return go(ctx.base + '/play', true);
  return openGame({
    game, lesson: ctx.lesson, lessonKey: ctx.key, cfg: ctx.cfg, color: ctx.subject.color,
    onExit: (result, replay) => {
      if (result) {
        store.markGame(ctx.key, index, result.stars);
        const newlyDone = store.evaluateDone(ctx.key, playableGames(ctx).length);
        if (newlyDone) { awardSticker(ctx); return go(ctx.base + '/complete'); }
      }
      if (replay) return go(`${ctx.base}/play/${index}`);
      go(ctx.base + '/play');
    },
  });
}

// ---- check ---------------------------------------------------------------------------
export function pickCheckQuestions(lesson, cfg, r = rng()) {
  const sortYoung = (qs) => (cfg.age <= 4 ? [...qs].sort((a, b) => friendliness(b) - friendliness(a)) : r.shuffle(qs));
  let qs = sortYoung((lesson.quiz?.exit || []).filter((q) => suitable(q, cfg)));
  if (qs.length < cfg.checkQuestions) qs = qs.concat(sortYoung((lesson.quiz?.starter || []).filter((q) => suitable(q, cfg))));
  if (qs.length < cfg.checkQuestions) qs = qs.concat(keywordQuestions([lesson], cfg, r));
  const n = Math.min(cfg.checkQuestions, qs.length);
  return cfg.age <= 4 ? qs.slice(0, n) : r.shuffle(qs.slice(0, Math.max(n, Math.min(qs.length, n + 2)))).slice(0, n);
}

function checkScreen(ctx) {
  const questions = pickCheckQuestions(ctx.lesson, ctx.cfg);
  if (!questions.length) {
    store.markCheck(ctx.key, 1, 1);
    const newlyDone = store.evaluateDone(ctx.key, playableGames(ctx).length);
    if (newlyDone) awardSticker(ctx);
    return go(ctx.base + (newlyDone ? '/complete' : ''), true);
  }
  return openGame({
    game: { type: 'quiz', title: 'Check your learning', icon: '✅', questions }, lessonKey: ctx.key,
    lesson: ctx.lesson, cfg: ctx.cfg, color: ctx.subject.color,
    onExit: (result, replay) => {
      if (result) {
        store.markCheck(ctx.key, result.correct, result.total);
        const newlyDone = store.evaluateDone(ctx.key, playableGames(ctx).length);
        if (newlyDone) { awardSticker(ctx); return go(ctx.base + '/complete'); }
      }
      if (replay) return go(ctx.base + '/check');
      go(ctx.base);
    },
  });
}

function awardSticker(ctx) {
  const pool = STICKERS[ctx.sub] || ['⭐', '🌟', '🎈', '🎁'];
  ctx.sticker = pool[Math.floor(Math.random() * pool.length)];
  store.addSticker(ctx.sticker);
}

function lessonComplete(ctx) {
  const pr = store.prog();
  const sticker = (pr.stickers[pr.stickers.length - 1] || {}).s || '⭐';
  const idx = ctx.meta.lessons.findIndex((x) => x.id === ctx.lesson.id);
  const next = ctx.meta.lessons[idx + 1];
  celebrate({
    title: 'Lesson complete!', subtitle: 'You earned a new sticker!', emoji: sticker, starCount: (store.lessonState(ctx.key)?.check?.stars) ?? 3,
    say: `Hooray! You finished ${ctx.lesson.title}. Here is a sticker for your book!`,
    buttons: [
      next ? { label: 'Next lesson →', cls: 'btn-green', onClick: () => go(`#/l/${ctx.st}/${ctx.sub}/${ctx.u}/${next.id}`) }
        : { label: '🏆 Unit quiz', cls: 'btn-yellow', onClick: () => go(`#/x/${ctx.st}/${ctx.sub}/${ctx.u}`) },
      { label: '📒 My stickers', cls: 'btn-white', onClick: () => go('#/stickers') },
    ],
  });
  history.replaceState(null, '', ctx.base);
}

export { plural, emojiOrImage, speakAll };
