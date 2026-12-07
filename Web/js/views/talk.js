// "Talk to Ollie": the child taps the big microphone and talks; the iPad turns speech into text on
// the device (App/ListenService.swift — nothing is sent anywhere), Ollie's scripted brain
// (ollieChat.js) picks an answer, and Ollie says it with his own voice and a little performance.
// Picture buttons let children who are too shy (or too little) to talk join in too.
import { h } from '../util.js';
import { go } from '../nav.js';
import { screen } from '../ui.js';
import { call, on, isNative } from '../bridge.js';
import { createOllie } from '../ollie.js';
import { owl, ollieSpeak } from '../ollieVoice.js';
import { reply, HINTS } from '../ollieChat.js';
import { activeProfile, settings } from '../store.js';
import { stopSpeaking } from '../speech.js';
import { sfx } from '../sfx.js';

// Events from the app's listener go to whichever Talk screen is open.
let handlers = null;
if (isNative) {
  on('listenLevel', (d) => handlers && handlers.level(d));
  on('listenPartial', (d) => handlers && handlers.partial(d));
  on('listenResult', (d) => handlers && handlers.result(d));
}

const PROBLEMS = {
  'speech-permission': 'I can\'t hear you yet! Ask a grown-up to let me listen.',
  'mic-permission': 'I can\'t hear you yet! Ask a grown-up to let me listen.',
  'not-offline': 'My ears need a little update. Ask a grown-up to help.',
  'not-available': 'My ears are sleepy right now. Try again soon!',
  'no-mic': 'Hmm, I can\'t find the microphone! Try again in a moment.',
};
const GROWN_UP = {
  'speech-permission': 'Grown-ups: open Settings → Kids Learn and turn on Microphone and Speech Recognition.',
  'mic-permission': 'Grown-ups: open Settings → Kids Learn and turn on Microphone and Speech Recognition.',
  'not-offline': 'Grown-ups: Ollie only listens offline. Open Settings → General → Keyboard, turn on Dictation and add English, then try again on Wi-Fi so the iPad can download it.',
  'not-available': 'Grown-ups: speech recognition is busy or unavailable. Try again in a moment.',
  'no-mic': 'Grown-ups: the microphone is not available right now (another app may be using it, or a headset is unplugged). Try again.',
};

const CHIPS = [
  ['👋', 'Say hello', 'hello Ollie'],
  ['😂', 'A joke', 'tell me a joke'],
  ['🦉', 'Owl fact', 'tell me a fact'],
  ['💃', 'Dance!', 'dance'],
  ['🐮', 'Cow sound', 'what does a cow say'],
  ['🔢', 'Count', 'count to ten'],
  ['😴', 'Sleep', 'good night'],
];

