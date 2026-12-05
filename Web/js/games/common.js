// Building blocks shared by the games, the lesson check and the unit exam:
// multiple-choice questions, matching boards and put-in-order boards, all adapted to the child's age.
import { h, sleep, norm, rng as makeRng } from '../util.js';
import { speak, stopSpeaking } from '../speech.js';
import { sfx } from '../sfx.js';
import { sayBtn, shake, emojiOrImage } from '../ui.js';
import { call } from '../bridge.js';
import * as store from '../store.js';

export const PRAISE = ['Well done!', 'Brilliant!', 'Super!', 'You got it!', 'Amazing!', 'Fantastic!', 'Great job!', 'Yes! Clever you!'];
export const RETRY = ['Try again!', 'Not quite. Have another go!', 'Oops! Try another one.', 'Almost! Try again.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Safe HTML for question text: **bold** and ___ blanks. */
export function richText(s) {
  const esc = String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_{3,}/g, '<span class="blank"></span>');
}

const EMOJI_TAIL = /\s*([\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}][\u{FE0F}\u{200D}\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{20E3}]*)\s*$/u;
/** "Plant the seeds 🌰" -> {t: 'Plant the seeds', e: '🌰'} */
export function splitEmoji(s) {
  const m = String(s).match(EMOJI_TAIL);
  if (!m) return { t: String(s) };
  const t = String(s).slice(0, m.index).trim();
  return t ? { t, e: m[1] } : { t: String(s), e: undefined };
}

/** Says the prompt automatically for children who can't read yet. */
export function autoSay(ctx, text) {
  if (ctx.cfg.autoRead && text) return speak(text);
  return Promise.resolve(true);
}

// sfx.correct()/sfx.wrong() also make Ollie the owl cheer or encourage out loud (see fun.js).
function praise(ctx) {
  sfx.correct();
  call('haptic', { style: 'success' }).catch(() => {});
}
function retry(ctx) {
  sfx.wrong();
}

function promptRow(text, sayText) {
  return h('div', { class: 'prompt' }, h('span', { html: richText(text) }), sayBtn(sayText || text));
}

/**
 * Shows a question with answer buttons. Resolves true if answered right first time.
 * choices: [{t, e?, i?, c?}] — several can be correct when multi is true.
 */
export function askChoices(ctx, { prompt, img, visual, choices, sayText, multi = false, feedback, readChoices, reviewQuestion }) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    if (prompt) area.appendChild(promptRow(prompt, sayText));
    if (img) area.appendChild(h('img', { class: 'prompt-img', src: img, alt: '' }));
    if (visual) area.appendChild(visual);
    const grid = h('div', { class: 'choices' + (choices.length === 2 ? ' two' : '') });
    const correctCount = choices.filter((c) => c.c).length;
    const isMulti = multi && correctCount > 1;
    let wrongs = 0;
    let done = false;
    const chosen = new Set();
    const buttons = choices.map((ch) => {
      const b = h('button', { class: 'choice', 'aria-label': ch.t || 'picture' },
        ch.el ? ch.el : emojiOrImage(ch), ch.t && !ch.hideText ? h('span', { html: richText(ch.t) }) : null);
      if (ch.c) b.dataset.c = '1'; // (also used by the automated tests)
      b.addEventListener('click', () => onPick(ch, b));
      grid.appendChild(b);
      return b;
    });
    area.appendChild(grid);
    let checkBtn = null;
    if (isMulti) {
      area.appendChild(h('div', { class: 'hint-text' }, `Choose ${correctCount} answers, then press Check.`));
      checkBtn = h('button', { class: 'btn btn-green btn-big', disabled: true, onclick: checkMulti }, '✓ Check');
      area.appendChild(checkBtn);
    }
    const fbBox = h('div');
    area.appendChild(fbBox);

    // Read the question (and the answers, if they are words) for young children.
    const spoken = (sayText || prompt || '') + ((readChoices ?? (ctx.cfg.autoRead && choices.every((c) => c.t && !c.i))) && choices.length <= 4
      ? '. ' + choices.map((c) => c.t).join('? ') + '?' : '');
    autoSay(ctx, spoken);

    function finish(firstTry, btn) {
      done = true;
      if (!firstTry && reviewQuestion && !ctx.game.reviewMode) store.recordMissedQuestion(ctx.lessonKey, ctx.lesson?.title, reviewQuestion);
      stopSpeaking();
      if (feedback && !ctx.cfg.autoRead) {
        fbBox.replaceWith(h('div', { class: 'feedback' + (firstTry ? '' : ' bad') }, (firstTry ? '✅ ' : '💡 ') + feedback));
        area.appendChild(h('button', { class: 'btn btn-accent btn-big', onclick: () => { sfx.tap(); resolve(firstTry); } }, 'Next →'));
      } else {
        setTimeout(() => resolve(firstTry), firstTry ? 1100 : 1500);
      }
    }

    function onPick(ch, btn) {
      if (done || btn.classList.contains('bad')) return;
      sfx.tap();
      if (isMulti) {
        if (chosen.has(ch)) { chosen.delete(ch); btn.classList.remove('sel'); } else { chosen.add(ch); btn.classList.add('sel'); }
        checkBtn.disabled = chosen.size !== correctCount;
        return;
      }
      if (ch.c) {
        btn.classList.add('ok');
        buttons.forEach((b, i) => { if (b !== btn && !choices[i].c) b.classList.add('faded'); });
        praise(ctx);
        finish(wrongs === 0, btn);
      } else {
        wrongs++;
        btn.classList.add('bad');
        shake(btn);
        retry(ctx);
        // After two wrong tries (or one with only two choices) show the answer.
        if (wrongs >= Math.min(2, choices.length - 1)) {
          const right = buttons[choices.findIndex((c) => c.c)];
          right.classList.add('ok');
          if (ctx.cfg.autoRead) speak('The answer is ' + (choices.find((c) => c.c).t || 'this one'));
          finish(false, right);
        }
      }
    }

    function checkMulti() {
      if (done) return;
      const allRight = [...chosen].every((c) => c.c);
      buttons.forEach((b, i) => {
        const c = choices[i];
        if (c.c) b.classList.add('ok'); else if (chosen.has(c)) b.classList.add('bad');
      });
      checkBtn.remove();
      if (allRight) praise(ctx); else retry(ctx);
      finish(allRight);
    }
  });
}

