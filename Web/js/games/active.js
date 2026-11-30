// Music, movement, sentences, typing, maps, hieroglyphs and robot programming.
import { h, sleep, norm } from '../util.js';
import { speak } from '../speech.js';
import { sfx, tone, drum, NOTES } from '../sfx.js';
import { sayBtn, shake } from '../ui.js';
import { askChoices, orderBoard, autoSay, PRAISE } from './common.js';
import { activeProfile } from '../store.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------------------
// MUSIC

function playMelody(notes, { bpm = 100, vol = 0.25, type = 'triangle', growVol } = {}) {
  const beat = 60 / bpm;
  notes.forEach((f, i) => {
    const v = growVol ? growVol(i, notes.length) : vol;
    tone(f, beat * 0.8, { type, vol: v, when: i * beat, force: true });
  });
  return sleep(notes.length * beat * 1000 + 200);
}
function playBeats(n, bpm, { accel } = {}) {
  let t = 0;
  for (let i = 0; i < n; i++) {
    drum(t);
    const b = accel ? 60 / (bpm * Math.pow(accel, i)) : 60 / bpm;
    t += b;
  }
  return sleep(t * 1000 + 200);
}

const listenRound = async (ctx, { prompt, sound, choices }) => {
  const quiet = { ...ctx, cfg: { ...ctx.cfg, autoRead: false } };
  const again = h('button', { class: 'btn btn-yellow', onclick: () => sound() }, '🔊 Listen again');
  const p = askChoices(quiet, { prompt, visual: again, choices, readChoices: false });
  if (ctx.cfg.autoRead) await speak(prompt);
  await sleep(250);
  await sound();
  return p;
};

const MUSIC = {
  async pitch(ctx, i) {
    if (ctx.cfg.age >= 6) {
      const pairs = [[NOTES.C4, NOTES.G4], [NOTES.E4, NOTES.C5], [NOTES.G3, NOTES.E4], [NOTES.D4, NOTES.A4], [NOTES.C3, NOTES.C4]];
      let [a, b] = ctx.rng.pick(pairs);
      if (ctx.rng() < 0.5) [a, b] = [b, a];
      return listenRound(ctx, { prompt: 'Listen to two notes. Which one is higher?', sound: () => playMelody([a, b], { bpm: 70 }),
        choices: [{ t: 'The 1st note', e: '1️⃣', c: a > b ? 1 : 0 }, { t: 'The 2nd note', e: '2️⃣', c: b > a ? 1 : 0 }] });
    }
    const high = ctx.rng() < 0.5;
    const notes = high ? [NOTES.C5 * 2, NOTES.G5 * 1.5, NOTES.C5 * 2] : [NOTES.C3, NOTES.G3 / 1.5, NOTES.C3];
    return listenRound(ctx, { prompt: 'Is this sound high or low?', sound: () => playMelody(notes, { bpm: 110, type: 'sine', vol: 0.3 }),
      choices: [{ t: 'High', e: '🐦', c: high ? 1 : 0 }, { t: 'Low', e: '🐘', c: high ? 0 : 1 }] });
  },
  async tempo(ctx) {
    if (ctx.cfg.age >= 6 && ctx.rng() < 0.5) {
      const faster = ctx.rng() < 0.5;
      return listenRound(ctx, { prompt: 'Does the beat get faster or slower?', sound: () => playBeats(10, faster ? 70 : 170, { accel: faster ? 1.13 : 0.89 }),
        choices: [{ t: 'Faster (accelerando)', e: '🚀', c: faster ? 1 : 0 }, { t: 'Slower (rallentando)', e: '🐌', c: faster ? 0 : 1 }] });
    }
    const fast = ctx.rng() < 0.5;
    return listenRound(ctx, { prompt: 'Is this beat fast or slow?', sound: () => playBeats(fast ? 10 : 5, fast ? 190 : 60),
      choices: [{ t: 'Fast', e: '🐇', c: fast ? 1 : 0 }, { t: 'Slow', e: '🐢', c: fast ? 0 : 1 }] });
  },
  async dynamics(ctx) {
    const tune = [NOTES.C4, NOTES.E4, NOTES.G4, NOTES.E4, NOTES.C4];
    if (ctx.cfg.age >= 6 && ctx.rng() < 0.5) {
      const louder = ctx.rng() < 0.5;
      return listenRound(ctx, { prompt: 'Does the music get louder or quieter?', sound: () => playMelody([...tune, ...tune], { bpm: 140, growVol: (i, n) => (louder ? 0.03 + (0.45 * i) / n : 0.48 - (0.45 * i) / n) }),
        choices: [{ t: 'Louder', e: '📢', c: louder ? 1 : 0 }, { t: 'Quieter', e: '🤫', c: louder ? 0 : 1 }] });
    }
    const loud = ctx.rng() < 0.5;
    return listenRound(ctx, { prompt: 'Is this music loud or quiet?', sound: () => playMelody(tune, { bpm: 140, vol: loud ? 0.5 : 0.035 }),
      choices: [{ t: 'Loud', e: '📢', c: loud ? 1 : 0 }, { t: 'Quiet', e: '🤫', c: loud ? 0 : 1 }] });
  },
};

