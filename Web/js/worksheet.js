// Printable "Keywords" handwriting worksheet for one lesson.
// Each key word gets a row: a colourful hint picture, the word, one line to trace over and
// four empty lines to copy it again. The lines are drawn like a school handwriting book
// (top line, dashed middle line, blue base line). In the iPad app the sheet goes straight
// to AirPrint (pick any printer on the Wi-Fi), with no PDF step.
import { call, isNative } from './bridge.js';
import { KEYWORD_PICS } from './keywordPics.js';
import { toast } from './ui.js';

const BLANK_LINES = 4;
const TINTS = ['#FDEBC8', '#DDF2D1', '#FBDDE8', '#DCEBFB', '#ECE3FB'];
const FONT = "'Chalkboard SE', 'Comic Sans MS', 'Andika', sans-serif";

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The picture shown beside a key word. */
export function keywordPicture(k, lesson) {
  return k.e || KEYWORD_PICS[String(k.w || '').toLowerCase().trim()] || lesson.emoji || '🔤';
}

/** One handwriting line (SVG, so the guide lines and the trace word line up exactly on paper). */
function writingLine(traceWord) {
  // 13 mm tall: a pale writing band from the top line (1 mm) to the blue base line (11 mm),
  // a dashed middle line at 6 mm, and room below the base line for tails (g, y, p).
  const size = traceWord ? Math.min(12.5, 230 / Math.max(4, traceWord.length)) : 12.5;
  return `<svg class="ln" width="100%" height="13mm" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="1mm" width="100%" height="10mm" fill="#F1F6FD"/>
    <line x1="0" x2="100%" y1="1mm" y2="1mm" stroke="#A8A6A0" stroke-width="0.8"/>
    <line x1="0" x2="100%" y1="6mm" y2="6mm" stroke="#C9C7C0" stroke-width="0.8" stroke-dasharray="5 4"/>
    <line x1="0" x2="100%" y1="11mm" y2="11mm" stroke="#378ADD" stroke-width="1.4"/>
    ${traceWord ? `<text x="2mm" y="11mm" fill="#BDBBB4" style="font-family:${FONT};font-size:${size.toFixed(1)}mm;letter-spacing:0.6mm">${esc(traceWord)}</text>` : ''}
  </svg>`;
}

/** Complete, self-contained HTML page for the worksheet. */
export function keywordSheetHTML({ lesson, unit, subject }) {
  const kws = (lesson.keywords || []).filter((k) => k.w);
  const rows = kws.map((k, i) => `
    <section class="row">
      <div class="side">
        <div class="pic" style="background:${TINTS[i % TINTS.length]}">${keywordPicture(k, lesson)}</div>
        <div class="word">${esc(k.w)}</div>
      </div>
      <div class="lines">
        ${writingLine(k.w)}
        ${Array.from({ length: BLANK_LINES }, () => writingLine('')).join('')}
      </div>
    </section>`).join('');
  const where = [subject?.title, unit?.title, lesson.title].filter(Boolean).map(esc).join(' · ');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Keywords – ${esc(lesson.title)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #fff; color: #2C2C2A; font-family: ${FONT};
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 186mm; margin: 0 auto; padding: 4mm 2mm; }
  .top { display: flex; justify-content: space-between; font-size: 4.2mm; color: #5F5E5A; }
  h1 { text-align: center; font-size: 9mm; margin: 4mm 0 1mm; }
  .where { text-align: center; font-size: 3.8mm; color: #5F5E5A; margin-bottom: 3mm; }
  .row { display: flex; gap: 5mm; padding: 3.5mm 0 1.5mm; border-top: 0.3mm solid #D3D1C7;
    break-inside: avoid; page-break-inside: avoid; }
  .side { width: 32mm; flex: none; text-align: center; }
  .pic { width: 30mm; height: 30mm; margin: 0 auto; border-radius: 4mm; border: 0.4mm solid #D3D1C7;
    display: flex; align-items: center; justify-content: center; font-size: 19mm; line-height: 1;
    font-family: 'Apple Color Emoji', 'Noto Color Emoji', 'Segoe UI Emoji', sans-serif; }
  .lines { flex: 1; min-width: 0; }
  .word { font-size: 6.5mm; font-weight: bold; line-height: 1.15; margin-top: 2.5mm; overflow-wrap: anywhere; }
  .ln { display: block; margin-bottom: 1.8mm; overflow: visible; }
  .credit { text-align: center; font-size: 3mm; color: #888780; margin-top: 4mm; }
</style></head>
<body><div class="sheet">
  <div class="top"><span>Name: ____________________</span><span>Date: ______________</span></div>
  <h1>Keywords</h1>
  <div class="where">${where}</div>
  ${rows}
  <div class="credit">Keywords from Oak National Academy, licensed under the Open Government Licence (OGL)</div>
</div></body></html>`;
}

/** Opens the iPad's printer screen with the lesson's keyword worksheet. */
export async function printKeywords(ctx) {
  const kws = (ctx.lesson.keywords || []).filter((k) => k.w);
  if (!kws.length) throw new Error('This lesson has no key words.');
  const html = keywordSheetHTML(ctx);
  const title = `Keywords – ${ctx.lesson.title}`;
  if (isNative) return call('printHTML', { html, title });
  return printInBrowser(html);
}

// Browser testing: print from a hidden frame.
function printInBrowser(html) {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:absolute;width:0;height:0;border:0;left:-9999px';
    frame.onload = () => {
      setTimeout(() => {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        setTimeout(() => frame.remove(), 1000);
        resolve({ printed: true });
      }, 300);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}

/** Button action: prints and tells the grown-up what happened. */
export async function printKeywordsSheet(ctx) {
  try {
    const res = await printKeywords(ctx);
    if (res && res.printed) toast('🖨️ Sent to the printer');
  } catch (e) {
    toast('⚠️ ' + (e.message || 'Could not print'), 3500);
  }
}

export const hasKeywords = (lesson) => (lesson.keywords || []).some((k) => k.w);
