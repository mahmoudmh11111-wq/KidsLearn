// The natural voice: pre-recorded clips for common phrases (instant), and the Kokoro neural voice
// running on the iPad for everything else (offline). speech.js falls back to the iPad's own voice
// only if this cannot start.
import { audio } from '../sfx.js';
import { voiceKey } from '../voiceKey.js';

const ROOT = new URL('../../', import.meta.url).href; // the app's Web folder
export const VOICES = {
  emma: { pack: 'e', voice: 'bf_emma', lang: 'en-gb', speed: 0.92, playbackRate: 1 },
  heart: { pack: '-', voice: 'af_heart', lang: 'en-us', speed: 0.92, playbackRate: 1 }, // American accent (live only)
  // Ollie: a bright voice pitched up like a little owl (the recorded clips are made the same way).
  ollie: { pack: 'o', voice: 'af_bella', lang: 'en-us', speed: 0.85, playbackRate: 1.18 },
};

let pack = null;          // { e: Set, o: Set }
export const diag = { lastError: '', clips: 0, loadMs: 0, lastPath: '' };
let worker = null;
let engine = 'off';       // off | loading | ready | failed
let engineReady = null;
const jobs = new Map();   // live jobs: id → { onChunk, onDone }
const clipCache = new Map();
const liveCache = new Map();

function remember(map, key, value, max) {
  map.delete(key); map.set(key, value);
  while (map.size > max) map.delete(map.keys().next().value);
}

/** Loads the list of recorded clips (tiny) and starts the neural voice in the background. */
export function startNaturalVoice() {
  if (!pack) {
    pack = fetch(ROOT + 'voice/pack.json').then((r) => (r.ok ? r.json() : {}))
      .then((m) => { diag.clips = (m.e || []).length + (m.o || []).length; return { e: new Set(m.e || []), o: new Set(m.o || []) }; })
      .catch(() => ({ e: new Set(), o: new Set() }));
  }
  if (engine === 'off') {
    engine = 'loading';
    const t0 = performance.now();
    engineReady = new Promise((resolve) => {
      try {
        worker = new Worker(new URL('./kokoroWorker.js', import.meta.url), { type: 'module' });
      } catch { engine = 'failed'; resolve(false); return; }
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'ready') { engine = 'ready'; diag.loadMs = Math.round(performance.now() - t0); resolve(true); return; }
        if (m.type === 'error' && !m.id) { engine = 'failed'; diag.lastError = 'start: ' + m.error; console.warn('Natural voice could not start:', m.error); resolve(false); return; }
        if (m.type === 'error') diag.lastError = 'speak: ' + m.error;
        const job = jobs.get(m.id);
        if (!job) return;
        if (m.type === 'chunk') job.onChunk(m.pcm);
        else if (m.type === 'error') job.failed = true;
        else if (m.type === 'done') { jobs.delete(m.id); job.onDone(); }
      };
      worker.onerror = (e) => { diag.lastError = 'worker: ' + (e.message || 'failed to load'); if (engine !== 'ready') { engine = 'failed'; resolve(false); } };
      // If it has not started within 45 s, give up so the iPad voice takes over (never stay silent).
      setTimeout(() => { if (engine === 'loading') { engine = 'failed'; diag.lastError = diag.lastError || 'start: timed out'; resolve(false); } }, 45000);
      worker.postMessage({ type: 'init', base: ROOT, threads: 1 });
    });
  }
  return engineReady;
}

export const engineState = () => engine;

async function clipFor(who, text) {
  const v = VOICES[who];
  const p = await pack;
  const key = voiceKey(text);
  if (!p[v.pack] || !p[v.pack].has(key)) return null;
  const id = v.pack + key;
  if (clipCache.has(id)) return clipCache.get(id);
  const a = audio();
  if (!a) return null;
  const buf = await fetch(`${ROOT}voice/${v.pack}/${key}.mp3`).then((r) => r.arrayBuffer());
  const decoded = await a.decodeAudioData(buf);
  remember(clipCache, id, decoded, 60);
  return decoded;
}

let playing = null; // { stop() }

/** Stops whatever the natural voice is saying. */
export function stopNatural() {
  if (playing) { const p = playing; playing = null; p.stop(); }
}

function pcmToBuffer(a, pcmList) {
  const len = pcmList.reduce((n, p) => n + p.length, 0);
  const buf = a.createBuffer(1, Math.max(1, len), 24000);
  const ch = buf.getChannelData(0);
  let o = 0;
  for (const p of pcmList) { ch.set(p, o); o += p.length; }
  return buf;
}

/**
 * Says text in the natural voice. Resolves true when finished, false if interrupted,
 * or null if the natural voice is not available (so the caller can use the iPad voice).
 */
