// The natural voice: pre-recorded clips for common phrases (instant), and the Kokoro neural voice
// running on the iPad for everything else (offline). speech.js falls back to the iPad's own voice
// only if this cannot start.
import { audio } from '../sfx.js';
import { isNative, call, on } from '../bridge.js';
import { voiceKey, voiceSentences, voiceClauses } from '../voiceKey.js';

const ROOT = new URL('../../', import.meta.url).href; // the app's Web folder
export const VOICES = {
  emma: { pack: 'e', voice: 'bf_emma', lang: 'en-gb', speed: 0.92, playbackRate: 1 },
  heart: { pack: '-', voice: 'af_heart', lang: 'en-us', speed: 0.92, playbackRate: 1 }, // American accent (live only)
  // Ollie: a bright voice pitched up like a little owl (the recorded clips are made the same way).
  ollie: { pack: 'o', voice: 'af_bella', lang: 'en-us', speed: 0.85, playbackRate: 1.18 },
};

let pack = null;          // { e: Set, o: Set }
export const diag = { lastError: '', clips: 0, loadMs: 0, lastPath: '', warmMs: 0, lastSynth: '' };
let worker = null;
let engine = 'off';       // off | loading | ready | failed
let engineReady = null;
const jobs = new Map();   // live jobs: id → { onChunk, onDone }
const clipCache = new Map();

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
        if (m.type === 'ready') {
          if (!isNative) { engine = 'ready'; diag.loadMs = Math.round(performance.now() - t0); resolve(true); return; }
          // In the app: the model itself loads natively (App/KokoroEngine.swift).
          call('kokoroLoad').then((r) => {
            engine = 'ready'; diag.loadMs = Math.round(performance.now() - t0); diag.warmMs = Math.round((r && r.seconds || 0) * 1000); diag.native = true; resolve(true);
          }, (err) => { engine = 'failed'; diag.lastError = 'start (app): ' + err.message; resolve(false); });
          return;
        }
        if (m.type === 'tokens') { const w = tokenWaiters.get(m.id); if (w) { tokenWaiters.delete(m.id); w(m); } return; }
        if (m.type === 'error' && !m.id) { engine = 'failed'; diag.lastError = 'start: ' + m.error; console.warn('Natural voice could not start:', m.error); resolve(false); return; }
        if (m.type === 'error') diag.lastError = 'speak: ' + m.error;
        if (m.type === 'warm') { diag.warmMs = m.ms; return; }
        if (m.type === 'chunk') diag.lastSynth = `${(m.ms / 1000).toFixed(1)} s to make ${(m.pcm.length / 24000).toFixed(1)} s of speech`;
        const job = jobs.get(m.id);
        if (!job) return;
        if (m.type === 'chunk') job.onChunk(m.pcm);
        else if (m.type === 'error') job.failed = true;
        else if (m.type === 'done') { jobs.delete(m.id); job.onDone(); }
      };
      worker.onerror = (e) => { diag.lastError = 'worker: ' + (e.message || 'failed to load'); if (engine !== 'ready') { engine = 'failed'; resolve(false); } };
      // If it has not started within 45 s, give up so the iPad voice takes over (never stay silent).
      setTimeout(() => { if (engine === 'loading') { engine = 'failed'; diag.lastError = diag.lastError || 'start: timed out'; resolve(false); } }, 45000);
      worker.postMessage({ type: 'init', base: ROOT, threads: 1, tokensOnly: isNative });
    });
  }
  return engineReady;
}

export const engineState = () => engine;
const tokenWaiters = new Map();
function soundIds(text, lang) {
  return new Promise((resolve) => {
    const id = 't' + Math.random().toString(36).slice(2);
    tokenWaiters.set(id, resolve);
    worker.postMessage({ type: 'tokens', id, text, lang });
  });
}

let playing = null; // { token, stop() }

/** Stops whatever the natural voice is saying. */
export function stopNatural() {
  if (playing) { const p = playing; playing = null; p.stop(); }
}

/**
 * Works out how to say a text: each sentence as a recorded clip when there is one; a sentence with
 * a changing part (a name) as recorded clauses plus the missing bit made live; anything else live.
 * Returns steps: { clip: 'e/<key>' } or { live: 'text' } (neighbouring live bits joined).
 */
function planSpeech(text, v, p) {
  const set = p[v.pack];
  const has = (t) => !!set && set.has(voiceKey(t));
  const steps = [];
  const live = (t) => { const last = steps[steps.length - 1]; if (last && last.live) last.live += ' ' + t; else steps.push({ live: t }); };
  const clip = (t) => steps.push({ clip: v.pack + '/' + voiceKey(t) });
  if (has(text)) { clip(text); return steps; }
  for (const sentence of voiceSentences(text)) {
    if (has(sentence)) { clip(sentence); continue; }
    const clauses = voiceClauses(sentence);
    if (clauses.length > 1 && clauses.some(has)) clauses.forEach((c) => (has(c) ? clip(c) : live(c)));
    else live(sentence);
  }
  return steps;
}

// --- Where the sound comes out -------------------------------------------------------------
// In the iPad app, iOS plays it (App/VoicePlayer.swift) and makes the live parts natively
// (App/KokoroEngine.swift): sound made inside the web view can stay silent on some iPads, and the
// voice model is much faster there. In a computer browser (testing), Web Audio and the worker do it.
const nativeWaiters = new Map();
if (isNative) on('voiceDone', ({ id, finished, failed, error }) => {
  if (failed) diag.lastError = 'speak (app): ' + error;
  const w = nativeWaiters.get(id); if (w) w(failed ? null : !!finished);
});

