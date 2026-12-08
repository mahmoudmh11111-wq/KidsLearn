// Children, progress and settings. Saved to a file by the iPad app (and to localStorage in a browser).
import { call, loadSavedState } from './bridge.js';
import { debounce, uid, todayISO } from './util.js';

const DEFAULT_SETTINGS = {
  voice: 'natural',     // 'natural' (Kokoro voice, works offline) or 'ipad' (the iPad's own voice)
  speechRate: 0.42,      // iPad voice speed (0.5 = normal adult speed)
  accent: 'en-GB',       // Oak lessons use British English
  sounds: true,
  talk: true,           // 'Talk to Ollie' (microphone, understood on the iPad only)
  examUnlock: 'lessons', // 'lessons' = after every lesson in the unit is done, 'always'
  lessonOrder: 'free',   // 'free' or 'inOrder'
  showLessonText: true,  // lets older children read the lesson text
  captions: 'auto',      // video captions: 'auto' (on for age 6), 'on', 'off'
  readAlong: 'auto',     // transcript panel beside the video: 'auto' (on for age 6), 'on', 'off'
  captionSize: 1,        // 0.85 normal, 1 big, 1.3 huge
};

/** Should this child see captions / the Read along panel? */
export function videoOptions(age) {
  const s = state.settings;
  const pick = (v) => (v === 'on' ? true : v === 'off' ? false : Number(age) >= 6);
  return { captions: pick(s.captions), readAlong: pick(s.readAlong), captionScale: Number(s.captionSize) || 1 };
}

export const AVATARS = ['🦁', '🐯', '🐼', '🐨', '🦊', '🐸', '🐵', '🦄', '🐙', '🐳', '🦋', '🐞', '🐢', '🦉', '🐧', '🐰', '🚀', '⚽', '🌟', '🌈'];
export const COLORS = ['#EF476F', '#118AB2', '#06D6A0', '#FF9F1C', '#7B61FF', '#F3722C', '#43AA8B', '#F15BB5'];

let state = normalize(loadSavedState());
const listeners = new Set();

function normalize(s) {
  const base = { v: 1, profiles: [], active: null, progress: {}, settings: { ...DEFAULT_SETTINGS } };
  if (!s || typeof s !== 'object') return base;
  return {
    ...base,
    ...s,
    settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
    profiles: Array.isArray(s.profiles) ? s.profiles : [],
    progress: s.progress && typeof s.progress === 'object' ? s.progress : {},
  };
}

