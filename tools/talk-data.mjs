// Builds Web/content/talk.json for "Talk to Ollie": a children's dictionary from every lesson's key
// words, and spoken-quiz questions (multiple choice / short answer, without pictures) per lesson.
// Run: node tools/talk-data.mjs   (also run by the build and the content check)
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const cdir = path.join(root, 'Web/content');
const dict = {};
const quiz = [];
const words = {}; // lesson → its key words, for 'say the word'
const tidy = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// For a spoken quiz the choices must sound different: skip spelling, capital-letter and punctuation
// questions, and choices that are symbols or nearly the same words.
const spoken = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return d[b.length];
}
function sayable(options) {
  const s = options.map(spoken);
  if (s.some((x) => !x || x.length < 2 && !/\d/.test(x))) return false;
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    if (s[i] === s[j]) return false;
    if (1 - lev(s[i], s[j]) / Math.max(s[i].length, s[j].length) >= 0.7) return false;
    const a = new Set(s[i].split(' ')), b = new Set(s[j].split(' '));
    if (a.size === b.size && [...a].every((w) => b.has(w))) return false; // same words, other order
  }
  return true;
}
for (const stage of fs.readdirSync(cdir)) {
  const sdir = path.join(cdir, stage);
  if (!fs.statSync(sdir).isDirectory()) continue;
  for (const subject of fs.readdirSync(sdir).sort()) {
    const dir = path.join(sdir, subject);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
      const unit = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (unit.format !== 'kidslearn-unit') continue;
      for (const lesson of unit.lessons || []) {
        const key = [stage, subject, unit.id, lesson.id].join("__"); // same as util.js lessonKey
        for (const k of lesson.keywords || []) {
          const w = tidy(k.w).toLowerCase();
          if (w && w.split(' ').length <= 3) (words[key] ||= []).push(tidy(k.w));
          if (w && k.m && !dict[w] && w.length < 40) dict[w] = tidy(k.m);
        }
        for (const part of ['starter', 'exit']) {
          for (const q of (lesson.quiz && lesson.quiz[part]) || []) {
            if (q.qi || !q.q || q.q.length > 140) continue;
            if (q.k === 'mc' && Array.isArray(q.o) && q.o.length >= 2 && q.o.length <= 4 && q.o.every((o) => o.t && !o.i) && sayable(q.o.map((o) => o.t)) && !/spell|capital|punctuation|full stop/i.test(q.q)) {
              const c = q.o.findIndex((o) => o.c);
              if (c < 0 || q.o.filter((o) => o.c).length !== 1) continue;
              quiz.push({ l: key, s: subject, q: tidy(q.q), o: q.o.map((o) => tidy(o.t)), c, f: tidy(q.f) });
            } else if (q.k === 'short' && Array.isArray(q.a) && q.a.length && !/spell|capital|punctuation|full stop|missing letter/i.test(q.q)) {
              quiz.push({ l: key, s: subject, q: tidy(q.q), a: q.a.map(tidy), f: tidy(q.f) });
            }
          }
        }
      }
    }
  }
}
const out = { dict, quiz, words };
fs.writeFileSync(path.join(cdir, 'talk.json'), JSON.stringify(out));
console.log(`talk.json: ${Object.keys(dict).length} words, ${Object.keys(words).length} lessons with words, ${quiz.length} questions, ${Math.round(fs.statSync(path.join(cdir, 'talk.json')).size / 1024)} KB`);
