// Bonus games every lesson gets: 🎈 Balloon pop and 🦉 Feed Ollie.
// Both use the lesson's own warm-up questions and key words, with short picture/word answers.
import { h, rng } from '../util.js';
import { sfx } from '../sfx.js';
import { sayBtn } from '../ui.js';
import { autoSay, richText, splitEmoji, suitable, friendliness, keywordQuestions } from './common.js';
import { burst, attachMascot, say } from '../fun.js';
import { owl } from '../ollieVoice.js';
import { LINES, pickLine } from '../ollieLines.js';

const gsap = window.gsap;
const BALLOON_COLORS = ['#FF5C8A', '#3D7BFF', '#22C55E', '#FFB020', '#8B5CF6', '#FF8A3D'];

/** Short multiple-choice rounds a young child can play by tapping or dragging. */
function bonusRounds(lesson, cfg, rng, max = 4) {
  const base = [...(lesson.quiz?.starter || []), ...(lesson.quiz?.exit || [])].filter((q) => q.k === 'mc' && suitable(q, cfg));
  let qs = cfg.age <= 4 ? [...base].sort((a, b) => friendliness(b) - friendliness(a)) : rng.shuffle(base);
  qs = qs.concat(rng.shuffle(keywordQuestions([lesson], cfg, rng)));
  const out = [];
  const seen = new Set();
  for (const q of qs) {
    if (seen.has(q.q)) continue;
    let opts = q.o.map((o) => {
      if (o.e || o.i) return { ...o };
      const s = splitEmoji(o.t || '');
      return { ...o, t: s.t, e: s.e };
    });
    const right = opts.filter((o) => o.c);
    if (!right.length) continue;
    const answer = rng.pick(right);
    const wrong = rng.sample(opts.filter((o) => !o.c), Math.min(max - 1, Math.max(1, cfg.choices - 1)));
    opts = rng.shuffle([answer, ...wrong]);
    if (opts.length < 2) continue;
    const pictures = opts.every((o) => o.e || o.i);
    const shortWords = opts.every((o) => (o.t || '').length <= 22);
    if (cfg.age <= 4 ? !pictures : !(pictures || (cfg.reading && shortWords))) continue;
    seen.add(q.q);
    out.push({ prompt: q.q, img: q.qi, opts });
    if (out.length >= cfg.rounds) break;
  }
  return out;
}

function promptRow(text) {
  return h('div', { class: 'prompt' }, h('span', { html: richText(text) }), sayBtn(text));
}

function answerFace(o) {
  return [
    o.i ? h('img', { class: 'pic', src: o.i, alt: o.t || '', draggable: 'false' }) : o.e ? h('span', { class: 'ans-emoji' }, o.e) : null,
    o.t && !(o.e && o.t.length > 14) ? h('span', { class: 'ans-text' }, o.t) : null,
  ];
}

const centerOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

// ---------------------------------------------------------------------------------------
// 🎈 Balloon pop: answers float up on balloons; pop the right one.
export const balloons = {
  available(game, lesson, cfg) { return !!gsap && bonusRounds(lesson, cfg, rng(lesson.id || 'x')).length >= 2; },
  async play(ctx) {
    const rounds = bonusRounds(ctx.lesson, ctx.cfg, ctx.rng);
    ctx.setRounds(rounds.length);
    let correct = 0;
    for (let i = 0; i < rounds.length; i++) {
      ctx.mark(i, null);
      const ok = await balloonRound(ctx, rounds[i]);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds.length };
  },
};

