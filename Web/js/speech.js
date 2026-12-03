// Reading aloud. Uses the iPad's own voices through the app, or the browser's voices.
import { call, on } from './bridge.js';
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
  if (!clean) return Promise.resolve(true);
  const id = uid();
  spokeAt = performance.now();
  // Resolve whatever was speaking before as interrupted.
  if (current && waiting.has(current)) { waiting.get(current)(false); waiting.delete(current); }
  current = id;
  const s = settings();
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
  return call('stopSpeech').catch(() => {});
}
