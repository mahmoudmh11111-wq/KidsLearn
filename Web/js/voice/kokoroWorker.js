// Kokoro natural voice, running fully on the device in a background worker.
// Text → phonemes (eSpeak NG, WebAssembly) → token ids → Kokoro ONNX model → 24 kHz audio.
// Model: Kokoro-82M (Apache-2.0). Runtime: onnxruntime-web (MIT). Phonemizer: phonemizer.js.
import * as ort from '../vendor/ort/ort.wasm.min.mjs';
import { phonemize } from '../vendor/phonemizer.js';

const MAX_TOKENS = 500;
let session = null;
let vocab = null;
const voices = new Map();
let base = './';
let ready = null;

async function load(b, threads, tokensOnly) {
  base = b;
  if (tokensOnly) {
    // In the iPad app the model runs natively (App/KokoroEngine.swift); here we only make sound ids.
    vocab = await fetch(base + 'tts/vocab.json').then((r) => r.json());
    await toPhonemes('Hi.', 'en-gb');
    return;
  }
  ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href;
  ort.env.wasm.numThreads = threads || 1;
  const [model, voc] = await Promise.all([
    fetch(base + 'tts/model.onnx').then((r) => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); }),
    fetch(base + 'tts/vocab.json').then((r) => r.json()),
  ]);
  vocab = voc;
  session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  // Warm-up: the very first run is much slower, so do it now instead of on the child's first sentence.
  const t = performance.now();
  await synth('Hi.', 'bf_emma', 1, 'en-gb');
  self.postMessage({ type: 'warm', ms: Math.round(performance.now() - t), simd: typeof WebAssembly.validate === 'function' });
}

async function voice(name) {
  if (!voices.has(name)) {
    const buf = await fetch(base + `tts/${name}.bin`).then((r) => { if (!r.ok) throw new Error('voice ' + r.status); return r.arrayBuffer(); });
    voices.set(name, new Float32Array(buf)); // 510 rows × 256
  }
  return voices.get(name);
}

// eSpeak drops punctuation, but Kokoro uses it for pauses and tone, so put it back.
const PUNCT = /(\s*[;:,.!?¡¿—…"«»“”()[\]{}]+\s*)+/g;
async function toPhonemes(text, lang) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(PUNCT)) {
    if (m.index > last) parts.push({ t: text.slice(last, m.index), p: false });
    parts.push({ t: m[0], p: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ t: text.slice(last), p: false });
  let out = '';
  for (const part of parts) {
    if (part.p) out += part.t.replace(/\s+/g, ' ');
    else if (part.t.trim()) out += (await phonemize(part.t, lang)).join(' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Splits text into sentences (and long sentences at commas) small enough for the model. */
function chunks_(text) {
  const sentences = text.match(/[^.!?]+[.!?]+["”']?|[^.!?]+$/g) || [text];
  const out = [];
  for (let s of sentences) {
    s = s.trim();
    if (!s) continue;
    if (s.length <= 220) { out.push(s); continue; }
    let cur = '';
    for (const piece of s.split(/(?<=[,;:])\s+/)) {
      if ((cur + ' ' + piece).length > 220 && cur) { out.push(cur); cur = piece; } else cur = cur ? cur + ' ' + piece : piece;
    }
    if (cur) out.push(cur);
  }
  return out;
}

async function tokenIds(text, lang) {
  const ph = await toPhonemes(text, lang);
  const ids = [];
  for (const ch of ph) { const id = vocab[ch]; if (id !== undefined) ids.push(id); }
  return ids;
}

async function synth(text, voiceName, speed, lang) {
  const ids = await tokenIds(text, lang);
  if (!ids.length) return new Float32Array(0);
  const tokens = ids.slice(0, MAX_TOKENS);
  const v = await voice(voiceName);
  const row = Math.min(tokens.length, 510) - 1;
  const style = v.subarray(row * 256, row * 256 + 256);
  const feeds = {
    tokens: new ort.Tensor('int64', BigInt64Array.from([0, ...tokens, 0].map(BigInt)), [1, tokens.length + 2]),
    style: new ort.Tensor('float32', Float32Array.from(style), [1, 256]),
    speed: new ort.Tensor('float32', Float32Array.from([speed]), [1]),
  };
  const out = await session.run(feeds);
  return out.audio.data;
}

let queue = Promise.resolve();
let cancelled = new Set();

self.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    ready = ready || load(msg.base, msg.threads, msg.tokensOnly);
    ready.then(() => self.postMessage({ type: 'ready' }), (err) => self.postMessage({ type: 'error', error: String(err && err.message || err) }));
    return;
  }
  if (msg.type === 'tokens') {
    (async () => {
      try {
        await ready;
        const chunks = [];
        for (const part of chunks_(msg.text)) { const ids = await tokenIds(part, msg.lang || 'en-gb'); if (ids.length) chunks.push(ids.slice(0, MAX_TOKENS)); }
        self.postMessage({ type: 'tokens', id: msg.id, chunks });
      } catch (err) {
        self.postMessage({ type: 'tokens', id: msg.id, chunks: [], error: String(err && err.message || err) });
      }
    })();
    return;
  }
  if (msg.type === 'cancel') { cancelled.add(msg.id); return; }
  if (msg.type === 'speak') {
    queue = queue.then(async () => {
      try {
        await ready;
        const parts = chunks_(msg.text);
        for (let i = 0; i < parts.length; i++) {
          if (cancelled.has(msg.id)) break;
          const t0 = performance.now();
          const pcm = await synth(parts[i], msg.voice || 'bf_emma', msg.speed || 1, msg.lang || 'en-gb');
          if (cancelled.has(msg.id)) break;
          self.postMessage({ type: 'chunk', id: msg.id, pcm, index: i, last: i === parts.length - 1, ms: performance.now() - t0 }, [pcm.buffer]);
        }
      } catch (err) {
        self.postMessage({ type: 'error', id: msg.id, error: String(err && err.message || err) });
      }
      self.postMessage({ type: 'done', id: msg.id });
      cancelled.delete(msg.id);
    });
  }
};
