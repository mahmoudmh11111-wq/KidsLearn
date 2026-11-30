// Small helpers shared by every screen and game.

/** Creates an element: h('div', {class: 'x', onclick: fn}, 'text', child, [more]) */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
        }
      }
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Deterministic random numbers (so a game can be replayed the same way if needed). */
export function rng(seed = Date.now()) {
  let s = (typeof seed === 'string' ? hashCode(seed) : seed) >>> 0 || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  next.int = (a, b) => a + Math.floor(next() * (b - a + 1)); // inclusive
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  next.sample = (arr, n) => next.shuffle(arr).slice(0, n);
  return next;
}

export function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const shuffle = (arr) => rng(Math.random() * 1e9)
  .shuffle(arr);

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/** Lower-case, no punctuation — for comparing typed answers and file names. */
export function norm(s) {
  return String(s || '').toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
export const stripEmoji = (s) => String(s || '').replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim();

/** Text cleaned for reading aloud: no emoji, no underscores for blanks, no markdown. */
export function speakable(s) {
  return stripEmoji(s)
    .replace(/_{2,}/g, ' blank ')
    .replace(/\{\{\s*\}\}/g, ' blank ')
    .replace(/[*#`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function plural(n, one, many) { return `${n} ${n === 1 ? one : (many || one + 's')}`; }

export function formatBytes(b) {
  if (!b) return '0 MB';
  if (b > 1e9) return (b / 1e9).toFixed(1) + ' GB';
  return Math.max(1, Math.round(b / 1e6)) + ' MB';
}

export function todayISO() { return new Date().toISOString().slice(0, 10); }

export function uid() { return Math.random().toString(36).slice(2, 10); }

/** Lesson key used for progress and video file names (safe as a file name). */
export const lessonKey = (stage, subject, unit, lesson) => [stage, subject, unit, lesson].join('__');
export const unitKey = (stage, subject, unit) => [stage, subject, unit].join('__');
