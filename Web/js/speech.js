// Reading aloud. Uses the natural voice (recorded clips + Kokoro on the iPad, see voice/natural.js);
// the iPad's own voice is only a fallback, or chosen in Parent Zone → Settings.
import { call, on } from './bridge.js';
import { sayNatural, stopNatural, startNaturalVoice } from './voice/natural.js';
import { speakable, uid } from './util.js';
import { settings } from './store.js';

const waiting = new Map();
on('speechDone', ({ id, finished }) => {
  const w = waiting.get(id);
  if (w) { waiting.delete(id); w(finished); }
});

let current = null;
let spokeAt = 0;
/** When something last started speaking (performance.now()). */
export const lastSpokeAt = () => spokeAt;

/** Speaks text; resolves when finished (true) or interrupted (false). */
export function speak(text, opts = {}) {
  const clean = speakable(text);
  if (window.__speechLog) window.__speechLog.push(clean); // used by tools/tests to see what gets read aloud
  if (!clean) return Promise.resolve(true);
  const id = uid();
  spokeAt = performance.now();
  // Resolve whatever was speaking before as interrupted.
  if (current && waiting.has(current)) { waiting.get(current)(false); waiting.delete(current); }
  current = id;
  const s = settings();
  if (s.voice !== 'ipad') {
    call('stopSpeech').catch(() => {});
    return sayNatural(clean, { who: opts.who || (s.accent === 'en-US' ? 'heart' : 'emma'), rate: opts.who === 'ollie' ? undefined : (opts.rate || s.speechRate) })
      .catch(() => null)
      .then((r) => {
        if (r !== null) return r;
        if (current !== id) return false;
        return appleSpeak(clean, id, opts, s); // natural voice unavailable: use the iPad voice
      });
  }
  stopNatural();
  return appleSpeak(clean, id, opts, s);
}

function appleSpeak(clean, id, opts, s) {
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    call('speak', { text: clean, uid: id, rate: opts.rate || s.speechRate, pitch: opts.pitch || 1.05, lang: s.accent })
      .catch(() => { waiting.delete(id); resolve(false); });
    // Safety net in case a "finished" message never arrives.
    const ms = Math.min(60000, 1500 + clean.length * 110);
    setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); resolve(true); } }, ms);
  });
}

/** Speaks several sentences one after another; stops if interrupted. */
export async function speakAll(lines) {
  for (const line of lines) {
    const ok = await speak(line);
    if (!ok) return false;
  }
  return true;
}

export function stopSpeaking() {
  if (current && waiting.has(current)) { waiting.get(current)(false); waiting.delete(current); }
  current = null;
  stopNatural();
  return call('stopSpeech').catch(() => {});
}

/** Starts loading the natural voice early (called once the app is on screen). */
export function warmUpVoice() {
  if (settings().voice !== 'ipad') startNaturalVoice();
}
