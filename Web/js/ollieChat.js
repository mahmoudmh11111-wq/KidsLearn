// Ollie's offline brain for "Talk to Ollie". It understands simple things a young child says
// (already turned into text on the iPad), plays talking games, answers from what Ollie knows and
// from the lessons, and remembers each child's favourites. No AI service — nothing leaves the iPad.
// Anything it cannot answer can be passed to the optional on-device smart brain (see talk.js).
//
// brain.respond(text) → {
//   say: Ollie's words (Ollie's voice),  read: [texts read by the reading voice after Ollie],
//   script: [{ say, act, wait }] (a sequence, e.g. a story or "Ollie says"),
//   act, mood, choices: [labels to tap], listen: true when Ollie waits for an answer,
//   stars: stars won, badge: game progress text, smart: true when the smart brain should answer
// }
import { LINES, pickLine } from './ollieLines.js';
import { ANIMALS, COLOURS, OPPOSITES, RHYMES, OLLIE_SAYS, STORIES, QA, SHAPES, DAYS, LETTERS } from './ollieKnowledge.js';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const SOUNDALIKE = { to: 2, too: 2, for: 4, fore: 4, won: 1, ate: 8, tree: 3, free: 3, sicks: 6, nein: 9 };

/** Turns "two", "2" (or a sound-alike like "to" when a number is expected) into a number. */
export function toNumber(word, loose = false) {
  if (/^\d+$/.test(word)) return Number(word);
  const i = NUMBER_WORDS.indexOf(word);
  if (i >= 0) return i;
  return loose && word in SOUNDALIKE ? SOUNDALIKE[word] : null;
}
const firstNumber = (t, loose) => { for (const w of t.split(' ')) { const n = toNumber(w, loose); if (n !== null) return n; } return null; };