/** Two columns to match. Resolves {correct, total}. */
export function matchBoard(ctx, pairs, { prompt = 'Match the pairs', sayText } = {}) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    area.appendChild(promptRow(prompt, sayText));
    autoSay(ctx, sayText || prompt);
    const r = ctx.rng;
    const left = r.shuffle(pairs.map((p, i) => ({ i, side: 'a', t: p.a, e: p.ae, img: p.ai })));
    const right = r.shuffle(pairs.map((p, i) => ({ i, side: 'b', t: p.b, e: p.be, img: p.bi })));
    let sel = null;
    let mistakes = 0;
    let matched = 0;
    const make = (item) => {
      const el = h('button', { class: 'match-item' },
        item.img ? h('img', { class: 'pic', src: item.img, alt: '' }) : (item.e ? h('span', { class: 'emoji' }, item.e) : null),
        item.t ? h('span', { html: richText(item.t) }) : null);
      el.dataset.pair = item.i;
      el.addEventListener('click', () => {
        if (el.classList.contains('done')) return;
        sfx.tap();
        if (ctx.cfg.autoRead && item.t) speak(item.t);
        if (!sel || sel.item.side === item.side) {
          if (sel) sel.el.classList.remove('sel');
          sel = { item, el };
          el.classList.add('sel');
          return;
        }
        if (sel.item.i === item.i) {
          sel.el.classList.remove('sel');
          sel.el.classList.add('done');
          el.classList.add('done');
          matched++;
          sfx.correct();
          sel = null;
          if (matched === pairs.length) {
            if (ctx.cfg.autoRead) speak(pick(PRAISE));
            setTimeout(() => resolve({ correct: Math.max(0, pairs.length - mistakes), total: pairs.length }), 800);
          }
        } else {
          mistakes++;
          el.classList.add('bad');
          shake(el);
          sfx.wrong();
          const prev = sel.el;
          setTimeout(() => { el.classList.remove('bad'); prev.classList.remove('sel'); }, 500);
          sel = null;
        }
      });
      return el;
    };
    area.appendChild(h('div', { class: 'match-board' },
      h('div', { class: 'match-col' }, left.map(make)),
      h('div', { class: 'match-col' }, right.map(make))));
  });
}

