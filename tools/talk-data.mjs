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
            if (q.k === 'mc' && Array.isArray(q.o) && q.o.length >= 2 && q.o.length <= 4 && q.o.every((o) => o.t && !o.i)) {
              const c = q.o.findIndex((o) => o.c);
              if (c < 0 || q.o.filter((o) => o.c).length !== 1) continue;
              quiz.push({ l: key, s: subject, q: tidy(q.q), o: q.o.map((o) => tidy(o.t)), c, f: tidy(q.f) });
            } else if (q.k === 'short' && Array.isArray(q.a) && q.a.length) {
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