export function viewTalk() {
  const p = activeProfile();
  const name = p ? p.name : '';
  const ollie = createOllie({ size: 260 });
  const owlBubble = h('div', { class: 'talk-bubble owl' }, `Hoo-hoo! Hello, ${name || 'friend'}! Tap the microphone and talk to me!`);
  const kidBubble = h('div', { class: 'talk-bubble kid hidden' });
  const ring = h('span', { class: 'mic-ring' });
  const micLabel = h('span', { class: 'mic-label' }, 'Tap and talk');
  const mic = h('button', { class: 'talk-mic', 'aria-label': 'Talk to Ollie' }, ring, h('span', { class: 'mic-emoji' }, '🎤'), micLabel);
  const note = h('p', { class: 'small talk-note hidden' });
  const chips = h('div', { class: 'talk-chips' }, CHIPS.map(([e, label, text]) =>
    h('button', { class: 'talk-chip', onclick: () => { sfx.tap(); heard(text, true); } }, h('span', null, e), label)));

  let state = 'idle';   // idle | listening | answering
  let memory = {};
  let uid = null;
  let ready = false;
  let alive = true;

  const setState = (s) => {
    state = s;
    mic.className = 'talk-mic ' + s;
    micLabel.textContent = s === 'listening' ? 'Listening… tap when done' : s === 'answering' ? 'Ollie is talking' : 'Tap and talk';
  };

  const showKid = (text) => {
    kidBubble.textContent = text ? `“${text}”` : '…';
    kidBubble.classList.remove('hidden');
  };

  const perform = (act) => {
    const o = ollie;
    if (o.asleep && act !== 'sleep') o.wake();
    try {
      ({
        dance: () => o.dance(), flap: () => o.flap(4, 1), hop: () => o.hop(1), spin: () => o.spin(),
        tilt: () => o.tilt(), sleep: () => { o.sleep(); owl.yawn(); }, wake: () => o.wake(),
        chomp: () => { o.chomp(4); owl.yum(); }, giggle: () => { o.hop(0.6); owl.giggle(); },
        hug: () => { o.flap(2, 0.5); o.puff(); }, fly: () => { o.flap(7, 1.2); o.hop(1.5); owl.flap(6); },
      }[act] || (() => {}))();
    } catch {}
  };

  // Ollie answers what the child said (or what a picture button stands for).
  async function heard(text, fromChip = false) {
    if (!alive) return;
    if (state === 'listening') stopListening(false);
    setState('answering');
    if (fromChip) showKid(text);
    const r = reply(text, { name, memory });
    memory = { expect: r.expect };
    if (r.act !== 'sleep' && ollie.asleep) ollie.wake();
    ollie.setMood(r.mood || 'happy');
    owlBubble.textContent = r.say;
    if (window.gsap) window.gsap.fromTo(owlBubble, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' });
    perform(r.act);
    if (r.act !== 'sleep') ollie.talk(Math.min(6, 0.6 + r.say.length * 0.06));
    await ollieSpeak(r.say);
    if (!alive) return;
    ollie.openBeak(0);
    if (r.act !== 'sleep') setTimeout(() => alive && ollie.setMood('neutral'), 1200);
    setState('idle');
  }

  function stopListening(report) {
    call('listenStop', { report }).catch(() => {});
    if (!report) { uid = null; setState('idle'); ollie.setMood('neutral'); }
  }

  async function startListening() {
    stopSpeaking();
    if (!isNative) {
      note.textContent = 'The microphone works in the iPad app. Here, tap a picture button to talk to Ollie.';
      note.classList.remove('hidden');
      return;
    }
    if (!ready) {
      try {
        await call('listenPrepare', { locale: settings().accent === 'en-US' ? 'en-US' : 'en-GB' });
        ready = true;
      } catch (e) {
        const why = String(e && e.message || e);
        const line = PROBLEMS[why] || PROBLEMS['not-available'];
        owlBubble.textContent = line;
        note.textContent = GROWN_UP[why] || GROWN_UP['not-available'];
        note.classList.remove('hidden');
        ollie.setMood('surprised'); ollie.tilt();
        ollieSpeak(line);
        return;
      }
    }
    uid = 'l' + Math.random().toString(36).slice(2);
    try {
      await call('listenStart', { uid, hints: HINTS });
    } catch (e) {
      uid = null;
      const why = String(e && e.message || e);
      const line = PROBLEMS[why] || PROBLEMS['not-available'];
      owlBubble.textContent = line;
      note.textContent = GROWN_UP[why] || GROWN_UP['not-available'];
      note.classList.remove('hidden');
      ollieSpeak(line);
      return;
    }
    setState('listening');
    showKid('');
    sfx.select();
    ollie.wake && ollie.asleep && ollie.wake();
    ollie.setMood('surprised');
    ollie.tilt();
    owlBubble.textContent = 'I\'m listening…';
  }

  handlers = {
    level: ({ id, level }) => {
      if (id !== uid || state !== 'listening') return;
      ring.style.transform = `scale(${1 + level * 0.6})`;
      ring.style.opacity = String(0.35 + level * 0.6);
      if (level > 0.55 && Math.random() < 0.15) ollie.glance();
    },
    partial: ({ id, text }) => { if (id === uid && state === 'listening') showKid(text); },
    result: ({ id, text }) => {
      if (id !== uid) return;
      uid = null;
      ring.style.transform = ''; ring.style.opacity = '';
      if (text) showKid(text);
      heard(text || '');
    },
  };

  mic.addEventListener('click', () => {
    sfx.tap();
    if (state === 'listening') stopListening(true);
    else if (state === 'idle') startListening();
  });
  ollie.el.addEventListener('click', () => { if (state === 'idle') { ollie.hop(0.7); owl.giggle(); } });

  const el = screen({
    title: '🎤 Talk to Ollie',
    back: () => go('#/home'),
    body: h('div', { class: 'wrap talk-wrap' },
      h('div', { class: 'talk-stage' }, owlBubble, h('div', { class: 'talk-owl' }, ollie.el), kidBubble),
      mic, note,
      h('p', { class: 'talk-tip' }, 'Or tap a picture:'), chips,
      h('p', { class: 'small talk-privacy' }, '🔒 Ollie listens only while the microphone button is red. What your child says is understood on this iPad and never sent or saved.')),
  });
  setTimeout(() => { if (alive) { owl.hoot(); ollie.flap(4, 1); ollie.hop(0.6); ollieSpeak(owlBubble.textContent); ollie.talk(2.5); } }, 500);

  // Leaving the screen: stop the microphone and Ollie.
  const stopAll = () => {
    if (!alive) return;
    alive = false;
    if (uid) call('listenStop', { report: false }).catch(() => {});
    handlers = null;
    stopSpeaking();
    ollie.destroy();
    window.removeEventListener('hashchange', stopAll);
  };
  window.addEventListener('hashchange', stopAll);
  return el;
}
