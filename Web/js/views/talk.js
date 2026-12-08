// "Talk to Ollie": the child taps the big microphone (or a picture button) and talks with Ollie.
// Speech becomes text on the iPad itself (App/ListenService.swift); Ollie's offline brain
// (ollieChat.js) chats, plays talking games, answers from what he knows and from the lessons, and
// remembers each child's favourites. On iPads with Apple Intelligence, questions the brain doesn't
// know go to Apple's on-device model (App/SmartBrain.swift). Nothing is sent anywhere.
import { h } from '../util.js';
import { go } from '../nav.js';
import { screen } from '../ui.js';
import { call, on, isNative } from '../bridge.js';
import { createOllie } from '../ollie.js';
import { owl, ollieSpeak } from '../ollieVoice.js';
import { createBrain, HINTS } from '../ollieChat.js';
import { LINES, pickLine } from '../ollieLines.js';
import * as store from '../store.js';
import { speak, stopSpeaking } from '../speech.js';
import { sfx } from '../sfx.js';

// Events from the app's listener go to whichever Talk screen is open.
let handlers = null;
if (isNative) {
  on('listenLevel', (d) => handlers && handlers.level(d));
  on('listenPartial', (d) => handlers && handlers.partial(d));
  on('listenResult', (d) => handlers && handlers.result(d));
}

let talkData = null;
function loadTalkData() {
  if (!talkData) talkData = fetch('content/talk.json').then((r) => r.json()).catch(() => ({ dict: {}, quiz: [], words: {} }));
  return talkData;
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
  'no-mic': 'Grown-ups: the microphone is not available right now (another app may be using it). Try again.',
};