const CELLS = { ta: { e: '🥁', hits: [0], say: 'ta' }, titi: { e: '🥁🥁', hits: [0, 0.5], say: 'ti-ti' }, sh: { e: '🤫', hits: [], say: 'shh' } };

function rhythmPattern(r, cfg) {
  const kinds = cfg.age === 3 ? ['ta', 'ta', 'sh'] : cfg.age === 4 ? ['ta', 'ta', 'titi', 'sh'] : ['ta', 'titi', 'titi', 'sh'];
  let p;
  do { p = Array.from({ length: 4 }, () => r.pick(kinds)); } while (p.every((x) => x === 'sh') || p[0] === 'sh' && cfg.age < 6);
  return p;
}
function onsets(pattern) { return pattern.flatMap((c, i) => CELLS[c].hits.map((x) => i + x)); }

async function echoRound(ctx) {
  const area = ctx.area;
  const bpm = ctx.cfg.age === 3 ? 76 : 90;
  const beat = 60 / bpm;
  const pattern = rhythmPattern(ctx.rng, ctx.cfg);
  const expected = onsets(pattern);
  area.innerHTML = '';
  const prompt = 'Listen, then tap the drum to copy the rhythm!';
  area.appendChild(h('div', { class: 'prompt' }, prompt, sayBtn(prompt)));
  const cards = pattern.map((c) => h('div', { class: 'nt', style: { width: '110px', height: '90px', fontSize: '40px' } }, CELLS[c].e));
  area.appendChild(h('div', { class: 'number-track' }, cards));
  const pad = h('button', { class: 'beat-pad' }, '🥁');
  const status = h('div', { class: 'hint-text', style: { fontSize: '24px' } }, '');
  area.append(pad, status);
  const play = async () => {
    status.textContent = '👂 Listen…';
    for (let i = 0; i < pattern.length; i++) {
      cards[i].style.background = '#FFF2C4';
      CELLS[pattern[i]].hits.forEach((x) => drum(x * beat));
      await sleep(beat * 1000);
      cards[i].style.background = '';
    }
  };
  if (ctx.cfg.autoRead) await speak(prompt);
  let tries = 0;
  for (;;) {
    await play();
    status.textContent = '👉 Your turn! Tap the drum.';
    const taps = await recordTaps(pad, expected.length, beat * (pattern.length + 1.5) * 1000);
    tries++;
    const ok = compareRhythm(taps.map((t) => t / 1000 / beat), expected, ctx.cfg.age === 6 ? 0.28 : 0.38);
    if (ok) {
      status.textContent = '🌟 ' + pick(PRAISE);
      sfx.correct();
      speak(pick(PRAISE));
      await sleep(1200);
      return tries === 1;
    }
    sfx.wrong();
    if (tries >= 2) { status.textContent = 'Good try! Let\'s do another one.'; await sleep(1300); return false; }
    status.textContent = 'Nearly! Listen again…';
    speak('Nearly! Listen again.');
    await sleep(1400);
  }
}
function recordTaps(pad, expectedCount, timeout) {
  return new Promise((resolve) => {
    const taps = [];
    let start = null;
    let timer = setTimeout(() => done(), timeout + 2500);
    const onTap = (e) => {
      e.preventDefault();
      drum(0);
      pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
      const now = performance.now();
      if (start == null) { start = now; clearTimeout(timer); timer = setTimeout(done, timeout); }
      taps.push(now - start);
      if (taps.length >= expectedCount + 3) done();
    };
    function done() { clearTimeout(timer); pad.removeEventListener('pointerdown', onTap); setTimeout(() => resolve(taps), 50); }
    pad.addEventListener('pointerdown', onTap);
  });
}
function compareRhythm(taps, expected, tol) {
  if (taps.length !== expected.length) return false;
  const base = expected[0];
  return expected.every((x, i) => Math.abs((x - base) - taps[i]) <= tol + 0.08 * i);
}

