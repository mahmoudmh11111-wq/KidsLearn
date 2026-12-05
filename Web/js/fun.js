// The fun layer: Ollie the owl (cheers and encourages in every game), sparkle bursts where the
// child tapped, springy answer animations and streaks. Motion uses GSAP (bundled in
// js/vendor/gsap.min.js); sparkles use canvas-confetti; sounds come from sfx.js.
import { h } from './util.js';
import { create as createConfetti } from './vendor/confetti.module.js';
import { lastSpokeAt } from './speech.js';
import { createOllie } from './ollie.js';
import { owl, ollieSpeak } from './ollieVoice.js';
import { LINES, pickLine } from './ollieLines.js';
import { sfx, hooks } from './sfx.js';
import { activeProfile } from './store.js';

const gsap = window.gsap;
const pick = (a) => a[Math.floor(Math.random() * a.length)];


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
const mascots = new Set();
let lastActivity = performance.now();
window.addEventListener('pointerdown', () => { lastActivity = performance.now(); }, { capture: true, passive: true });

const ACTIONS = ['hop', 'dance', 'spin', 'flap', 'puff'];
const vars = () => ({ name: activeProfile()?.name || '' });

/** Puts Ollie on a screen. role: 'game' (corner, cheers answers), 'home', 'lesson' or 'inline'.
 *  Returns the mascot; cheer()/encourage() talk to the latest one. */
export function attachMascot(container, { role = 'game', size = 124, inline = false } = {}) {
  mascots.forEach((m) => { if (!m.el.isConnected) destroy(m); });
  const o = createOllie({ size });
  const bubble = h('div', { class: 'mascot-bubble' });
  const el = h('div', { class: inline ? 'mascot-inline' : 'mascot mascot-' + role }, bubble, o.el);
  container.appendChild(el);
  const m = { el, o, bubble, role, streak: 0, taps: 0, hideTimer: 0, timers: [] };
  mascots.add(m);
  if (gsap && !inline) {
    gsap.fromTo(el, { y: 180, x: 40 }, { y: 0, x: 0, duration: 0.8, ease: 'back.out(1.5)', delay: 0.15, clearProps: 'transform' });
    setTimeout(() => { o.flap(4, 1); owl.flap(4); }, 200);
  }
  // Tap Ollie: giggles, silly lines, and every third tap a joke or a fun fact.
  o.el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (o.asleep) return;
    m.taps++;
    o[ACTIONS[m.taps % ACTIONS.length]]();
    if (m.taps % 3 === 0) { owl.hoot(); say(m, pickLine(Math.random() < 0.5 ? LINES.jokes : LINES.facts), { hold: 5200 }); }
    else { owl.giggle(); o.setMood('happy'); later(m, () => o.setMood('neutral'), 900); say(m, pickLine(LINES.tickle), { speakIt: false }); }
  });
  o.onWake = () => { owl.hoot(1.1); say(m, pickLine(LINES.wake)); };
  // Naps when nobody has touched the screen for a while.
  const napCheck = () => {
    if (!el.isConnected) return destroy(m);
    if (!o.asleep && performance.now() - lastActivity > 40000) { o.sleep(); owl.yawn(); }
    later(m, napCheck, 5000);
  };
  later(m, napCheck, 5000);
  if (role === 'game' || role === 'inline') current = m;
  return m;
}
function later(m, fn, ms) { m.timers.push(setTimeout(fn, ms)); }
function destroy(m) { m.timers.forEach(clearTimeout); m.o.destroy(); mascots.delete(m); if (current === m) current = null; }
export function detachMascot(m = current) { if (m) destroy(m); }

/** Ollie says a line: speech bubble, talking beak, little owl voice. */
export function say(m, text, { speakIt = true, hold = 2300 } = {}) {
  if (!m) return;
  m.bubble.textContent = text;
  clearTimeout(m.hideTimer);
  if (gsap) gsap.fromTo(m.bubble, { scale: 0.4, opacity: 0, y: 10 }, { scale: 1, opacity: 1, y: 0, duration: 0.35, ease: 'back.out(2)' });
  else m.bubble.style.opacity = 1;
  m.hideTimer = setTimeout(() => { if (gsap) gsap.to(m.bubble, { opacity: 0, scale: 0.8, duration: 0.25 }); else m.bubble.style.opacity = 0; }, Math.max(hold, text.length * 70));
  m.o.talk(Math.min(3.5, 0.5 + text.length * 0.06));
  if (speakIt) speakIfQuiet(text);
}

// Speak unless the game itself starts saying something (e.g. a hint) right now.
function speakIfQuiet(text) {
  const t0 = performance.now();
  setTimeout(() => { if (lastSpokeAt() <= t0) ollieSpeak(text); }, 120);
}

/** Ollie greets the child (home) or introduces a lesson. */
export function greet(m, kind, extra = {}) {
  if (!m) return;
  const hr = new Date().getHours();
  const list = kind === 'lesson' ? LINES.lessonIntro : hr < 12 ? LINES.greetMorning : hr < 17 ? LINES.greetAfternoon : LINES.greetEvening;
  setTimeout(() => {
    if (!m.el.isConnected) return;
    owl.hoot(); m.o.hop(0.6);
    say(m, pickLine(list, { ...vars(), ...extra }), { hold: 3200 });
  }, 900);
}

// Every right/wrong answer sound in any game also makes Ollie and the sparkles react.
hooks.correct = () => cheer();
hooks.wrong = () => encourage();

/** Right answer: sparkle burst, springy pop, Ollie cheers (and celebrates streaks). */
export function cheer({ speakIt = true, el = lastTarget } = {}) {
  burst();
  popGood(el);
  const m = current && current.el.isConnected ? current : null;
  if (!m) { if (speakIt) speakIfQuiet(pickLine(LINES.cheer)); return; }
  if (m.reactGood) return m.reactGood();
  m.streak++;
  const streakText = LINES.streak[m.streak];
  m.o.setMood('happy');
  owl.happy();
  if (streakText) {
    setTimeout(() => sfx.streak(), 250);
    burst({ x: innerWidth - 90, y: innerHeight - 160, big: true });
    m.o.dance();
    say(m, streakText, { speakIt });
  } else {
    m.o[ACTIONS[Math.floor(Math.random() * 4)]]();
    say(m, Math.random() < 0.3 ? pickLine(LINES.cheerName, vars()) : pickLine(LINES.cheer), { speakIt });
  }
  later(m, () => m.o.setMood('neutral'), 1500);
}

/** Wrong answer: wobble, Ollie tilts his head and encourages kindly. */
export function encourage({ speakIt = true, el = lastTarget } = {}) {
  wobble(el);
  const m = current && current.el.isConnected ? current : null;
  if (!m) { if (speakIt) speakIfQuiet(pickLine(LINES.encourage)); return; }
  if (m.reactBad) return m.reactBad();
  m.streak = 0;
  m.o.setMood('surprised');
  m.o.tilt();
  owl.hoot(0.85);
  say(m, pickLine(LINES.encourage), { speakIt });
  later(m, () => m.o.setMood('neutral'), 1200);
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
