// The fun layer: Ollie the owl (cheers and encourages in every game), sparkle bursts where the
// child tapped, springy answer animations and streaks. Motion uses GSAP (bundled in
// js/vendor/gsap.min.js); sparkles use canvas-confetti; sounds come from sfx.js.
import { h } from './util.js';
import { create as createConfetti } from './vendor/confetti.module.js';
import { speak, lastSpokeAt } from './speech.js';
import { sfx, hooks } from './sfx.js';
import { activeProfile } from './store.js';

const gsap = window.gsap;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export const CHEERS = ['Well done!', 'Brilliant!', 'Super star!', 'You got it!', 'Amazing!', 'Fantastic!', 'Great job!', 'Yes! Clever you!', 'Hooray!', 'Wow, well done!', 'Woo-hoo!', 'High five!'];
export const ENCOURAGE = ['Try again!', 'Almost! Have another go.', 'Oops! Try again.', 'Nearly! You can do it.', 'Have another look!'];
const STREAK = { 3: '3 in a row! 🔥', 5: '5 in a row! Superstar! 🌟', 8: '8 in a row! Unstoppable! 🚀' };

// ---- where the child last tapped (bursts start there) ---------------------------------
let lastPoint = { x: innerWidth / 2, y: innerHeight / 2 };
let lastTarget = null;
window.addEventListener('pointerdown', (e) => {
  lastPoint = { x: e.clientX, y: e.clientY };
  lastTarget = e.target.closest('button, .balloon, .feed-card, .choice, .match-item, .chip, .card');
}, { capture: true, passive: true });

// ---- sparkle bursts ------------------------------------------------------------------------
let fire = null;
function sparkles() {
  if (!fire) {
    const canvas = h('canvas', { class: 'sparkles' });
    document.body.appendChild(canvas);
    fire = createConfetti(canvas, { resize: true, useWorker: false });
  }
  return fire;
}
const COLORS = ['#FFC93C', '#FF5C8A', '#22C55E', '#3D7BFF', '#8B5CF6', '#FF8A3D'];

/** A burst of stars and confetti at a screen point (default: where the child last tapped). */
export function burst({ x = lastPoint.x, y = lastPoint.y, big = false, colors = COLORS } = {}) {
  const f = sparkles();
  const origin = { x: x / innerWidth, y: y / innerHeight };
  f({ particleCount: big ? 70 : 28, spread: big ? 120 : 80, startVelocity: big ? 38 : 26, gravity: 0.9, ticks: 120, scalar: big ? 1 : 0.8, origin, colors });
  f({ particleCount: big ? 18 : 8, spread: 100, startVelocity: big ? 30 : 22, gravity: 0.7, ticks: 140, shapes: ['star'], scalar: big ? 1.5 : 1.2, origin, colors: ['#FFC93C', '#FFE08A'] });
}

/** Springy "yes!" pop on an element. */
export function popGood(el) {
  if (!el || !gsap) return;
  gsap.fromTo(el, { scale: 1 }, { scale: 1.14, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1, overwrite: 'auto', clearProps: 'scale' });
}

/** Gentle "not that one" wobble. */
export function wobble(el) {
  if (!el || !gsap) return;
  gsap.fromTo(el, { rotation: 0 }, { keyframes: [{ rotation: -8 }, { rotation: 7 }, { rotation: -4 }, { rotation: 0 }], duration: 0.45, ease: 'sine.inOut', clearProps: 'rotation' });
}

// ---- Ollie the owl --------------------------------------------------------------------------
let current = null;

