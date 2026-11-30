// Talks to the iPad app (App/WebViewController.swift). When the page runs in an ordinary
// browser (for testing on a computer) every command has a web fallback, so the whole app
// also works there: videos are kept in IndexedDB and played in the page.
import { h } from './util.js';

const handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bridge;
export const isNative = !!handler;

let seq = 0;
const pending = new Map();
const listeners = new Map();

window.__bridgeReply = (id, ok, value) => {
  const p = pending.get(id);
  if (!p) return;
  pending.delete(id);
  if (ok) p.resolve(value);
  else p.reject(new Error((value && value.message) || 'Something went wrong'));
};

window.__bridgeEvent = (name, value) => {
  for (const fn of listeners.get(name) || []) {
    try { fn(value); } catch (e) { console.error(e); }
  }
};

export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(fn);
  return () => listeners.get(name).delete(fn);
}

export function call(cmd, args = {}) {
  if (!isNative) return web[cmd] ? web[cmd](args) : Promise.reject(new Error('Not available here: ' + cmd));
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    handler.postMessage({ id, cmd, args });
  });
}

// ---------------------------------------------------------------------------
// Web fallbacks (browser testing / web version)

const DB_NAME = 'kidslearn';
let dbPromise;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('videos');
        req.result.createObjectStore('inbox');
        req.result.createObjectStore('packs');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
async function idb(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const s = tx.objectStore(store);
    const req = fn(s);
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const idbKeys = (store) => idb(store, 'readonly', (s) => s.getAllKeys());
const idbGet = (store, key) => idb(store, 'readonly', (s) => s.get(key));
const idbPut = (store, key, val) => idb(store, 'readwrite', (s) => s.put(val, key));
const idbDel = (store, key) => idb(store, 'readwrite', (s) => s.delete(key));

function pickFiles(accept, multiple) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, multiple: multiple || null, style: { display: 'none' } });
    input.addEventListener('change', () => { resolve([...input.files]); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

let webUtterance = null;
const web = {
  async saveState({ json }) { localStorage.setItem('kidslearn.state', json); return true; },

  async speak({ text, uid, rate = 0.42, pitch = 1.05, lang = 'en-GB' }) {
    if (!('speechSynthesis' in window)) {
      setTimeout(() => window.__bridgeEvent('speechDone', { id: uid, finished: true }), 300);
      return true;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    // AVSpeech rate 0.5 ≈ normal; the web scale uses 1.0 for normal.
    u.rate = Math.max(0.5, Math.min(1.6, rate / 0.5));
    u.pitch = pitch;
    u.lang = lang;
    const voice = speechSynthesis.getVoices().find((v) => v.lang === lang) || speechSynthesis.getVoices().find((v) => v.lang.startsWith('en'));
    if (voice) u.voice = voice;
    const done = (finished) => () => { if (webUtterance === u) webUtterance = null; window.__bridgeEvent('speechDone', { id: uid, finished }); };
    u.onend = done(true);
    u.onerror = done(false);
    webUtterance = u;
    speechSynthesis.speak(u);
    return true;
  },
  async stopSpeech() { if ('speechSynthesis' in window) speechSynthesis.cancel(); return true; },
  async voices() { return ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).map((v) => ({ id: v.voiceURI, name: v.name, lang: v.lang })); },

  async listVideos() {
    const videos = (await idbKeys('videos')).map((k) => ({ name: k + '.mp4', size: 0, from: 'videos' }));
    const inbox = (await idbKeys('inbox')).map((k) => ({ name: k, size: 0, from: 'inbox' }));
    return { videos, inbox };
  },
  async pickVideos({ multiple = true }) {
    const files = await pickFiles('video/*', multiple);
    const added = [];
    for (const f of files) { await idbPut('inbox', f.name, f); added.push({ name: f.name, size: f.size, from: 'inbox' }); }
    return added;
  },
  async assignVideo({ name, key, from = 'inbox' }) {
    const store = from === 'videos' ? 'videos' : 'inbox';
    const id = from === 'videos' ? name.replace(/\.[^.]+$/, '') : name;
    const blob = await idbGet(store, id);
    if (!blob) throw new Error('Video not found');
    await idbPut('videos', key, blob);
    if (!(store === 'videos' && id === key)) await idbDel(store, id);
    return { key, file: key + '.mp4' };
  },
  async deleteVideo({ key }) { await idbDel('videos', key); return true; },
  async deleteInboxVideo({ name, from }) { await idbDel(from === 'videos' ? 'videos' : 'inbox', from === 'videos' ? name.replace(/\.[^.]+$/, '') : name); return true; },
  async playVideo({ key }) {
    const blob = await idbGet('videos', key);
    if (!blob) throw new Error('Video not found');
    const url = URL.createObjectURL(blob);
    const video = h('video', { src: url, controls: true, autoplay: true, playsinline: true, class: 'web-video' });
    let furthest = 0;
    video.addEventListener('timeupdate', () => { furthest = Math.max(furthest, video.currentTime); });
    const close = () => {
      const d = video.duration || 0;
      const ended = video.ended;
      video.pause();
      wrap.remove();
      URL.revokeObjectURL(url);
      window.__bridgeEvent('videoClosed', { key, fraction: ended ? 1 : (d ? Math.min(1, furthest / d) : 0), ended });
    };
    const wrap = h('div', { class: 'web-video-wrap' }, video, h('button', { class: 'btn btn-pink web-video-close', onclick: close }, '✕ Close'));
    document.body.appendChild(wrap);
    return true;
  },
  async pickPack() {
    const [f] = await pickFiles('.json,application/json', false);
    if (!f) return null;
    await idbPut('packs', f.name, await f.text());
    return { name: f.name };
  },
  async listPacks() { return (await idbKeys('packs')).sort(); },
  async readPack({ name }) { return idbGet('packs', name); },
  async deletePack({ name }) { await idbDel('packs', name); return true; },
  async pickBackup() {
    const [f] = await pickFiles('.json,application/json', false);
    return f ? { text: await f.text() } : null;
  },
  async shareFile({ name, text }) {
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    return true;
  },
  async haptic() { if (navigator.vibrate) navigator.vibrate(15); return true; },
  async storageInfo() {
    const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : {};
    return { free: (est.quota || 0) - (est.usage || 0), videos: est.usage || 0 };
  },
};

/** Reads a content pack's text (native packs are served at kidslearn://app/packs/<name>). */
export async function readPack(name) {
  if (!isNative) return web.readPack({ name });
  const res = await fetch('packs/' + encodeURIComponent(name));
  if (!res.ok) throw new Error('Pack not found');
  return res.text();
}

export function loadSavedState() {
  if (window.__SAVED_STATE__) return window.__SAVED_STATE__;
  try { return JSON.parse(localStorage.getItem('kidslearn.state') || 'null'); } catch { return null; }
}