async function pulseGame(ctx) {
  const area = ctx.area;
  area.innerHTML = '';
  const bpm = ctx.cfg.age === 3 ? 72 : ctx.cfg.age === 4 ? 84 : 96;
  const beatMs = 60000 / bpm;
  const prompt = 'Tap the drum on every beat, like a heartbeat!';
  area.appendChild(h('div', { class: 'prompt' }, prompt, sayBtn(prompt)));
  const lights = Array.from({ length: 4 }, () => h('div', { class: 'bl' }));
  area.appendChild(h('div', { class: 'beat-lights' }, lights));
  const pad = h('button', { class: 'beat-pad' }, '💓');
  const status = h('div', { class: 'hint-text', style: { fontSize: '24px' } }, 'Press Start, listen to 4 beats, then join in!');
  area.append(pad, status);
  const startBtn = h('button', { class: 'btn btn-green btn-big' }, '▶ Start');
  area.appendChild(startBtn);
  if (ctx.cfg.autoRead) speak(prompt);
  await new Promise((r) => startBtn.addEventListener('click', r, { once: true }));
  startBtn.remove();
  const total = 12, scored = 8;
  const taps = [];
  const onTap = (e) => { e.preventDefault(); taps.push(performance.now()); pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90); };
  pad.addEventListener('pointerdown', onTap);
  const beatTimes = [];
  const t0 = performance.now() + 300;
  for (let i = 0; i < total; i++) {
    const at = t0 + i * beatMs;
    beatTimes.push(at);
    setTimeout(() => {
      drum(0, { vol: i < 4 ? 0.7 : 0.45 });
      lights.forEach((l, k) => l.classList.toggle('on', k === i % 4));
      status.textContent = i < 4 ? `Listen… ${i + 1}` : 'Tap! Tap! Tap!';
    }, at - performance.now());
  }
  await sleep(300 + total * beatMs + 400);
  pad.removeEventListener('pointerdown', onTap);
  lights.forEach((l) => l.classList.remove('on'));
  const window_ = ctx.cfg.age === 3 ? 320 : ctx.cfg.age === 4 ? 260 : 200;
  let hits = 0;
  for (const bt of beatTimes.slice(total - scored)) if (taps.some((t) => Math.abs(t - bt) <= window_)) hits++;
  status.textContent = `You tapped ${hits} of ${scored} beats!`;
  if (hits >= scored * 0.6) { sfx.correct(); speak(pick(PRAISE)); } else speak('Good try! Listen for the beat.');
  await sleep(1500);
  return { correct: hits, total: scored };
}

