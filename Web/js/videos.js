// Which lessons have a video on this iPad, and matching new video files to lessons.
import { call, readCaptions } from './bridge.js';
import { parseCaptions } from './captions.js';
import { videoOptions, activeProfile } from './store.js';
import { busy } from './ui.js';
import { allLessons } from './content.js';
import { norm, lessonKey } from './util.js';

let cache = null;
let captionCache = null;
const stripExt = (name) => name.replace(/\.[^.]+$/, '');

async function load(force) {
  if (!cache || force) {
    try {
      const r = await call('listVideos');
      cache = new Set((r.videos || []).map((v) => stripExt(v.name)));
      captionCache = new Set((r.captions || []).map((v) => stripExt(v.name)));
    } catch { cache = new Set(); captionCache = new Set(); }
  }
}
/** Lesson keys that have a video on this iPad. */
export async function videoKeys(force = false) { await load(force); return cache; }
/** Lesson keys that have a caption file (.vtt/.srt) on this iPad. */
export async function captionKeys(force = false) { await load(force); return captionCache; }
export function forgetVideos() { cache = null; captionCache = null; }

const NOISE = new Set(['oak', 'national', 'academy', 'lesson', 'video', 'mp4', 'mov', 'm4v', 'hd', 'sd', 'final', 'copy', 'v1', 'v2', 'v3', 'year', '1', 'y1', 'ks1', 'the', 'a', 'and', 'of']);
const tokens = (s) => norm(s).split(' ').filter((w) => w && !NOISE.has(w));

/** Lesson index used for matching: every lesson with several names it might be saved under. */
export function lessonIndex() {
  return allLessons().map(({ stage, subject, unit, lesson }) => ({
    key: lessonKey(stage.id, subject.id, unit.id, lesson.id),
    title: lesson.title, subject: subject.title, unit: unit.title, stage: stage.title,
    names: [norm(lesson.title), norm(lesson.id.replace(/-/g, ' '))],
    tok: new Set(tokens(lesson.title)),
  }));
}

/**
 * Best lesson for a file name (or null). Works for videos and their caption files, e.g.
 * "Naming_mammals_Oak_National_Academy.mp4", "01 - Naming mammals.vtt", "Naming mammals (2).mp4".
 */
export function matchFile(fileName, index = lessonIndex()) {
  const raw = fileName.replace(/\.[^.]+$/, '');
  if (index.some((x) => x.key === raw)) return { lesson: index.find((x) => x.key === raw), sure: true };
  const base = raw
    .replace(/^\s*\d{1,3}\s*[-–—._)]\s*/, '')   // "01 - " numbering from oak_video_downloader.py
    .replace(/\s*\(\d+\)\s*$/, '');             // "(2)" added to duplicate file names
  const n = norm(base.replace(/[_\-.]+/g, ' '));
  const stripped = norm(n.replace(/\boak national academy\b/g, '').replace(/\b(lesson|video)\b/g, ''));
  // 1. the file is already named after a lesson key
  const byKey = index.find((x) => x.key === base);
  if (byKey) return { lesson: byKey, sure: true };
  // 2. exact title / slug match (unique)
  const exact = index.filter((x) => x.names.includes(stripped) || x.names.includes(n));
  if (exact.length === 1) return { lesson: exact[0], sure: true };
  if (exact.length > 1) return { lesson: exact[0], sure: false, options: exact };
  // 3. closest by shared words
  const ft = new Set(tokens(base.replace(/[_\-.]+/g, ' ')));
  if (!ft.size) return null;
  let best = null, bestScore = 0, second = 0;
  for (const x of index) {
    if (!x.tok.size) continue;
    let common = 0;
    for (const w of ft) if (x.tok.has(w)) common++;
    const score = common / (ft.size + x.tok.size - common);
    if (score > bestScore) { second = bestScore; bestScore = score; best = x; } else if (score > second) second = score;
  }
  if (best && bestScore >= 0.5) return { lesson: best, sure: bestScore >= 0.8 && bestScore - second > 0.2 };
  return null;
}

/**
 * Plays a lesson video with its captions: the lesson's .vtt/.srt file, or the captions built
 * into the video file (copied out to a .vtt the first time).
 */
export async function openVideo(key, title) {
  let cues = [];
  let hide = null;
  const slow = setTimeout(() => { hide = busy('Getting the video ready…'); }, 400);
  try {
    const file = await call('prepareCaptions', { key });
    if (file && file.name) cues = parseCaptions(await readCaptions(file.name));
    if (file && file.source === 'embedded') forgetVideos();
  } catch (e) { console.warn('captions', e); }
  clearTimeout(slow);
  if (hide) hide();
  const p = activeProfile();
  return call('playVideo', { key, title, cues, ...videoOptions(p ? p.age : 6) });
}
