// Shared screen pieces: top bar, buttons, stars, pop-ups, confetti, read-aloud buttons.
import { h, $, sleep } from './util.js';
import { create as createConfetti } from './vendor/confetti.module.js';
import { speak, stopSpeaking } from './speech.js';
import { sfx } from './sfx.js';

const layer = () => document.getElementById('layer');

/** A full screen with a top bar. */
export function screen({ title, back, color, right, body, cls }) {
  const bar = h('header', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn back', 'aria-label': 'Back', onclick: () => { sfx.tap(); stopSpeaking(); back(); } }, '←') : h('span', { class: 'icon-spacer' }),
    h('div', { class: 'topbar-title' }, title || ''),
    h('div', { class: 'topbar-right' }, right || []),
  );
  const el = h('section', { class: 'screen ' + (cls || '') }, bar, h('main', { class: 'content' }, body));
  if (color) el.style.setProperty('--accent', color);
  return el;
}

/** 🔊 button that reads text aloud. */
export function sayBtn(text, cls = '') {
  return h('button', {
    class: 'say-btn ' + cls, 'aria-label': 'Listen',
    onclick: (e) => { e.stopPropagation(); sfx.tap(); speak(typeof text === 'function' ? text() : text); },
  }, '🔊');
}

export function stars(n, max = 3, cls = '') {
  return h('span', { class: 'stars ' + cls, 'aria-label': `${n} of ${max} stars` },
    Array.from({ length: max }, (_, i) => h('span', { class: i < n ? 'star on' : 'star' }, '★')));
}

/** Circular progress ring with something in the middle. */
export function ring(pct, color, inner, size = 64) {
  const r = 26, c = 2 * Math.PI * r;
  const svg = `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="rgba(0,0,0,.08)" stroke-width="7"/>
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"
      stroke-dasharray="${(c * Math.max(0, Math.min(1, pct))).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`;
  return h('div', { class: 'ring', style: { width: size + 'px', height: size + 'px' } }, h('div', { html: svg }), h('div', { class: 'ring-inner' }, inner));
}

export function progressBar(pct, color) {
  return h('div', { class: 'pbar' }, h('div', { class: 'pbar-fill', style: { width: Math.round(Math.max(0, Math.min(1, pct)) * 100) + '%', background: color || 'var(--accent)' } }));
}

export function toast(msg, ms = 2200) {
  const t = h('div', { class: 'toast' }, msg);
  layer().appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, ms);
}

/** Pop-up window. Returns {el, close}. */
export function modal({ title, body, actions = [], wide = false, onClose, dismissable = true }) {
  const close = () => { wrap.classList.remove('show'); setTimeout(() => wrap.remove(), 250); onClose && onClose(); };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : '') },
    title ? h('h2', { class: 'modal-title' }, title) : null,
    h('div', { class: 'modal-body' }, body),
    actions.length ? h('div', { class: 'modal-actions' }, actions.map((a) =>
      h('button', { class: 'btn ' + (a.cls || 'btn-blue'), onclick: async () => { if (a.onClick) { const keep = await a.onClick(close); if (keep === true) return; } close(); } }, a.label))) : null,
  );
  const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (dismissable && e.target === wrap) close(); } }, box);
  layer().appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  return { el: box, close };
}

export function confirmBox(message, okLabel = 'Yes', cancelLabel = 'Cancel') {
  return new Promise((resolve) => {
    modal({
      title: message, body: null, onClose: () => resolve(false),
      actions: [{ label: cancelLabel, cls: 'btn-grey', onClick: () => resolve(false) }, { label: okLabel, cls: 'btn-pink', onClick: () => resolve(true) }],
    });
  });
}

/** Busy spinner over everything. Returns a function that hides it. */
export function busy(message = 'Please wait…') {
  const el = h('div', { class: 'busy' }, h('div', { class: 'busy-box' }, h('div', { class: 'spinner' }), h('div', { class: 'busy-msg' }, message)));
  layer().appendChild(el);
  return (newMsg) => {
    if (typeof newMsg === 'string') { $('.busy-msg', el).textContent = newMsg; return; }
    el.remove();
  };
}

/** Confetti and stars bursting from both sides (canvas-confetti, ISC licence). */
export function confetti(duration = 2200) {
  const canvas = h('canvas', { class: 'confetti' });
  layer().appendChild(canvas);
  const fire = createConfetti(canvas, { resize: true, useWorker: false });
  const colors = ['#FF5C8A', '#FFC93C', '#22C55E', '#3D7BFF', '#8B5CF6', '#FF8A3D'];
  const end = performance.now() + duration;
  fire({ particleCount: 90, spread: 100, startVelocity: 48, origin: { x: 0.5, y: 0.65 }, colors, scalar: 1.1 });
  const sides = () => {
    fire({ particleCount: 4, angle: 60, spread: 60, startVelocity: 58, origin: { x: 0, y: 0.75 }, colors });
    fire({ particleCount: 4, angle: 120, spread: 60, startVelocity: 58, origin: { x: 1, y: 0.75 }, colors });
    fire({ particleCount: 2, spread: 80, startVelocity: 30, origin: { x: Math.random(), y: 0 }, shapes: ['star'], colors: ['#FFC93C', '#FFD966'], scalar: 1.4, gravity: 0.8 });
    if (performance.now() < end) requestAnimationFrame(sides);
    else setTimeout(() => { fire.reset(); canvas.remove(); }, 2600);
  };
  requestAnimationFrame(sides);
}

/** Big celebration card at the end of a game, check or exam. */
export function celebrate({ title, subtitle, starCount = 3, emoji = '🎉', buttons = [], say }) {
  sfx.win();
  if (starCount >= 2) confetti();
  const box = h('div', { class: 'celebrate' },
    h('div', { class: 'celebrate-emoji' }, emoji),
    h('h2', null, title),
    subtitle ? h('p', { class: 'celebrate-sub' }, subtitle) : null,
    stars(starCount, 3, 'big'),
    h('div', { class: 'celebrate-buttons' }, buttons.map((b) => h('button', { class: 'btn ' + (b.cls || 'btn-green'), onclick: () => { sfx.tap(); close(); b.onClick(); } }, b.label))),
  );
  const wrap = h('div', { class: 'modal-wrap show celebrate-wrap' }, box);
  const close = () => wrap.remove();
  layer().appendChild(wrap);
  import('./fun.js').then((f) => f.animateCelebration(box)).catch(() => {});
  if (say) setTimeout(() => speak(say), 400);
  return close;
}

/** Shake an element (wrong answer). */
export async function shake(el) {
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  await sleep(450); el.classList.remove('shake');
}

export function emojiOrImage(item, cls = '') {
  if (item.i) return h('img', { class: 'pic ' + cls, src: item.i, alt: item.t || '', draggable: 'false' });
  if (item.e) return h('span', { class: 'emoji ' + cls }, item.e);
  return null;
}
