// Word and picture games: quiz, match, memory, yes/no, order, sort.
import { h, sleep } from '../util.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { sayBtn, shake } from '../ui.js';
import { runQuestion, matchBoard, orderBoard, autoSay, answerPool, suitable, friendliness, splitEmoji, richText, PRAISE } from './common.js';
import { recordReviewResult } from '../store.js';

// ---------------------------------------------------------------------------
export const quiz = {
  available(game, lesson, cfg) { return pickQuestions(game, lesson, cfg).length >= (game.reviewMode ? 1 : 2); },
  async play(ctx) {
    const qs = ctx.game.questions || pickQuestions(ctx.game, ctx.lesson, ctx.cfg).slice(0, ctx.cfg.rounds);
    ctx.setRounds(qs.length);
    const pool = ctx.game.pool || answerPool([ctx.lesson]);
    let correct = 0;
    for (let i = 0; i < qs.length; i++) {
      ctx.mark(i, null);
      const ok = await runQuestion(ctx, qs[i], pool);
      if (qs[i].reviewId) recordReviewResult(qs[i].reviewId, ok);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: qs.length };
  },
};
function pickQuestions(game, lesson, cfg) {
  if (game.questions) return game.questions;
  const src = lesson.quiz?.[game.src || 'starter'] || [];
  let qs = src.filter((q) => suitable(q, cfg));
  if (cfg.age <= 4) qs = [...qs].sort((a, b) => friendliness(b) - friendliness(a));
  return qs;
}

// ---------------------------------------------------------------------------
export const match = {
  available(game, lesson, cfg) { return matchPairs(game, lesson, cfg).length >= 3; },
  async play(ctx) {
    const all = matchPairs(ctx.game, ctx.lesson, ctx.cfg);
    const pairs = ctx.rng.sample(all, Math.min(all.length, ctx.cfg.matchPairs));
    ctx.setRounds(1);
    const kw = !ctx.game.pairs;
    const prompt = kw ? (ctx.cfg.age <= 4 ? 'Match each word to its picture' : 'Match each word to what it means') : (ctx.game.title || 'Match the pairs');
    const res = await matchBoard(ctx, pairs, { prompt });
    ctx.mark(0, res.correct === res.total);
    return res;
  },
};
function matchPairs(game, lesson, cfg) {
  if (game.pairs) {
    return game.pairs.map((p) => ({ a: p.a, b: p.b, ae: cfg.age <= 4 ? p.e : undefined }));
  }
  const kws = (lesson.keywords || []).filter((k) => k.w && k.m);
  if (cfg.age <= 4) {
    const seen = new Set();
    return kws.filter((k) => k.e && !seen.has(k.e) && seen.add(k.e)).map((k) => ({ a: k.w, b: '', be: k.e }));
  }
  return kws.filter((k) => k.m.split(' ').length <= 26).map((k) => ({ a: k.w, b: k.m, ae: k.e }));
}

// ---------------------------------------------------------------------------
export const memory = {
  available(game, lesson) { return memoryItems(game, lesson).length >= 3; },
  async play(ctx) {
    const items = ctx.rng.sample(memoryItems(ctx.game, ctx.lesson), ctx.cfg.memoryPairs);
    const n = items.length;
    ctx.setRounds(1);
    const mode = ctx.cfg.age <= 4 ? 'same' : 'word'; // identical pictures, or picture ↔ word
    const cards = ctx.rng.shuffle(items.flatMap((it, i) => [
      { i, face: h('div', null, h('span', { class: 'emoji' }, it.e), ctx.cfg.age > 3 ? h('div', null, it.t) : null) },
      { i, face: mode === 'same' ? h('div', null, h('span', { class: 'emoji' }, it.e), ctx.cfg.age > 3 ? h('div', null, it.t) : null) : h('div', null, it.t) },
    ]));
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = mode === 'same' ? 'Find the matching pairs!' : 'Find each picture and its word!';
    area.appendChild(h('div', { class: 'prompt' }, prompt, sayBtn(prompt)));
    autoSay(ctx, prompt);
    const cols = cards.length <= 6 ? 3 : cards.length <= 8 ? 4 : cards.length <= 12 ? 4 : 6;
    const grid = h('div', { class: 'memory-grid', style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, maxWidth: cols * 170 + 'px' } });
    area.appendChild(grid);
    let open = [];
    let flips = 0;
    let found = 0;
    let busy = false;
    return new Promise((resolve) => {
      cards.forEach((c) => {
        const el = h('button', { class: 'mem-card', 'data-i': c.i }, h('div', { class: 'mem-inner' }, h('div', { class: 'mem-face mem-back' }, '?'), h('div', { class: 'mem-face mem-front' }, c.face)));
        el.addEventListener('click', async () => {
          if (busy || el.classList.contains('up') || el.classList.contains('matched')) return;
          sfx.flip();
          el.classList.add('up');
          open.push({ c, el });
          if (open.length < 2) return;
          flips++;
          const [a, b] = open;
          open = [];
          if (a.c.i === b.c.i) {
            a.el.classList.add('matched'); b.el.classList.add('matched');
            found++;
            sfx.correct();
            if (ctx.cfg.autoRead) speak(items[a.c.i].t);
            if (found === n) {
              const extra = Math.max(0, flips - n);
              const correct = Math.max(0, n - Math.floor(extra / 2));
              ctx.mark(0, extra <= n);
              setTimeout(() => resolve({ correct, total: n }), 900);
            }
          } else {
            busy = true;
            await sleep(900);
            a.el.classList.remove('up'); b.el.classList.remove('up');
            busy = false;
          }
        });
        grid.appendChild(el);
      });
    });
  },
};
function memoryItems(game, lesson) {
  if (game.items) return game.items.filter((x) => x.e);
  const seen = new Set();
  return (lesson.keywords || []).filter((k) => k.e && !seen.has(k.e) && seen.add(k.e)).map((k) => ({ t: k.w, e: k.e }));
}

