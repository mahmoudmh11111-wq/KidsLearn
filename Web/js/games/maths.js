// Maths games made up fresh every time, matched to the Oak Year 1 maths lesson and the child's age.
import { h } from '../util.js';
import { speak } from '../speech.js';
import { sfx } from '../sfx.js';
import { askChoices } from './common.js';

const THINGS = ['🍎', '🍓', '🐟', '🐞', '⭐', '🎈', '🚗', '🐥', '🍪', '🌸', '⚽', '🦋', '🍌', '🐸', '🧁', '🐢'];
const SAY_NUM = (n) => String(n);

function numberChoices(r, answer, n, lo = 0, hi = 100) {
  const set = new Set([answer]);
  const near = r.shuffle([answer - 1, answer + 1, answer - 2, answer + 2, answer + 3, answer - 3, answer + 10, answer - 10]);
  for (const x of near) { if (set.size >= n) break; if (x >= lo && x <= hi) set.add(x); }
  while (set.size < n) set.add(r.int(lo, hi));
  return r.shuffle([...set]).map((x) => ({ t: String(x), c: x === answer ? 1 : 0 }));
}

function objects(n, emoji, { countable = true, cls = '' } = {}) {
  const wrap = h('div', { class: 'objects ' + cls });
  let counted = 0;
  for (let i = 0; i < n; i++) {
    const o = h('span', { class: 'obj' }, emoji);
    if (countable) {
      o.addEventListener('click', () => {
        if (o.classList.contains('counted')) return;
        o.classList.add('counted');
        counted++;
        sfx.pop();
        speak(SAY_NUM(counted));
      });
    }
    wrap.appendChild(o);
  }
  if (!n) wrap.appendChild(h('span', { style: { fontSize: '28px', color: '#999', fontWeight: 800 } }, '(empty)'));
  return wrap;
}

function track(nums, missingIndex) {
  return h('div', { class: 'number-track' }, nums.map((x, i) => h('div', { class: 'nt' + (i === missingIndex ? ' q' : '') }, i === missingIndex ? '?' : String(x))));
}

function sumLine(parts) {
  return h('div', { class: 'sum-line' }, parts.map((p) => (typeof p === 'object' ? p : (/^[+−=]$/.test(p) ? h('span', null, p) : h('span', { class: 'box' + (p === '?' ? ' q' : '') }, p)))));
}

const SHAPES2D = {
  circle: (c) => `<circle cx="50" cy="50" r="40" fill="${c}"/>`,
  square: (c) => `<rect x="12" y="12" width="76" height="76" fill="${c}"/>`,
  triangle: (c) => `<polygon points="50,10 92,88 8,88" fill="${c}"/>`,
  rectangle: (c) => `<rect x="5" y="25" width="90" height="50" fill="${c}"/>`,
  pentagon: (c) => `<polygon points="50,8 92,40 76,90 24,90 8,40" fill="${c}"/>`,
  hexagon: (c) => `<polygon points="27,10 73,10 95,50 73,90 27,90 5,50" fill="${c}"/>`,
  oval: (c) => `<ellipse cx="50" cy="50" rx="44" ry="28" fill="${c}"/>`,
  star: (c) => `<polygon points="50,6 61,38 95,38 67,58 78,92 50,72 22,92 33,58 5,38 39,38" fill="${c}"/>`,
};
const SIDES = { square: 4, triangle: 3, rectangle: 4, pentagon: 5, hexagon: 6, circle: 0 };
const shapeSvg = (name, color = '#118AB2', size = 110) => h('div', { html: `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${SHAPES2D[name](color)}</svg>` });
const SHAPES3D = { cube: '🧊', sphere: '⚽', cylinder: '🥫', cone: '🍦', cuboid: '📦', pyramid: '🔺' };

