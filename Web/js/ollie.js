// Ollie the owl as a living character: a fluffy 3D owl (picture layers in Web/img/ollie) with moving
// parts — eyelids, eyes that follow the child's finger, a beak that opens to talk and eat, flapping
// wings, a turning head, happy / grumpy / sleepy faces and naps. All motion uses GSAP (window.gsap).
const gsap = window.gsap;
const NS = 'http://www.w3.org/2000/svg';
const IMG = new URL('../img/ollie/', import.meta.url).href;
const EYES = [[108, 145], [215, 145]];   // eye centres in picture pixels (323 × 360)
const LASH = '#5B3420';
let uid = 0;

const img = (name) => `<image href="${IMG}${name}.webp" x="0" y="0" width="323" height="360"/>`;
function eyeParts(id, [cx, cy], i) {
  const inner = i ? -1 : 1; // which side faces the beak
  const lidCurve = `M${cx - 30} ${cy} Q${cx} ${cy + 34} ${cx + 30} ${cy}`;
  const browTop = cy - 30, browIn = cy - 4, browOut = cy - 22;
  const browEdge = inner > 0 ? `M${cx - 30} ${browOut} L${cx + 30} ${browIn}` : `M${cx - 30} ${browIn} L${cx + 30} ${browOut}`;
  const fur = img('lids'); // the face fluff with no eye, so closed eyelids look furry
  const line = (d) => `<path d="${d}" fill="none" stroke="${LASH}" stroke-width="3.5" stroke-linecap="round"/>`;
  return `
    <clipPath id="${id}i${i}"><circle cx="${cx}" cy="${cy}" r="21"/></clipPath>
    <clipPath id="${id}s${i}"><circle cx="${cx}" cy="${cy}" r="30.5"/></clipPath>
    <clipPath id="${id}l${i}"><path d="M${cx - 31} ${cy - 31} H${cx + 31} V${cy} Q${cx} ${cy + 34} ${cx - 31} ${cy} Z"/></clipPath>
    <clipPath id="${id}b${i}"><path d="M${cx - 31} ${browTop - 2} H${cx + 31} V${inner > 0 ? browIn : browOut} L${cx - 31} ${inner > 0 ? browOut : browIn} Z"/></clipPath>
    <g class="o-eye${i}">
      <g clip-path="url(#${id}i${i})"><g class="o-pupil${i}">${img(i ? 'eyeR' : 'eyeL')}</g></g>
      <g clip-path="url(#${id}s${i})">
        <g class="o-lid${i}"><g clip-path="url(#${id}l${i})">${fur}</g>${line(lidCurve)}</g>
        <g class="o-sleepy${i}" opacity="0">${fur}${line(`M${cx - 17} ${cy - 3} Q${cx} ${cy + 13} ${cx + 17} ${cy - 3}`)}</g>
        <g class="o-happy${i}" opacity="0">${fur}${line(`M${cx - 17} ${cy + 7} Q${cx} ${cy - 15} ${cx + 17} ${cy + 7}`)}</g>
        <g class="o-brow${i}" opacity="0"><g clip-path="url(#${id}b${i})">${fur}</g>${line(browEdge)}</g>
      </g>
    </g>`;
}
function svg() {
  const id = 'ollie' + (++uid);
  return `
<svg viewBox="-12 -34 347 404" xmlns="${NS}" class="ollie-svg">
  <defs><filter id="${id}b"><feGaussianBlur stdDeviation="4"/></filter></defs>
  <ellipse class="o-shadow" cx="161" cy="354" rx="112" ry="10" fill="rgba(30,34,73,.18)"/>
  <g class="o-all">
    ${img('body')}
    <g class="o-head">
      ${img('head')}
      ${EYES.map((e, i) => eyeParts(id, e, i)).join('')}
      <ellipse class="o-cheekL" cx="80" cy="184" rx="17" ry="9" fill="#FF8FA3" opacity="0" filter="url(#${id}b)"/>
      <ellipse class="o-cheekR" cx="243" cy="184" rx="17" ry="9" fill="#FF8FA3" opacity="0" filter="url(#${id}b)"/>
      <ellipse class="o-mouth" cx="162" cy="193" rx="11" ry="12" fill="#5B2417"/>
      <path class="o-jaw" d="M155 181 L169 181 L162 192 Z" fill="#F2A33A" stroke="#C77417" stroke-width="1"/>
      ${img('beak')}
    </g>
    <g class="o-wingL">${img('wingL')}</g>
    <g class="o-wingR">${img('wingR')}</g>
  </g>
  <g class="o-zzz" opacity="0" font-family="Fredoka, sans-serif" font-weight="700" fill="#6C7BD9">
    <text x="262" y="12" font-size="34">z</text><text x="290" y="-10" font-size="26">z</text>
  </g>
</svg>`;
}

