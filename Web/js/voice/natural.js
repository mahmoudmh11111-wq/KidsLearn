// The natural voice: pre-recorded clips for common phrases (instant), and the Kokoro neural voice
// running on the iPad for everything else (offline). speech.js falls back to the iPad's own voice
// only if this cannot start.
import { audio } from '../sfx.js';
import { isNative, call, on } from '../bridge.js';
import { voiceKey } from '../voiceKey.js';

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

const concat = (list) => {
  const out = new Float32Array(list.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of list) { out.set(p, o); o += p.length; }
  return out;
};

/** 16-bit mono WAV, base64. A higher sample rate plays faster and higher (Ollie's pitch). */
function wavBase64(pcm, sampleRate) {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const d = new DataView(buf);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
  const sr = Math.round(sampleRate);
  str(0, 'RIFF'); d.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  str(36, 'data'); d.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// --- Where the sound comes out -------------------------------------------------------------
// In the iPad app, iOS's own audio player plays it (App/VoicePlayer.swift): sound made inside the
// web view can stay silent on some iPads. In a computer browser (testing), Web Audio plays it.
const nativeWaiters = new Map();
if (isNative) on('voiceDone', ({ id, finished, failed, error }) => {
  if (failed) diag.lastError = 'speak (app): ' + error;
  const w = nativeWaiters.get(id); if (w) w(failed ? null : !!finished);
});

function makeOutput() {
  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  let settled = false;
  const settle = (v) => { if (!settled) { settled = true; resolveDone(v); } };
  if (isNative) {
    const uid = 'n' + Math.random().toString(36).slice(2);
    nativeWaiters.set(uid, settle);
    done.then(() => nativeWaiters.delete(uid));
    return {
      done, settle,
      speak(sentences, v, speed) { call('kokoroSpeak', { uid, sentences, voice: v.voice, speed, pitch: v.playbackRate }).catch(() => settle(null)); },
      clip(code, key) { call('voiceClip', { path: `voice/${code}/${key}.mp3`, uid }).catch(() => settle(null)); },
      piece(pcm, rate, last) { call('voicePiece', { uid, wav: wavBase64(pcm, 24000 * rate), last }).catch(() => settle(null)); },
      end() { call('voiceEnd', { uid }).catch(() => {}); },
      stop() { call('voiceStop').catch(() => {}); settle(false); },
    };
  }
  const a = audio();
  const sources = [];
  let nextStart = 0, pending = 0, ended = false;
  const check = () => { if (ended && pending === 0) settle(true); };
  const play = (buffer, rate) => {
    const src = a.createBufferSource();
    src.buffer = buffer; src.playbackRate.value = rate; src.connect(a.destination);
    const at = Math.max(nextStart, a.currentTime + 0.02);
    src.start(at);
    nextStart = at + buffer.duration / rate + 0.12;
    sources.push(src); pending++;
    let fired = false;
    const over = () => { if (fired) return; fired = true; pending--; check(); };
    src.onended = over;
    setTimeout(over, (nextStart - a.currentTime) * 1000 + 1500); // in case the end is never reported
  };
  return {
    done, settle,
    async clip(code, key) {
      try {
        const id = code + key;
        let buf = clipCache.get(id);
        if (!buf) {
          buf = await a.decodeAudioData(await fetch(`${ROOT}voice/${code}/${key}.mp3`).then((r) => r.arrayBuffer()));
          remember(clipCache, id, buf, 60);
        }
        if (settled) return;
        play(buf, 1); ended = true;
      } catch { settle(null); }
    },
    piece(pcm, rate, last) {
      const buf = a.createBuffer(1, Math.max(1, pcm.length), 24000);
      buf.getChannelData(0).set(pcm);
      play(buf, rate);
      if (last) ended = true;
    },
    end() { ended = true; check(); },
    stop() { sources.forEach((x) => { try { x.stop(); } catch {} }); settle(false); },
  };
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
  let out = null;
  let cancelLive = () => {};
  playing = { token, stop: () => { cancelLive(); if (out) out.stop(); } };
  const still = () => playing && playing.token === token;
  const release = (val) => { if (playing && playing.token === token) playing = null; return val; };

  const speed = rate ? Math.max(0.7, Math.min(1.2, (v.speed * rate) / 0.42)) : v.speed;
  const liveKey = who + '|' + speed.toFixed(2) + '|' + text;
  const p = await pack;
  if (!still()) return false;
  const key = voiceKey(text);

  // 1. A recorded clip (already has Ollie's pitch).
  if (p[v.pack] && p[v.pack].has(key)) {
    diag.lastPath = 'recorded clip';
    out = makeOutput();
    out.clip(v.pack, key);
    return release(await out.done);
  }
  // 2. Said live a moment ago.
  if (liveCache.has(liveKey)) {
    diag.lastPath = 'natural (repeat)';
    out = makeOutput();
    out.piece(liveCache.get(liveKey), v.playbackRate, true);
    return release(await out.done);
  }
  // 3. Live: Kokoro on the iPad, played sentence by sentence as each is ready.
  if (engine !== 'ready') { diag.lastPath = 'ipad (natural voice ' + engine + ')'; return release(null); }
  diag.lastPath = 'natural (live)';
  out = makeOutput();
  if (isNative) {
    // The app makes the speech natively and plays each sentence as soon as it is ready.
    const t = performance.now();
    const { chunks, error } = await soundIds(text, v.lang);
    if (!still()) return false;
    if (!chunks || !chunks.length) { diag.lastError = 'speak: ' + (error || 'no sounds'); return release(null); }
    out.speak(chunks, v, speed);
    const safety = setTimeout(() => { diag.lastError = 'speak (app): no answer'; out.settle(null); }, 30000 + text.length * 150);
    const r = await out.done;
    clearTimeout(safety);
    if (r) diag.lastSynth = `${((performance.now() - t) / 1000).toFixed(1)} s to say it (made in the app)`;
    return release(r);
  }
  const id = 'v' + Math.random().toString(36).slice(2);
  const all = [];
  cancelLive = () => { worker.postMessage({ type: 'cancel', id }); jobs.delete(id); };
  jobs.set(id, {
    onChunk(pcm) { if (!still()) return; all.push(pcm); out.piece(pcm, v.playbackRate, false); },
    onDone() {
      jobs.delete(id);
      if (!all.length) { out.settle(null); return; }
      if (still()) remember(liveCache, liveKey, concat(all), 30);
      out.end();
    },
  });
  setTimeout(() => { if (!all.length && still()) { cancelLive(); diag.lastError = 'speak: too slow'; out.settle(null); } }, 15000);
  worker.postMessage({ type: 'speak', id, text, voice: v.voice, speed, lang: v.lang });
  return release(await out.done);
}

/** Gets a sentence ready in the background so it plays instantly later (e.g. the next story line). */
export function prepareNatural(text, { who = 'emma' } = {}) {
  if (engine !== 'ready' || isNative) return;
  const v = VOICES[who];
  const liveKey = who + '|' + v.speed.toFixed(2) + '|' + text;
  if (liveCache.has(liveKey)) return;
  pack && pack.then((p) => {
    if (p[v.pack] && p[v.pack].has(voiceKey(text))) return;
    const id = 'p' + Math.random().toString(36).slice(2);
    const all = [];
    jobs.set(id, { onChunk: (pcm) => all.push(pcm), onDone: () => { jobs.delete(id); if (all.length) remember(liveCache, liveKey, concat(all), 30); } });
    worker.postMessage({ type: 'speak', id, text, voice: v.voice, speed: v.speed, lang: v.lang });
  });
}
