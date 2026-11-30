// Which lessons have a video on this iPad, and matching new video files to lessons.
import { call } from './bridge.js';
import { allLessons } from './content.js';
import { norm, lessonKey } from './util.js';

let cache = null;
export async function videoKeys(force = false) {
  if (!cache || force) {
    try {
      const r = await call('listVideos');
      cache = new Set((r.videos || []).map((v) => v.name.replace(/\.[^.]+$/, '')));
    } catch { cache = new Set(); }
  }
  return cache;
}
export function forgetVideos() { cache = null; }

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

/** Best lesson for a file name like "Naming_mammals_Oak_National_Academy.mp4" (or null). */
export function matchFile(fileName, index = lessonIndex()) {
  const base = fileName.replace(/\.[^.]+$/, '');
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