const live = new Set();

// Every Ollie on screen watches the child's finger.
let lastMove = 0;
window.addEventListener('pointermove', (e) => {
  const now = performance.now();
  if (now - lastMove < 50) return;
  lastMove = now;
  live.forEach((o) => { if (!o.el.isConnected) return; if (!o.locked) o.lookAt(e.clientX, e.clientY); });
}, { passive: true });
window.addEventListener('pointerdown', (e) => live.forEach((o) => { if (o.asleep) o.wake(); else if (!o.locked) o.lookAt(e.clientX, e.clientY); }), { passive: true, capture: true });

/** Creates an Ollie. size = pixel width. */
export function createOllie({ size = 120, className = '' } = {}) {
  const el = document.createElement('div');
  el.className = 'ollie ' + className;
  el.style.width = size + 'px';
  el.innerHTML = svg();
  const q = (c) => el.querySelector('.' + c);
  const parts = {
    all: q('o-all'), head: q('o-head'), wingL: q('o-wingL'), wingR: q('o-wingR'),
    eyes: [q('o-eye0'), q('o-eye1')], pupils: [q('o-pupil0'), q('o-pupil1')],
    lids: [q('o-lid0'), q('o-lid1')], happy: [q('o-happy0'), q('o-happy1')], sleepy: [q('o-sleepy0'), q('o-sleepy1')],
    brows: [q('o-brow0'), q('o-brow1')],
    mouth: q('o-mouth'), jaw: q('o-jaw'), zzz: q('o-zzz'), cheeks: [q('o-cheekL'), q('o-cheekR')], shadow: q('o-shadow'),
  };
  const o = { el, parts, mood: 'neutral', asleep: false, locked: false, timers: [], tweens: [] };

  if (gsap) {
    gsap.set(parts.lids, { scaleY: 0, transformOrigin: '50% 0%' });
    gsap.set(parts.mouth, { scaleY: 0, transformOrigin: '50% 0%' });
    gsap.set(parts.wingL, { svgOrigin: '64 198' });
    gsap.set(parts.wingR, { svgOrigin: '259 198' });
    gsap.set(parts.head, { svgOrigin: '161 215' });
    gsap.set(parts.all, { svgOrigin: '161 352' });
    gsap.set(parts.eyes[0], { svgOrigin: '108 145' });
    gsap.set(parts.eyes[1], { svgOrigin: '215 145' });
    // breathing and a lazy sway
    o.tweens.push(gsap.to(parts.all, { scaleY: 1.025, scaleX: 0.99, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
    o.tweens.push(gsap.to(parts.head, { rotation: 2, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  }

  const later = (fn, ms) => { const t = setTimeout(fn, ms); o.timers.push(t); return t; };
  // natural blinking, sometimes a double blink
  const blinkLoop = () => { if (!o.asleep && o.mood !== 'happy') o.blink(Math.random() < 0.2); later(blinkLoop, 2200 + Math.random() * 3200); };
  later(blinkLoop, 1200);
  // now and then: look around, wiggle tufts, ruffle wings
  const fidgetLoop = () => {
    if (!o.asleep && !o.locked && gsap) {
      const r = Math.random();
      if (r < 0.35) o.glance();
      else if (r < 0.6) o.tilt();
      else if (r < 0.75) o.flap(1, 0.5);
    }
    later(fidgetLoop, 3500 + Math.random() * 4000);
  };
  later(fidgetLoop, 3000);

  o.blink = (double = false) => {
    if (!gsap) return;
    const tl = gsap.timeline();
    tl.to(parts.lids, { scaleY: 1, duration: 0.07 }).to(parts.lids, { scaleY: 0, duration: 0.09 });
    if (double) tl.to(parts.lids, { scaleY: 1, duration: 0.07 }).to(parts.lids, { scaleY: 0, duration: 0.09 });
  };

  /** Eyes follow a screen point (clientX/Y). */
  o.lookAt = (x, y) => {
    if (!gsap || o.asleep) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.44;
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 260) * 3.5;
    gsap.to(parts.pupils, { x: (dx / d) * k, y: (dy / d) * k, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  };
  o.lookCenter = () => gsap && gsap.to(parts.pupils, { x: 0, y: 0, duration: 0.3 });
  o.glance = () => {
    if (!gsap) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    // owls turn their whole head
    gsap.timeline().to(parts.head, { rotation: 10 * side, duration: 0.35, ease: 'power2.out' })
      .to(parts.pupils, { x: 3.5 * side, duration: 0.2 }, 0).to({}, { duration: 0.6 })
      .to(parts.head, { rotation: 0, duration: 0.45, ease: 'back.out(2)' }).to(parts.pupils, { x: 0, duration: 0.2 }, '<');
  };

  /** Faces: neutral, happy (^^ eyes, rosy cheeks), grumpy (brows down), surprised, sleepy. */
  o.setMood = (mood) => {
    o.mood = mood;
    if (!gsap) return;
    const show = (part, on) => gsap.to(part, { opacity: on ? 1 : 0, duration: 0.15 });
    show(parts.happy, mood === 'happy');
    show(parts.sleepy, mood === 'sleepy');
    show(parts.brows, mood === 'grumpy');
    gsap.to(parts.cheeks, { opacity: mood === 'happy' ? 0.75 : 0, duration: 0.2 });
    gsap.to(parts.eyes, { scale: mood === 'surprised' ? 1.12 : 1, duration: 0.2 });
  };

  /** Opens the beak (0 = closed, 1 = wide). */
  o.openBeak = (v = 1, duration = 0.12) => {
    if (!gsap) return;
    gsap.to(parts.mouth, { scaleY: v, duration });
    gsap.to(parts.jaw, { y: v * 12, duration });
  };
  /** Beak moves like talking for a while. */
  o.talk = (seconds = 1.2) => {
    if (!gsap) return;
    const n = Math.max(2, Math.round(seconds * 6));
    const tl = gsap.timeline();
    for (let i = 0; i < n; i++) tl.to(parts.mouth, { scaleY: 0.35 + Math.random() * 0.6, duration: 0.07 }).to(parts.jaw, { y: 4 + Math.random() * 8, duration: 0.07 }, '<')
      .to(parts.mouth, { scaleY: 0.05, duration: 0.07 }).to(parts.jaw, { y: 0, duration: 0.07 }, '<');
    tl.to(parts.mouth, { scaleY: 0, duration: 0.05 });
  };
  o.chomp = (times = 3) => {
    if (!gsap) return;
    const tl = gsap.timeline();
    for (let i = 0; i < times; i++) tl.to(parts.jaw, { y: 11, duration: 0.07 }).to(parts.mouth, { scaleY: 0.7, duration: 0.07 }, '<')
      .to(parts.jaw, { y: 0, duration: 0.07 }).to(parts.mouth, { scaleY: 0, duration: 0.07 }, '<')
      .to(parts.all, { scaleX: 1.04, scaleY: 0.97, duration: 0.07, yoyo: true, repeat: 1 }, '<');
    return tl;
  };
  o.flap = (times = 3, power = 1) => {
    if (!gsap) return;
    gsap.timeline().to(parts.wingL, { rotation: 34 * power, duration: 0.09, yoyo: true, repeat: times * 2 - 1, ease: 'sine.inOut' })
      .to(parts.wingR, { rotation: -34 * power, duration: 0.09, yoyo: true, repeat: times * 2 - 1, ease: 'sine.inOut' }, 0);
  };
  o.hop = (power = 1) => {
    if (!gsap) return;
    o.flap(2, power);
    gsap.timeline()
      .to(parts.all, { scaleY: 0.85, scaleX: 1.1, duration: 0.1 })
      .to(parts.all, { y: -72 * power, scaleY: 1.08, scaleX: 0.94, duration: 0.24, ease: 'power2.out' })
      .to(parts.all, { y: 0, scaleY: 1, scaleX: 1, duration: 0.45, ease: 'bounce.out' });
    gsap.timeline().to(parts.shadow, { scale: 0.6, opacity: 0.5, svgOrigin: '161 354', duration: 0.3 }).to(parts.shadow, { scale: 1, opacity: 1, duration: 0.4 });
  };
  o.dance = () => {
    if (!gsap) return;
    o.flap(4, 1.1);
    gsap.timeline().to(parts.all, { rotation: -10, duration: 0.15 }).to(parts.all, { rotation: 10, duration: 0.3, yoyo: true, repeat: 3 })
      .to(parts.all, { rotation: 0, duration: 0.2 });
    gsap.timeline().to(parts.head, { rotation: 9, duration: 0.15 }).to(parts.head, { rotation: -9, duration: 0.3, yoyo: true, repeat: 3 }).to(parts.head, { rotation: 0, duration: 0.2 });
  };
  o.spin = () => gsap && gsap.fromTo(parts.all, { rotation: 0 }, { rotation: 360, duration: 0.7, ease: 'back.inOut(1.4)', svgOrigin: '161 200', onComplete: () => gsap.set(parts.all, { rotation: 0, svgOrigin: '161 352' }) });
  o.shakeHead = () => gsap && gsap.timeline().to(parts.head, { rotation: -11, duration: 0.1 }).to(parts.head, { rotation: 11, duration: 0.12, yoyo: true, repeat: 3 }).to(parts.head, { rotation: 0, duration: 0.2, ease: 'back.out(2)' });
  o.tilt = () => gsap && gsap.timeline().to(parts.head, { rotation: -14, duration: 0.25, ease: 'back.out(2)' }).to(parts.head, { rotation: 0, duration: 0.5, delay: 0.6, ease: 'elastic.out(1, 0.4)' });
  o.puff = () => gsap && gsap.timeline().to(parts.all, { scaleX: 1.12, scaleY: 1.06, duration: 0.15 }).to(parts.all, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
  o.sleep = () => {
    if (o.asleep || !gsap) return;
    o.asleep = true;
    o.setMood('sleepy');
    o.lookCenter();
    gsap.to(parts.head, { rotation: 6, duration: 0.8 });
    o.zzz = gsap.timeline({ repeat: -1 }).fromTo(parts.zzz, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.8 }).to(parts.zzz, { opacity: 0, y: -8, duration: 0.8, delay: 0.6 });
  };
  o.wake = () => {
    if (!o.asleep) return;
    o.asleep = false;
    if (o.zzz) { o.zzz.kill(); gsap.set(parts.zzz, { opacity: 0 }); }
    o.setMood('surprised');
    gsap && gsap.to(parts.head, { rotation: 0, duration: 0.3 });
    o.hop(0.4);
    later(() => o.setMood('neutral'), 700);
    o.onWake && o.onWake();
  };
  o.destroy = () => {
    live.delete(o);
    o.timers.forEach(clearTimeout);
    o.tweens.forEach((t) => t.kill());
    if (o.zzz) o.zzz.kill();
    if (gsap) gsap.killTweensOf(Object.values(parts).flat());
  };
  live.add(o);
  return o;
}
