// Child screens: choose who is learning, subjects, units, lessons path, sticker book.
import { h, lessonKey, unitKey, plural } from '../util.js';
import { go } from '../nav.js';
import { stages, getStage, getSubject, getUnitMeta } from '../content.js';
import * as store from '../store.js';
import { ageGroup, AGE_GROUPS } from '../age.js';
import { screen, ring, progressBar, stars, modal, sayBtn, toast } from '../ui.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { parentGate } from './parent.js';
import { attachMascot, greet } from '../fun.js';
import { openGame } from '../games/index.js';

// ---- progress helpers --------------------------------------------------------
export function unitProgress(stageId, subjectId, unit, pid) {
  const lessons = unit.lessons || [];
  let done = 0, starSum = 0;
  for (const l of lessons) {
    const st = store.lessonState(lessonKey(stageId, subjectId, unit.id, l.id), pid);
    if (st && st.done) done++;
    if (st && st.check) starSum += st.check.stars;
  }
  const exam = store.examState(unitKey(stageId, subjectId, unit.id), pid);
  return { done, total: lessons.length, pct: lessons.length ? done / lessons.length : 0, exam, starSum };
}
export function subjectProgress(stageId, subject, pid) {
  let done = 0, total = 0, exams = 0;
  for (const u of subject.units) {
    const p = unitProgress(stageId, subject.id, u, pid);
    done += p.done; total += p.total; if (p.exam && p.exam.best >= 50) exams++;
  }
  return { done, total, pct: total ? done / total : 0, exams };
}

function topRight() {
  const p = store.activeProfile();
  const pr = store.prog();
  return [
    h('button', { class: 'star-chip', onclick: () => go('#/stickers') }, '⭐ ', String(pr.stars || 0)),
    h('button', { class: 'icon-btn', 'aria-label': 'Sticker book', onclick: () => go('#/stickers') }, '📒'),
    h('button', { class: 'icon-btn', 'aria-label': 'My drawings', onclick: () => go('#/drawings') }, '🎨'),
    h('button', { class: 'kid-chip', onclick: () => { store.setActive(null); go('#/profiles'); } },
      h('span', { class: 'av', style: { background: p.color } }, p.avatar), p.name),
  ];
}

// ---- who is learning? --------------------------------------------------------
export function viewProfiles() {
  const list = store.profiles();
  const cards = list.map((p) => {
    const g = ageGroup(p.age);
    return h('button', { class: 'profile-card', style: { borderColor: p.color }, onclick: () => {
      sfx.star();
      store.setActive(p.id);
      speak(`Hello ${p.name}! Let's learn!`);
      go('#/home');
    } },
      h('div', { class: 'profile-avatar', style: { background: p.color + '33' } }, p.avatar),
      h('div', { class: 'profile-name' }, p.name),
      h('div', { class: 'profile-level' }, `${g.icon} ${g.level} · ${g.label}`));
  });
  cards.push(h('button', { class: 'profile-card add', onclick: () => parentGate(() => editProfile()) },
    h('div', { class: 'profile-avatar' }, '＋'), h('div', { class: 'profile-name' }, 'Add child'), h('div', { class: 'profile-level' }, 'For grown-ups')));
  const el = h('section', { class: 'screen' }, h('main', { class: 'content' },
    h('div', { class: 'hello' }, h('h1', null, '⭐ Kids Learn'), h('p', null, list.length ? 'Who is learning today?' : 'Welcome! A grown-up can add each child to start.')),
    h('div', { class: 'profile-grid' }, cards)),
    h('button', { class: 'btn btn-white parent-link', onclick: () => parentGate(() => go('#/parent')) }, '🔒 Parent Zone'));
  if (list.length) setTimeout(() => speak('Who is learning today?'), 300);
  return el;
}