// ---------------------------------------------------------------------------
export const truefalse = {
  available(game, lesson, cfg) { return tfItems(lesson, cfg).length >= 3; },
  async play(ctx) {
    const all = tfItems(ctx.lesson, ctx.cfg);
    const yes = ctx.rng.shuffle(all.filter((x) => x.a));
    const no = ctx.rng.shuffle(all.filter((x) => !x.a));
    const n = Math.min(ctx.cfg.tfRounds, all.length);
    const picked = [];
    for (let i = 0; picked.length < n && (yes.length || no.length); i++) {
      const src = (i % 2 === 0 ? yes : no).length ? (i % 2 === 0 ? yes : no) : (yes.length ? yes : no);
      picked.push(src.shift());
    }
    const items = ctx.rng.shuffle(picked);
    ctx.setRounds(items.length);
    let correct = 0;
    for (let i = 0; i < items.length; i++) {
      ctx.mark(i, null);
      const ok = await askYesNo(ctx, items[i]);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: items.length };
  },
};
function tfItems(lesson, cfg) {
  const list = lesson.tf || [];
  if (cfg.age <= 4) {
    // Young children: picture words ("Is this a mammal? 🐶"), short sentences.
    const pics = (lesson.keywords || []).filter((k) => k.e);
    const out = [];
    pics.forEach((k, i) => {
      out.push({ pic: k.e, w: k.w, a: 1 });
      const other = pics[(i + 1) % pics.length];
      if (pics.length > 1 && other.e !== k.e) out.push({ pic: other.e, w: k.w, a: 0 });
    });
    const short = list.filter((x) => x.s && x.s.split(' ').length <= (cfg.age === 3 ? 8 : 12));
    return [...out, ...short];
  }
  return list;
}
function askYesNo(ctx, item) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    let text, spoken;
    if (item.pic) {
      text = h('div', null, h('span', { class: 'emoji' }, item.pic), h('div', null, `Is this "${item.w}"?`));
      spoken = `Is this ${item.w}?`;
    } else if (item.w) {
      text = h('div', null, item.e ? h('span', { class: 'emoji' }, item.e) : null, h('div', { html: `<b>${richText(item.w)}</b> means:` }), h('div', { html: richText(item.m) }));
      spoken = `Does ${item.w} mean: ${item.m}`;
    } else {
      text = h('div', { html: richText(item.s) });
      spoken = item.s + ' Yes or no?';
    }
    area.appendChild(h('div', { class: 'prompt' }, 'Yes or no?', sayBtn(spoken)));
    const card = h('div', { class: 'tf-card', 'data-a': item.a ? '1' : '0' }, text);
    area.appendChild(card);
    let tries = 0;
    const answer = (yes) => {
      sfx.tap();
      const right = (yes ? 1 : 0) === (item.a ? 1 : 0);
      tries++;
      if (right) {
        sfx.correct();
        card.style.background = '#ECFDF5';
        if (ctx.cfg.autoRead) speak(item.a ? 'Yes! ' + PRAISE[Math.floor(Math.random() * PRAISE.length)] : 'No, that is not right. Well spotted!');
        setTimeout(() => resolve(tries === 1), 1000);
      } else {
        sfx.wrong();
        shake(card);
        if (ctx.cfg.autoRead) speak('Hmm, think again!');
        if (tries >= 2) { card.style.background = '#FEF2F2'; setTimeout(() => resolve(false), 1200); }
      }
    };
    area.appendChild(h('div', { class: 'tf-buttons' },
      h('button', { class: 'tf-btn yes', onclick: () => answer(true) }, '👍', h('span', null, 'Yes')),
      h('button', { class: 'tf-btn no', onclick: () => answer(false) }, '👎', h('span', null, 'No'))));
    autoSay(ctx, spoken);
  });
}