/** Puts Ollie in a game screen. Returns the mascot (also used by cheer()/encourage()). */
export function attachMascot(container) {
  const img = h('img', { class: 'mascot-owl', src: 'img/emoji/1f989.webp', alt: '', draggable: 'false' });
  const bubble = h('div', { class: 'mascot-bubble' });
  const el = h('div', { class: 'mascot', 'aria-hidden': 'true' }, bubble, img);
  container.appendChild(el);
  const m = { el, img, bubble, streak: 0, idle: null, hideTimer: 0 };
  if (gsap) {
    gsap.fromTo(el, { y: 160 }, { y: 0, duration: 0.7, ease: 'back.out(1.6)', delay: 0.2, clearProps: 'transform' });
    m.idle = gsap.to(img, { y: -6, rotation: 2, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  }
  // Tickle Ollie!
  img.style.pointerEvents = 'auto';
  img.addEventListener('click', () => { sfx.pop(); jump(m, 0.6); say(m, pick(['Hoot hoot!', 'That tickles!', 'Hello!', 'You\'re doing great!']), false); });
  current = m;
  return m;
}
export function detachMascot() { if (current && current.idle) current.idle.kill(); current = null; }

function say(m, text, speakIt = true) {
  m.bubble.textContent = text;
  clearTimeout(m.hideTimer);
  if (gsap) gsap.fromTo(m.bubble, { scale: 0.4, opacity: 0, y: 10 }, { scale: 1, opacity: 1, y: 0, duration: 0.35, ease: 'back.out(2)' });
  else m.bubble.style.opacity = 1;
  m.hideTimer = setTimeout(() => { if (gsap) gsap.to(m.bubble, { opacity: 0, scale: 0.8, duration: 0.25 }); else m.bubble.style.opacity = 0; }, 1900);
  if (speakIt) speakIfQuiet(text);
}

// Speak the cheer unless the game itself starts saying something (e.g. a hint) right now.
function speakIfQuiet(text) {
  const t0 = performance.now();
  setTimeout(() => { if (lastSpokeAt() <= t0) speak(text.replace(/[^\p{L}\p{N}\s!?.,']/gu, '').trim()); }, 90);
}

function jump(m, power = 1) {
  if (!gsap) return;
  gsap.timeline()
    .to(m.img, { scaleY: 0.82, scaleX: 1.15, duration: 0.1, transformOrigin: '50% 100%' })
    .to(m.img, { y: -60 * power, scaleY: 1.1, scaleX: 0.92, rotation: 0, duration: 0.25, ease: 'power2.out' })
    .to(m.img, { y: 0, scaleY: 1, scaleX: 1, duration: 0.45, ease: 'bounce.out' })
    .to(m.img, { rotation: 10, duration: 0.08, yoyo: true, repeat: 3 }, '-=0.3');
}

// Every right/wrong answer sound in any game also makes Ollie and the sparkles react.
hooks.correct = () => cheer();
hooks.wrong = () => encourage();

/** Right answer: sparkle burst, springy pop, Ollie cheers (and celebrates streaks). */
export function cheer({ speakIt = true, el = lastTarget } = {}) {
  burst();
  popGood(el);
  const m = current;
  if (!m) { if (speakIt) speakIfQuiet(pick(CHEERS)); return; }
  m.streak++;
  const name = activeProfile()?.name;
  const streakText = STREAK[m.streak];
  if (streakText) {
    setTimeout(() => sfx.streak(), 250);
    burst({ x: innerWidth - 90, y: innerHeight - 150, big: true });
    say(m, streakText, speakIt);
  } else {
    say(m, name && Math.random() < 0.3 ? `${pick(['Great job', 'Well done', 'Brilliant'])}, ${name}!` : pick(CHEERS), speakIt);
  }
  jump(m, streakText ? 1.3 : 1);
}

/** Wrong answer: soft sound, wobble, Ollie tilts his head and encourages. */
export function encourage({ speakIt = true, el = lastTarget } = {}) {
  wobble(el);
  const m = current;
  if (!m) { if (speakIt) speakIfQuiet(pick(ENCOURAGE)); return; }
  m.streak = 0;
  say(m, pick(ENCOURAGE), speakIt);
  if (gsap) gsap.timeline().to(m.img, { rotation: -14, duration: 0.18, ease: 'power2.out', transformOrigin: '50% 80%' })
    .to(m.img, { rotation: 10, duration: 0.18 }).to(m.img, { rotation: 0, duration: 0.3, ease: 'elastic.out(1, 0.4)' });
}

/** Springy entrance for the celebration card: card bounces in, stars pop one by one.
 *  Every tween has an explicit end state (fromTo), and the CSS pop-in animations are switched off
 *  first, so GSAP can never "finish" at a half-animated size. A safety reset runs regardless. */
export function animateCelebration(box) {
  if (!gsap) return;
  const emoji = box.querySelector('.celebrate-emoji');
  const stars = [...box.querySelectorAll('.stars .star')];
  const buttons = [...box.querySelectorAll('.celebrate-buttons > *')];
  [box, emoji, ...stars].forEach((e) => { if (e) e.style.animation = 'none'; });
  const reset = () => {
    gsap.set([box, emoji, ...stars, ...buttons].filter(Boolean), { clearProps: 'transform,opacity,scale,rotate,translate' });
    if (emoji) emoji.style.animation = '';
  };
  const tl = gsap.timeline({ onComplete: reset });
  tl.fromTo(box, { scale: 0.6, rotation: -5, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.6, ease: 'elastic.out(1, 0.6)' });
  if (emoji) tl.fromTo(emoji, { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.5)' }, 0.25);
  stars.forEach((st, i) => {
    tl.fromTo(st, { scale: 0, rotation: -90 }, { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(3)',
      onStart: () => { if (st.classList.contains('on')) sfx.star(); } }, 0.45 + i * 0.22);
  });
  if (buttons.length) tl.fromTo(buttons, { y: 30, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.35, ease: 'back.out(1.8)' }, '-=0.1');
  setTimeout(reset, 2500); // whatever happens, the card ends up whole and tappable
}