export function editProfile(existing, after) {
  const data = existing ? { ...existing } : { name: '', avatar: store.AVATARS[store.profiles().length % store.AVATARS.length], age: 6, color: store.COLORS[store.profiles().length % store.COLORS.length] };
  const name = h('input', { class: 'text-input', value: data.name, placeholder: 'Child\'s name', maxlength: 20 });
  const avatarGrid = h('div', { class: 'pick-grid' });
  const ageSeg = h('div', { class: 'seg' });
  const colorGrid = h('div', { class: 'pick-grid' });
  const redraw = () => {
    avatarGrid.replaceChildren(...store.AVATARS.map((a) => h('button', { class: 'pick' + (a === data.avatar ? ' on' : ''), onclick: () => { data.avatar = a; redraw(); } }, a)));
    ageSeg.replaceChildren(...Object.values(AGE_GROUPS).map((g) => h('button', { class: data.age === g.age ? 'on' : '', onclick: () => { data.age = g.age; redraw(); } }, `${g.icon} ${g.label}`)));
    colorGrid.replaceChildren(...store.COLORS.map((c) => h('button', { class: 'pick' + (c === data.color ? ' on' : ''), style: { background: c, width: '60px' }, onclick: () => { data.color = c; redraw(); } })));
  };
  redraw();
  modal({
    title: existing ? 'Edit child' : 'Add a child',
    wide: true,
    body: [
      h('div', { class: 'field' }, h('label', null, 'Name'), name),
      h('div', { class: 'field' }, h('label', null, 'Age group'), ageSeg,
        h('p', { style: { margin: '6px 0 0', color: 'var(--ink-soft)', fontSize: '16px' } }, 'Age 3: two big choices, everything read aloud. Age 4: three choices, read aloud. Age 6: full Year 1 level, reads by themselves.')),
      h('div', { class: 'field' }, h('label', null, 'Picture'), avatarGrid),
      h('div', { class: 'field' }, h('label', null, 'Colour'), colorGrid),
    ],
    actions: [
      { label: 'Cancel', cls: 'btn-grey' },
      { label: existing ? 'Save' : 'Add', cls: 'btn-green', onClick: () => {
        if (!name.value.trim()) { toast('Please type a name'); return true; }
        if (existing) store.updateProfile(existing.id, { name: name.value.trim(), avatar: data.avatar, age: data.age, color: data.color });
        else store.addProfile({ name: name.value, avatar: data.avatar, age: data.age, color: data.color });
        if (after) after(); else go('#/profiles', true);
      } },
    ],
  });
  setTimeout(() => name.focus(), 300);
}

// ---- subjects -----------------------------------------------------------------
export function viewHome(stageId) {
  const all = stages();
  const stage = getStage(stageId) || all[0];
  const p = store.activeProfile();
  const pr = store.prog();
  const due = store.dueReviews();
  const tabs = all.length > 1 ? h('div', { class: 'stage-tabs' }, all.map((s) => h('button', { class: 'stage-tab' + (s.id === stage.id ? ' on' : ''), onclick: () => go('#/home/' + s.id) }, `${s.emoji || '🎒'} ${s.title}`))) : null;

  let cont = null;
  if (pr.last) {
    const [st, sub, u, l] = pr.last.split('__');
    const meta = getUnitMeta(st, sub, u);
    const lesson = meta && meta.lessons.find((x) => x.id === l);
    if (lesson) {
      cont = h('button', { class: 'continue-card', onclick: () => go(`#/l/${st}/${sub}/${u}/${l}`) },
        h('span', { class: 'ce' }, lesson.emoji || '📘'),
        h('div', { class: 'ct' }, h('b', null, 'Carry on: ' + lesson.title), h('span', null, getSubject(st, sub)?.title + ' · ' + meta.title)),
        h('span', { class: 'btn btn-green btn-small' }, '▶'));
    }
  }
  const tiles = stage.subjects.map((s) => {
    const sp = subjectProgress(stage.id, s);
    const light = ['#F4B400', '#FFD166'].includes(s.color);
    return h('button', { class: 'subject-tile' + (light ? ' light' : ''), style: { '--c': s.color }, onclick: () => { sfx.tap(); speak(s.title); go(`#/s/${stage.id}/${s.id}`); } },
      h('div', { class: 'subject-emoji' }, s.emoji),
      h('div', { class: 'subject-name' }, s.title),
      h('div', { class: 'subject-sub' }, `${plural(s.units.length, 'unit')} · ${sp.done}/${sp.total} lessons`),
      h('div', { class: 'tile-progress' }, h('div', { style: { width: Math.round(sp.pct * 100) + '%' } })));
  });
  const g = ageGroup(p.age);
  const reviewCard = due.length ? h('button', { class: 'continue-card review-card', onclick: () => startDailyReview(due, p) }, h('span', { class: 'ce' }, '🦉'), h('div', { class: 'ct' }, h('b', null, 'Ollie’s Memory Garden'), h('span', null, `${due.length} little things to practise · just a few minutes`)), h('span', { class: 'btn btn-yellow btn-small' }, '▶ Play')) : null;
  const talkCard = store.settings().talk !== false
    ? h('button', { class: 'continue-card talk-card', onclick: () => { sfx.tap(); go('#/talk'); } },
      h('span', { class: 'ce' }, '🎤'), h('div', { class: 'ct' }, h('b', null, 'Talk to Ollie'), h('span', null, 'Say hello, ask for a joke, or make him dance!')),
      h('span', { class: 'btn btn-blue btn-small' }, '▶'))
    : null;
  const el = screen({
    title: h('span', null, `Hi ${p.name}! `, h('span', { style: { fontSize: '.7em', color: 'var(--ink-soft)' } }, `${g.icon} ${g.level}`)),
    right: topRight(),
    body: h('div', { class: 'wrap' }, tabs, reviewCard, cont, talkCard, h('div', { class: 'subject-grid' }, tiles),
      h('div', { class: 'parent-note' }, h('button', { class: 'btn btn-white btn-small', onclick: () => parentGate(() => go('#/parent')) }, '🔒 Parent Zone'))),
  });
  // Ollie greets the child once per visit; tap him any time for jokes and owl facts.
  const ollie = attachMascot(el, { role: 'home', size: 100 });
  const greetKey = 'kl.greeted.' + p.id;
  if (!sessionStorage.getItem(greetKey)) { sessionStorage.setItem(greetKey, '1'); greet(ollie, 'home'); }
  return el;
}