async function composeGame(ctx) {
  const area = ctx.area;
  area.innerHTML = '';
  const prompt = 'Make your own rhythm! Tap the boxes to change them, then press Play.';
  area.appendChild(h('div', { class: 'prompt' }, h('span', null, prompt), sayBtn(prompt)));
  if (ctx.cfg.autoRead) speak(prompt);
  const order = ['ta', 'titi', 'sh'];
  const pattern = ['ta', 'ta', 'titi', 'ta'];
  const cells = pattern.map((c, i) => {
    const el = h('button', { class: 'nt', style: { width: '120px', height: '110px', fontSize: '44px' } }, CELLS[c].e);
    el.addEventListener('click', () => { sfx.tap(); pattern[i] = order[(order.indexOf(pattern[i]) + 1) % 3]; el.textContent = CELLS[pattern[i]].e; speak(CELLS[pattern[i]].say); });
    return el;
  });
  area.appendChild(h('div', { class: 'number-track' }, cells));
  area.appendChild(h('div', { class: 'hint-text' }, '🥁 = ta (one beat)   🥁🥁 = ti-ti (two quick sounds)   🤫 = rest'));
  let played = 0;
  const beat = 60 / 90;
  const play = async () => {
    for (let rep = 0; rep < 2; rep++) for (let i = 0; i < 4; i++) {
      cells[i].style.background = '#FFF2C4';
      CELLS[pattern[i]].hits.forEach((x) => drum(x * beat));
      await sleep(beat * 1000);
      cells[i].style.background = '';
    }
    played++;
  };
  return new Promise((resolve) => {
    area.appendChild(h('div', { class: 'row center' },
      h('button', { class: 'btn btn-yellow btn-big', onclick: play }, '▶ Play'),
      h('button', { class: 'btn btn-green btn-big', onclick: () => {
        if (!played) { speak('Press Play to hear your rhythm first!'); return; }
        sfx.correct(); resolve({ correct: 1, total: 1 });
      } }, '✓ Finished')));
  });
}

export const music = {
  available(game) { return ['pulse', 'echo', 'pitch', 'tempo', 'dynamics', 'compose'].includes(game.mode); },
  async play(ctx) {
    const mode = ctx.game.mode;
    if (mode === 'pulse') { ctx.setRounds(1); const r = await pulseGame(ctx); ctx.mark(0, r.correct >= r.total * 0.6); return r; }
    if (mode === 'compose') { ctx.setRounds(1); const r = await composeGame(ctx); ctx.mark(0, true); return r; }
    const rounds = ctx.cfg.age === 3 ? 3 : 4;
    ctx.setRounds(rounds);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const ok = mode === 'echo' ? await echoRound(ctx) : await MUSIC[mode](ctx, i);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};

// ---------------------------------------------------------------------------
// MOVEMENT (PE)

export const move = {
  available(game) { return (game.moves || []).length > 0; },
  async play(ctx) {
    const moves = ctx.game.moves.slice(0, ctx.cfg.age === 3 ? 3 : 5);
    ctx.setRounds(moves.length);
    for (let i = 0; i < moves.length; i++) {
      ctx.mark(i, null);
      await moveCard(ctx, moves[i], i === moves.length - 1);
      ctx.mark(i, true);
    }
    return { correct: moves.length, total: moves.length };
  },
};
function moveCard(ctx, m, last) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    const secs = Math.max(5, Math.round(m.s * (ctx.cfg.age === 3 ? 0.7 : 1)));
    const timer = h('div', { class: 'move-timer' }, secs + 's');
    const btn = h('button', { class: 'btn btn-green btn-big' }, '▶ Start');
    area.appendChild(h('div', { class: 'move-card' }, h('span', { class: 'emoji' }, m.e), h('h2', null, m.t), h('p', { style: { fontSize: '24px', fontWeight: 700 } }, m.d), sayBtn(`${m.t}. ${m.d}`), timer));
    area.appendChild(btn);
    area.appendChild(h('div', { class: 'hint-text' }, '⚠️ Make sure you have space around you. A grown-up should be nearby.'));
    speak(`${m.t}! ${m.d}`);
    let running = false;
    btn.addEventListener('click', async () => {
      if (running) return;
      running = true;
      btn.disabled = true;
      sfx.star();
      for (let t = secs; t > 0; t--) {
        timer.textContent = t + 's';
        if (t <= 3) tone(660, 0.12, { type: 'square', vol: 0.12 });
        await sleep(1000);
      }
      timer.textContent = '⭐';
      sfx.win();
      speak(last ? 'Fantastic moving! You did it!' : pick(PRAISE));
      btn.remove();
      area.appendChild(h('button', { class: 'btn btn-accent btn-big', onclick: () => resolve() }, last ? '🏁 Finish' : 'Next move →'));
    });
  });
}

// ---------------------------------------------------------------------------
// SENTENCES (age 6)

const SENTENCES = ['The cat sat on the mat.', 'I can see a big red bus.', 'The dog ran to the park.', 'We like to play in the sun.',
  'The bird is in the tree.', 'My mum has a blue hat.', 'The fish can swim fast.', 'I am happy today.', 'The duck went to the pond.',
  'Sam and I play ball.', 'The sun is hot in Egypt.', 'A camel lives in the desert.', 'I like to read books.', 'The boat is on the Nile.'];
