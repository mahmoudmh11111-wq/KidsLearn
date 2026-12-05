// Ollie's voice: owl hoots, happy trills, munching and grumbling noises (synthesised with Web Audio,
// no files), cartoon babble for giggles and grumbles (gibberish-voice, MIT), and real words through
// a natural Kokoro voice pitched up so it sounds like a little owl (see voice/natural.js).
import { audio } from './sfx.js';
import { settings } from './store.js';
import { speak as tts } from './speech.js';
// The babble library is loaded only when Ollie first giggles, so it can never stop the app starting.
let babbleMod = null;
function babble(text, opts) {
  if (babbleMod === false) return;
  (babbleMod ? Promise.resolve(babbleMod) : import('./vendor/gibberish/index.js').then((m) => (babbleMod = m)))
    .then((m) => m.speak(text, opts))
    .catch(() => { babbleMod = false; });
}

const on = () => settings().sounds !== false;

function osc(a, { type = 'sine', f0, f1, t0, dur, vol = 0.25, vibrato = 0, vibRate = 6 }) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  if (vibrato) {
    const lfo = a.createOscillator(); const lg = a.createGain();
    lfo.frequency.value = vibRate; lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.06, dur / 3));
  g.gain.setValueAtTime(vol, t0 + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
  o.connect(g).connect(lp).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(a, { t0, dur, vol = 0.2, freq = 1200 }) {
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.2;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(bp).connect(g).connect(a.destination);
  src.start(t0);
}

/** Owl noises. */
export const owl = {
  /** Classic "hoo-hoooo". */
  hoot(pitch = 1) {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    osc(a, { f0: 430 * pitch, f1: 400 * pitch, t0: t, dur: 0.22, vol: 0.32, vibrato: 4 });
    osc(a, { f0: 470 * pitch, f1: 380 * pitch, t0: t + 0.32, dur: 0.55, vol: 0.32, vibrato: 7, vibRate: 7 });
  },
  /** Excited rising "hoo-hoo-HOO!" plus a chirp. */
  happy() {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    [0, 1, 2].forEach((i) => osc(a, { f0: (480 + i * 90), f1: (540 + i * 110), t0: t + i * 0.13, dur: 0.12, vol: 0.28, vibrato: 5 }));
    osc(a, { type: 'triangle', f0: 1100, f1: 1700, t0: t + 0.42, dur: 0.16, vol: 0.18 });
  },
  /** Munch munch + a delighted "mmm!". */
  yum() {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    [0, 0.16, 0.32].forEach((d) => noise(a, { t0: t + d, dur: 0.08, vol: 0.5, freq: 900 + Math.random() * 500 }));
    osc(a, { f0: 360, f1: 520, t0: t + 0.5, dur: 0.38, vol: 0.3, vibrato: 10, vibRate: 9 });
  },
  /** Grumpy "hmmph" going down. */
  grumble() {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    osc(a, { type: 'triangle', f0: 300, f1: 170, t0: t, dur: 0.45, vol: 0.3, vibrato: 14, vibRate: 18 });
  },
  /** A "ptooey!" spit. */
  spit() {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    noise(a, { t0: t, dur: 0.14, vol: 0.55, freq: 2600 });
    osc(a, { type: 'triangle', f0: 700, f1: 260, t0: t + 0.03, dur: 0.18, vol: 0.18 });
  },
  /** Wings flapping. */
  flap(times = 3) {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    for (let i = 0; i < times; i++) noise(a, { t0: t + i * 0.11, dur: 0.07, vol: 0.25, freq: 500 });
  },
  /** Sleepy yawn. */
  yawn() {
    const a = audio(); if (!a || !on()) return;
    const t = a.currentTime + 0.02;
    osc(a, { f0: 520, f1: 260, t0: t, dur: 0.9, vol: 0.22, vibrato: 3 });
  },
  /** Cartoon giggle. */
  giggle() { if (on() && audio()) try { babble('hee hee hee!', { pitch: 520, size: 0.62, rate: 1.5, melody: 1, mouth: 0.9, volume: 0.55, context: audio() }); } catch {} },
  /** Cartoon grumble words. */
  bleh() { if (on() && audio()) try { babble('bleh blah!', { pitch: 230, size: 0.7, rate: 1.1, melody: 0.8, roughness: 0.5, volume: 0.6, context: audio() }); } catch {} },
};

/** Ollie says something: the beak talks while the iPad speaks it in a little owl voice. */
export function ollieSpeak(text, { pitch = 1.42, rate } = {}) {
  const clean = String(text).replace(/[^\p{L}\p{N}\s!?.,'-]/gu, '').trim();
  if (!clean) return Promise.resolve();
  return tts(clean, { pitch, rate, who: 'ollie' });
}