// ---------------------------------------------------------------------------
export const order = {
  available(game) { return (game.items || []).length >= 3; },
  async play(ctx) {
    let items = ctx.game.items;
    const n = Math.max(3, ctx.cfg.orderItems);
    if (items.length > n) {
      // keep the order: pick evenly spaced steps (first and last always included)
      const idx = new Set([0, items.length - 1]);
      for (let k = 1; idx.size < n; k++) idx.add(Math.round((k * (items.length - 1)) / (n - 1)));
      items = [...idx].sort((a, b) => a - b).map((i) => items[i]);
    }
    ctx.setRounds(1);
    const ok = await orderBoard(ctx, items, { prompt: ctx.game.title || 'Put these in order' });
    ctx.mark(0, ok);
    return { correct: ok ? 1 : 0.5, total: 1 };
  },
};

// ---------------------------------------------------------------------------
export const sort = {
  available(game) { return (game.items || []).length >= 4 && (game.bins || []).length >= 2; },
  async play(ctx) {
    const g = ctx.game;
    const r = ctx.rng;
    let bins = g.bins.map((b, i) => ({ ...b, i }));
    if (ctx.cfg.age === 3 && bins.length > 2) bins = r.sample(bins, 2).sort((a, b) => a.i - b.i);
    const binIds = new Set(bins.map((b) => b.i));
    const usable = g.items.filter((it) => binIds.has(it.bin));
    // balanced pick across bins
    const byBin = bins.map((b) => r.shuffle(usable.filter((it) => it.bin === b.i)));
    const items = [];
    for (let k = 0; items.length < Math.min(ctx.cfg.sortItems, usable.length); k++) {
      const list = byBin[k % byBin.length];
      if (list.length) items.push(list.shift());
      if (byBin.every((l) => !l.length)) break;
    }
    const queue = r.shuffle(items);
    ctx.setRounds(queue.length);
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = g.title || 'Sort them!';
    area.appendChild(h('div', { class: 'prompt' }, prompt, sayBtn(prompt)));
    const current = h('div', { class: 'sort-current' });
    area.appendChild(current);
    const colors = ['#118AB2', '#EF476F', '#06B48A', '#FF9F1C', '#7B61FF'];
    const binEls = bins.map((b, k) => {
      const list = h('div', { class: 'bin-items' });
      const el = h('button', { class: 'bin', 'data-bin': b.i, style: { '--bc': colors[k % colors.length] } },
        h('div', { class: 'bin-head' }, b.e ? h('span', { class: 'emoji' }, b.e) : null, b.t), list);
      el.addEventListener('click', () => drop(b, el, list));
      return { b, el, list };
    });
    area.appendChild(h('div', { class: 'bins' }, binEls.map((x) => x.el)));
    let idx = 0;
    let tries = 0;
    let correct = 0;
    let resolveAll;
    const finished = new Promise((r2) => { resolveAll = r2; });
    function show() {
      const it = queue[idx];
      tries = 0;
      ctx.mark(idx, null);
      current.innerHTML = '';
      current.dataset.bin = it.bin;
      current.appendChild(h('div', { class: 'chip', style: { fontSize: '30px', minHeight: '110px', padding: '14px 26px' } },
        it.e ? h('span', { class: 'emoji', style: { fontSize: '64px' } }, it.e) : null, it.t, sayBtn(it.t, 'small')));
      autoSay(ctx, idx === 0 ? `${prompt} ${it.t}` : it.t);
    }
    function drop(b, el, list) {
      const it = queue[idx];
      if (!it) return;
      sfx.tap();
      tries++;
      if (it.bin === b.i) {
        sfx.correct();
        el.classList.remove('flash-ok'); void el.offsetWidth; el.classList.add('flash-ok');
        list.appendChild(h('span', { class: 'mini' }, it.e || '', ' ', it.t));
        const ok = tries === 1;
        if (ok) correct++;
        ctx.mark(idx, ok);
        idx++;
        if (idx >= queue.length) {
          if (ctx.cfg.autoRead) speak(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
          setTimeout(() => resolveAll({ correct, total: queue.length }), 900);
        } else setTimeout(show, 450);
      } else {
        sfx.wrong();
        shake(el);
        if (ctx.cfg.autoRead) speak('Not that one. Try again!');
      }
    }
    show();
    return finished;
  },
};