export const clean = (text) => String(text || '').toLowerCase().replace(/[’']/g, "'")
  .replace(/[^a-z0-9'+\-× ]/g, ' ').replace(/\b(um+|uh+|erm|hmm+|ollie|olly)\b/g, ' ').replace(/\s+/g, ' ').trim();
const has = (t, ...phrases) => phrases.some((p) => new RegExp(`(^| )${p}( |$)`).test(t));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const STOP = new Set(['a', 'an', 'the', 'of', 'it', 'is', 'its', "it's", 'to', 'and', 'in', 'on', 'i', 'think', 'my', 'answer', 'maybe', 'that', 'one']);

/** How alike two words are, 0…1 (forgiving of little children's pronunciation). */
export function likeness(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  if (a.length > 3 && b.length > 3 && (a.startsWith(b) || b.startsWith(a))) return 0.9;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return 1 - d[b.length] / Math.max(a.length, b.length);
}
const words = (t) => clean(t).split(' ').filter((w) => w && !STOP.has(w));
/** Does what the child said contain this phrase (roughly)? */
export function saidRoughly(heard, phrase, need = 0.75) {
  const hw = clean(heard).split(' ');
  const pw = words(phrase).length ? words(phrase) : clean(phrase).split(' ').filter(Boolean);
  if (!pw.length) return false;
  const hit = pw.filter((p) => hw.some((h) => likeness(h, p) >= need)).length;
  return hit / pw.length >= 0.6;
}
const ORDINALS = [['first', 'number one', '1st'], ['second', 'number two', '2nd'], ['third', 'number three', '3rd'], ['fourth', 'number four', '4th']];
const ORDINAL_ALONE = ['one', 'two', 'three', 'four']; // "two!" on its own, or "a" / "b" / "c"
/** Which option did the child choose? Index, or -1. Looks at the whole answer, not just shared words. */
export function matchOption(heard, options) {
  const t = clean(heard);
  const hw = t.split(' ').filter(Boolean);
  const exact = options.findIndex((o) => clean(o) === t);
  if (exact >= 0) return exact;
  let best = -1, bestScore = 0, second = 0;
  options.forEach((o, i) => {
    const full = clean(o).split(' ').filter(Boolean);
    const ow = words(o).length ? words(o) : full;
    if (!ow.length) return;
    const found = ow.filter((w) => hw.some((h) => likeness(h, w) >= 0.75)).length / ow.length;
    const extra = hw.length ? hw.filter((h) => full.some((w) => likeness(h, w) >= 0.75)).length / hw.length : 0;
    const score = found * 0.6 + extra * 0.25 + likeness(t, full.join(' ')) * 0.15;
    if (score > bestScore) { second = bestScore; bestScore = score; best = i; } else if (score > second) second = score;
  });
  if (bestScore >= 0.5 && bestScore - second > 0.02) return best;
  if (has(t, 'last', 'the last one')) return options.length - 1;
  for (let i = 0; i < Math.min(options.length, ORDINALS.length); i++) {
    if (ORDINALS[i].some((w) => has(t, w)) || t === ORDINAL_ALONE[i] || t === 'the ' + ORDINAL_ALONE[i] || t === 'abcd'[i]) return i;
  }
  return -1;
}
const isYes = (t) => has(t, 'yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'sure', 'please', 'again', 'more', 'another');
const isNo = (t) => has(t, 'no', 'nope', 'stop', 'finish', 'enough', 'end', 'not now');
const wantsStop = (t) => has(t, 'stop', 'stop the game', 'end the game', 'finish', 'i want to stop', 'no more', 'quit', 'exit');

const ANIMAL_NAMES = Object.keys(ANIMALS);
const animalIn = (t) => ANIMAL_NAMES.find((a) => has(t, a, a + 's', a + 'es')) ||
  ANIMAL_NAMES.find((a) => a.length > 3 && t.split(' ').some((w) => likeness(w, a) >= 0.8));

/** Every fixed sentence the brain can make, so they can all be recorded in Ollie's voice. */
export function allFixedLines() {
  const out = [];
  for (const a of ANIMAL_NAMES) out.push(`Is it a ${a}? Yes!`);
  for (const fam of RHYMES) out.push(`What rhymes with ${fam[0]}?`, fam.slice(0, 4).join(', ') + '!');
  for (const [a, b] of OPPOSITES) out.push(`What is the opposite of ${a}?`, `The opposite of ${a} is ${b}!`);
  for (const d of DAYS) out.push(`Today is ${d}!`);
  for (const l of LETTERS) out.push(`${l}.`);
  for (let n = 0; n <= 20; n++) out.push(`${n}!`);
  return out;
}

const maxFor = (age) => (age <= 4 ? 5 : age <= 6 ? 10 : 20);
function mathsQuestion(age) {
  const max = maxFor(age);
  const sub = age >= 5 && Math.random() < 0.4;
  let a = 1 + Math.floor(Math.random() * (max - 1)), b = 1 + Math.floor(Math.random() * (max - 1));
  if (sub) { if (b > a) [a, b] = [b, a]; return { text: `What is ${a} take away ${b}?`, answer: a - b }; }
  if (a + b > max) b = Math.max(1, max - a);
  return { text: `What is ${a} plus ${b}?`, answer: a + b };
}

/**
 * A brain for one child. data: talk.json ({ dict, quiz, words }); recent: lesson keys the child opened
 * lately; memory: { get(), set(k, v) } for the child's favourites; smartAvailable: the on-device
 * smart brain can answer free questions.
 */
export function createBrain({ name = '', age = 6, data = { dict: {}, quiz: [], words: {} }, recent = [], memory, smartAvailable = false } = {}) {
  const vars = () => ({ name: name || 'friend' });
  const L = (list) => pickLine(list, vars());
  const C = LINES.chat;
  const G = LINES.games;
  const mem = () => (memory ? memory.get() : {});
  let game = null;   // the current talking game
  let expect = null; // what Ollie just asked (feeling, age, story…)

  const R = (say, extra = {}) => ({ say, act: null, mood: 'happy', read: [], choices: [], listen: false, stars: 0, ...extra });

  // ----- games -----
  function quizPool() {
    const fromRecent = data.quiz.filter((q) => recent.includes(q.l));
    return shuffle(fromRecent.length >= 5 ? fromRecent : data.quiz).slice(0, 5);
  }
  function askQuiz(prefix) {
    const q = game.list[game.i];
    game.badge = `Quiz ${game.i + 1} / ${game.list.length}`;
    return R(prefix, { read: q.o ? [q.q, ...q.o] : [q.q], choices: q.o || [], listen: true, act: 'tilt', badge: game.badge });
  }
  function finishGame(prefix) {
    const { score, total } = game;
    game = null;
    const verdict = score === total ? L(G.perfect) : score >= total / 2 ? L(G.good) : L(G.tryMore);
    expect = 'playAgain';
    return R(`${prefix} You got ${score} out of ${total}! ${verdict} ${L(G.again)}`, { act: score === total ? 'dance' : 'flap', listen: true, choices: ['Yes!', 'No, thanks'] });
  }
  function nextOrFinish(feedback, extra = {}) {
    game.i++;
    if (game.i >= game.list.length) {
      const fin = finishGame(`${feedback} ${L(G.allDone)}`);
      return { ...fin, read: extra.read || [], ...('readFirst' in extra ? { readFirst: extra.readFirst } : {}), stars: extra.stars || 0 };
    }
    const asked = game.ask(`${feedback} ${L(game.nextLines)}`);
    return { ...asked, read: [...(extra.read || []), ...asked.read], stars: extra.stars || 0, readFirst: extra.readFirst };
  }

  const GAMES = {
    quiz() {
      const list = quizPool();
      if (!list.length) return R(C.unknown);
      game = { kind: 'quiz', list, i: 0, score: 0, total: list.length, nextLines: G.quizNext, ask: askQuiz };
      return askQuiz(L(G.quizStart));
    },
    maths() {
      const list = Array.from({ length: 5 }, () => mathsQuestion(age));
      const ask = (prefix) => { const q = game.list[game.i]; game.badge = `Maths ${game.i + 1} / 5`; return R(`${prefix} ${q.text}`, { listen: true, act: 'tilt', badge: game.badge }); };
      game = { kind: 'maths', list, i: 0, score: 0, total: 5, nextLines: G.quizNext, ask };
      return ask(L(G.mathsStart));
    },
    guess() {
      const list = shuffle(ANIMAL_NAMES).slice(0, 3).map((a) => ({ animal: a, clue: 0 }));
      const ask = (prefix) => { const q = game.list[game.i]; game.badge = `Animal ${game.i + 1} / 3`; return R(`${prefix} ${ANIMALS[q.animal].clues[0]}`, { listen: true, act: 'think', badge: game.badge }); };
      game = { kind: 'guess', list, i: 0, score: 0, total: 3, nextLines: G.guessStart, ask };
      return ask(L(G.guessStart));
    },
    rhyme() {
      const list = shuffle(RHYMES).slice(0, 4).map((fam) => ({ fam }));
      const ask = (prefix) => { const q = game.list[game.i]; game.badge = `Rhyme ${game.i + 1} / 4`; return R(`${prefix} What rhymes with ${q.fam[0]}?`, { listen: true, act: 'tilt', badge: game.badge }); };
      game = { kind: 'rhyme', list, i: 0, score: 0, total: 4, nextLines: G.quizNext, ask };
      return ask(L(G.rhymeStart));
    },
    opposite() {
      const list = shuffle(OPPOSITES).slice(0, 5).map(([a, b]) => ({ a, b }));
      const ask = (prefix) => { const q = game.list[game.i]; game.badge = `Opposites ${game.i + 1} / 5`; return R(`${prefix} What is the opposite of ${q.a}?`, { listen: true, act: 'tilt', badge: game.badge }); };
      game = { kind: 'opposite', list, i: 0, score: 0, total: 5, nextLines: G.quizNext, ask };
      return ask(L(G.oppStart));
    },
    say() {
      let pool = recent.flatMap((k) => data.words[k] || []);
      if (pool.length < 5) pool = pool.concat(Object.values(data.words).flat());
      const list = shuffle([...new Set(pool)]).slice(0, 5).map((w) => ({ w, tries: 0 }));
      if (!list.length) return R(C.unknown);
      const ask = (prefix) => { const q = game.list[game.i]; game.badge = `Words ${game.i + 1} / ${game.list.length}`; return R(prefix, { read: [q.w], listen: true, act: 'tilt', badge: game.badge }); };
      game = { kind: 'say', list, i: 0, score: 0, total: list.length, nextLines: G.sayNext, ask };
      return ask(L(G.sayStart));
    },
    simon() {
      const steps = shuffle(OLLIE_SAYS).slice(0, 6);
      const script = [{ say: L(G.simonStart), act: 'flap', wait: 600 }];
      for (const [cmd, real] of steps) {
        script.push({ say: cmd, act: real ? 'hop' : 'tilt', wait: 3200 });
        if (!real) script.push({ say: L(G.simonTrick), act: 'giggle', wait: 600 });
      }
      script.push({ say: L(G.simonEnd), act: 'dance', wait: 0 });
      return R('', { script, stars: 1 });
    },
    story() {
      expect = 'storyTopic';
      return R(L(G.storyAsk), { listen: true, choices: ['🐉 Dragon', '🚀 Rocket', '🐱 Kitten', '🏴‍☠️ Pirate', '🦕 Dinosaur', '🦉 Owl'], act: 'think' });
    },
  };

  function tellStory(topic) {
    const lines = STORIES[topic];
    const acts = ['flap', 'tilt', 'hop', 'flap', 'spin', 'hop', 'dance'];
    return R('', { script: [...lines.map((l, i) => ({ say: pickLine([l], vars()), act: acts[i % acts.length], wait: 250 })), { say: L(G.storyEnd), act: 'flap', wait: 0 }] });
  }

  // Answer within a game.
  function playGame(t, heard) {
    const q = game.list[game.i];
    // "Stop" ends the game, unless it is the answer itself (a key word like "full stop" or "end").
    const answers = [q.w, q.b, ...(q.o || []), ...(q.a || [])].filter(Boolean);
    if (wantsStop(t) && !answers.some((x) => saidRoughly(heard, x, 0.9))) { game = null; return R(L(G.stop), { act: 'flap' }); }
    if (game.kind === 'quiz') {
      let ok;
      if (q.o) {
        const i = matchOption(heard, q.o);
        if (i < 0) return R(L(G.unsure), { listen: true, choices: q.o, badge: game.badge });
        ok = i === q.c;
      } else {
        ok = q.a.some((a) => saidRoughly(heard, a));
      }
      if (ok) { game.score++; return nextOrFinish(L(G.right), { stars: 1 }); }
      return { ...nextOrFinish(L(G.wrongIs), { readFirst: [q.o ? q.o[q.c] : q.a[0]] }), act: 'tilt', mood: 'neutral' };
    }
    if (game.kind === 'maths') {
      const n = firstNumber(t, true);
      if (n === null) return R(`${L(G.unsure)} ${q.text}`, { listen: true, badge: game.badge });
      if (n === q.answer) { game.score++; return nextOrFinish(L(G.right), { stars: 1 }); }
      return { ...nextOrFinish(`${L(G.wrongIs)} ${q.answer}!`), act: 'tilt' };
    }
    if (game.kind === 'guess') {
      const a = animalIn(t);
      if (a === q.animal) { game.score++; return nextOrFinish(`${L(G.guessGotIt)} ${ANIMALS[q.animal].sound}`, { stars: 1 }); }
      q.clue++;
      if (q.clue < ANIMALS[q.animal].clues.length) {
        return R(`${a ? `Not a ${a}! ` : ''}${L(G.guessClue)} ${ANIMALS[q.animal].clues[q.clue]}`, { listen: true, act: 'think', badge: game.badge });
      }
      return nextOrFinish(`${L(G.guessTell)} ${ANIMALS[q.animal].baby.replace(/^A baby .* is called/, `It was a ${q.animal}! Its baby is called`)}`);
    }
    if (game.kind === 'rhyme') {
      const hw = t.split(' ');
      const good = hw.some((w) => w !== q.fam[0] && (q.fam.includes(w) || (w.length > 2 && w.slice(-2) === q.fam[0].slice(-2) && likeness(w, q.fam[0]) < 1)));
      if (good) { game.score++; return nextOrFinish(L(G.rhymeGood), { stars: 1 }); }
      return nextOrFinish(`${L(G.rhymeTry)} ${q.fam.slice(0, 4).join(', ')}!`);
    }
    if (game.kind === 'opposite') {
      if (saidRoughly(heard, q.b, 0.8)) { game.score++; return nextOrFinish(L(G.right), { stars: 1 }); }
      return nextOrFinish(`The opposite of ${q.a} is ${q.b}!`);
    }
    if (game.kind === 'say') {
      if (saidRoughly(heard, q.w, 0.7)) { game.score++; return nextOrFinish(L(G.sayGood), { stars: 1 }); }
      q.tries++;
      if (q.tries < 2) return R(L(G.sayAgain), { read: [q.w], listen: true, badge: game.badge });
      return nextOrFinish(L(G.sayHelp));
    }
    game = null;
    return R(C.unknown);
  }

  // ----- what Ollie knows -----
  function knowledge(t, heard) {
    const animal = animalIn(t);
    if (animal) {
      const A = ANIMALS[animal];
      if (has(t, 'say', 'says', 'sound', 'noise', 'go', 'goes')) return R(A.sound, { act: 'hop' });
      if (has(t, 'live', 'lives', 'home', 'where')) return R(A.home, { act: 'tilt' });
      if (has(t, 'eat', 'eats', 'food')) return R(A.food, { act: 'chomp' });
      if (has(t, 'baby', 'babies', 'called')) return R(A.baby, { act: 'flap' });
      if (has(t, 'tell me about', 'what is', "what's", 'what are', 'about')) return R(`${A.sound} ${A.home} ${A.food}`, { act: 'flap' });
    }
    if (has(t, 'colour', 'color')) {
      const thing = Object.keys(COLOURS).find((k) => has(t, k, k + 's'));
      if (thing) return R(COLOURS[thing], { act: 'tilt' });
    }
    const shape = Object.keys(SHAPES).find((k) => has(t, k)) ;
    if (shape && has(t, 'what', 'shape', 'tell me')) return R(SHAPES[shape], { act: 'tilt' });
    if (has(t, 'what day', 'which day', 'day is it', 'day today')) return R(`Today is ${DAYS[new Date().getDay()]}!`, { act: 'flap' });
    if (has(t, 'what time', 'time is it')) { const d = new Date(); return R(`It's ${d.getHours() % 12 || 12} ${d.getMinutes() < 10 ? 'o' : ''} ${d.getMinutes() || "o'clock"}!`.replace(" o o'clock", " o'clock"), { act: 'tilt' }); }
    const opp = t.match(/opposite of (\w+)/);
    if (opp) { const pair = OPPOSITES.find(([a, b]) => a === opp[1] || b === opp[1]); if (pair) { const [a, b] = pair[0] === opp[1] ? pair : [pair[1], pair[0]]; return R(`The opposite of ${a} is ${b}!`, { act: 'flap' }); } }
    const rhy = t.match(/rhymes? with (\w+)/);
    if (rhy) { const fam = RHYMES.find((f) => f.includes(rhy[1])); if (fam) return R(`${fam.filter((w) => w !== rhy[1]).slice(0, 4).join(', ')}!`, { act: 'hop' }); }
    const spell = t.match(/spell (?:the word )?(\w+)/);
    if (spell && spell[1].length <= 10) {
      const w = spell[1];
      return R('', { script: [{ say: L(G.spell), act: 'flap', wait: 200 }, ...w.toUpperCase().split('').map((l) => ({ say: `${l}.`, act: 'tilt', wait: 250 })), { say: `${w}!`, act: 'hop', wait: 0 }] });
    }
    for (const [need, answer] of QA) if (need.every((w) => has(t, w, w + 's'))) return R(answer, { act: 'tilt' });
    // Lesson dictionary: "what is a pharaoh", "what does observe mean"
    const m = t.match(/(?:what(?:'s| is| are| does)|tell me about|meaning of|what do you mean by) (?:a |an |the )?([a-z' -]+?)(?: mean| means)?$/);
    if (m) {
      const w = m[1].trim();
      const key = data.dict[w] ? w : Object.keys(data.dict).find((k) => k === w.replace(/s$/, '') || likeness(k, w) >= 0.85);
      if (key) return R(L(G.know), { read: [key, data.dict[key]], act: 'flap' });
    }
    return null;
  }

  // ----- the child's favourites -----
  function memoryTalk(t) {
    if (!memory) return null;
    const fav = t.match(/my (?:favourite|favorite) (colour|color|food|animal|toy|game|fruit|book|show|song|sport) (?:is|are) ([a-z ]{2,30})/);
    if (fav) { memory.set('fav ' + fav[1].replace('color', 'colour'), fav[2].trim()); return R(`${fav[2].trim()}? ${L(G.rememberOk)}`, { act: 'flap' }); }
    const pet = t.match(/i (?:have|got) a (\w+) (?:called|named) (\w+)/);
    if (pet) { memory.set('pet', `${pet[1]} ${pet[2]}`); return R(`A ${pet[1]} called ${pet[2]}! ${L(G.rememberOk)}`, { act: 'hop' }); }
    const friend = t.match(/my (?:best )?friend is (?:called )?(\w+)/);
    if (friend) { memory.set('friend', friend[1]); return R(`${friend[1]} sounds lovely! ${L(G.rememberOk)}`, { act: 'flap' }); }
    const myAge = t.match(/i(?: am|'m) (\w+)(?: years old)?$/);
    if (myAge && toNumber(myAge[1]) && toNumber(myAge[1]) < 13) { memory.set('age', toNumber(myAge[1])); return R(`Wow, ${toNumber(myAge[1])}! You are so grown up!`, { act: 'flap' }); }
    const ask = t.match(/what(?:'s| is) my (?:favourite|favorite) (colour|color|food|animal|toy|game|fruit|book|show|song|sport)/);
    if (ask) { const v = mem()['fav ' + ask[1].replace('color', 'colour')]; return R(v ? `Your favourite ${ask[1]} is ${v}!` : L(G.dontKnowYou), { act: 'tilt' }); }
    if (has(t, "what's my pet", 'what is my pet', 'my pet called', "what's my dog", "what's my cat")) { const v = mem().pet; return R(v ? `You have a ${v.replace(' ', ' called ')}!` : L(G.dontKnowYou), { act: 'tilt' }); }
    if (has(t, 'what do you know about me', 'do you remember me', 'remember me', 'who am i')) {
      const f = mem();
      const bits = Object.entries(f).map(([k, v]) => (k.startsWith('fav ') ? `your favourite ${k.slice(4)} is ${v}` : k === 'pet' ? `you have a ${String(v).replace(' ', ' called ')}` : k === 'friend' ? `your friend is ${v}` : k === 'age' ? `you are ${v}` : null)).filter(Boolean);
      return R(bits.length ? `You are ${name || 'my friend'}! I know ${bits.slice(0, 4).join(', and ')}!` : `You are ${name || 'my friend'}! ${L(G.dontKnowYou)}`, { act: 'flap' });
    }
    return null;
  }

  // ----- main -----
  function respond(heard) {
    const t = clean(heard);
    if (!t) return R(L(C.nothing), { act: 'tilt', mood: 'surprised' });

    if (game) return playGame(t, heard);

    // Answers to what Ollie just asked.
    const was = expect; expect = null;
    if (was === 'storyTopic') {
      const topic = Object.keys(STORIES).find((k) => has(t, k, k + 's') || t.split(' ').some((w) => likeness(w, k) >= 0.8));
      if (topic) return tellStory(topic);
      if (!isNo(t)) return tellStory(pick(Object.keys(STORIES)));
    }
    if (was === 'playAgain' && lastGame) { if (isYes(t)) return GAMES[lastGame](); if (isNo(t)) return R(L(C.yes === undefined ? C.bye : ['Okay! What shall we do now?'])); }
    if (was === 'feeling') {
      if (has(t, 'sad', 'bad', 'not good', 'tired', 'sick', 'angry', 'cross', 'upset', 'scared', 'grumpy', 'lonely')) return R(L(C.feelSad), { act: 'hug', mood: 'neutral' });
      if (has(t, 'good', 'happy', 'great', 'fine', 'ok', 'okay', 'awesome', 'super', 'well', 'excited', 'amazing', 'brilliant')) return R(L(C.feelGood), { act: 'dance' });
    }
    if (was === 'age') { const n = firstNumber(t); if (n && n < 13) { memory && memory.set('age', n); return R(`Wow, ${n}! You are so grown up!`, { act: 'flap' }); } }

    // Start a game.
    const start = (kind) => { lastGame = kind; return GAMES[kind](); };
    if (has(t, 'quiz', 'quiz me', 'ask me a question', 'ask me questions', 'test me')) return start('quiz');
    if (has(t, 'maths', 'math', 'sums', 'maths game', 'numbers game', 'adding game')) return start('maths');
    if (has(t, 'guess', 'guessing', 'guess the animal', 'animal game', 'riddle', 'riddles')) return start('guess');
    if (has(t, 'rhyme game', 'rhyme time', 'rhymes', 'rhyming')) return start('rhyme');
    if (has(t, 'opposites', 'opposite game', 'opposites game')) return start('opposite');
    if (has(t, 'say the word', 'word game', 'new words', 'practise words', 'practice words', 'repeat after you')) return start('say');
    if (/\b(ollie|olly|simon) says\b/.test(String(heard).toLowerCase()) || has(t, 'move game', 'moving game')) return start('simon');
    if (has(t, 'story', 'stories', 'tell me a story', 'bedtime story')) {
      const topic = Object.keys(STORIES).find((k) => has(t, k, k + 's'));
      return topic ? tellStory(topic) : start('story');
    }
    if (has(t, "let's play", 'play a game', 'play with me', 'what can we play', 'games', 'bored')) return R(L(G.menu), { listen: true, choices: ['🧠 Quiz', '➕ Maths', '🐾 Guess the animal', '🎵 Rhymes', '↔️ Opposites', '🗣️ Say the word', '🙌 Ollie says', '📖 Story'], act: 'flap' });

    const remembered = memoryTalk(t);
    if (remembered) return remembered;

    // Sums: "what is two plus three"
    const sum = t.match(/(\w+) (plus|add|and|\+|minus|take away|takeaway|-|times) (\w+)/);
    if (sum) {
      const a = toNumber(sum[1]), b = toNumber(sum[3]);
      if (a !== null && b !== null) {
        const op = sum[2];
        const r = ['plus', 'add', 'and', '+'].includes(op) ? a + b : op === 'times' ? a * b : a - b;
        if (r >= 0) return R(`${a} ${op === 'times' ? 'times' : ['plus', 'add', 'and', '+'].includes(op) ? 'plus' : 'take away'} ${b} makes ${r}! ${pickLine(C.mathsDone)}`, { act: 'flap' });
      }
    }
    const count = t.match(/count(?: to| up to)? (\w+)/);
    if (count) {
      const n = Math.min(20, toNumber(count[1]) || 0);
      if (n > 0) return R('', { script: [{ say: "Let's count!", act: 'flap', wait: 150 }, ...Array.from({ length: n }, (_, i) => ({ say: `${i + 1}!`, act: 'hop', wait: 150 })), { say: 'Hoo-ray!', act: 'dance', wait: 0 }] });
    }
    if (has(t, 'count', 'counting')) return R("Let's count to five! 1, 2, 3, 4, 5! Hoo-ray!", { act: 'hop' });

    const known = knowledge(t, heard);
    if (known) return known;

    // Chat.
    if (has(t, 'my name is', 'i am called', "i'm called")) {
      const n = (t.match(/(?:my name is|i am called|i'm called) (\w+)/) || [])[1];
      if (n) return R(`Nice to meet you, ${n[0].toUpperCase() + n.slice(1)}! I'm Ollie!`, { act: 'flap' });
    }
    if (has(t, 'your name', 'who are you')) return R(L(C.whoAmI), { act: 'flap' });
    if (has(t, 'how old are you', 'how old')) { expect = 'age'; return R(L(C.age), { act: 'tilt', listen: true }); }
    if (has(t, 'how are you', "how's it going", 'are you ok', 'are you okay')) { expect = 'feeling'; return R(L(C.howAreYou), { act: 'flap', listen: true }); }
    if (has(t, 'joke', 'jokes', 'funny', 'make me laugh')) return R(L(LINES.jokes), { act: 'giggle' });
    if (has(t, 'fact', 'facts', 'tell me something', 'about owls', 'about you')) return R(L(LINES.facts), { act: 'tilt' });
    if (has(t, 'dance', 'dancing', 'wiggle')) return R(L(C.dance), { act: 'dance' });
    if (has(t, 'sing', 'song', 'singing', 'music')) return R(L(C.sing), { act: 'dance' });
    if (has(t, 'fly', 'flying', 'flap', 'wings')) return R(L(C.fly), { act: 'fly' });
    if (has(t, 'spin', 'turn around', 'roll')) return R(L(C.spin), { act: 'spin' });
    if (has(t, 'jump', 'hop', 'bounce')) return R(L(C.jump), { act: 'hop' });
    if (has(t, 'wake up', 'wakey')) return R(L(LINES.wake), { act: 'wake' });
    if (has(t, 'sleep', 'sleepy', 'bed', 'bedtime', 'good night', 'goodnight', 'night night', 'nap')) return R(L(C.sleep), { act: 'sleep', mood: 'sleepy' });
    if (has(t, 'hungry', 'snack', 'favourite food', 'favorite food', 'what do you eat')) return R(L(C.food), { act: 'chomp' });
    if (has(t, 'your favourite colour', 'your favorite color', 'favourite colour', 'favorite color')) return R(L(C.colour), { act: 'flap' });
    if (has(t, 'where do you live', 'your house', 'your home', 'your nest')) return R(L(C.home), { act: 'tilt' });
    if (has(t, 'friend', 'friends', 'love you', 'like you', 'best')) return R(L(C.friend), { act: 'hug' });
    if (has(t, 'thank you', 'thanks')) return R(L(C.thanks), { act: 'flap' });
    if (has(t, 'sorry')) return R(L(C.sorry), { act: 'hug' });
    if (has(t, 'learn', 'school', 'lesson', 'teach', 'study', 'homework')) return R(L(C.learn), { act: 'flap' });
    if (has(t, 'bye', 'goodbye', 'see you', 'see ya')) return R(L(C.bye), { act: 'flap' });
    if (has(t, 'sad', 'cry', 'crying', 'scared', 'hurt', 'upset', 'lonely')) return R(L(C.feelSad), { act: 'hug', mood: 'neutral' });
    if (has(t, 'happy', 'excited', 'yay')) return R(L(C.feelGood), { act: 'dance' });
    if (has(t, 'hello', 'hi', 'hey', 'hiya', 'good morning', 'good afternoon', 'good evening', 'salam', 'assalamu', 'marhaba')) {
      expect = 'feeling';
      const f = mem();
      const extra = f.pet ? ` How is your ${String(f.pet).split(' ')[0]}, ${String(f.pet).split(' ')[1] || ''}?`.replace(', ?', '?') : '';
      if (extra) { expect = null; return R(`Hello, ${name || 'friend'}!${extra}`, { act: 'flap', listen: true }); }
      return R(L(C.hello), { act: 'flap', listen: true });
    }
    if (isYes(t) && t.split(' ').length <= 2) return R(L(C.yes), { act: 'hop' });
    if (isNo(t) && t.split(' ').length <= 2) return R(L(C.no), { act: 'tilt' });

    // Not something the scripted brain knows: let the smart brain answer if there is one.
    if (smartAvailable) return R('', { smart: true });
    return R(L(C.unknown), { act: 'tilt', mood: 'surprised' });
  }
  let lastGame = null;

  return {
    respond,
    start: (kind) => { lastGame = kind; return GAMES[kind] ? GAMES[kind]() : R(L(C.unknown)); },
    stopGame: () => { const had = !!game; game = null; return had; },
    get inGame() { return !!game; },
    get gameKind() { return game && game.kind; },
    get expecting() { return expect; },
    setSmart(v) { smartAvailable = v; },
  };
}

/** Words that help the iPad's speech recogniser expect what children say to Ollie. */
export const HINTS = ['Ollie', 'hello Ollie', 'tell me a joke', 'tell me a fact', 'dance', 'sing a song', 'fly', 'quiz', 'maths',
  'guess the animal', 'rhymes', 'opposites', 'story', 'Ollie says', 'say the word', 'how are you', 'what is your name',
  'count to ten', 'plus', 'take away', 'good night', 'goodbye', 'thank you', 'yes', 'no', 'favourite colour', ...ANIMAL_NAMES];