export const sentence = {
  available(game, lesson, cfg) { return cfg.reading; },
  async play(ctx) {
    const list = ctx.rng.sample(SENTENCES, 4);
    ctx.setRounds(list.length);
    let correct = 0;
    for (let i = 0; i < list.length; i++) {
      ctx.mark(i, null);
      const words = list[i].split(' ');
      speak(list[i]);
      const ok = await orderBoard(ctx, words, { prompt: 'Build the sentence 🔊', sayText: list[i] });
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: list.length };
  },
};

// ---------------------------------------------------------------------------
// TYPING / KEYBOARD (computing)

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function keyboard(onKey, { space = false, back = false } = {}) {
  const kb = h('div', { class: 'keyboard' });
  for (const row of ROWS) kb.appendChild(h('div', { class: 'row center', style: { gap: '8px', width: '100%' } }, [...row].map((k) => h('button', { class: 'key', onclick: () => onKey(k) }, k))));
  const extra = [];
  if (space) extra.push(h('button', { class: 'key wide', onclick: () => onKey(' ') }, 'space'));
  if (back) extra.push(h('button', { class: 'key wide', onclick: () => onKey('⌫') }, '⌫ delete'));
  if (extra.length) kb.appendChild(h('div', { class: 'row center', style: { width: '100%' } }, extra));
  return kb;
}
const TYPE_WORDS = ['cat', 'dog', 'sun', 'red', 'hat', 'bus', 'map', 'pen', 'cup', 'fish', 'tree', 'book', 'ball', 'cake', 'frog', 'star', 'moon', 'milk'];
export const typing = {
  available() { return true; },
  async play(ctx) {
    const rounds = ctx.cfg.age === 3 ? 4 : 5;
    ctx.setRounds(rounds);
    const kws = (ctx.lesson.keywords || []).map((k) => k.w.toLowerCase()).filter((w) => /^[a-z]{2,7}$/.test(w));
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const ok = ctx.cfg.reading
        ? await typeWord(ctx, ctx.rng.pick([...kws, ...TYPE_WORDS]))
        : await findLetter(ctx, ctx.rng.pick([...'abcdefghijklmnopqrstuvwxyz']));
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};
function findLetter(ctx, letter) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = `Find the letter ${letter} on the keyboard`;
    area.appendChild(h('div', { class: 'prompt' }, 'Find this letter:', sayBtn(prompt)));
    area.appendChild(h('div', { class: 'typed', style: { fontSize: '90px', borderBottom: 'none' } }, letter));
    speak(prompt);
    let tries = 0;
    area.appendChild(keyboard((k) => {
      tries++;
      if (k === letter) { sfx.correct(); speak(pick(PRAISE)); setTimeout(() => resolve(tries === 1), 800); }
      else { sfx.wrong(); speak(`That is ${k}. Find ${letter}!`); }
    }));
  });
}
function typeWord(ctx, word) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, 'Type the word: ', h('b', null, word)), sayBtn(word)));
    const typed = h('div', { class: 'typed' }, '');
    area.appendChild(typed);
    let pos = 0, mistakes = 0;
    area.appendChild(keyboard((k) => {
      if (pos >= word.length) return;
      if (k === word[pos]) { sfx.tap(); pos++; typed.textContent = word.slice(0, pos); if (pos === word.length) { sfx.correct(); speak(pick(PRAISE)); setTimeout(() => resolve(mistakes === 0), 900); } }
      else { mistakes++; sfx.wrong(); shake(typed); }
    }));
  });
}

// ---------------------------------------------------------------------------
// MAP OF EGYPT

