// Hands-on games: tracing letters and numbers, painting, and mixing colours.
import { h, sleep } from '../util.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { sayBtn, shake, confirmBox } from '../ui.js';
import { autoSay, PRAISE } from './common.js';

const TRACE_FONT = `'Andika', 'Comic Sans MS', 'Chalkboard SE', 'Noteworthy', ui-rounded, 'Arial Rounded MT Bold', sans-serif`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** A drawing canvas that follows the finger (or Apple Pencil). */
function drawingSurface(canvas, { getColor, getSize, onStroke, onStamp }) {
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let last = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e);
    if (onStamp && onStamp(p)) return;
    drawing = true;
    last = p;
    ctx.beginPath();
    ctx.fillStyle = getColor();
    ctx.arc(p.x, p.y, getSize() / 2, 0, Math.PI * 2);
    ctx.fill();
    onStroke && onStroke(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events) {
      const p = pos(ev);
      ctx.strokeStyle = getColor();
      ctx.lineWidth = getSize();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      onStroke && onStroke(p, last);
      last = p;
    }
  });
  const end = () => { drawing = false; last = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  return ctx;
}

// ---------------------------------------------------------------------------
export const trace = {
  available(game) { return !!(game.chars && game.chars.length); },
  async play(ctx) {
    const chars = [...ctx.game.chars].slice(0, ctx.cfg.age === 3 ? 3 : 6);
    ctx.setRounds(chars.length);
    let correct = 0;
    for (let i = 0; i < chars.length; i++) {
      ctx.mark(i, null);
      const ok = await traceOne(ctx, chars[i]);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: chars.length };
  },
};