/** Put items in order. items = correct order (strings or {t,e}). Resolves true if right first time. */
export function orderBoard(ctx, items, { prompt = 'Put these in order', sayText } = {}) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    area.appendChild(promptRow(prompt, sayText));
    autoSay(ctx, sayText || prompt);
    const list = items.map((x, i) => ({ ...(typeof x === 'string' ? splitEmoji(x) : x), i }));
    let pool = ctx.rng.shuffle(list);
    if (pool.every((x, k) => x.i === k) && pool.length > 1) pool = [...pool.slice(1), pool[0]];
    const slots = list.map(() => null);
    let firstTry = true;
    const slotsEl = h('div', { class: 'order-slots' });
    const poolEl = h('div', { class: 'order-pool' });
    const checkBtn = h('button', { class: 'btn btn-green btn-big', disabled: true }, '✓ Check');

    const chipContent = (it) => [it.e ? h('span', { class: 'emoji' }, it.e) : null, h('span', { html: richText(it.t) })];
    function render() {
      slotsEl.innerHTML = '';
      slots.forEach((it, k) => {
        const s = h('button', { class: 'order-slot' + (it ? ' filled' : '') }, h('span', { class: 'num' }, k + 1), it ? chipContent(it) : '');
        s.addEventListener('click', () => {
          if (!slots[k]) return;
          sfx.tap();
          slots[k] = null;
          render();
        });
        slotsEl.appendChild(s);
      });
      poolEl.innerHTML = '';
      pool.forEach((it) => {
        const used = slots.includes(it);
        const c = h('button', { class: 'chip' + (used ? ' used' : ''), 'data-i': it.i }, chipContent(it));
        c.addEventListener('click', () => {
          if (used) return;
          sfx.tap();
          if (ctx.cfg.autoRead) speak(it.t);
          const free = slots.indexOf(null);
          if (free >= 0) { slots[free] = it; render(); }
        });
        poolEl.appendChild(c);
      });
      checkBtn.disabled = slots.includes(null);
    }
    checkBtn.addEventListener('click', () => {
      const els = [...slotsEl.children];
      let ok = true;
      slots.forEach((it, k) => {
        const right = it && it.i === k;
        if (!right) ok = false;
        els[k].classList.add(right ? 'ok' : 'bad');
      });
      if (ok) {
        sfx.correct();
        if (ctx.cfg.autoRead) speak(pick(PRAISE));
        checkBtn.remove();
        setTimeout(() => resolve(firstTry), 1000);
      } else {
        firstTry = false;
        sfx.wrong();
        if (ctx.cfg.autoRead) speak('Some are in the wrong place. Try again!');
        setTimeout(() => {
          slots.forEach((it, k) => { if (!it || it.i !== k) slots[k] = null; });
          render();
        }, 1100);
      }
    });
    area.append(slotsEl, poolEl, checkBtn);
    render();
  });
}

/** Typed answer (age 6) — resolves true if right first time. */
export function askTyped(ctx, { prompt, img, answers, feedback }) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    area.appendChild(promptRow(prompt));
    if (img) area.appendChild(h('img', { class: 'prompt-img', src: img, alt: '' }));
    const input = h('input', { class: 'answer-input', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Type here', 'data-answer': answers[0] });
    let tries = 0;
    const ok = (v) => answers.some((a) => norm(a) === norm(v));
    const check = () => {
      if (!input.value.trim()) return;
      tries++;
      if (ok(input.value)) {
        input.style.borderColor = '#10B981';
        praise(ctx);
        done(tries === 1);
      } else if (tries >= 2) {
        input.style.borderColor = '#F87171';
        retry(ctx);
        area.appendChild(h('div', { class: 'feedback bad' }, 'The answer is: ' + answers[0]));
        done(false);
      } else {
        shake(input);
        retry(ctx);
        input.select();
      }
    };
    const btn = h('button', { class: 'btn btn-green btn-big', onclick: check }, '✓ Check');
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
    function done(first) {
      btn.remove();
      input.disabled = true;
      if (feedback) area.appendChild(h('div', { class: 'feedback' + (first ? '' : ' bad') }, '💡 ' + feedback));
      area.appendChild(h('button', { class: 'btn btn-accent btn-big', onclick: () => resolve(first) }, 'Next →'));
    }
    area.append(input, btn);
    setTimeout(() => input.focus(), 300);
  });
}

// ---------------------------------------------------------------------------
// Oak quiz questions, adapted to the age group.

const isNumber = (s) => /^-?\d+(\.\d+)?$/.test(String(s).trim());

/** Turns a typed-answer question into choices (for children who can't type yet). */
function shortToChoices(q, pool, r, n) {
  const right = q.a[0];
  let wrong = [];
  if (isNumber(right)) {
    const v = Number(right);
    const cands = [v - 1, v + 1, v - 2, v + 2, v + 10, v - 10].filter((x) => x >= 0 && x !== v);
    wrong = r.shuffle(cands).slice(0, n - 1).map(String);
  } else {
    const others = [...new Set(pool.filter((x) => norm(x) !== norm(right) && !q.a.some((a) => norm(a) === norm(x))))];
    wrong = r.sample(others, n - 1);
  }
  if (wrong.length < 1) return null;
  return r.shuffle([{ t: right, c: 1 }, ...wrong.map((t) => ({ t }))]);
}