let mapCache = null;
async function loadMap() {
  if (!mapCache) mapCache = await (await fetch('content/maps/egypt.json')).json();
  return mapCache;
}
export const map = {
  available(game) { return (game.places || []).length >= 1; },
  async play(ctx) {
    const data = await loadMap();
    const targets = ctx.game.places.filter((p) => data.places[p]);
    const rounds = Math.min(targets.length, ctx.cfg.rounds);
    const order = ctx.rng.sample(targets, rounds);
    ctx.setRounds(rounds);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const ok = await findOnMap(ctx, data, order[i], targets);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};
function findOnMap(ctx, data, target, gamePlaces) {
  return new Promise((resolve) => {
    const area = ctx.area;
    area.innerHTML = '';
    const place = data.places[target];
    const name = (place.the ? 'the ' : '') + place.name;
    const prompt = `Where is ${name}?`;
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, `Where is ${name}? ${place.e}`), sayBtn(prompt)));
    autoSay(ctx, prompt);
    const extra = Object.keys(data.places).filter((k) => !gamePlaces.includes(k));
    const howMany = ctx.cfg.age === 3 ? 2 : ctx.cfg.age === 4 ? 3 : 6;
    const others = ctx.rng.sample([...gamePlaces.filter((k) => k !== target), ...ctx.rng.shuffle(extra)], howMany - 1);
    const shown = ctx.rng.shuffle([target, ...others]);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', data.viewBox);
    const add = (tag, attrs, parent = svg) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); parent.appendChild(el); return el; };
    add('rect', { x: 0, y: 0, width: 440, height: 400, fill: '#BDE3FF' });
    add('path', { d: data.border, fill: '#F6D58E', stroke: '#B07D2A', 'stroke-width': 3, 'stroke-linejoin': 'round' });
    data.rivers.forEach((d) => add('path', { d, fill: 'none', stroke: '#3A86FF', 'stroke-width': 5, 'stroke-linecap': 'round' }));
    add('ellipse', { cx: data.lake[0], cy: data.lake[1], rx: 14, ry: 22, fill: '#3A86FF', transform: `rotate(-30 ${data.lake[0]} ${data.lake[1]})` });
    data.labels.forEach((l) => { const t = add('text', { x: l.x, y: l.y, 'font-size': 15, 'font-weight': 800, fill: '#1F4E79', 'text-anchor': l.side ? 'start' : 'middle', 'font-family': 'sans-serif' }); t.textContent = l.t; });
    const comp = add('g', { transform: 'translate(400,350)' });
    add('circle', { cx: 0, cy: 0, r: 26, fill: '#fff', stroke: '#2B2D42', 'stroke-width': 2 }, comp);
    const n = add('text', { x: 0, y: -8, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 900, 'font-family': 'sans-serif' }, comp); n.textContent = 'N';
    add('path', { d: 'M0,-2 L6,14 L0,10 L-6,14 Z', fill: '#EF476F' }, comp);
    let tries = 0;
    let done = false;
    shown.forEach((k) => {
      const p = data.places[k];
      const g = add('g', { class: 'map-pin', transform: `translate(${p.x},${p.y})` });
      add('circle', { r: 22, fill: 'rgba(255,255,255,0.01)' }, g);
      add('circle', { class: 'dot', r: 11, fill: '#EF476F', stroke: '#fff', 'stroke-width': 4 }, g);
      g.addEventListener('click', () => {
        if (done) return;
        tries++;
        if (k === target) {
          done = true;
          g.classList.add('ok');
          const label = add('text', { x: 0, y: -18, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 900, fill: '#065F46', 'font-family': 'sans-serif', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, g);
          label.textContent = `${p.e} ${p.name}`;
          sfx.correct();
          speak(`Yes! That is ${p.name}.`);
          setTimeout(() => resolve(tries === 1), 1500);
        } else {
          g.classList.add('bad');
          sfx.wrong();
          speak(`That is ${p.name}. Try again!`);
          const label = add('text', { x: 0, y: -18, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#991B1B', 'font-family': 'sans-serif', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, g);
          label.textContent = p.name;
        }
      });
    });
    area.appendChild(h('div', { class: 'map-wrap' }, svg));
  });
}

// ---------------------------------------------------------------------------
// HIEROGLYPHS