function traceOne(ctx, ch) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    const isDigit = /\d/.test(ch);
    const name = isDigit ? `the number ${ch}` : (ch === ch.toUpperCase() ? `capital ${ch}` : `the letter ${ch}`);
    const prompt = `Trace ${name} with your finger`;
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, 'Trace ', h('b', { style: { fontSize: '1.4em' } }, ch)), sayBtn(prompt)));
    autoSay(ctx, prompt);
    const S = 600;
    const wrap = h('div', { class: 'trace-wrap' });
    const guide = h('canvas', { width: S, height: S });
    const ink = h('canvas', { width: S, height: S });
    wrap.append(guide, ink);
    area.appendChild(wrap);

    // Draw the guide letter between handwriting lines.
    const g = guide.getContext('2d');
    g.strokeStyle = '#DCE3F0'; g.lineWidth = 4;
    [130, 330, 470].forEach((y, k) => { g.setLineDash(k === 1 ? [16, 14] : []); g.beginPath(); g.moveTo(20, y); g.lineTo(S - 20, y); g.stroke(); });
    g.setLineDash([]);
    g.font = `700 400px ${TRACE_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#E3E8F4';
    g.fillText(ch, S / 2, 470);
    g.lineWidth = 5; g.strokeStyle = '#B9C3DA'; g.setLineDash([10, 10]);
    g.strokeText(ch, S / 2, 470);

    // Which grid cells belong to the letter?
    const N = 40, cell = S / N;
    const probe = document.createElement('canvas'); probe.width = S; probe.height = S;
    const pc = probe.getContext('2d');
    pc.font = g.font; pc.textAlign = 'center'; pc.textBaseline = 'alphabetic'; pc.fillStyle = '#000';
    pc.fillText(ch, S / 2, 470);
    const data = pc.getImageData(0, 0, S, S).data;
    const target = new Set();
    for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) {
      let filled = 0;
      for (let y = 0; y < cell; y += 3) for (let x = 0; x < cell; x += 3) {
        if (data[(((cy * cell + y) | 0) * S + ((cx * cell + x) | 0)) * 4 + 3] > 80) filled++;
      }
      if (filled > 2) target.add(cy * N + cx);
    }
    // a start dot at the top-left-most part of the letter
    const first = [...target].sort((a, b) => a - b)[0];
    if (first != null) {
      g.fillStyle = '#10B981'; g.beginPath();
      g.arc((first % N + 0.5) * cell, (Math.floor(first / N) + 0.5) * cell, 16, 0, Math.PI * 2); g.fill();
    }

    const touched = new Set();
    let outside = 0, inside = 0;
    const tol = ctx.cfg.traceTolerance; // px of slack around the letter
    const near = (x, y) => {
      const r = Math.ceil(tol / cell);
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (target.has((cy + dy) * N + (cx + dx))) return true;
      return false;
    };
    let finished = false;
    drawingSurface(ink, {
      getColor: () => '#EF476F',
      getSize: () => 34,
      onStroke(p) {
        const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const k = (cy + dy) * N + (cx + dx);
          if (target.has(k)) touched.add(k);
        }
        if (near(p.x, p.y)) inside++; else outside++;
      },
    });
    const need = ctx.cfg.age === 3 ? 0.5 : ctx.cfg.age === 4 ? 0.6 : 0.7;
    const score = () => ({ cover: touched.size / Math.max(1, target.size), acc: inside / Math.max(1, inside + outside) });
    let tries = 0;
    ink.addEventListener('pointerup', () => {
      const s = score();
      if (!finished && s.cover >= need && s.acc >= 0.6) success(tries === 0);
    });
    function success(first) {
      finished = true;
      sfx.correct();
      speak(pick(PRAISE));
      wrap.style.boxShadow = '0 0 0 8px #10B981';
      setTimeout(() => resolve(first), 1100);
    }
    const clear = () => { ink.getContext('2d').clearRect(0, 0, S, S); touched.clear(); inside = 0; outside = 0; tries++; };
    area.appendChild(h('div', { class: 'row center' },
      h('button', { class: 'btn btn-grey', onclick: () => { sfx.tap(); clear(); } }, '🧽 Clear'),
      h('button', { class: 'btn btn-green', onclick: () => {
        if (finished) return;
        const s = score();
        if (s.cover >= need * 0.7 && s.acc >= 0.5) success(false);
        else { sfx.wrong(); shake(wrap); speak('Keep going! Follow the grey letter.'); }
      } }, '✓ Done')));
  });
}

// ---------------------------------------------------------------------------
const PAINT_COLORS = ['#2B2D42', '#E63946', '#FF9F1C', '#FFD166', '#06D6A0', '#2DB55D', '#118AB2', '#3A86FF', '#7B61FF', '#F15BB5', '#9C6644', '#FFFFFF'];

export const paint = {
  available() { return true; },
  async play(ctx) {
    ctx.setRounds(1);
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = ctx.game.prompt || 'Paint a picture!';
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, prompt), sayBtn(prompt)));
    autoSay(ctx, prompt);
    const wrap = h('div', { class: 'paint-wrap' });
    const canvas = h('canvas');
    wrap.appendChild(canvas);
    let color = PAINT_COLORS[1];
    let size = 18;
    let stamp = null;
    let strokes = 0;
    const kwStamps = (ctx.lesson.keywords || []).map((k) => k.e).filter(Boolean);
    const stamps = [...new Set([...kwStamps, '⭐', '🌸', '🌞', '🐟', '🦋', '❤️', '🌳', '🏠'])].slice(0, 10);
    const swatches = PAINT_COLORS.map((c) => {
      const s = h('button', { class: 'swatch' + (c === color ? ' on' : ''), style: { background: c }, 'aria-label': 'colour' });
      s.addEventListener('click', () => { sfx.tap(); color = c; stamp = null; refresh(); });
      return s;
    });
    const sizes = [[8, '•'], [18, '●'], [40, '⬤']].map(([v, label]) => {
      const b = h('button', { class: 'tool' + (v === size ? ' on' : '') }, label);
      b.addEventListener('click', () => { sfx.tap(); size = v; stamp = null; refresh(); });
      b.dataset.size = v;
      return b;
    });
    const eraser = h('button', { class: 'tool', 'aria-label': 'eraser' }, '🧽');
    eraser.addEventListener('click', () => { sfx.tap(); color = '#FFFFFF'; stamp = null; refresh(); });
    const stampBtns = stamps.map((e) => {
      const b = h('button', { class: 'tool', 'data-stamp': e }, e);
      b.addEventListener('click', () => { sfx.tap(); stamp = e; refresh(); });
      return b;
    });
    function refresh() {
      swatches.forEach((s, i) => s.classList.toggle('on', !stamp && PAINT_COLORS[i] === color));
      sizes.forEach((b) => b.classList.toggle('on', !stamp && Number(b.dataset.size) === size));
      stampBtns.forEach((b) => b.classList.toggle('on', b.dataset.stamp === stamp));
    }
    area.appendChild(h('div', { class: 'palette' }, swatches, eraser));
    area.appendChild(wrap);
    area.appendChild(h('div', { class: 'palette' }, sizes, h('span', { style: { width: '14px' } }), stampBtns));
    await sleep(30);
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(300, r.width * dpr);
    canvas.height = Math.max(220, r.height * dpr);
    const c2 = drawingSurface(canvas, {
      getColor: () => color,
      getSize: () => size * dpr,
      onStroke: () => { strokes++; },
      onStamp: (p) => {
        if (!stamp) return false;
        c2.font = `${70 * dpr}px sans-serif`;
        c2.textAlign = 'center'; c2.textBaseline = 'middle';
        c2.fillText(stamp, p.x, p.y);
        sfx.pop();
        strokes += 10;
        return true;
      },
    });
    c2.fillStyle = '#fff';
    c2.fillRect(0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => {
      area.appendChild(h('div', { class: 'row center' },
        h('button', { class: 'btn btn-grey', onclick: async () => { if (await confirmBox('Start a new picture?', 'Clear it')) { c2.fillStyle = '#fff'; c2.fillRect(0, 0, canvas.width, canvas.height); strokes = 0; } } }, '🗑️ New page'),
        h('button', { class: 'btn btn-green btn-big', onclick: () => {
          if (strokes < 25) { sfx.wrong(); speak('Paint a little more first!'); return; }
          sfx.correct();
          ctx.mark(0, true);
          resolve({ correct: 1, total: 1 });
        } }, '🖼️ I\'m finished!')));
    });
  },
};

// ---------------------------------------------------------------------------
const POTS = { red: '#E63946', yellow: '#FFD166', blue: '#3A86FF', white: '#FFFFFF' };
const MIXES = {
  'red+yellow': ['orange', '#FF8C1A'], 'blue+yellow': ['green', '#2DB55D'], 'blue+red': ['purple', '#8E44AD'],
  'red+white': ['pink', '#FF8FB1'], 'blue+white': ['light blue', '#8ECDF7'], 'white+yellow': ['cream', '#FFF1B8'],
};
export const mix = {
  available() { return true; },
  async play(ctx) {
    const targets = ctx.cfg.age === 3 ? ['red+yellow', 'blue+yellow', 'blue+red'] : Object.keys(MIXES).filter((k) => k !== 'white+yellow');
    const rounds = Math.min(targets.length, ctx.cfg.age === 3 ? 3 : 4);
    const list = ctx.rng.sample(targets, rounds);
    ctx.setRounds(rounds);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const ok = await mixOne(ctx, list[i]);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};
function mixOne(ctx, key) {
  return new Promise((resolve) => {
    const [name, color] = MIXES[key];
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = `Mix two colours to make ${name}!`;
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, 'Make ', h('b', { style: { color } }, name), '!'), sayBtn(prompt)));
    area.appendChild(h('div', { style: { width: '90px', height: '90px', borderRadius: '50%', background: color, border: '6px solid #fff', boxShadow: '0 4px 0 rgba(0,0,0,.12)' } }));
    autoSay(ctx, prompt);
    const bowl = h('div', { class: 'bowl' }, '🥣');
    let chosen = [];
    let tries = 0;
    const pots = Object.entries(POTS).map(([n, c]) => {
      const p = h('button', { class: 'pot', style: { background: c }, 'aria-label': n });
      p.addEventListener('click', () => {
        sfx.pop();
        if (ctx.cfg.autoRead) speak(n);
        if (chosen.length >= 2) return;
        chosen.push(n);
        p.classList.add('sel');
        bowl.style.background = chosen.length === 1 ? POTS[n] : bowl.style.background;
        bowl.textContent = '';
        if (chosen.length === 2) check(pots);
      });
      return p;
    });
    function check(potEls) {
      tries++;
      const k = [...chosen].sort().join('+');
      const result = chosen[0] === chosen[1] ? [chosen[0], POTS[chosen[0]]] : MIXES[k];
      bowl.style.background = result ? result[1] : '#9C6644';
      setTimeout(() => {
        if (k === key) {
          sfx.correct();
          speak(`Yes! ${chosen[0]} and ${chosen[1]} make ${name}!`);
          setTimeout(() => resolve(tries === 1), 1500);
        } else {
          sfx.wrong();
          speak(result ? `That made ${result[0]}. Try again!` : 'Try again!');
          setTimeout(() => { chosen = []; potEls.forEach((x) => x.classList.remove('sel')); bowl.style.background = '#fff'; bowl.textContent = '🥣'; }, 1200);
        }
      }, 500);
    }
    area.appendChild(h('div', { class: 'mix-pots' }, pots));
    area.appendChild(bowl);
    if (ctx.cfg.age >= 4) area.appendChild(h('div', { class: 'hint-text' }, 'Tap two paint pots to mix them in the bowl.'));
  });
}