function waiter() {
  let resolve;
  const done = new Promise((r) => { resolve = r; });
  let settled = false;
  return { done, settle: (v) => { if (!settled) { settled = true; resolve(v); } }, get settled() { return settled; } };
}

/** iPad app: send the whole plan to the app; it plays clips and makes live parts in order. */
async function speakNative(steps, v, speed, still) {
  const w = waiter();
  const uid = 'n' + Math.random().toString(36).slice(2);
  nativeWaiters.set(uid, w.settle);
  w.done.then(() => nativeWaiters.delete(uid));
  const stop = () => { call('voiceStop').catch(() => {}); w.settle(false); };
  if (steps.length === 1 && steps[0].clip) {
    playing.stop = stop;
    call('voiceClip', { path: `voice/${steps[0].clip}.mp3`, uid }).catch(() => w.settle(null));
    return w.done;
  }
  const items = [];
  for (const st of steps) {
    if (st.clip) { items.push({ clip: `voice/${st.clip}.mp3` }); continue; }
    const { chunks, error } = await soundIds(st.live, v.lang);
    if (!still()) return false;
    if (!chunks || !chunks.length) { diag.lastError = 'speak: ' + (error || 'no sounds'); return null; }
    items.push({ ids: chunks });
  }
  playing.stop = stop;
  call('voiceSequence', { uid, items, voice: v.voice, speed, pitch: v.playbackRate }).catch(() => w.settle(null));
  const safety = setTimeout(() => { diag.lastError = 'speak (app): no answer'; w.settle(null); }, 60000);
  const r = await w.done;
  clearTimeout(safety);
  return r;
}

/** Computer browser (testing): Web Audio, with the worker making live parts. */
async function speakWeb(steps, v, speed, still) {
  const a = audio();
  const w = waiter();
  const sources = [];
  let nextStart = 0, pending = 0, queued = false;
  const check = () => { if (queued && pending === 0) w.settle(true); };
  playing.stop = () => { sources.forEach((x) => { try { x.stop(); } catch {} }); w.settle(false); };
  const play = (buffer, rate) => {
    const src = a.createBufferSource();
    src.buffer = buffer; src.playbackRate.value = rate; src.connect(a.destination);
    const at = Math.max(nextStart, a.currentTime + 0.02);
    src.start(at);
    nextStart = at + buffer.duration / rate + 0.08;
    sources.push(src); pending++;
    let over = false;
    const end = () => { if (over) return; over = true; pending--; check(); };
    src.onended = end;
    setTimeout(end, (nextStart - a.currentTime) * 1000 + 1500); // in case the end is never reported
  };
  (async () => {
    for (const st of steps) {
      if (w.settled) return;
      if (st.clip) {
        let buf = clipCache.get(st.clip);
        if (!buf) {
          try { buf = await a.decodeAudioData(await fetch(`${ROOT}voice/${st.clip}.mp3`).then((r) => r.arrayBuffer())); } catch { w.settle(null); return; }
          remember(clipCache, st.clip, buf, 60);
        }
        if (!w.settled) play(buf, 1);
      } else {
        const got = await new Promise((resolve) => {
          const id = 'v' + Math.random().toString(36).slice(2);
          let n = 0;
          jobs.set(id, {
            onChunk(pcm) { if (w.settled) return; n++; const b = a.createBuffer(1, Math.max(1, pcm.length), 24000); b.getChannelData(0).set(pcm); play(b, v.playbackRate); },
            onDone() { jobs.delete(id); resolve(n); },
          });
          worker.postMessage({ type: 'speak', id, text: st.live, voice: v.voice, speed, lang: v.lang });
        });
        if (!got && !w.settled) { w.settle(null); return; }
      }
    }
    queued = true; check();
  })();
  return w.done;
}

/**
 * Says text in the natural voice. Resolves true when finished, false if interrupted,
 * or null if the natural voice is not available (so the caller can use the iPad voice).
 */
export async function sayNatural(text, { who = 'emma', rate } = {}) {
  stopNatural();
  const v = VOICES[who] || VOICES.emma;
  startNaturalVoice();
  if (!isNative) {
    const a = audio();
    if (!a) return null;
    if (a.state !== 'running') {
      try { await Promise.race([a.resume(), new Promise((r) => setTimeout(r, 400))]); } catch {}
      if (a.state !== 'running') { diag.lastPath = 'ipad (sound not started: ' + a.state + ')'; return null; }
    }
  }
  const token = {};
  playing = { token, stop: () => {} };
  const still = () => playing && playing.token === token;
  const release = (val) => { if (playing && playing.token === token) playing = null; return val; };

  const speed = rate ? Math.max(0.7, Math.min(1.2, (v.speed * rate) / 0.42)) : v.speed;
  const p = await pack;
  if (!still()) return false;
  const steps = planSpeech(text, v, p);
  const liveBits = steps.filter((st) => st.live).length;
  if (liveBits && engine !== 'ready') { diag.lastPath = 'ipad (natural voice ' + engine + ')'; return release(null); }
  diag.lastPath = liveBits ? (steps.length > liveBits ? 'recorded + live' : 'natural (live)') : 'recorded clip';
  const t = performance.now();
  const r = await (isNative ? speakNative : speakWeb)(steps, v, speed, still);
  if (r && liveBits) diag.lastSynth = `${((performance.now() - t) / 1000).toFixed(1)} s to say it`;
  return release(r);
}

/** Kept for older callers; recorded clips and the native engine make this unnecessary. */
export function prepareNatural() {}