const GLYPHS = { a: ['🦅', 'vulture'], b: ['🦶', 'foot'], c: ['🧺', 'basket'], d: ['✋', 'hand'], e: ['🌾', 'reed'], f: ['🐍', 'viper'], g: ['🏺', 'jar stand'],
  h: ['🪢', 'twisted rope'], i: ['🌾', 'reed'], j: ['🐍', 'cobra'], k: ['🧺', 'basket'], l: ['🦁', 'lion'], m: ['🦉', 'owl'], n: ['🌊', 'water'],
  o: ['🪢', 'lasso'], p: ['🪑', 'stool'], q: ['⛰️', 'hill'], r: ['👄', 'mouth'], s: ['🧣', 'folded cloth'], t: ['🍞', 'bread'], u: ['🐤', 'quail chick'],
  v: ['🐍', 'viper'], w: ['🐤', 'quail chick'], x: ['🧺🧣', 'basket and cloth'], y: ['🌾🌾', 'two reeds'], z: ['🔩', 'door bolt'] };
export const hieroglyph = {
  available() { return true; },
  async play(ctx) {
    ctx.setRounds(1);
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = 'Write your name in hieroglyphs!';
    area.appendChild(h('div', { class: 'prompt' }, prompt, sayBtn(prompt)));
    autoSay(ctx, prompt + ' Tap the letters of your name.');
    let name = ((activeProfile() && activeProfile().name) || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 12);
    const row = h('div', { class: 'glyph-row' });
    const typed = h('div', { class: 'typed', style: { fontSize: '40px' } });
    const render = () => {
      row.innerHTML = '';
      typed.textContent = name || ' ';
      [...name].forEach((ch) => row.appendChild(h('div', { class: 'glyph' }, GLYPHS[ch][0], h('small', null, ch + ' · ' + GLYPHS[ch][1]))));
      if (!name) row.appendChild(h('div', { class: 'hint-text' }, 'Tap letters below'));
    };
    area.appendChild(h('div', { style: { borderRadius: '999px', border: '8px solid #D9B36C', padding: '10px 26px', background: '#FFF8E1', width: '100%', maxWidth: '920px' } }, row));
    area.appendChild(typed);
    area.appendChild(keyboard((k) => {
      sfx.tap();
      if (k === '⌫') name = name.slice(0, -1);
      else if (name.length < 12) { name += k; speak(GLYPHS[k][1]); }
      render();
    }, { back: true }));
    render();
    return new Promise((resolve) => {
      area.appendChild(h('button', { class: 'btn btn-green btn-big', onclick: () => {
        if (name.length < 2) { speak('Write at least two letters!'); return; }
        sfx.correct(); speak('What a beautiful cartouche!'); resolve({ correct: 1, total: 1 });
      } }, '✓ Finished'));
    });
  },
};

// ---------------------------------------------------------------------------
// ROBOT PROGRAMMING (computing: command blocks)