function clockSvg(hour, half) {
  const hAng = ((hour % 12) + (half ? 0.5 : 0)) * 30;
  const mAng = half ? 180 : 0;
  const nums = Array.from({ length: 12 }, (_, i) => {
    const a = ((i + 1) * 30 - 90) * Math.PI / 180;
    return `<text x="${100 + 72 * Math.cos(a)}" y="${100 + 72 * Math.sin(a) + 8}" text-anchor="middle" font-size="22" font-weight="800" fill="#2B2D42">${i + 1}</text>`;
  }).join('');
  return h('div', { html: `<svg class="clock-svg" viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="94" fill="#fff" stroke="#2B2D42" stroke-width="7"/>${nums}
    <line x1="100" y1="100" x2="100" y2="22" stroke="#EF476F" stroke-width="6" stroke-linecap="round" transform="rotate(${mAng} 100 100)"/>
    <line x1="100" y1="100" x2="100" y2="50" stroke="#2B2D42" stroke-width="10" stroke-linecap="round" transform="rotate(${hAng} 100 100)"/>
    <circle cx="100" cy="100" r="8" fill="#2B2D42"/></svg>` });
}

function coin(value) {
  const size = { 1: 46, 2: 56, 5: 44, 10: 60, 20: 58 }[value] || 50;
  const cls = value <= 2 ? 'copper' : 'silver';
  return h('span', { class: 'coin ' + cls, style: { width: size + 'px', height: size + 'px', fontSize: size / 2.6 + 'px' } }, value + 'p');
}

function bars(lengths, emoji) {
  const max = Math.max(...lengths);
  return lengths.map((L) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', width: '100%' } },
    h('div', { style: { height: '34px', width: (L / max) * 100 + '%', minWidth: '30px', borderRadius: '18px', background: 'linear-gradient(90deg,#FFD166,#FF9F1C)', boxShadow: '0 4px 0 rgba(0,0,0,.12)' } }),
    h('span', { style: { fontSize: '30px' } }, emoji)));
}