const persist = debounce(() => saveNow(), 400);
export function saveNow() {
  const json = JSON.stringify(state);
  return call('saveState', { json }).catch((e) => console.warn('save failed', e));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

function changed() {
  persist();
  for (const fn of listeners) fn(state);
}
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const getState = () => state;
export const settings = () => state.settings;
export function setSetting(k, v) { state.settings[k] = v; changed(); }

// ---- children ----------------------------------------------------------------
export const profiles = () => state.profiles;
export const activeProfile = () => state.profiles.find((p) => p.id === state.active) || null;

export function addProfile({ name, avatar, age, color }) {
  const p = { id: uid(), name: name.trim() || 'Friend', avatar: avatar || AVATARS[0], age: Number(age) || 6, color: color || COLORS[0], created: todayISO() };
  state.profiles.push(p);
  state.progress[p.id] = emptyProgress();
  changed();
  return p;
}
export function updateProfile(id, patch) {
  const p = state.profiles.find((x) => x.id === id);
  if (p) { Object.assign(p, patch); changed(); }
}
export function removeProfile(id) {
  state.profiles = state.profiles.filter((p) => p.id !== id);
  delete state.progress[id];
  if (state.active === id) state.active = null;
  changed();
}
export function setActive(id) { state.active = id; changed(); }

function emptyProgress() { return { lessons: {}, exams: {}, stickers: [], stars: 0, minutes: 0, last: null, review: [] }; }
export function prog(pid = state.active) {
  if (!pid) return emptyProgress();
  if (!state.progress[pid]) state.progress[pid] = emptyProgress();
  const p = state.progress[pid];
  p.lessons ||= {}; p.exams ||= {}; p.stickers ||= []; p.stars ||= 0; p.review ||= [];
  return p;
}

// ---- lessons -------------------------------------------------------------------
export function lessonState(key, pid) { return prog(pid).lessons[key] || null; }

function lessonRec(key) {
  const p = prog();
  p.lessons[key] ||= { games: {}, learn: false, check: null, video: 0, done: false };
  p.last = key;
  return p.lessons[key];
}

/** A drawing was finished for a lesson (or 'free' drawing): +1 star. */
export function markDraw(key) { if (key) { const r = lessonRec(key); r.draw = (r.draw || 0) + 1; r.ts = Date.now(); } prog().stars = (prog().stars || 0) + 1; changed(); }
export function markLearn(key) { const r = lessonRec(key); r.learn = true; r.ts = Date.now(); changed(); }
export function markVideo(key, fraction) {
  const r = lessonRec(key);
  r.video = Math.max(r.video || 0, fraction || 0);
  r.ts = Date.now();
  changed();
}
/** Returns how many new stars were earned. */
export function markGame(key, index, stars) {
  const r = lessonRec(key);
  const before = r.games[index] || 0;
  r.games[index] = Math.max(before, stars);
  r.ts = Date.now();
  const gained = Math.max(0, stars - before);
  prog().stars += gained;
  changed();
  return gained;
}
export function markCheck(key, correct, total) {
  const r = lessonRec(key);
  const stars = starsFor(correct, total);
  const before = r.check ? r.check.stars : 0;
  r.check = { correct, total, stars: Math.max(before, stars), date: todayISO() };
  r.ts = Date.now();
  prog().stars += Math.max(0, stars - before);
  changed();
  return stars;
}

/** A lesson is complete when the child has done Learn, at least one game and the Check quiz. */
export function evaluateDone(key, gameCount) {
  const r = lessonRec(key);
  const gamesPlayed = Object.keys(r.games).length;
  const wasDone = r.done;
  r.done = !!(r.learn && r.check && (gamesPlayed >= Math.min(1, gameCount)));
  changed();
  return r.done && !wasDone; // true the first time it becomes complete
}

export function starsFor(correct, total) {
  if (!total) return 3;
  const pct = correct / total;
  return pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
}

// ---- exams ---------------------------------------------------------------------
export function examState(ukey, pid) { return prog(pid).exams[ukey] || null; }
export function recordExam(ukey, correct, total) {
  const p = prog();
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const stars = starsFor(correct, total);
  const rec = p.exams[ukey] || { best: 0, attempts: 0, stars: 0, history: [] };
  rec.attempts += 1;
  rec.last = pct;
  rec.history = [...(rec.history || []), { date: todayISO(), pct }].slice(-10);
  const improved = pct > rec.best;
  rec.best = Math.max(rec.best, pct);
  const gained = Math.max(0, stars - (rec.stars || 0));
  rec.stars = Math.max(rec.stars || 0, stars);
  p.stars += gained;
  p.exams[ukey] = rec;
  changed();
  return { pct, stars, improved, passed: pct >= 50 };
}



// ---- spaced retrieval -----------------------------------------------------------
// Missed questions become short, private review cards stored only on this iPad.
export function dueReviews(pid = state.active) {
  const items = prog(pid).review || [];
  const today = todayISO();
  return items.filter((x) => !x.due || x.due <= today).sort((a, b) => (a.due || '').localeCompare(b.due || '') || (b.misses || 0) - (a.misses || 0));
}

export function recordMissedQuestion(lessonKey, lessonTitle, question) {
  if (!question || !question.q || !Array.isArray(question.o)) return;
  const p = prog();
  const correct = question.o.find((o) => o.c);
  if (!correct) return;
  const id = `${lessonKey || 'lesson'}::${String(question.q).slice(0, 120).toLowerCase()}`;
  const existing = p.review.find((x) => x.id === id);
  const item = {
    id, lessonKey: lessonKey || '', lessonTitle: lessonTitle || 'Earlier lesson',
    q: String(question.q).slice(0, 240), qi: question.qi || '',
    o: question.o.slice(0, 6).map((o) => ({ t: String(o.t || '').slice(0, 100), e: o.e || '', i: o.i || '', c: !!o.c })),
    misses: (existing?.misses || 0) + 1, interval: 1, due: todayISO(), last: todayISO(),
  };
  if (existing) Object.assign(existing, item); else p.review.push(item);
  // Keep the review deck small and useful on a shared family iPad.
  // (keep the 80 most urgent: soonest due first, then the most-missed)
  p.review = p.review.map((x, i) => [x, i])
    .sort(([a, i], [b, j]) => (a.due || '').localeCompare(b.due || '') || (b.misses || 0) - (a.misses || 0) || j - i)
    .slice(0, 80).map(([x]) => x);
  changed();
}

export function recordReviewResult(id, correct) {
  const items = prog().review;
  const item = items.find((x) => x.id === id);
  if (!item) return;
  const intervals = [1, 3, 7, 14, 30];
  item.interval = correct ? Math.min(30, intervals[Math.min(intervals.indexOf(item.interval) + 1, intervals.length - 1)] || 3) : 1;
  item.last = todayISO();
  const due = new Date();
  due.setDate(due.getDate() + item.interval);
  item.due = due.toISOString().slice(0, 10);
  if (correct) item.misses = Math.max(0, (item.misses || 1) - 1);
  else item.misses = (item.misses || 0) + 1;
  changed();
}

// ---- stickers ------------------------------------------------------------------
export function addSticker(sticker) {
  const p = prog();
  p.stickers.push({ s: sticker, date: todayISO() });
  changed();
}

export function addMinutes(min) { prog().minutes = (prog().minutes || 0) + min; changed(); }

// ---- backup --------------------------------------------------------------------
export const exportState = () => JSON.stringify({ ...state, exported: new Date().toISOString(), app: 'kidslearn' }, null, 1);
export function importState(text) {
  const data = JSON.parse(text);
  if (!data || data.app !== 'kidslearn' || !Array.isArray(data.profiles)) throw new Error('This is not a Kids Learn backup file.');
  state = normalize(data);
  changed();
}
export function resetProgress(pid) { state.progress[pid] = emptyProgress(); changed(); }

// ---- Talk to Ollie: what Ollie remembers about each child (favourites, pets…), kept on this iPad ----
export function ollieMemory(pid = state.active) {
  const p = prog(pid);
  p.ollie = p.ollie || { facts: {} };
  return p.ollie;
}
export function rememberForOllie(key, value, pid = state.active) {
  const m = ollieMemory(pid);
  if (value === null || value === undefined || value === '') delete m.facts[key];
  else m.facts[key] = String(value).slice(0, 40);
  changed();
}
export function forgetOllieMemory(pid = state.active) { ollieMemory(pid).facts = {}; changed(); }
/** Stars won in Ollie's talking games. */
export function addTalkStars(n = 1) { prog().stars = (prog().stars || 0) + n; changed(); }
/** Lessons this child opened most recently (newest first), for Ollie's quiz and word games. */
export function recentLessonKeys(limit = 12, pid = state.active) {
  return Object.entries(prog(pid).lessons || {}).filter(([, r]) => r && r.ts)
    .sort((a, b) => b[1].ts - a[1].ts).slice(0, limit).map(([k]) => k);
}
