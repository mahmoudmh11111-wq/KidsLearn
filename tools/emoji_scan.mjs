// Lists every emoji used by the app (code + content), normalised without U+FE0F.
// Usage: node tools/emoji_scan.mjs > tools/emoji_used.json
import fs from 'fs';
import path from 'path';
export const EMOJI_RE = /(?:\p{RI}\p{RI}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{EMod})?(?:‍\p{Extended_Pictographic}(?:️|\p{EMod})?)*)/gu;
export const emojiName = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');
const found = new Set();
const walk = (dir) => {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (/\.(js|json|html|css)$/.test(f)) for (const m of fs.readFileSync(p, 'utf8').matchAll(EMOJI_RE)) found.add(emojiName(m[0]));
  }
};
walk(process.argv[2] || 'Web');
console.log(JSON.stringify([...found].sort()));