function cubes(n) {
  return h('div', { style: { display: 'flex', gap: '3px', flexWrap: 'wrap', justifyContent: 'center' } },
    Array.from({ length: n }, (_, i) => h('div', { style: { width: '40px', height: '40px', borderRadius: '6px', background: i % 2 ? '#3A86FF' : '#EF476F', boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.18)' } })));
}

function jar(level) {
  const y = 160 - 130 * level;
  return h('div', { html: `<svg viewBox="0 0 120 180" width="90" height="135"><rect x="15" y="${y}" width="90" height="${160 - y}" rx="8" fill="#4CC9F0"/>
    <rect x="12" y="20" width="96" height="145" rx="14" fill="none" stroke="#2B2D42" stroke-width="6"/></svg>` });
}

function tenFrame(n) {
  const rows = Math.ceil(n / 10) || 1;
  const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  for (let r = 0; r < rows; r++) {
    const row = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(10, 34px)', gap: '4px', padding: '6px', background: '#fff', borderRadius: '10px', boxShadow: '0 3px 0 rgba(0,0,0,.1)' } });
    for (let i = 0; i < 10; i++) {
      const filled = r * 10 + i < n;
      row.appendChild(h('div', { style: { width: '34px', height: '34px', borderRadius: '50%', background: filled ? '#EF476F' : '#EEF0F6' } }));
    }
    wrap.appendChild(row);
  }
  return wrap;
}

// Each generator returns {prompt, visual, choices, say?}
const GEN = {
  count(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.countMax);
    const n = r.int(1, Math.max(2, max));
    const e = r.pick(THINGS);
    return { prompt: `How many ${e} can you count?`, say: 'How many can you count? Tap each one to count.', visual: objects(n, e), choices: numberChoices(r, n, cfg.choices, 0, max + 3) };
  },
  zero(r, cfg) {
    const n = r.pick([0, 0, 1, 2, 3].filter((x) => x <= cfg.countMax));
    const e = r.pick(['🍪', '🍎', '🐟']);
    return { prompt: `How many ${e} are on the plate?`, visual: n ? objects(n, e) : h('div', { class: 'objects', style: { borderRadius: '50%', minWidth: '240px', fontSize: '80px' } }, '🍽️'), choices: numberChoices(r, n, cfg.choices, 0, 5) };
  },
  subitise(r, cfg) {
    const n = r.int(1, Math.min(6, cfg.countMax));
    const v = objects(n, '🔴', { countable: false });
    if (cfg.age >= 6) setTimeout(() => { v.style.filter = 'blur(14px)'; }, 1600);
    return { prompt: cfg.age >= 6 ? 'Quick look! How many dots?' : 'How many dots?', visual: v, choices: numberChoices(r, n, cfg.choices, 1, 8) };
  },
  sequence(r, cfg, g) {
    const step = g.step || 1;
    const lo = g.start || 0;
    const max = Math.max(lo + 6 * step, Math.min(g.max || 10, cfg.age === 6 ? 100 : cfg.numberMax));
    const len = 5;
    const first = r.int(lo, Math.max(lo, max - (len - 1) * step));
    let nums = Array.from({ length: len }, (_, i) => first + i * step);
    const back = cfg.age >= 6 && r() < 0.35;
    if (back) nums = nums.reverse();
    const miss = r.int(1, len - 1);
    return { prompt: back ? 'Counting back. Which number is missing?' : 'Which number is missing?', visual: track(nums, miss), choices: numberChoices(r, nums[miss], cfg.choices, 0, max + 10) };
  },
  skip(r, cfg, g) { return GEN.sequence(r, cfg, { step: g.step || 2, start: 0, max: (g.step || 2) * 12 }); },
  compare(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.countMax);
    let a = r.int(1, max), b = r.int(1, max);
    while (a === b) b = r.int(1, max);
    const fewer = cfg.age >= 4 && r() < 0.4;
    const e1 = r.pick(THINGS), e2 = r.pick(THINGS.filter((x) => x !== e1));
    const want = fewer ? Math.min(a, b) : Math.max(a, b);
    return {
      prompt: fewer ? 'Which group has fewer?' : 'Which group has more?',
      choices: [{ t: '', el: objects(a, e1, { countable: false }), c: a === want ? 1 : 0, hideText: true }, { t: '', el: objects(b, e2, { countable: false }), c: b === want ? 1 : 0, hideText: true }],
    };
  },
  comparenum(r, cfg, g) {
    const max = Math.min(g.max || 20, cfg.numberMax);
    let a = r.int(0, max), b = r.int(0, max);
    if (g.symbols && cfg.age >= 6) {
      if (r() < 0.2) b = a;
      const sign = a > b ? '>' : a < b ? '<' : '=';
      return { prompt: `Choose the sign: ${a} ? ${b}`, say: `Which sign goes between ${a} and ${b}?`, visual: sumLine([String(a), h('span', { class: 'box q' }, '?'), String(b)]),
        choices: [{ t: '>', c: sign === '>' ? 1 : 0 }, { t: '<', c: sign === '<' ? 1 : 0 }, { t: '=', c: sign === '=' ? 1 : 0 }] };
    }
    while (a === b) b = r.int(0, max);
    const smaller = cfg.age >= 4 && r() < 0.4;
    const want = smaller ? Math.min(a, b) : Math.max(a, b);
    return { prompt: smaller ? 'Which number is smaller?' : 'Which number is bigger?', choices: [{ t: String(a), c: a === want ? 1 : 0 }, { t: String(b), c: b === want ? 1 : 0 }] };
  },
  onemore(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.numberMax);
    const less = cfg.age >= 4 && r() < 0.5;
    const n = r.int(less ? 1 : 0, max - (less ? 0 : 1));
    const e = r.pick(THINGS);
    const ans = less ? n - 1 : n + 1;
    return { prompt: `What is one ${less ? 'less' : 'more'} than ${n}?`, visual: objects(n, e), choices: numberChoices(r, ans, cfg.choices, 0, max + 2) };
  },
  bonds(r, cfg, g) {
    const whole = r.int(2, Math.min(g.max || 10, cfg.addMax));
    const a = r.int(0, whole);
    const b = whole - a;
    const e = r.pick(THINGS);
    const v = h('div', { class: 'groups' }, objects(a, e, { countable: false }), h('div', { class: 'objects', style: { fontSize: '70px' } }, '🎁'));
    return { prompt: `There are ${whole} ${e} altogether. ${a} are out. How many are hiding in the box?`, say: `There are ${whole} altogether. ${a} are out. How many are hiding in the box?`, visual: v, choices: numberChoices(r, b, cfg.choices, 0, whole + 2) };
  },
  add(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.addMax);
    const a = r.int(0, Math.max(1, max - 1));
    const b = r.int(cfg.age === 3 ? 1 : 0, max - a);
    const e = r.pick(THINGS);
    const v = h('div', null, h('div', { class: 'groups' }, objects(a, e, { countable: false }), objects(b, e, { countable: false })), sumLine([String(a), '+', String(b), '=', '?']));
    return { prompt: `${a} add ${b} makes how many?`, visual: v, choices: numberChoices(r, a + b, cfg.choices, 0, max + 3) };
  },
  sub(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.addMax);
    const a = r.int(2, max);
    const b = r.int(1, a);
    const e = r.pick(THINGS);
    const wrap = h('div', { class: 'objects' });
    for (let i = 0; i < a; i++) wrap.appendChild(h('span', { class: 'obj', style: i >= a - b ? { opacity: 0.25, textDecoration: 'line-through' } : {} }, i >= a - b ? '❌' : e));
    return { prompt: `${a} take away ${b} leaves how many?`, visual: h('div', null, wrap, sumLine([String(a), '−', String(b), '=', '?'])), choices: numberChoices(r, a - b, cfg.choices, 0, max) };
  },
  tens(r, cfg, g) {
    const k = r.int(1, Math.min(10, Math.floor((g.max || 100) / 10), cfg.age === 3 ? 3 : cfg.age === 4 ? 5 : 10));
    const v = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } },
      Array.from({ length: k }, () => h('div', { style: { display: 'grid', gridTemplateRows: 'repeat(10, 16px)', gap: '2px', padding: '4px', background: '#fff', borderRadius: '8px' } },
        Array.from({ length: 10 }, () => h('div', { style: { width: '22px', height: '16px', background: '#3A86FF', borderRadius: '3px' } })))));
    const choices = r.shuffle([...new Set([k * 10, (k + 1) * 10, Math.max(10, (k - 1) * 10), k, (k + 2) * 10])].slice(0, cfg.choices).map((x) => ({ t: String(x), c: x === k * 10 ? 1 : 0 })));
    if (!choices.some((c) => c.c)) choices[0] = { t: String(k * 10), c: 1 };
    return { prompt: 'Each stick has 10 blocks. How many blocks altogether?', visual: v, choices: r.shuffle(choices) };
  },
  teens(r, cfg) {
    const ones = r.int(1, cfg.age <= 4 ? 5 : 9);
    return { prompt: `Ten and ${ones} more makes…`, visual: tenFrame(10 + ones), choices: numberChoices(r, 10 + ones, cfg.choices, 10, 20) };
  },
  oddeven(r, cfg, g) {
    const n = r.int(1, Math.min(g.max || 10, 12));
    const v = h('div', { class: 'objects' }, Array.from({ length: n }, (_, i) => h('span', { class: 'obj', style: { marginRight: i % 2 ? '18px' : '0' } }, '🧦')));
    return { prompt: `Can ${n} socks all make pairs? Is ${n} odd or even?`, visual: v, choices: [{ t: 'Even', e: '👯', c: n % 2 === 0 ? 1 : 0 }, { t: 'Odd', e: '🧦', c: n % 2 ? 1 : 0 }] };
  },
  double(r, cfg, g) {
    const halve = cfg.age >= 6 && r() < 0.4;
    const n = r.int(1, Math.min(g.max || 10, cfg.age === 3 ? 3 : cfg.age === 4 ? 5 : 10));
    if (halve) {
      const whole = n * 2;
      return { prompt: `What is half of ${whole}?`, visual: objects(whole, '🍪', { countable: false }), choices: numberChoices(r, n, cfg.choices, 0, 20) };
    }
    const e = r.pick(['🐞', '🦋', '🌸']);
    return { prompt: `Double ${n} is…`, visual: h('div', { class: 'groups' }, objects(n, e, { countable: false }), objects(n, e, { countable: false })), choices: numberChoices(r, n * 2, cfg.choices, 0, 24) };
  },
  shapes2d(r, cfg) {
    const pool = cfg.age === 3 ? ['circle', 'square', 'triangle'] : cfg.age === 4 ? ['circle', 'square', 'triangle', 'rectangle', 'star'] : Object.keys(SHAPES2D);
    if (cfg.age >= 6 && r() < 0.35) {
      const s = r.pick(['triangle', 'square', 'rectangle', 'pentagon', 'hexagon']);
      return { prompt: 'How many straight sides does this shape have?', visual: shapeSvg(s, '#7B61FF', 160), choices: numberChoices(r, SIDES[s], cfg.choices, 0, 8) };
    }
    const target = r.pick(pool);
    const others = r.sample(pool.filter((x) => x !== target), cfg.choices - 1);
    const colors = ['#EF476F', '#118AB2', '#06B48A', '#FF9F1C', '#7B61FF'];
    return { prompt: `Which one is a ${target}?`, choices: r.shuffle([target, ...others]).map((s, i) => ({ t: s, el: shapeSvg(s, colors[i % colors.length]), c: s === target ? 1 : 0, hideText: cfg.age < 6 })) };
  },
  shapes3d(r, cfg) {
    const names = Object.keys(SHAPES3D);
    const target = r.pick(names);
    const others = r.sample(names.filter((x) => x !== target), cfg.choices - 1);
    return { prompt: `Which one is shaped like a ${target}?`, choices: r.shuffle([target, ...others]).map((s) => ({ t: cfg.age >= 6 ? '' : '', e: SHAPES3D[s], c: s === target ? 1 : 0, hideText: true })) };
  },
  pattern(r, cfg) {
    const kinds = cfg.age === 3 ? ['AB'] : cfg.age === 4 ? ['AB', 'AAB', 'ABB'] : ['AB', 'AAB', 'ABB', 'ABC'];
    const kind = r.pick(kinds);
    const set = r.sample(['🔴', '🔵', '🟡', '🟢', '⭐', '🌙', '🐱', '🐶'], 3);
    const unit = [...kind].map((ch) => set['ABC'.indexOf(ch)]);
    const seq = Array.from({ length: unit.length * 3 }, (_, i) => unit[i % unit.length]);
    const ans = seq[seq.length - 1];
    const shown = seq.slice(0, -1);
    const v = h('div', { class: 'number-track' }, [...shown.map((x) => h('div', { class: 'nt', style: { fontSize: '40px' } }, x)), h('div', { class: 'nt q' }, '?')]);
    const opts = [...new Set([ans, ...set])].slice(0, Math.max(2, cfg.choices));
    return { prompt: 'What comes next in the pattern?', visual: v, choices: r.shuffle(opts).map((x) => ({ t: '', e: x, c: x === ans ? 1 : 0, hideText: true })) };
  },
  coins(r, cfg, g) {
    const max = Math.min(g.max || 10, cfg.age === 3 ? 5 : cfg.age === 4 ? 10 : 20);
    const types = cfg.age === 3 ? [1] : cfg.age === 4 ? [1, 2] : [1, 2, 5, 10];
    const list = [];
    let total = 0;
    const count = r.int(2, cfg.age === 3 ? 4 : 5);
    for (let i = 0; i < count; i++) {
      const v = r.pick(types.filter((t) => total + t <= max));
      if (!v) break;
      list.push(v); total += v;
    }
    const v = h('div', { class: 'objects' }, list.sort((a, b) => b - a).map(coin));
    return { prompt: 'How much money is there altogether?', visual: v, choices: numberChoices(r, total, cfg.choices, 1, max + 5).map((c) => ({ ...c, t: c.t + 'p' })) };
  },
  ordinal(r, cfg) {
    const animals = r.sample(['🐢', '🐇', '🦊', '🐻', '🐸', '🐵', '🐧'], 4);
    const words = ['1st', '2nd', '3rd', '4th'];
    const pos = r.int(0, cfg.age === 3 ? 1 : cfg.age === 4 ? 2 : 3);
    const v = h('div', { class: 'number-track' }, h('div', { class: 'nt', style: { fontSize: '34px' } }, '🏁'),
      animals.map((a, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', fontWeight: 900 } }, h('span', { style: { fontSize: '52px' } }, a), words[i])));
    return { prompt: `Who came ${words[pos]} in the race?`, say: `Who came ${['first', 'second', 'third', 'fourth'][pos]} in the race?`, visual: v,
      choices: r.shuffle(animals.slice(0, Math.max(2, cfg.choices))).map((a) => ({ t: '', e: a, c: a === animals[pos] ? 1 : 0, hideText: true })) };
  },
  length(r, cfg) {
    if (cfg.age >= 6 && r() < 0.5) {
      const n = r.int(3, 12);
      return { prompt: 'How many cubes long is the snake?', visual: h('div', null, h('div', { style: { fontSize: '40px', textAlign: 'center' } }, '🐍'), cubes(n)), choices: numberChoices(r, n, cfg.choices, 1, 15) };
    }
    const longer = cfg.age === 3 || r() < 0.6;
    let a = r.int(3, 10), b = r.int(3, 10);
    while (a === b) b = r.int(3, 10);
    const pick = longer ? (a > b ? 0 : 1) : (a < b ? 0 : 1);
    const [ba, bb] = bars([a, b], '');
    return { prompt: longer ? 'Which pencil is longer?' : 'Which pencil is shorter?', choices: [{ t: '', el: ba, c: pick === 0 ? 1 : 0, hideText: true }, { t: '', el: bb, c: pick === 1 ? 1 : 0, hideText: true }] };
  },
  weight(r) {
    const things = [['🐘', 9], ['🐄', 7], ['🛻', 8], ['🧑', 5], ['🐕', 4], ['🍉', 3], ['🍎', 2], ['🐭', 1], ['🪶', 0]];
    let [a, b] = r.sample(things, 2);
    const heavier = r() < 0.6;
    const want = heavier ? (a[1] > b[1] ? a : b) : (a[1] < b[1] ? a : b);
    const left = a[1] > b[1];
    const v = h('div', { html: `<svg viewBox="0 0 300 160" width="300" height="160"><polygon points="150,150 130,110 170,110" fill="#2B2D42"/>
      <g transform="rotate(${left ? -12 : 12} 150 110)"><rect x="20" y="104" width="260" height="10" rx="5" fill="#9C6644"/>
      <text x="55" y="95" font-size="54" text-anchor="middle">${a[0]}</text><text x="245" y="95" font-size="54" text-anchor="middle">${b[0]}</text></g></svg>` });
    return { prompt: heavier ? 'Which is heavier?' : 'Which is lighter?', visual: v, choices: [a, b].map((x) => ({ t: '', e: x[0], c: x === want ? 1 : 0, hideText: true })) };
  },
  capacity(r, cfg) {
    const levels = r.sample([0, 0.25, 0.5, 0.75, 1], Math.max(2, Math.min(cfg.choices, 3)));
    const q = r.pick(cfg.age === 3 ? ['full', 'empty'] : ['full', 'empty', 'most', 'least']);
    let want;
    if (q === 'full') { if (!levels.includes(1)) levels[0] = 1; want = 1; }
    else if (q === 'empty') { if (!levels.includes(0)) levels[0] = 0; want = 0; }
    else if (q === 'most') want = Math.max(...levels);
    else want = Math.min(...levels);
    const text = { full: 'Which jar is full?', empty: 'Which jar is empty?', most: 'Which jar has the most water?', least: 'Which jar has the least water?' }[q];
    return { prompt: text, choices: r.shuffle(levels).map((L) => ({ t: '', el: jar(L), c: L === want ? 1 : 0, hideText: true })) };
  },
  position(r, cfg) {
    const opts = cfg.age === 3 ? ['above', 'below'] : ['above', 'below', 'left', 'right'];
    const where = r.pick(opts);
    const cell = { above: [0, 1], below: [2, 1], left: [1, 0], right: [1, 2] }[where];
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 90px)', gridTemplateRows: 'repeat(3, 90px)', gap: '6px', background: '#fff', borderRadius: '20px', padding: '10px', boxShadow: '0 4px 0 rgba(0,0,0,.08)' } });
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const c = y === 1 && x === 1 ? '📦' : (y === cell[0] && x === cell[1] ? '⚽' : '');
      grid.appendChild(h('div', { style: { fontSize: '62px', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, c));
    }
    const label = { above: 'above the box', below: 'below the box', left: 'to the left of the box', right: 'to the right of the box' };
    const e = { above: '⬆️', below: '⬇️', left: '⬅️', right: '➡️' };
    const others = r.sample(opts.filter((o) => o !== where), Math.min(cfg.choices, opts.length) - 1);
    return { prompt: 'Where is the ball?', visual: grid, choices: r.shuffle([where, ...others]).map((o) => ({ t: label[o], e: e[o], c: o === where ? 1 : 0 })) };
  },
  turns(r, cfg) {
    const turns = cfg.age === 3 ? [['full turn', 360], ['half turn', 180]] : [['quarter turn', 90], ['half turn', 180], ['three-quarter turn', 270], ['full turn', 360]];
    const [name, deg] = r.pick(turns);
    const arrow = (d) => h('div', { style: { fontSize: '64px', transform: `rotate(${d}deg)`, display: 'inline-block' } }, '⬆️');
    const finalDeg = deg % 360;
    const others = r.sample([0, 90, 180, 270].filter((d) => d !== finalDeg), Math.max(1, Math.min(cfg.choices, 4) - 1));
    return { prompt: `The arrow points up. It makes a ${name} clockwise. Where does it point now?`, visual: arrow(0),
      choices: r.shuffle([finalDeg, ...others]).map((d) => ({ t: '', el: arrow(d), c: d === finalDeg ? 1 : 0, hideText: true })) };
  },
  clock(r, cfg, g) {
    const hour = r.int(1, 12);
    const half = !!g.half && cfg.age >= 4 && r() < 0.5;
    const label = (hh, hf) => (hf ? `half past ${hh}` : `${hh} o'clock`);
    const set = new Map([[label(hour, half), 1]]);
    while (set.size < cfg.choices) {
      const hh = r.int(1, 12);
      const hf = g.half && cfg.age >= 4 ? r() < 0.5 : false;
      if (!set.has(label(hh, hf))) set.set(label(hh, hf), 0);
    }
    return { prompt: 'What time does the clock show?', visual: clockSvg(hour, half), choices: r.shuffle([...set.entries()].map(([t, c]) => ({ t, c }))) };
  },
};

export const maths = {
  available(game) { return !!GEN[game.mode]; },
  async play(ctx) {
    const gen = GEN[ctx.game.mode];
    const rounds = ctx.cfg.rounds;
    ctx.setRounds(rounds);
    let correct = 0;
    for (let i = 0; i < rounds; i++) {
      ctx.mark(i, null);
      const q = gen(ctx.rng, ctx.cfg, ctx.game);
      // make sure the right answer is among the choices (after trimming)
      if (!q.choices.some((c) => c.c)) continue;
      const ok = await askChoices(ctx, { prompt: q.prompt, sayText: q.say, visual: q.visual, choices: q.choices, readChoices: false });
      if (ok) correct++;
      ctx.mark(i, ok);
    }
    return { correct, total: rounds };
  },
};