export async function sayNatural(text, { who = 'emma', rate } = {}) {
  stopNatural();
  const v = VOICES[who] || VOICES.emma;
  const a = audio();
  if (!a) return null;
  startNaturalVoice();
  if (a.state !== 'running') {
    try { await Promise.race([a.resume(), new Promise((r) => setTimeout(r, 400))]); } catch {}
    if (a.state !== 'running') { diag.lastPath = 'ipad (sound not started: ' + a.state + ')'; return null; }
  }
  const token = {};
  let stopped = false;
  const sources = [];
  const stop = () => { stopped = true; sources.forEach((s) => { try { s.stop(); } catch {} }); };
  playing = { stop, token };
  const still = () => playing && playing.token === token && !stopped;

  // 1. A recorded clip, or something said live a moment ago.
  const speed = rate ? Math.max(0.7, Math.min(1.2, (v.speed * rate) / 0.42)) : v.speed;
  const liveKey = who + '|' + speed.toFixed(2) + '|' + text;
  let buffer = null;
  let rateValue = 1; // recorded clips already have Ollie's pitch; live audio gets it when played
  try { buffer = await clipFor(who, text); } catch {}
  if (!buffer && liveCache.has(liveKey)) { buffer = liveCache.get(liveKey); rateValue = v.playbackRate; }
  if (!still()) return false;
  if (buffer) { diag.lastPath = rateValue === 1 ? 'recorded clip' : 'natural (repeat)'; return playBuffer(a, buffer, rateValue, sources, stop, token); }

  // 2. Live: Kokoro on the iPad, played sentence by sentence as each is ready.
  if (engine !== 'ready') { diag.lastPath = 'ipad (natural voice ' + engine + ')'; return null; } // still loading or failed
  if (!still()) return false;

  return new Promise((resolve) => {
    diag.lastPath = 'natural (live)';
    const id = 'v' + Math.random().toString(36).slice(2);
    const all = [];
    let nextStart = a.currentTime + 0.03;
    let pending = 0;
    let synthDone = false;
    let finished = false;
    const finish = (val) => { if (finished) return; finished = true; if (playing && playing.token === token) playing = null; resolve(val); };
    const maybeEnd = () => { if (synthDone && pending === 0) finish(!stopped); };
    playing.stop = () => { stop(); worker.postMessage({ type: 'cancel', id }); finish(false); };
    jobs.set(id, {
      onChunk(pcm) {
        if (!still()) return;
        all.push(pcm);
        const buf = pcmToBuffer(a, [pcm]);
        const src = a.createBufferSource();
        src.buffer = buf; src.playbackRate.value = v.playbackRate;
        src.connect(a.destination);
        const at = Math.max(nextStart, a.currentTime + 0.02);
        src.start(at);
        nextStart = at + buf.duration / v.playbackRate + 0.12; // a little pause between sentences
        sources.push(src); pending++;
        src.onended = () => { pending--; maybeEnd(); };
      },
      onDone() {
        synthDone = true;
        if (all.length && !stopped) remember(liveCache, liveKey, pcmToBuffer(a, all), 30);
        if (!all.length) { finish(null); return; }
        maybeEnd();
      },
    });
    setTimeout(() => { if (!all.length && !finished) { worker.postMessage({ type: 'cancel', id }); jobs.delete(id); diag.lastError = 'speak: too slow'; finish(still() ? null : false); } }, 15000);
    worker.postMessage({ type: 'speak', id, text, voice: v.voice, speed, lang: v.lang });
  });
}

function playBuffer(a, buffer, rateValue, sources, stop, token) {
  return new Promise((resolve) => {
    const src = a.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rateValue;
    src.connect(a.destination);
    sources.push(src);
    let done = false;
    const end = (val) => { if (done) return; done = true; if (playing && playing.token === token) playing = null; resolve(val); };
    playing.stop = () => { stop(); end(false); };
    src.onended = () => end(true);
    src.start();
    // Safety: finish even if the sound engine never reports the end.
    setTimeout(() => end(true), (buffer.duration / rateValue) * 1000 + 1500);
  });
}

/** Gets a sentence ready in the background so it plays instantly later (e.g. the next story line). */
export function prepareNatural(text, { who = 'emma' } = {}) {
  if (engine !== 'ready') return;
  const v = VOICES[who];
  const liveKey = who + '|' + v.speed.toFixed(2) + '|' + text;
  if (liveCache.has(liveKey)) return;
  pack && pack.then((p) => {
    if (p[v.pack] && p[v.pack].has(voiceKey(text))) return;
    const a = audio();
    if (!a) return;
    const id = 'p' + Math.random().toString(36).slice(2);
    const all = [];
    jobs.set(id, { onChunk: (pcm) => all.push(pcm), onDone: () => { if (all.length) remember(liveCache, liveKey, pcmToBuffer(a, all), 30); } });
    worker.postMessage({ type: 'speak', id, text, voice: v.voice, speed: v.speed, lang: v.lang });
  });
}
