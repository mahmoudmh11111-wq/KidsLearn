// Lists the sentences that get pre-recorded in the natural voice (app phrases, praise, Ollie,
// lesson stories, key words). Everything else is spoken live by Kokoro on the iPad.
// Usage: node tools/voice-corpus.mjs > /tmp/corpus.json
import fs from 'fs';
import path from 'path';
import { speakable } from '../Web/js/util.js';
import { LINES } from '../Web/js/ollieLines.js';
import * as KNOWLEDGE from '../Web/js/ollieKnowledge.js';
import { allFixedLines } from '../Web/js/ollieChat.js';
import { voiceKey, voiceSentences, voiceClauses } from '../Web/js/voiceKey.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const emma = new Map();
const ollie = new Map();
// Clips are one sentence each (the app plays a longer text as its sentences in a row). In a template
// like "Owl-standing, {name}!" the fixed parts (between commas) are recorded; the name is made live.
const addPiece = (map, t) => { if (t && t.length <= 300 && /[a-z]/i.test(t)) map.set(voiceKey(t), t); };
const add = (map, raw) => {
  const t = speakable(String(raw || ''));
  if (!t) return;
  for (const sentence of voiceSentences(t)) {
    if (!sentence.includes('{')) { addPiece(map, sentence); continue; }
    for (const clause of voiceClauses(sentence)) if (!clause.includes('{')) addPiece(map, clause);
  }
};
const ollieClean = (s) => String(s).replace(/[^\p{L}\p{N}\s!?.,'-]/gu, '').trim();

// 1. Ollie's lines (only those without {name} etc.).
// (Also in the reading voice, because some of these are said in it.)
const walkLines = (o) => { if (typeof o === 'string') { add(ollie, ollieClean(o)); add(emma, o); } else if (o && typeof o === 'object') Object.values(o).forEach(walkLines); };
walkLines(LINES);
// What Ollie knows (animals, stories, answers…) and the fixed sentences his games make — Ollie's voice only.
const walkOllie = (o) => { if (typeof o === 'string') add(ollie, ollieClean(o)); else if (o && typeof o === 'object') Object.values(o).forEach(walkOllie); };
walkOllie(Object.fromEntries(Object.entries(KNOWLEDGE).filter(([k]) => !['LETTERS', 'DAYS'].includes(k))));
allFixedLines().forEach((l) => add(ollie, ollieClean(l)));

// 2. Fixed sentences in the app's code (praise, instructions…).
const jsFiles = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f !== 'vendor') walk(p); } else if (p.endsWith('.js') && !p.endsWith('ollieLines.js') && !p.endsWith('keywordPics.js')) jsFiles.push(p); } };
walk(path.join(root, 'Web/js'));
for (const f of jsFiles) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
    const s = (m[1] ?? m[2]).replace(/\\'/g, "'").replace(/\\"/g, '"');
    if (/^[A-Z][^<>{}=\/\\|#@$`_]*[.!?]$/.test(s) && s.split(' ').length >= 2 && s.length < 140) add(emma, s);
  }
}

// 3. Lesson content that is read aloud: questions, answer choices, titles, aims, key words and
//    meanings, stories and prompts. (Teacher notes, hints and transcripts are not read aloud.)
const SPOKEN = new Set(['q', 't', 'a', 'b', 'title', 'm', 'story', 'w', 'prompt', 'items', 'd', 'outcome']);
const walkJson = (o, k) => {
  if (Array.isArray(o)) o.forEach((v) => walkJson(v, k));
  else if (o && typeof o === 'object') {
    if (typeof o.w === 'string') add(emma, `Does ${o.w} mean:`); // the "what does it mean?" game (games/basic.js)
    for (const [kk, v] of Object.entries(o)) walkJson(v, kk);
  } else if (typeof o === 'string' && SPOKEN.has(k) && !o.startsWith('img/')) add(emma, o);
};
const cdir = path.join(root, 'Web/content');
const walkC = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walkC(p); else if (p.endsWith('.json') && !p.endsWith('catalog.json')) walkJson(JSON.parse(fs.readFileSync(p, 'utf8'))); } };
walkC(cdir);

const out = { emma: [...emma].map(([k, t]) => ({ k, t })), ollie: [...ollie].map(([k, t]) => ({ k, t })) };
process.stdout.write(JSON.stringify(out));
console.error(`emma ${out.emma.length} (${out.emma.reduce((n, x) => n + x.t.length, 0)} chars), ollie ${out.ollie.length}`);
