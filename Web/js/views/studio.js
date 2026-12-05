// 🎨 Drawing studio: every lesson has a "Draw" step with ideas from the lesson, and children can
// also draw freely. Tools: pencil, crayon, paint brush, rainbow, sparkles, fill bucket, eraser,
// 3D stickers, undo. Finished drawings go to "My drawings" (kept on this iPad) and can be printed.
import { h } from '../util.js';
import { go } from '../nav.js';
import * as store from '../store.js';
import { screen, toast, confirmBox, sayBtn, confetti } from '../ui.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { call, isNative } from '../bridge.js';
import { attachMascot, say, burst } from '../fun.js';
import { owl } from '../ollieVoice.js';
import { LINES, pickLine } from '../ollieLines.js';
import { emojiSrc } from '../emoji.js';
import { keywordPicture } from '../worksheet.js';

const COLORS = ['#24263F', '#E63946', '#FF7A1A', '#FFC93C', '#7ED957', '#22A55B', '#2EC4B6', '#3A86FF', '#7B61FF', '#F15BB5', '#9C6644', '#FFFFFF'];
const TOOLS = [
  { id: 'pencil', icon: '✏️', name: 'Pencil' },
  { id: 'crayon', icon: '🖍️', name: 'Crayon' },
  { id: 'brush', icon: '🖌️', name: 'Paint' },
  { id: 'rainbow', icon: '🌈', name: 'Rainbow' },
  { id: 'sparkle', icon: '✨', name: 'Sparkles' },
  { id: 'fill', icon: '🪣', name: 'Fill' },
  { id: 'eraser', icon: '🧽', name: 'Eraser' },
  { id: 'sticker', icon: '⭐', name: 'Stickers' },
];
const FUN_STICKERS = ['⭐', '❤️', '🌞', '🌈', '🌳', '🌸', '🦋', '🐟', '🏠', '🚗', '☁️', '🎈', '🦉', '🐶', '🐱', '🍎'];

// ---- prompts from the lesson -----------------------------------------------------------
export function drawPrompts(lesson, subject) {
  const out = [];
  const title = lesson.title;
  if (subject && /design|technology/i.test(subject.id + subject.title)) out.push(`Design your own idea for: ${title}!`);
  if (subject && /math/i.test(subject.id)) out.push('Draw 5 things and count them!');
  for (const k of lesson.keywords || []) {
    if (!k.w || !k.e || k.w.split(' ').length > 3) continue; // words with their own picture are things you can draw
    out.push(`Draw ${/^[aeiou]/i.test(k.w) ? 'an' : 'a'} ${k.w.toLowerCase()}!`);
  }
  out.push(`Draw a picture about ${title}!`);
  return [...new Set(out)].slice(0, 4);
}