// A short, child-specific spaced-retrieval session. Questions are generated from
// mistakes made in ordinary lessons and remain on this iPad only.
function startDailyReview(items, profile) {
  const questions = items.slice(0, 8).map((item) => ({
    k: 'mc', reviewId: item.id, q: item.q, qi: item.qi,
    o: item.o.map((o) => ({ ...o, c: !!o.c })),
  }));
  const cfg = ageGroup(profile.age);
  const game = openGame({
    game: { type: 'quiz', title: 'Ollie’s Memory Garden', icon: '🦉', questions, reviewMode: true },
    lesson: { title: 'Ollie’s Memory Garden' }, cfg, color: profile.color,
    onExit: () => go('#/home'),
  });
  document.getElementById('app').replaceChildren(game);
  if (cfg.autoRead) speak(`Let's help Ollie remember! We have ${questions.length} things to practise.`);
}

// ---- units ----------------------------------------------------------------------
export function viewSubject(stageId, subjectId) {
  const subject = getSubject(stageId, subjectId);
  if (!subject) return go('#/home', true);
  const cards = subject.units.map((u, i) => {
    const up = unitProgress(stageId, subjectId, u);
    const passed = up.exam && up.exam.best >= 50;
    return h('button', { class: 'unit-card', onclick: () => { sfx.tap(); go(`#/u/${stageId}/${subjectId}/${u.id}`); } },
      h('div', { class: 'unit-num' }, u.emoji || String(i + 1)),
      h('div', { class: 'unit-info' },
        h('div', { class: 'unit-title' }, `${i + 1}. ${u.title}`),
        h('div', { class: 'unit-meta' }, progressBar(up.pct, subject.color), `${up.done}/${up.total}`, up.exam ? stars(up.exam.stars || 0) : null)),
      h('div', { class: 'unit-trophy' + (passed ? '' : ' dim') }, '🏆'));
  });
  return screen({
    title: `${subject.emoji} ${subject.title}`, color: subject.color,
    back: () => go('#/home/' + stageId),
    right: [sayBtn(subject.title)],
    body: h('div', { class: 'unit-list' }, cards,
      subject.source ? h('p', { class: 'hint-text' }, 'Lessons from ' + subject.source) : null),
  });
}