const DIRS = { '⬆️': [0, -1], '⬇️': [0, 1], '⬅️': [-1, 0], '➡️': [1, 0] };
export const bot = {
  available() { return true; },
  async play(ctx) {
    const rounds = 3;
    ctx.setRounds(rounds);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const ok = await botLevel(ctx, i);
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};
function botLevel(ctx, level) {
  return new Promise((resolve) => {
    const r = ctx.rng;
    const N = ctx.cfg.age === 3 ? 3 : ctx.cfg.age === 4 ? 4 : 5;
    const rocks = new Set();
    let start, goal, path;
    for (let attempt = 0; attempt < 200; attempt++) {
      rocks.clear();
      const nRocks = ctx.cfg.age === 6 ? 2 + level : ctx.cfg.age === 4 ? level : 0;
      start = [r.int(0, N - 1), r.int(0, N - 1)];
      goal = [r.int(0, N - 1), r.int(0, N - 1)];
      for (let k = 0; k < nRocks; k++) rocks.add(r.int(0, N - 1) + ',' + r.int(0, N - 1));
      rocks.delete(start + ''); rocks.delete(goal + '');
      path = bfs(N, start, goal, rocks);
      const minLen = ctx.cfg.age === 3 ? 2 : 3;
      if (path && path.length - 1 >= minLen && path.length - 1 <= (ctx.cfg.age === 3 ? 3 : 7)) break;
    }
    const area = ctx.area;
    area.innerHTML = '';
    const prompt = 'Help the robot reach the star! Add arrows, then press Go.';
    area.appendChild(h('div', { class: 'prompt' }, h('span', null, prompt), sayBtn(prompt)));
    autoSay(ctx, prompt);
    const size = Math.max(44, Math.min(84, Math.floor((window.innerHeight - 470) / N) - 6));
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${N}, ${size}px)`, gap: '6px', background: '#fff', padding: '10px', borderRadius: '20px', boxShadow: '0 4px 0 rgba(0,0,0,.08)' } });
    const cells = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = h('div', { style: { width: size + 'px', height: size + 'px', borderRadius: '12px', background: (x + y) % 2 ? '#EEF6FF' : '#F7FAFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.6 + 'px' } },
        rocks.has(x + ',' + y) ? '🪨' : (x === goal[0] && y === goal[1] ? '⭐' : ''));
      cells.push(c);
      grid.appendChild(c);
    }
    const robot = h('div', { style: { position: 'absolute', fontSize: size * 0.62 + 'px', transition: 'transform .3s', pointerEvents: 'none' } }, '🤖');
    const board = h('div', { style: { position: 'relative' } }, grid, robot);
    const place = (x, y) => { robot.style.transform = `translate(${10 + x * (size + 6) + size * 0.17}px, ${10 + y * (size + 6) + size * 0.12}px)`; };
    robot.style.left = '0'; robot.style.top = '0';
    place(...start);
    area.appendChild(board);
    const program = [];
    const progEl = h('div', { class: 'number-track', style: { minHeight: '80px', background: '#fff', padding: '8px', borderRadius: '18px', minWidth: '300px' } });
    const renderProg = () => {
      progEl.innerHTML = '';
      if (!program.length) progEl.appendChild(h('span', { class: 'hint-text' }, 'Your program'));
      program.forEach((cmd, i) => progEl.appendChild(h('button', { class: 'nt', style: { fontSize: '34px' }, onclick: () => { program.splice(i, 1); sfx.tap(); renderProg(); } }, cmd)));
    };
    renderProg();
    area.appendChild(progEl);
    let tries = 0, running = false;
    const run = async () => {
      if (running || !program.length) return;
      running = true; tries++;
      let [x, y] = start;
      place(x, y);
      await sleep(350);
      let crashed = false;
      for (const cmd of program) {
        const [dx, dy] = DIRS[cmd];
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || rocks.has(nx + ',' + ny)) { crashed = true; shake(board); sfx.wrong(); break; }
        x = nx; y = ny; place(x, y);
        tone(520, 0.08, { type: 'square', vol: 0.08 });
        await sleep(380);
      }
      if (!crashed && x === goal[0] && y === goal[1]) {
        sfx.win(); speak(pick(PRAISE));
        await sleep(1100);
        resolve(tries === 1);
        return;
      }
      if (!crashed) { sfx.wrong(); speak('Not quite at the star. Change your program!'); }
      else speak('Bump! Try a different way.');
      await sleep(700);
      place(...start);
      running = false;
    };
    area.appendChild(h('div', { class: 'row center' },
      Object.keys(DIRS).map((d) => h('button', { class: 'key', style: { width: '80px', height: '80px', fontSize: '40px' }, onclick: () => { if (program.length < 12) { program.push(d); sfx.tap(); renderProg(); } } }, d)),
      h('button', { class: 'btn btn-grey', onclick: () => { program.length = 0; renderProg(); place(...start); } }, '🧽 Clear'),
      h('button', { class: 'btn btn-green btn-big', onclick: run }, '▶ Go')));
  });
}
function bfs(N, s, g, rocks) {
  const key = (p) => p[0] + ',' + p[1];
  const prev = new Map([[key(s), null]]);
  const q = [s];
  while (q.length) {
    const p = q.shift();
    if (p[0] === g[0] && p[1] === g[1]) {
      const out = [];
      for (let k = key(p); k; k = prev.get(k)) out.unshift(k);
      return out;
    }
    for (const [dx, dy] of Object.values(DIRS)) {
      const n = [p[0] + dx, p[1] + dy];
      if (n[0] < 0 || n[1] < 0 || n[0] >= N || n[1] >= N || rocks.has(key(n)) || prev.has(key(n))) continue;
      prev.set(key(n), key(p));
      q.push(n);
    }
  }
  return null;
}