/** Everything a question set might borrow wrong answers from. */
export function answerPool(lessons) {
  const pool = [];
  for (const l of lessons) {
    for (const q of [...(l.quiz?.starter || []), ...(l.quiz?.exit || [])]) {
      if (q.k === 'short') pool.push(...q.a.slice(0, 1));
      if (q.k === 'mc') q.o.forEach((o) => o.t && o.t.split(' ').length <= 4 && pool.push(o.t));
    }
    (l.keywords || []).forEach((k) => pool.push(k.w));
  }
  return pool;
}

/** Is this question OK for this age group? (Younger children get shorter, picture-friendly questions.) */
export function suitable(q, cfg) {
  if (!cfg.allowTypes.includes(q.k) && !(q.k === 'short')) return false;
  if (cfg.age <= 4) {
    const words = (q.q || '').split(/\s+/).length;
    if (words > (cfg.age === 3 ? 16 : 24)) return false;
    if (q.k === 'mc' && q.o.some((o) => (o.t || '').split(/\s+/).length > 8)) return false;
    if (q.k === 'match' && q.p.length > cfg.matchPairs + 1) return false;
  }
  return true;
}

/** Scores a question for young children: pictures and short words first. */
export function friendliness(q) {
  let s = 0;
  if (q.qi) s += 2;
  if (q.k === 'mc') s += q.o.filter((o) => o.i || o.e).length;
  s -= (q.q || '').split(/\s+/).length / 8;
  return s;
}

/** Runs one Oak-style question. Resolves true when right first time. */
export async function runQuestion(ctx, q, pool = []) {
  const cfg = ctx.cfg;
  const r = ctx.rng;
  if (q.k === 'mc') {
    let opts = q.o.map((o) => ({ ...o }));
    const correct = opts.filter((o) => o.c);
    let multi = correct.length > 1;
    if (cfg.age <= 4 && multi) { // young children: one right answer only
      const keep = r.pick(correct);
      opts = opts.filter((o) => !o.c || o === keep);
      multi = false;
    }
    if (opts.length > cfg.choices) {
      const right = opts.filter((o) => o.c);
      const wrong = r.sample(opts.filter((o) => !o.c), Math.max(1, cfg.choices - right.length));
      opts = [...right, ...wrong];
    }
    return askChoices(ctx, { prompt: q.q, img: q.qi, choices: r.shuffle(opts), multi, feedback: q.f, reviewQuestion: q });
  }
  if (q.k === 'short') {
    if (cfg.reading && !isNumber(q.a[0]) && pool.length < 2) return askTyped(ctx, { prompt: q.q, img: q.qi, answers: q.a, feedback: q.f });
    if (cfg.reading && Math.random() < 0.5) return askTyped(ctx, { prompt: q.q, img: q.qi, answers: q.a, feedback: q.f });
    const choices = shortToChoices(q, pool, r, cfg.choices);
    if (!choices) return askTyped(ctx, { prompt: q.q, img: q.qi, answers: q.a, feedback: q.f });
    return askChoices(ctx, { prompt: q.q, img: q.qi, choices, feedback: q.f, reviewQuestion: q });
  }
  if (q.k === 'match') {
    const pairs = r.sample(q.p, Math.min(q.p.length, cfg.matchPairs + 1));
    const res = await matchBoard(ctx, pairs, { prompt: q.q || 'Match the pairs' });
    return res.correct === res.total;
  }
  if (q.k === 'order') {
    return orderBoard(ctx, q.s, { prompt: q.q || 'Put these in order' });
  }
  return true;
}

/** Keyword questions made up from a lesson's key words (used when a lesson has few quiz questions). */
export function keywordQuestions(lessons, cfg, r) {
  const kws = lessons.flatMap((l) => l.keywords || []).filter((k) => k.w && k.m);
  const uniq = [...new Map(kws.map((k) => [k.w.toLowerCase(), k])).values()];
  const out = [];
  if (uniq.length < 2) return out;
  for (const k of uniq) {
    const others = r.sample(uniq.filter((x) => x !== k), Math.min(cfg.choices - 1, uniq.length - 1));
    if (cfg.age <= 4) {
      if (!k.e || others.some((o) => !o.e || o.e === k.e)) continue;
      out.push({ id: 'kw-' + k.w, k: 'mc', q: `Which one is "${k.w}"?`, o: [{ t: k.w, e: k.e, c: 1 }, ...others.map((o) => ({ t: o.w, e: o.e }))] });
    } else {
      out.push({ id: 'kw-' + k.w, k: 'mc', q: `What does "${k.w}" mean?`, o: [{ t: k.m, c: 1 }, ...others.map((o) => ({ t: o.m }))] });
    }
  }
  return out;
}

export { makeRng, sleep };
