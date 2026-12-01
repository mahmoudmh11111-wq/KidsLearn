// Caption files (WebVTT .vtt and SubRip .srt) → [{s: start seconds, e: end seconds, t: text}].
// The iPad app shows these as big captions and as the "Read along" transcript.

function seconds(stamp) {
  // 01:02:03.456 | 02:03.456 | 01:02:03,456 (SRT)
  const m = String(stamp).trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?$/);
  if (!m) return NaN;
  const [, h = '0', mm, ss, frac = '0'] = m;
  return Number(h) * 3600 + Number(mm) * 60 + Number(ss) + Number(frac.padEnd(3, '0')) / 1000;
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ', '&lrm;': '', '&rlm;': '' };

function cleanText(lines) {
  return lines.join(' ')
    .replace(/<[^>]*>/g, '')                  // <v Speaker>, <c.yellow>, <i>, <00:00:01.000>
    .replace(/\{\\[^}]*\}/g, '')              // SRT/ASS styling {\an8}
    .replace(/&[a-z#0-9]+;/gi, (e) => (e.toLowerCase() in ENTITIES ? ENTITIES[e.toLowerCase()] : e))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parses WebVTT or SRT text. Returns cues sorted by start time. */
export function parseCaptions(text) {
  const src = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const blocks = src.split(/\n{2,}/);
  const cues = [];
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() !== '');
    const at = lines.findIndex((l) => l.includes('-->'));
    if (at < 0) continue;                      // WEBVTT header, NOTE, STYLE, REGION blocks
    const [a, b] = lines[at].split('-->');
    const s = seconds(a);
    const e = seconds(String(b).trim().split(/\s+/)[0]); // drop cue settings: "align:start position:0%"
    if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
    const t = cleanText(lines.slice(at + 1));
    if (!t) continue;
    cues.push({ s, e: Math.max(e, s + 0.3), t });
  }
  cues.sort((x, y) => x.s - y.s);
  // Some files repeat a line in two overlapping cues (rolling captions): keep one.
  const out = [];
  for (const c of cues) {
    const last = out[out.length - 1];
    if (last && last.t === c.t && c.s <= last.e + 0.05) { last.e = Math.max(last.e, c.e); continue; }
    out.push(c);
  }
  return out;
}

export const isCaptionFile = (name) => /\.(vtt|srt)$/i.test(String(name));
