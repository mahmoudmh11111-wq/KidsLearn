// Sound effects and musical notes, made with the Web Audio API (no sound files needed).
import { settings } from './store.js';

let ctx = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// iOS only lets audio start after a touch.
['touchstart', 'pointerdown', 'keydown'].forEach((ev) =>
  window.addEventListener(ev, () => audio(), { once: true, passive: true }));

/** Plays one note. type: sine | triangle | square | sawtooth */
export function tone(freq, dur = 0.2, { type = 'sine', vol = 0.25, when = 0, force = false } = {}) {
  if (!force && !settings().sounds) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** A short percussive click/drum (for rhythm games). */
export function drum(when = 0, { vol = 0.6, pitch = 140, force = true } = {}) {
  if (!force && !settings().sounds) return;
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitch * 2.2, t);
  osc.frequency.exponentialRampToValueAtTime(pitch, t + 0.12);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + 0.3);
}

export const NOTES = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, C3: 130.81, G3: 196.0, E3: 164.81 };

export const sfx = {
  tap() { tone(660, 0.06, { type: 'triangle', vol: 0.12 }); },
  correct() { tone(NOTES.C5, 0.14, { type: 'triangle' }); tone(NOTES.E5, 0.14, { type: 'triangle', when: 0.1 }); tone(NOTES.G5, 0.22, { type: 'triangle', when: 0.2 }); },
  wrong() { tone(220, 0.18, { type: 'sine', vol: 0.18 }); tone(196, 0.25, { type: 'sine', vol: 0.18, when: 0.15 }); },
  pop() { tone(880, 0.05, { type: 'square', vol: 0.06 }); tone(1320, 0.07, { type: 'triangle', vol: 0.1, when: 0.04 }); },
  flip() { tone(500, 0.05, { type: 'triangle', vol: 0.1 }); },
  star() { [0, 1, 2, 3].forEach((i) => tone(NOTES.C5 * Math.pow(1.26, i), 0.15, { type: 'triangle', vol: 0.15, when: i * 0.07 })); },
  win() {
    const seq = [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C5 * 2, NOTES.G5, NOTES.C5 * 2];
    seq.forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.18, when: i * 0.12 }));
  },
};