function balloonRound(ctx, round) {
  return new Promise((resolve) => {
    const { area } = ctx;
    area.innerHTML = '';
    area.appendChild(promptRow(round.prompt));
    const sky = h('div', { class: 'balloon-sky' },
      h('div', { class: 'cloud c1' }), h('div', { class: 'cloud c2' }), h('div', { class: 'cloud c3' }));
    area.appendChild(sky);
    autoSay(ctx, round.prompt);

    let wrongs = 0;
    let done = false;
    const tweens = [];
    const n = round.opts.length;
    const items = round.opts.map((o, k) => {
      const color = BALLOON_COLORS[(k + ctx.rng.int(0, 5)) % BALLOON_COLORS.length];
      const el = h('button', { class: 'balloon', style: { '--bc': color }, 'aria-label': o.t || 'balloon' },
        h('span', { class: 'balloon-face' }, ...answerFace(o)), h('span', { class: 'balloon-string' }));
      if (o.c) el.dataset.c = '1'; // (used by the automated tests)
      sky.appendChild(el);
      el.addEventListener('click', () => pick(o, el, color));
      return { o, el, k };
    });

    // Each balloon floats up in its own lane, swaying, and starts again at the bottom.
    requestAnimationFrame(() => {
      const W = sky.clientWidth, H = sky.clientHeight;
      items.forEach(({ el, k }) => {
        const lane = (W / n) * (k + 0.5) - el.offsetWidth / 2;
        const dur = 7 + ctx.rng.int(0, 30) / 10;
        gsap.set(el, { x: lane, y: H + 20 });
        tweens.push(gsap.to(el, { y: -el.offsetHeight - 30, duration: dur, ease: 'none', repeat: -1, delay: k * 0.6, repeatDelay: 0.3 }));
        tweens.push(gsap.to(el, { x: lane + (k % 2 ? 22 : -22), rotation: k % 2 ? 6 : -6, duration: 1.6 + k * 0.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
      });
    });

    function stopAll() { tweens.forEach((t) => t.kill()); }

    function pick(o, el, color) {
      if (done || el.classList.contains('gone')) return;
      if (o.c) {
        done = true;
        const c = centerOf(el);
        sfx.pop();
        burst({ x: c.x, y: c.y, colors: [color, '#FFFFFF', '#FFC93C'], big: true });
        gsap.to(el, { scale: 1.5, opacity: 0, duration: 0.18, ease: 'power2.out' });
        el.classList.add('gone');
        sfx.correct();
        items.forEach((it) => { if (it.el !== el) gsap.to(it.el, { opacity: 0.25, duration: 0.4 }); });
        setTimeout(() => { stopAll(); resolve(wrongs === 0); }, 1300);
      } else {
        wrongs++;
        el.classList.add('gone');
        sfx.wrong();
        gsap.to(el, { opacity: 0.25, scale: 0.85, duration: 0.3 });
        if (wrongs >= Math.min(2, n - 1)) {
          const right = items.find((it) => it.o.c);
          right.el.classList.add('hint');
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------------------
// 🦉 Feed Ollie: drag (or tap) the right answer into the hungry owl's beak.
export const feed = {
  available(game, lesson, cfg) { return !!gsap && bonusRounds(lesson, cfg, rng(lesson.id || 'x')).length >= 2; },
  async play(ctx) {
    const rounds = bonusRounds(ctx.lesson, ctx.cfg, ctx.rng);
    ctx.setRounds(rounds.length);
    let correct = 0;
    for (let i = 0; i < rounds.length; i++) {
      ctx.mark(i, null);
      const ok = await feedRound(ctx, rounds[i], i === 0);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds.length };
  },
};

function feedRound(ctx, round, first) {
  return new Promise((resolve) => {
    const { area } = ctx;
    area.innerHTML = '';
    area.appendChild(promptRow(round.prompt));
    const plate = h('div', { class: 'feed-zone' }, h('div', { class: 'feed-glow' }));
    const tray = h('div', { class: 'feed-tray' });
    area.appendChild(h('div', { class: 'feed-board' }, plate, tray));
    // The big, living Ollie takes over cheering for this game.
    const m = attachMascot(plate, { inline: true, size: Math.min(250, Math.round(innerWidth * 0.22)) });
    const o = m.o;
    m.reactGood = () => {};
    m.reactBad = () => {};
    plate.appendChild(h('div', { class: 'feed-hint' }, ctx.cfg.age <= 4 ? 'Drag it to Ollie!' : 'Drag the answer to Ollie'));
    autoSay(ctx, round.prompt);
    if (first) setTimeout(() => { owl.hoot(); say(m, pickLine(LINES.hungry), { speakIt: false }); o.openBeak(0.6); setTimeout(() => o.openBeak(0), 500); }, 700);

    let wrongs = 0;
    let done = false;
    const cards = round.opts.map((op) => {
      const el = h('div', { class: 'feed-card', role: 'button', tabindex: '0', 'aria-label': op.t || 'answer' }, ...answerFace(op));
      if (op.c) el.dataset.c = '1';
      tray.appendChild(el);
      dragify(el, op);
      return { o: op, el };
    });
    gsap.fromTo(cards.map((c) => c.el), { y: 60, opacity: 0, scale: 0.7 }, { y: 0, opacity: 1, scale: 1, stagger: 0.08, duration: 0.5, ease: 'back.out(1.8)' });

    function overOwl(x, y) {
      const r = plate.getBoundingClientRect();
      return x > r.left && x < r.right && y > r.top && y < r.bottom;
    }

    function dragify(el, op) {
      let start = null;
      let moved = false;
      let near = false;
      el.addEventListener('pointerdown', (e) => {
        if (done || el.classList.contains('gone')) return;
        el.setPointerCapture(e.pointerId);
        start = { x: e.clientX, y: e.clientY };
        moved = false;
        el.classList.add('dragging');
        gsap.to(el, { scale: 1.12, duration: 0.15 });
        o.locked = true;
        o.lookAt(e.clientX, e.clientY);
        sfx.select();
      });
      el.addEventListener('pointermove', (e) => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 8) moved = true;
        gsap.set(el, { x: dx, y: dy, rotation: dx / 30 });
        o.lookAt(e.clientX, e.clientY);
        const isNear = overOwl(e.clientX, e.clientY);
        if (isNear !== near) {
          near = isNear;
          plate.classList.toggle('ready', near);
          o.openBeak(near ? 1 : 0, 0.18);
          o.setMood(near ? 'surprised' : 'neutral');
        }
      });
      const end = (e) => {
        if (!start) return;
        const hit = !moved || overOwl(e.clientX, e.clientY); // a tap feeds Ollie too
        start = null; near = false;
        el.classList.remove('dragging');
        plate.classList.remove('ready');
        o.locked = false;
        if (hit) give(el, op);
        else { o.openBeak(0); o.setMood('neutral'); sfx.bounce(); gsap.to(el, { x: 0, y: 0, rotation: 0, scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' }); }
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }

    function give(el, op) {
      const from = el.getBoundingClientRect();
      const to = o.el.getBoundingClientRect();
      const tx = to.left + to.width / 2 - (from.left + from.width / 2) + (gsap.getProperty(el, 'x') || 0);
      const ty = to.top + to.height * 0.55 - (from.top + from.height / 2) + (gsap.getProperty(el, 'y') || 0);
      o.openBeak(1, 0.1);
      o.setMood('surprised');
      if (op.c) {
        done = true;
        gsap.to(el, { x: tx, y: ty, scale: 0.15, rotation: 0, opacity: 0, duration: 0.32, ease: 'power2.in' });
        setTimeout(() => {
          o.openBeak(0, 0.08);
          o.chomp(3);
          owl.yum();
          sfx.correct();
          const c = centerOf(o.el);
          burst({ x: c.x, y: c.y - 30, big: true });
          setTimeout(() => { o.setMood('happy'); o.hop(1); owl.happy(); say(m, pickLine(LINES.yum)); }, 450);
          setTimeout(() => o.dance(), 1100);
          cards.forEach((c2) => { if (c2.el !== el) gsap.to(c2.el, { opacity: 0.3, duration: 0.3 }); });
        }, 320);
        setTimeout(() => resolve(wrongs === 0), 2400);
      } else {
        wrongs++;
        gsap.timeline()
          .to(el, { x: tx, y: ty, scale: 0.35, duration: 0.28, ease: 'power2.in' })
          .call(() => { o.openBeak(0, 0.06); o.chomp(1); })
          .to(el, { duration: 0.25 })
          .call(() => { o.openBeak(1, 0.05); owl.spit(); o.setMood('grumpy'); o.shakeHead(); setTimeout(() => owl.bleh(), 250); })
          .to(el, { x: 0, y: 0, rotation: 360, scale: 1, duration: 0.75, ease: 'back.out(1.4)' })
          .set(el, { rotation: 0 })
          .call(() => { o.openBeak(0); });
        sfx.wrong();
        setTimeout(() => say(m, pickLine(LINES.yuck)), 500);
        setTimeout(() => o.setMood('neutral'), 1900);
        el.classList.add('tried');
        if (wrongs >= Math.min(2, cards.length - 1)) {
          const right = cards.find((c2) => c2.o.c);
          right.el.classList.add('hint');
        }
      }
    }
  });
}
