// Ollie the owl as a living character: a vector owl with moving parts (eyelids, eyes that follow
// the child's finger, a beak that opens to talk and eat, flapping wings, ear tufts, happy and grumpy
// faces, naps). All motion uses GSAP (window.gsap).
const gsap = window.gsap;
const NS = 'http://www.w3.org/2000/svg';

const BODY = '#9B6240', DARK = '#6E4127', BELLY = '#F5D9AE', FACE = '#F7E6C8', BEAK = '#F59E0B', BEAK2 = '#D97706';

const SVG = `
<svg viewBox="0 0 200 224" xmlns="${NS}" class="ollie-svg">
  <ellipse class="o-shadow" cx="100" cy="214" rx="54" ry="7" fill="rgba(30,34,73,.16)"/>
  <g class="o-all">
    <g class="o-feet" fill="${BEAK}">
      <ellipse cx="80" cy="204" rx="14" ry="7"/><ellipse cx="120" cy="204" rx="14" ry="7"/>
      <path d="M70 205 v6 M80 206 v6 M90 205 v6 M110 205 v6 M120 206 v6 M130 205 v6" stroke="${BEAK2}" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g class="o-wingL"><path d="M58 98 C26 104 18 152 38 182 C54 172 66 138 58 98 Z" fill="${DARK}"/>
      <path d="M44 128 q6 6 4 16 M38 146 q6 6 4 16" stroke="#5A331E" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <g class="o-wingR"><path d="M142 98 C174 104 182 152 162 182 C146 172 134 138 142 98 Z" fill="${DARK}"/>
      <path d="M156 128 q-6 6 -4 16 M162 146 q-6 6 -4 16" stroke="#5A331E" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <g class="o-body">
      <ellipse cx="100" cy="130" rx="66" ry="80" fill="${BODY}"/>
      <ellipse cx="100" cy="160" rx="41" ry="44" fill="${BELLY}"/>
      <g stroke="#DDB27C" stroke-width="3" fill="none" stroke-linecap="round">
        <path d="M84 146 q6 6 12 0"/><path d="M104 146 q6 6 12 0"/><path d="M74 164 q6 6 12 0"/>
        <path d="M94 164 q6 6 12 0"/><path d="M114 164 q6 6 12 0"/><path d="M84 182 q6 6 12 0"/><path d="M104 182 q6 6 12 0"/>
      </g>
    </g>
    <g class="o-head">
      <g class="o-tufts" fill="${DARK}">
        <path class="o-tuftL" d="M50 74 L40 26 L82 58 Z"/><path class="o-tuftR" d="M150 74 L160 26 L118 58 Z"/>
      </g>
      <ellipse cx="100" cy="88" rx="62" ry="46" fill="${BODY}"/>
      <circle cx="72" cy="98" r="30" fill="${FACE}"/><circle cx="128" cy="98" r="30" fill="${FACE}"/>
      <g class="o-eyes">
        <g class="o-eyeL"><circle cx="72" cy="98" r="22" fill="#fff"/>
          <g class="o-pupilL"><circle cx="72" cy="98" r="15" fill="#FFB020"/><circle cx="72" cy="98" r="9" fill="#24150B"/><circle cx="67" cy="93" r="4" fill="#fff"/><circle cx="76" cy="102" r="1.8" fill="#fff"/></g>
          <circle class="o-lidL" cx="72" cy="98" r="23" fill="${BODY}"/></g>
        <g class="o-eyeR"><circle cx="128" cy="98" r="22" fill="#fff"/>
          <g class="o-pupilR"><circle cx="128" cy="98" r="15" fill="#FFB020"/><circle cx="128" cy="98" r="9" fill="#24150B"/><circle cx="123" cy="93" r="4" fill="#fff"/><circle cx="132" cy="102" r="1.8" fill="#fff"/></g>
          <circle class="o-lidR" cx="128" cy="98" r="23" fill="${BODY}"/></g>
      </g>
      <g class="o-happy" stroke="#24150B" stroke-width="6" fill="none" stroke-linecap="round" opacity="0">
        <path d="M54 102 Q72 80 90 102"/><path d="M110 102 Q128 80 146 102"/></g>
      <g class="o-sleepy" stroke="#24150B" stroke-width="5" fill="none" stroke-linecap="round" opacity="0">
        <path d="M56 98 Q72 108 88 98"/><path d="M112 98 Q128 108 144 98"/></g>
      <g class="o-brows" stroke="#4A2A17" stroke-width="6" stroke-linecap="round" opacity="0">
        <path class="o-browL" d="M52 68 L88 78"/><path class="o-browR" d="M148 68 L112 78"/></g>
      <ellipse class="o-cheekL" cx="54" cy="122" rx="9" ry="5" fill="#FF8FAB" opacity=".55"/>
      <ellipse class="o-cheekR" cx="146" cy="122" rx="9" ry="5" fill="#FF8FAB" opacity=".55"/>
      <g class="o-beak">
        <ellipse class="o-mouth" cx="100" cy="122" rx="11" ry="9" fill="#7A2323"/>
        <path class="o-jaw" d="M91 118 Q100 122 109 118 L100 133 Z" fill="${BEAK2}"/>
        <path class="o-bill" d="M87 108 Q100 100 113 108 L100 127 Z" fill="${BEAK}"/>
        <path d="M93 107 Q100 104 106 107" stroke="#FFD27A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      </g>
    </g>
    <g class="o-zzz" fill="#6B7BB5" font-family="Fredoka, sans-serif" font-weight="700" opacity="0">
      <text x="150" y="40" font-size="22">Z</text><text x="166" y="22" font-size="16">z</text><text x="178" y="8" font-size="12">z</text></g>
  </g>
</svg>`;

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
  el.innerHTML = SVG;
  const q = (c) => el.querySelector('.' + c);
  const parts = {
    all: q('o-all'), head: q('o-head'), wingL: q('o-wingL'), wingR: q('o-wingR'), tufts: q('o-tufts'),
    tuftL: q('o-tuftL'), tuftR: q('o-tuftR'), eyes: q('o-eyes'), pupils: [q('o-pupilL'), q('o-pupilR')],
    lids: [q('o-lidL'), q('o-lidR')], happy: q('o-happy'), sleepy: q('o-sleepy'), brows: q('o-brows'),
    mouth: q('o-mouth'), jaw: q('o-jaw'), zzz: q('o-zzz'), cheeks: [q('o-cheekL'), q('o-cheekR')], shadow: q('o-shadow'),
  };
  const o = { el, parts, mood: 'neutral', asleep: false, locked: false, timers: [], tweens: [] };

  if (gsap) {
    gsap.set(parts.lids, { scaleY: 0, transformOrigin: '50% 0%' });
    gsap.set(parts.mouth, { scaleY: 0, transformOrigin: '50% 0%' });
    gsap.set(parts.wingL, { transformOrigin: '58px 104px', svgOrigin: '58 104' });
    gsap.set(parts.wingR, { svgOrigin: '142 104' });
    gsap.set(parts.head, { svgOrigin: '100 120' });
    gsap.set(parts.all, { svgOrigin: '100 210' });
    gsap.set(parts.tuftL, { svgOrigin: '62 66' });
    gsap.set(parts.tuftR, { svgOrigin: '138 66' });
    // breathing and a lazy sway
    o.tweens.push(gsap.to(parts.all, { scaleY: 1.025, scaleX: 0.99, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
    o.tweens.push(gsap.to(parts.head, { rotation: 3, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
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
      else if (r < 0.6) gsap.fromTo([parts.tuftL, parts.tuftR], { rotation: 0 }, { rotation: (i) => (i ? 10 : -10), duration: 0.12, yoyo: true, repeat: 3 });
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
    const k = Math.min(1, d / 260) * 6;
    gsap.to(parts.pupils, { x: (dx / d) * k, y: (dy / d) * k, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  };
  o.lookCenter = () => gsap && gsap.to(parts.pupils, { x: 0, y: 0, duration: 0.3 });
  o.glance = () => {
    if (!gsap) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    // owls turn their whole head
    gsap.timeline().to(parts.head, { rotation: 18 * side, duration: 0.35, ease: 'power2.out' })
      .to(parts.pupils, { x: 5 * side, duration: 0.2 }, 0).to({}, { duration: 0.6 })
      .to(parts.head, { rotation: 0, duration: 0.45, ease: 'back.out(2)' }).to(parts.pupils, { x: 0, duration: 0.2 }, '<');
  };

  /** Faces: neutral, happy (^^ eyes, rosy cheeks), grumpy (brows down), surprised, sleepy. */
  o.setMood = (mood) => {
    o.mood = mood;
    if (!gsap) return;
    const show = (part, on) => gsap.to(part, { opacity: on ? 1 : 0, duration: 0.15 });
    show(parts.eyes, mood !== 'happy' && mood !== 'sleepy');
    show(parts.happy, mood === 'happy');
    show(parts.sleepy, mood === 'sleepy');
    show(parts.brows, mood === 'grumpy');
    gsap.to(parts.cheeks, { opacity: mood === 'happy' ? 0.95 : 0.55, scale: mood === 'happy' ? 1.25 : 1, transformOrigin: '50% 50%', duration: 0.2 });
    gsap.to(parts.eyes, { scale: mood === 'surprised' ? 1.12 : 1, svgOrigin: '100 98', duration: 0.2 });
  };

  /** Opens the beak (0 = closed, 1 = wide). */
  o.openBeak = (v = 1, duration = 0.12) => {
    if (!gsap) return;
    gsap.to(parts.mouth, { scaleY: v, duration });
    gsap.to(parts.jaw, { y: v * 9, duration });
  };
  /** Beak moves like talking for a while. */
  o.talk = (seconds = 1.2) => {
    if (!gsap) return;
    const n = Math.max(2, Math.round(seconds * 6));
    const tl = gsap.timeline();
    for (let i = 0; i < n; i++) tl.to(parts.mouth, { scaleY: 0.35 + Math.random() * 0.6, duration: 0.07 }).to(parts.jaw, { y: 3 + Math.random() * 6, duration: 0.07 }, '<')
      .to(parts.mouth, { scaleY: 0.05, duration: 0.07 }).to(parts.jaw, { y: 0, duration: 0.07 }, '<');
    tl.to(parts.mouth, { scaleY: 0, duration: 0.05 });
  };
  o.chomp = (times = 3) => {
    if (!gsap) return;
    const tl = gsap.timeline();
    for (let i = 0; i < times; i++) tl.to(parts.jaw, { y: 8, duration: 0.07 }).to(parts.mouth, { scaleY: 0.7, duration: 0.07 }, '<')
      .to(parts.jaw, { y: 0, duration: 0.07 }).to(parts.mouth, { scaleY: 0, duration: 0.07 }, '<')
      .to(parts.all, { scaleX: 1.04, scaleY: 0.97, duration: 0.07, yoyo: true, repeat: 1 }, '<');
    return tl;
  };
  o.flap = (times = 3, power = 1) => {
    if (!gsap) return;
    gsap.timeline().to(parts.wingL, { rotation: 38 * power, duration: 0.09, yoyo: true, repeat: times * 2 - 1, ease: 'sine.inOut' })
      .to(parts.wingR, { rotation: -38 * power, duration: 0.09, yoyo: true, repeat: times * 2 - 1, ease: 'sine.inOut' }, 0);
  };
  o.hop = (power = 1) => {
    if (!gsap) return;
    o.flap(2, power);
    gsap.timeline()
      .to(parts.all, { scaleY: 0.85, scaleX: 1.1, duration: 0.1 })
      .to(parts.all, { y: -46 * power, scaleY: 1.08, scaleX: 0.94, duration: 0.24, ease: 'power2.out' })
      .to(parts.all, { y: 0, scaleY: 1, scaleX: 1, duration: 0.45, ease: 'bounce.out' });
    gsap.timeline().to(parts.shadow, { scale: 0.6, opacity: 0.5, svgOrigin: '100 214', duration: 0.3 }).to(parts.shadow, { scale: 1, opacity: 1, duration: 0.4 });
  };
  o.dance = () => {
    if (!gsap) return;
    o.flap(4, 1.1);
    gsap.timeline().to(parts.all, { rotation: -10, duration: 0.15 }).to(parts.all, { rotation: 10, duration: 0.3, yoyo: true, repeat: 3 })
      .to(parts.all, { rotation: 0, duration: 0.2 });
    gsap.timeline().to(parts.head, { rotation: 14, duration: 0.15 }).to(parts.head, { rotation: -14, duration: 0.3, yoyo: true, repeat: 3 }).to(parts.head, { rotation: 0, duration: 0.2 });
  };
  o.spin = () => gsap && gsap.fromTo(parts.all, { rotation: 0 }, { rotation: 360, duration: 0.7, ease: 'back.inOut(1.4)', svgOrigin: '100 130', onComplete: () => gsap.set(parts.all, { rotation: 0, svgOrigin: '100 210' }) });
  o.shakeHead = () => gsap && gsap.timeline().to(parts.head, { rotation: -16, duration: 0.1 }).to(parts.head, { rotation: 16, duration: 0.12, yoyo: true, repeat: 3 }).to(parts.head, { rotation: 0, duration: 0.2, ease: 'back.out(2)' });
  o.tilt = () => gsap && gsap.timeline().to(parts.head, { rotation: -22, duration: 0.25, ease: 'back.out(2)' }).to(parts.head, { rotation: 0, duration: 0.5, delay: 0.6, ease: 'elastic.out(1, 0.4)' });
  o.puff = () => gsap && gsap.timeline().to(parts.all, { scaleX: 1.12, scaleY: 1.06, duration: 0.15 }).to(parts.all, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
  o.sleep = () => {
    if (o.asleep || !gsap) return;
    o.asleep = true;
    o.setMood('sleepy');
    o.lookCenter();
    gsap.to(parts.head, { rotation: 8, duration: 0.8 });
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