// ---- drawings kept on this iPad (IndexedDB) ---------------------------------------------
function db() {
  return new Promise((ok, bad) => {
    const req = indexedDB.open('kidslearn-drawings', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('drawings', { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => bad(req.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, bad) => {
    const t = d.transaction('drawings', mode);
    const r = fn(t.objectStore('drawings'));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = () => bad(t.error);
  });
}
const saveDrawing = (rec) => tx('readwrite', (s) => s.put(rec));
const deleteDrawing = (id) => tx('readwrite', (s) => s.delete(id));
async function listDrawings(pid) {
  const all = (await tx('readonly', (s) => s.getAll())) || [];
  return all.filter((d) => d.pid === pid).sort((a, b) => b.date - a.date);
}

// ---- the studio --------------------------------------------------------------------------
/** ctx: the lesson context (or null for free drawing). */
export function studioScreen(ctx) {
  const lesson = ctx?.lesson;
  const prompts = lesson ? drawPrompts(lesson, ctx.subject) : ['Draw anything you like!', 'Draw your family!', 'Draw your favourite animal!', 'Draw your dream house!'];
  let prompt = prompts[0];
  let tool = 'crayon', color = COLORS[1], size = 2, sticker = null, hue = 0;
  const SIZES = { pencil: [3, 6, 10], crayon: [8, 14, 24], brush: [14, 28, 50], rainbow: [10, 20, 36], sparkle: [14, 24, 40], eraser: [16, 32, 60], sticker: [70, 110, 160] };

  const canvas = h('canvas', { class: 'studio-canvas' });
  const paper = h('div', { class: 'studio-paper' }, canvas);
  const promptText = h('span', null, prompt);
  const promptBar = h('div', { class: 'studio-prompt' }, h('span', { class: 'sp-icon' }, '💡'), promptText, sayBtn(() => prompt));
  const ideas = h('div', { class: 'studio-ideas' }, prompts.map((p, i) => {
    const b = h('button', { class: 'idea' + (i === 0 ? ' on' : '') }, p);
    b.addEventListener('click', () => { sfx.tap(); prompt = p; promptText.textContent = p; ideas.querySelectorAll('.idea').forEach((x) => x.classList.toggle('on', x === b)); speak(p); });
    return b;
  }));

  const toolBtns = TOOLS.map((t) => {
    const b = h('button', { class: 'st-tool', 'data-tool': t.id, 'aria-label': t.name }, h('span', { class: 'sti' }, t.icon), h('span', { class: 'stn' }, t.name));
    b.addEventListener('click', () => { sfx.select(); tool = t.id; if (t.id === 'sticker') openStickers(); refresh(); });
    return b;
  });
  const swatches = COLORS.map((c) => {
    const b = h('button', { class: 'st-swatch', style: { '--sw': c }, 'aria-label': 'colour' });
    b.addEventListener('click', () => { sfx.tap(); color = c; if (['eraser', 'sticker'].includes(tool)) tool = 'crayon'; refresh(); });
    b.dataset.c = c;
    return b;
  });
  const sizeBtns = [0, 1, 2].map((i) => {
    const b = h('button', { class: 'st-size', 'aria-label': 'size' }, h('span', { style: { width: 8 + i * 9 + 'px', height: 8 + i * 9 + 'px' } }));
    b.addEventListener('click', () => { sfx.tap(); size = i + 1; refresh(); });
    return b;
  });
  const undoBtn = h('button', { class: 'st-action', 'aria-label': 'Undo' }, '↩️');
  const clearBtn = h('button', { class: 'st-action', 'aria-label': 'Start again' }, '🗑️');

  // Stickers: the lesson's own pictures first, then fun ones.
  const lessonStickers = lesson ? (lesson.keywords || []).filter((k) => k.w).map((k) => keywordPicture(k, lesson)) : [];
  const stickers = [...new Set([...lessonStickers, lesson?.emoji, ...FUN_STICKERS].filter((e) => e && emojiSrc(e)))].slice(0, 24);
  const stickerImgs = {};
  const tray = h('div', { class: 'sticker-tray' }, stickers.map((e) => {
    const b = h('button', { class: 'tray-item' }, e);
    b.addEventListener('click', () => { sfx.pop(); sticker = e; tool = 'sticker'; tray.classList.remove('open'); refresh(); toast('Tap the page to stick it!'); });
    b.dataset.e = e;
    return b;
  }));
  function openStickers() { tray.classList.toggle('open'); }
  function stickerImage(e) {
    if (!stickerImgs[e]) { const img = new Image(); img.src = emojiSrc(e); stickerImgs[e] = img; }
    return stickerImgs[e];
  }

  function refresh() {
    toolBtns.forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    swatches.forEach((b) => b.classList.toggle('on', b.dataset.c === color && !['eraser', 'rainbow', 'sticker'].includes(tool)));
    sizeBtns.forEach((b, i) => b.classList.toggle('on', i + 1 === size));
    tray.querySelectorAll('.tray-item').forEach((b) => b.classList.toggle('on', b.dataset.e === sticker));
  }

  const finishBtn = h('button', { class: 'btn btn-green btn-big' }, '🖼️ I\'m finished!');
  const galleryBtn = h('button', { class: 'btn btn-white', onclick: () => go('#/drawings') }, '🗂️ My drawings');

  const el = screen({
    title: lesson ? '🎨 Draw: ' + lesson.title : '🎨 Drawing studio',
    back: () => (ctx ? go(ctx.base) : go('#/home')),
    body: h('div', { class: 'studio' },
      promptBar, ideas,
      h('div', { class: 'studio-main' },
        h('div', { class: 'studio-tools' }, toolBtns, h('div', { class: 'st-sep' }), undoBtn, clearBtn),
        h('div', { class: 'studio-center' }, paper, tray),
        h('div', { class: 'studio-colors' }, swatches, h('div', { class: 'st-sep' }), sizeBtns)),
      h('div', { class: 'row center studio-bottom' }, galleryBtn, finishBtn)),
  });
  const ollie = attachMascot(el.querySelector('.studio-bottom'), { inline: true, size: 92 });
  setTimeout(() => { owl.hoot(); say(ollie, pickLine(LINES.drawStart) + ' ' + prompt, { hold: 4000 }); }, 900);
  refresh();

  // ---- drawing engine ----
  let g, dpr, W, H;
  const history = [];
  let marks = 0;
  requestAnimationFrame(() => {
    const r = paper.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.width = Math.round(r.width * dpr);
    H = canvas.height = Math.round(r.height * dpr);
    g = canvas.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
  });
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
  const snapshot = () => { history.push(g.getImageData(0, 0, W, H)); if (history.length > 15) history.shift(); };
  const width = () => SIZES[tool][size - 1] * dpr;

  function dab(p, last) {
    const w = width();
    if (tool === 'pencil' || tool === 'eraser' || tool === 'brush' || tool === 'rainbow') {
      g.globalAlpha = tool === 'brush' ? 0.85 : 1;
      g.strokeStyle = tool === 'eraser' ? '#fff' : tool === 'rainbow' ? `hsl(${(hue = (hue + 4) % 360)}, 90%, 55%)` : color;
      g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(p.x, p.y); g.stroke();
      g.globalAlpha = 1;
    } else if (tool === 'crayon') {
      // waxy crayon: many small specks along the stroke
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      const steps = Math.max(1, Math.round(d / 2));
      g.fillStyle = color;
      for (let i = 0; i <= steps; i++) {
        const x = last.x + ((p.x - last.x) * i) / steps, y = last.y + ((p.y - last.y) * i) / steps;
        for (let k = 0; k < 6; k++) {
          g.globalAlpha = 0.25 + Math.random() * 0.5;
          const a = Math.random() * Math.PI * 2, rr = Math.random() * w / 2;
          g.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.6 * dpr, 1.6 * dpr);
        }
      }
      g.globalAlpha = 1;
    } else if (tool === 'sparkle') {
      for (let k = 0; k < 3; k++) {
        const x = p.x + (Math.random() - 0.5) * w * 2, y = p.y + (Math.random() - 0.5) * w * 2, s = (2 + Math.random() * 5) * dpr;
        g.fillStyle = `hsl(${Math.random() * 360}, 95%, 60%)`;
        g.beginPath();
        for (let j = 0; j < 8; j++) { const rr = j % 2 ? s * 0.45 : s * 1.4, a = (j * Math.PI) / 4; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        g.closePath(); g.fill();
      }
    }
    marks++;
  }

  function fill(p) {
    const img = g.getImageData(0, 0, W, H), d = img.data;
    const x0 = Math.floor(p.x), y0 = Math.floor(p.y);
    const i0 = (y0 * W + x0) * 4;
    const target = [d[i0], d[i0 + 1], d[i0 + 2]];
    const rgb = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
    if (Math.abs(target[0] - rgb[0]) + Math.abs(target[1] - rgb[1]) + Math.abs(target[2] - rgb[2]) < 10) return;
    const same = (i) => Math.abs(d[i] - target[0]) + Math.abs(d[i + 1] - target[1]) + Math.abs(d[i + 2] - target[2]) < 90;
    const seen = new Uint8Array(W * H);
    const stack = [[x0, y0]];
    while (stack.length) {
      const [x, y] = stack.pop();
      let xl = x;
      while (xl >= 0 && !seen[y * W + xl] && same((y * W + xl) * 4)) xl--;
      xl++;
      let up = false, down = false;
      for (let xx = xl; xx < W; xx++) {
        const idx = y * W + xx;
        if (seen[idx] || !same(idx * 4)) break;
        seen[idx] = 1;
        d[idx * 4] = rgb[0]; d[idx * 4 + 1] = rgb[1]; d[idx * 4 + 2] = rgb[2]; d[idx * 4 + 3] = 255;
        if (y > 0) { const u = same(((y - 1) * W + xx) * 4) && !seen[(y - 1) * W + xx]; if (u && !up) stack.push([xx, y - 1]); up = u; }
        if (y < H - 1) { const dn = same(((y + 1) * W + xx) * 4) && !seen[(y + 1) * W + xx]; if (dn && !down) stack.push([xx, y + 1]); down = dn; }
      }
    }
    g.putImageData(img, 0, 0);
    marks += 20;
  }

  let last = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!g) return;
    e.preventDefault();
    tray.classList.remove('open');
    canvas.setPointerCapture(e.pointerId);
    snapshot();
    const p = pos(e);
    if (tool === 'fill') { fill(p); sfx.drop(); return; }
    if (tool === 'sticker') {
      if (!sticker) { openStickers(); return; }
      const img = stickerImage(sticker), s = width();
      g.save(); g.translate(p.x, p.y); g.rotate((Math.random() - 0.5) * 0.4);
      if (img.complete && img.naturalWidth) g.drawImage(img, -s / 2, -s / 2, s, s);
      else { g.font = `${s}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sticker, 0, 0); }
      g.restore();
      sfx.pop(); marks += 15;
      return;
    }
    last = p;
    dab(p, { x: p.x + 0.1, y: p.y + 0.1 });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) { const p = pos(ev); dab(p, last); last = p; }
  });
  const end = () => { last = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  undoBtn.addEventListener('click', () => { if (!history.length) return; sfx.flip(); g.putImageData(history.pop(), 0, 0); });
  clearBtn.addEventListener('click', async () => {
    if (!(await confirmBox('Start a new picture?', 'Clear it'))) return;
    snapshot(); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); marks = 0;
  });

  finishBtn.addEventListener('click', async () => {
    if (marks < 30) { owl.hoot(0.9); say(ollie, 'Draw a little more first! You can do it!'); return; }
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'));
    const p = store.activeProfile();
    await saveDrawing({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), pid: p.id, key: ctx ? ctx.key : 'free', title: prompt, lessonTitle: lesson?.title || '', date: Date.now(), blob });
    store.markDraw(ctx ? ctx.key : null);
    sfx.levelup();
    confetti(2000);
    burst({ big: true });
    ollie.o.setMood('happy'); ollie.o.dance(); owl.happy();
    say(ollie, pickLine(LINES.draw), { hold: 3500 });
    setTimeout(() => {
      if (!el.isConnected) return;
      const after = h('div', { class: 'row center' },
        h('button', { class: 'btn btn-yellow', onclick: () => { history.length = 0; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); marks = 0; after.replaceWith(finishBtn); sfx.flip(); } }, '✏️ Draw another'),
        h('button', { class: 'btn btn-blue', onclick: () => printDrawing(canvas.toDataURL('image/png'), prompt) }, '🖨️ Print it'),
        ctx ? h('button', { class: 'btn btn-green', onclick: () => go(ctx.base) }, '➡️ Back to lesson') : null);
      finishBtn.replaceWith(after);
      ollie.o.setMood('neutral');
    }, 1800);
  });

  return el;
}

/** Prints a drawing straight to an AirPrint printer (iPad) or the browser's print. */
export async function printDrawing(dataUrl, title) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:10mm}html,body{margin:0}
    .t{font-family:'Chalkboard SE','Comic Sans MS',sans-serif;font-size:7mm;text-align:center;margin:2mm 0 4mm;color:#333}
    img{display:block;max-width:100%;max-height:170mm;margin:0 auto;border-radius:4mm;border:0.4mm solid #ddd}
    .n{font-family:sans-serif;font-size:4mm;color:#777;text-align:center;margin-top:3mm}</style></head>
    <body><div class="t">${String(title).replace(/[<>&]/g, '')}</div><img src="${dataUrl}"><div class="n">${store.activeProfile()?.name || ''} · ${new Date().toLocaleDateString()}</div></body></html>`;
  try {
    if (isNative) await call('printHTML', { html, title: 'Drawing' });
    else { const w = window.open('', '_blank'); w.document.write(html); w.document.close(); setTimeout(() => w.print(), 400); }
  } catch (e) { toast('⚠️ ' + (e.message || 'Could not print')); }
}

// ---- My drawings ---------------------------------------------------------------------------
export function viewDrawings() {
  const p = store.activeProfile();
  const grid = h('div', { class: 'drawings-grid' });
  const el = screen({
    title: '🗂️ My drawings',
    back: () => go('#/home'),
    body: h('div', { class: 'wrap' },
      h('div', { class: 'row center', style: { marginBottom: '16px' } }, h('button', { class: 'btn btn-pink', onclick: () => go('#/studio') }, '🎨 New drawing')),
      grid),
  });
  const urls = [];
  listDrawings(p.id).then((list) => {
    if (!list.length) { grid.replaceWith(h('div', { class: 'empty-note' }, 'No drawings yet. Tap 🎨 New drawing, or find 🎨 Draw in any lesson!')); return; }
    grid.replaceChildren(...list.map((d) => {
      const url = URL.createObjectURL(d.blob); urls.push(url);
      const card = h('button', { class: 'drawing-card' }, h('img', { src: url, alt: d.title }), h('b', null, d.title), h('span', null, new Date(d.date).toLocaleDateString()));
      card.addEventListener('click', () => openDrawing(d, url, card));
      return card;
    }));
  }).catch(() => grid.replaceWith(h('div', { class: 'empty-note' }, 'Drawings can\'t be shown here.')));
  return el;
}

function openDrawing(d, url, card) {
  const wrap = h('div', { class: 'modal-wrap show' });
  const close = () => wrap.remove();
  wrap.appendChild(h('div', { class: 'modal drawing-view' },
    h('img', { src: url, alt: d.title }),
    h('div', { class: 'modal-title' }, d.title),
    d.lessonTitle ? h('p', null, d.lessonTitle) : null,
    h('div', { class: 'row center' },
      h('button', { class: 'btn btn-blue', onclick: async () => { const fr = new FileReader(); fr.onload = () => printDrawing(fr.result, d.title); fr.readAsDataURL(d.blob); } }, '🖨️ Print'),
      h('button', { class: 'btn btn-grey', onclick: async () => { if (await confirmBox('Delete this drawing?', 'Delete')) { await deleteDrawing(d.id); card.remove(); close(); } } }, '🗑️ Delete'),
      h('button', { class: 'btn btn-green', onclick: close }, 'Close'))));
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.getElementById('layer').appendChild(wrap);
}