const GAME_CHIPS = [
  ['🧠', 'Quiz', 'quiz me'], ['➕', 'Maths', 'maths game'], ['🐾', 'Guess the animal', 'guess the animal'],
  ['🎵', 'Rhymes', 'rhyme game'], ['↔️', 'Opposites', 'opposites game'], ['🗣️', 'Say the word', 'say the word'],
  ['🙌', 'Ollie says', 'ollie says'], ['📖', 'Story', 'tell me a story'],
];
const CHAT_CHIPS = [
  ['👋', 'Hello', 'hello Ollie'], ['😂', 'Joke', 'tell me a joke'], ['🦉', 'Owl fact', 'tell me a fact'],
  ['💃', 'Dance', 'dance'], ['🐮', 'Cow sound', 'what does a cow say'], ['🔢', 'Count', 'count to ten'], ['😴', 'Sleep', 'good night'],
];
const stripEmoji = (s) => String(s).replace(/[^\p{L}\p{N}\s'?!.,-]/gu, '').trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const safeText = (s) => String(s || '').replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);

export function viewTalk() {
  const p = store.activeProfile();
  const name = p ? p.name : '';
  const age = p ? Number(p.age) || 6 : 6;
  const settings = store.settings();
  const ollie = createOllie({ size: 250 });

  const owlBubble = h('div', { class: 'talk-bubble owl' }, `Hoo-hoo! Hello, ${name || 'friend'}! Tap the microphone and talk to me!`);
  const kidBubble = h('div', { class: 'talk-bubble kid hidden' });
  const badge = h('div', { class: 'talk-badge hidden' });
  const starCount = h('span', { class: 'talk-stars' }, `⭐ ${store.prog().stars || 0}`);
  const readBox = h('div', { class: 'talk-read hidden' });
  const answers = h('div', { class: 'talk-answers' });
  const ring = h('span', { class: 'mic-ring' });
  const micLabel = h('span', { class: 'mic-label' }, 'Tap and talk');
  const mic = h('button', { class: 'talk-mic', 'aria-label': 'Talk to Ollie' }, ring, h('span', { class: 'mic-emoji' }, '🎤'), micLabel);
  const note = h('p', { class: 'small talk-note hidden' });
  const stopBtn = h('button', { class: 'talk-chip stop hidden', onclick: () => { sfx.tap(); heard('stop', true); } }, h('span', null, '⏹️'), 'Stop game');
  const chipRow = (list) => h('div', { class: 'talk-chips' }, list.map(([e, label, text]) =>
    h('button', { class: 'talk-chip', onclick: () => { sfx.tap(); heard(text, true, label); } }, h('span', null, e), label)));

  let brain = null;
  let state = 'idle'; // idle | listening | busy
  let uid = null;
  let micReady = false;
  let alive = true;
  let turn = 0; // goes up each time Ollie starts a new answer, so an older one stops

  const setState = (s) => {
    state = s;
    mic.className = 'talk-mic ' + s;
    micLabel.textContent = s === 'listening' ? 'Listening… tap when done' : s === 'busy' ? 'Tap to talk' : 'Tap and talk';
  };
  const showKid = (text) => { kidBubble.textContent = text ? `“${text}”` : '…'; kidBubble.classList.remove('hidden'); };
  const updateGameUi = (r = {}) => {
    const inGame = brain && brain.inGame;
    badge.textContent = r.badge || '';
    badge.classList.toggle('hidden', !inGame || !r.badge);
    stopBtn.classList.toggle('hidden', !inGame);
  };
  const owlSays = (text) => {
    owlBubble.textContent = text;
    if (window.gsap) window.gsap.fromTo(owlBubble, { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)' });
  };
  const perform = (act) => {
    const o = ollie;
    if (o.asleep && act !== 'sleep') o.wake();
    try {
      ({
        dance: () => o.dance(), flap: () => o.flap(4, 1), hop: () => o.hop(1), spin: () => o.spin(),
        tilt: () => o.tilt(), think: () => { o.glance(); o.tilt(); }, sleep: () => { o.sleep(); owl.yawn(); }, wake: () => o.wake(),
        chomp: () => { o.chomp(4); owl.yum(); }, giggle: () => { o.hop(0.6); owl.giggle(); },
        hug: () => { o.flap(2, 0.5); o.puff(); }, fly: () => { o.flap(7, 1.2); o.hop(1.5); owl.flap(6); },
      }[act] || (() => {}))();
    } catch {}
  };
  async function ollieTalks(text, act, myTurn) {
    if (!text || myTurn !== turn || !alive) return;
    owlSays(text);
    perform(act);
    if (act !== 'sleep') ollie.talk(Math.min(8, 0.6 + text.length * 0.06));
    await ollieSpeak(text);
    if (alive) ollie.openBeak(0);
  }
  async function readOut(text, myTurn) {
    if (myTurn !== turn || !alive) return;
    // An answer choice lights up its button; anything else (the question, a meaning) shows in the box.
    const btn = [...answers.children].find((x) => stripEmoji(x.textContent) === stripEmoji(text));
    if (btn) btn.classList.add('reading');
    else { readBox.textContent = text; readBox.classList.remove('hidden'); }
    await speak(text);
    if (btn) btn.classList.remove('reading');
  }
  const giveStars = (n) => {
    if (!n) return;
    store.addTalkStars(n);
    starCount.textContent = `⭐ ${store.prog().stars || 0}`;
    sfx.star();
    if (window.gsap) window.gsap.fromTo(starCount, { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
  };
  const showChoices = (choices) => {
    answers.replaceChildren(...(choices || []).map((c) =>
      h('button', { class: 'talk-answer', onclick: () => { sfx.tap(); heard(stripEmoji(c), true); } }, c)));
  };

  // Ollie answers what the child said (or what a button stands for).
  async function heard(text, fromButton = false, label = null) {
    if (!alive || !brain) return;
    if (state === 'listening') stopListening(false);
    const myTurn = ++turn;
    stopSpeaking();
    setState('busy');
    if (fromButton) showKid(label || stripEmoji(text));
    let r = brain.respond(text);

    if (r.smart) {
      // A question the built-in brain doesn't know: ask Apple's on-device model.
      ollie.setMood('neutral');
      perform('think');
      const hmm = pickLine(LINES.games.thinking);
      owlSays(hmm);
      ollieSpeak(hmm);
      try {
        const a = await call('brainAsk', { text });
        r = { say: safeText(a.say) || pickLine(LINES.chat.unknown), act: a.action || 'flap', mood: 'happy' };
      } catch {
        r = { say: pickLine(LINES.chat.unknown), act: 'tilt', mood: 'surprised' };
      }
      if (myTurn !== turn) return;
    }

    updateGameUi(r);
    showChoices(r.choices);
    ollie.setMood(r.mood || 'happy');
    giveStars(r.stars);

    if (r.script) {
      readBox.classList.add('hidden');
      for (const step of r.script) {
        if (myTurn !== turn || !alive) return;
        await ollieTalks(step.say, step.act, myTurn);
        if (step.wait) await wait(step.wait);
      }
    } else {
      // e.g. "Good try! The answer is:" → the answer (reading voice) → "Next question!" → the question.
      const [lead, ...rest] = (r.say || '').split(/(?<=:)\s+/);
      await ollieTalks(lead, r.act, myTurn);
      for (const t of r.readFirst || []) await readOut(t, myTurn);
      if (rest.length) await ollieTalks(rest.join(' '), null, myTurn);
      for (const t of r.read || []) await readOut(t, myTurn);
      if (!(r.read || []).length && !(r.readFirst || []).length) readBox.classList.add('hidden');
    }
    if (myTurn !== turn || !alive) return;
    if (r.act !== 'sleep') setTimeout(() => alive && myTurn === turn && ollie.setMood('neutral'), 1500);
    setState('idle');
    // Ollie asked something: in the app, listen for the answer straight away.
    if (r.listen && isNative && micReady && settings.talkAutoListen !== false) {
      setTimeout(() => alive && state === 'idle' && myTurn === turn && startListening(), 350);
    }
  }

  function stopListening(report) {
    call('listenStop', { report }).catch(() => {});
    if (!report) { uid = null; setState('idle'); ollie.setMood('neutral'); }
  }

  async function startListening() {
    turn++;
    stopSpeaking();
    if (!isNative) {
      note.textContent = 'The microphone works in the iPad app. Here, tap a picture or answer button to talk to Ollie.';
      note.classList.remove('hidden');
      return;
    }
    const problem = (e) => {
      const why = String(e && e.message || e);
      const line = PROBLEMS[why] || PROBLEMS['not-available'];
      owlSays(line);
      note.textContent = GROWN_UP[why] || GROWN_UP['not-available'];
      note.classList.remove('hidden');
      ollie.setMood('surprised'); ollie.tilt();
      ollieSpeak(line);
      setState('idle');
    };
    if (!micReady) {
      try {
        await call('listenPrepare', { locale: settings.accent === 'en-US' ? 'en-US' : 'en-GB' });
        micReady = true;
      } catch (e) { problem(e); return; }
    }
    uid = 'l' + Math.random().toString(36).slice(2);
    try {
      await call('listenStart', { uid, hints: HINTS });
    } catch (e) { uid = null; problem(e); return; }
    setState('listening');
    showKid('');
    sfx.select();
    if (ollie.asleep) ollie.wake();
    ollie.setMood('surprised');
    ollie.tilt();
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
      setState('idle');
      heard(text || '');
    },
  };

  mic.addEventListener('click', () => {
    sfx.tap();
    if (state === 'listening') stopListening(true);
    else startListening();
  });
  ollie.el.addEventListener('click', () => { if (state === 'idle') { ollie.hop(0.7); owl.giggle(); } });

  const el = screen({
    title: '🎤 Talk to Ollie',
    back: () => go('#/home'),
    right: starCount,
    body: h('div', { class: 'wrap talk-wrap' },
      badge,
      h('div', { class: 'talk-stage' }, owlBubble, h('div', { class: 'talk-owl' }, ollie.el), kidBubble),
      readBox, answers,
      mic, note,
      h('p', { class: 'talk-tip' }, '🎮 Games'), chipRow(GAME_CHIPS), stopBtn,
      h('p', { class: 'talk-tip' }, '💬 Or tap to say'), chipRow(CHAT_CHIPS),
      h('p', { class: 'small talk-privacy' }, '🔒 Ollie listens only while the microphone button is red. What your child says is understood on this iPad and never sent or saved.')),
  });

  // Get Ollie's brain ready: lesson data, this child's memory and recent lessons, and the smart brain.
  (async () => {
    const data = await loadTalkData();
    if (!alive) return;
    brain = createBrain({
      name, age, data, recent: store.recentLessonKeys(),
      memory: { get: () => store.ollieMemory().facts, set: (k, v) => store.rememberForOllie(k, v) },
    });
    if (isNative && settings.smartBrain !== false) {
      try {
        const st = await call('brainStatus');
        if (st && st.available) {
          const facts = store.ollieMemory().facts;
          const told = Object.entries(facts).map(([k, v]) => `${k}: ${v}`).join('; ');
          await call('brainStart', { context: `The child's name is ${name || 'unknown'}, aged ${age}.${told ? ` Things the child told Ollie: ${told}.` : ''}` });
          brain.setSmart(true);
        }
      } catch {}
    }
  })();
  setTimeout(() => { if (alive) { owl.hoot(); ollie.flap(4, 1); ollie.hop(0.6); ollieSpeak(owlBubble.textContent); ollie.talk(2.5); } }, 500);

  // Leaving the screen: stop the microphone and Ollie.
  const stopAll = () => {
    if (!alive) return;
    alive = false;
    turn++;
    if (uid) call('listenStop', { report: false }).catch(() => {});
    handlers = null;
    stopSpeaking();
    ollie.destroy();
    window.removeEventListener('hashchange', stopAll);
  };
  window.addEventListener('hashchange', stopAll);
  return el;
}