export function viewUnit(stageId, subjectId, unitId) {
  const subject = getSubject(stageId, subjectId);
  const unit = getUnitMeta(stageId, subjectId, unitId);
  if (!subject || !unit) return go('#/home', true);
  const s = store.settings();
  const up = unitProgress(stageId, subjectId, unit);
  let prevDone = true;
  const stones = unit.lessons.map((l, i) => {
    const st = store.lessonState(lessonKey(stageId, subjectId, unitId, l.id));
    const done = !!(st && st.done);
    const locked = s.lessonOrder === 'inOrder' && !prevDone;
    prevDone = done;
    return h('button', { class: 'stone' + (done ? ' done' : '') + (locked ? ' locked' : ''), onclick: () => {
      if (locked) { sfx.wrong(); speak('Finish the lesson before this one first!'); return; }
      sfx.tap();
      go(`#/l/${stageId}/${subjectId}/${unitId}/${l.id}`);
    } },
      h('div', { class: 'stone-circle' }, l.emoji || '📘', h('span', { class: 'stone-num' }, i + 1)),
      done ? h('span', { class: 'check-badge' }, '✅') : null,
      h('div', { class: 'stone-title' }, l.title),
      st && st.check ? stars(st.check.stars) : h('div', { class: 'stone-icons' }, locked ? '🔒' : ''));
  });
  const examOpen = s.examUnlock === 'always' || up.done === up.total;
  const ex = up.exam;
  stones.push(h('button', { class: 'stone exam' + (examOpen ? '' : ' locked'), onclick: () => {
    if (!examOpen) { sfx.wrong(); speak(`Finish all ${up.total} lessons to open the big quiz!`); toast(`Finish all lessons to unlock the unit quiz (${up.done}/${up.total})`); return; }
    sfx.tap();
    go(`#/x/${stageId}/${subjectId}/${unitId}`);
  } },
    h('div', { class: 'stone-circle' }, examOpen ? '🏆' : '🔒'),
    h('div', { class: 'stone-title' }, 'Unit quiz'),
    ex ? h('div', null, stars(ex.stars || 0), h('div', { class: 'hint-text' }, `Best ${ex.best}%`)) : h('div', { class: 'hint-text' }, examOpen ? 'Ready!' : `${up.done}/${up.total} lessons`)));
  return screen({
    title: unit.title, color: subject.color,
    back: () => go(`#/s/${stageId}/${subjectId}`),
    right: [sayBtn(unit.title)],
    body: [
      h('div', { class: 'unit-hero' }, h('span', { class: 'big-emoji' }, unit.emoji || subject.emoji),
        h('div', null, h('b', { style: { fontSize: '24px' } }, `${subject.title} · Unit ${unit.order || ''}`),
          h('p', null, `${up.done} of ${up.total} lessons done`), progressBar(up.pct, subject.color))),
      h('div', { class: 'path' }, stones),
    ],
  });
}

// ---- stickers -------------------------------------------------------------------
export function viewStickers() {
  const pr = store.prog();
  const p = store.activeProfile();
  const got = pr.stickers || [];
  const slots = Math.max(24, Math.ceil((got.length + 6) / 6) * 6);
  const items = [];
  for (let i = 0; i < slots; i++) items.push(got[i] ? h('div', { class: 'sticker', title: got[i].date }, got[i].s) : h('div', { class: 'sticker empty' }));
  let lessonsDone = 0, examsPassed = 0;
  for (const v of Object.values(pr.lessons || {})) if (v.done) lessonsDone++;
  for (const v of Object.values(pr.exams || {})) if (v.best >= 50) examsPassed++;
  return screen({
    title: `📒 ${p.name}'s sticker book`,
    back: () => go('#/home'),
    body: h('div', { class: 'wrap' },
      h('div', { class: 'row center', style: { marginBottom: '20px' } },
        h('span', { class: 'star-chip' }, `⭐ ${pr.stars || 0} stars`),
        h('span', { class: 'star-chip', style: { background: '#C7F9E5' } }, `✅ ${lessonsDone} lessons`),
        h('span', { class: 'star-chip', style: { background: '#FFE3B3' } }, `🏆 ${examsPassed} unit quizzes`)),
      got.length ? null : h('p', { class: 'empty-note' }, 'Finish a lesson to get your first sticker!'),
      h('div', { class: 'sticker-book' }, items)),
  });
}
