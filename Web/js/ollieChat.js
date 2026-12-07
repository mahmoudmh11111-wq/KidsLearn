// Ollie's chat brain for "Talk to Ollie": understands simple things a young child says (already
// turned into text on the iPad) and picks a friendly answer plus something for Ollie to do.
// Fully scripted and offline — no AI service, nothing leaves the iPad.
import { LINES, pickLine } from './ollieLines.js';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** Turns "two" or "2" into 2 (0–20); null if it is not a number. */
export function toNumber(word) {
  if (/^\d+$/.test(word)) return Number(word);
  const i = NUMBER_WORDS.indexOf(word);
  return i >= 0 ? i : null;
}

const clean = (text) => String(text || '').toLowerCase()
  .replace(/[’']/g, "'").replace(/[^a-z0-9'+\-× ]/g, ' ').replace(/\s+/g, ' ').trim();

const ANIMALS = {
  cow: 'moo', dog: 'woof woof', puppy: 'woof', cat: 'meow', kitten: 'meow', sheep: 'baa', lamb: 'baa',
  duck: 'quack quack', lion: 'roar', owl: 'hoo hoo', pig: 'oink oink', horse: 'neigh', frog: 'ribbit',
  chicken: 'cluck cluck', hen: 'cluck cluck', bee: 'buzz', snake: 'hiss', mouse: 'squeak', donkey: 'hee haw',
  goat: 'maa', camel: 'grumble grumble', monkey: 'ooh ooh ah ah', elephant: 'pawoo', wolf: 'awooo',
  rooster: 'cock a doodle doo', bird: 'tweet tweet', crow: 'caw caw', tiger: 'grrr', bear: 'grrr',
};

const has = (t, ...words) => words.some((w) => new RegExp(`(^| )${w}( |$)`).test(t));

/**
 * Works out Ollie's reply. `memory` keeps what Ollie just asked (e.g. "how are you?"), so the
 * child's next answer makes sense. Returns { say, act, mood, expect }.
 */
export function reply(heard, { name = '', memory = {} } = {}) {
  const t = clean(heard);
  const vars = { name: name || 'friend' };
  const out = (lines, act = null, mood = 'happy', expect = null) => ({
    say: Array.isArray(lines) ? pickLine(lines, vars) : lines, act, mood, expect,
  });
  const C = LINES.chat;

  if (!t) return out(C.nothing, 'tilt', 'surprised');

  // Answers to something Ollie just asked.
  if (memory.expect === 'feeling') {
    if (has(t, 'sad', 'bad', 'not good', 'tired', 'sick', 'angry', 'cross', 'upset', 'scared', 'grumpy')) return out(C.feelSad, 'hug', 'neutral');
    if (has(t, 'good', 'happy', 'great', 'fine', 'ok', 'okay', 'awesome', 'super', 'well', 'excited', 'amazing')) return out(C.feelGood, 'dance');
  }
  if (memory.expect === 'age') {
    const n = t.split(' ').map(toNumber).find((x) => x !== null && x > 0 && x < 13);
    if (n) return out(`Wow, ${n}! You are so grown up!`, 'flap');
  }

  // Sums: "what is two plus three", "5 take away 2".
  const sum = t.match(/(\w+) (plus|add|and|\+|minus|take away|takeaway|-) (\w+)/);
  if (sum) {
    const a = toNumber(sum[1]), b = toNumber(sum[3]);
    if (a !== null && b !== null) {
      const plus = ['plus', 'add', 'and', '+'].includes(sum[2]);
      const r = plus ? a + b : a - b;
      if (r >= 0) return out(`${a} ${plus ? 'plus' : 'take away'} ${b} makes ${r}! ${pickLine(C.mathsDone)}`, 'flap');
    }
  }
  // "count to ten"
  const count = t.match(/count(?: to| up to)? (\w+)/);
  if (count) {
    const n = Math.min(20, toNumber(count[1]) || 0);
    if (n > 0) return out(`Let's count! ${Array.from({ length: n }, (_, i) => i + 1).join(', ')}! Hoo-ray!`, 'hop');
  }
  if (has(t, 'count', 'counting', 'numbers')) return out('Let\'s count to five! 1, 2, 3, 4, 5! Hoo-ray!', 'hop');

  // "What does a cow say?"
  for (const [animal, sound] of Object.entries(ANIMALS)) {
    if (has(t, animal, animal + 's') && has(t, 'say', 'says', 'sound', 'noise', 'go', 'goes')) {
      return out(`A ${animal} says ${sound}!`, animal === 'owl' ? 'flap' : 'hop');
    }
  }

  if (has(t, 'my name is', 'i am called', "i'm called")) {
    const n = (t.match(/(?:my name is|i am called|i'm called) (\w+)/) || [])[1];
    if (n) return out(`Nice to meet you, ${n[0].toUpperCase() + n.slice(1)}! I'm Ollie!`, 'flap');
  }
  if (has(t, 'your name', 'who are you', 'what are you')) return out(C.whoAmI, 'flap');
  if (has(t, 'how old are you', 'how old')) return out(C.age, 'tilt', 'happy', 'age');
  if (has(t, 'how are you', "how's it going", 'are you ok', 'are you okay')) return out(C.howAreYou, 'flap', 'happy', 'feeling');
  if (has(t, 'joke', 'jokes', 'funny', 'make me laugh')) return out(LINES.jokes, 'giggle');
  if (has(t, 'fact', 'facts', 'tell me something', 'about owls', 'about you')) return out(LINES.facts, 'tilt');
  if (has(t, 'dance', 'dancing', 'wiggle')) return out(C.dance, 'dance');
  if (has(t, 'sing', 'song', 'singing', 'music')) return out(C.sing, 'dance');
  if (has(t, 'fly', 'flying', 'flap', 'wings')) return out(C.fly, 'fly');
  if (has(t, 'spin', 'turn around', 'roll')) return out(C.spin, 'spin');
  if (has(t, 'jump', 'hop', 'bounce')) return out(C.jump, 'hop');
  if (has(t, 'wake up', 'wakey')) return out(LINES.wake, 'wake');
  if (has(t, 'sleep', 'sleepy', 'bed', 'bedtime', 'good night', 'goodnight', 'night night', 'nap')) return out(C.sleep, 'sleep', 'sleepy');
  if (has(t, 'eat', 'hungry', 'food', 'snack', 'favourite food', 'favorite food')) return out(C.food, 'chomp');
  if (has(t, 'colour', 'color', 'favourite colour', 'favorite color')) return out(C.colour, 'flap');
  if (has(t, 'where do you live', 'house', 'home', 'tree', 'nest')) return out(C.home, 'tilt');
  if (has(t, 'friend', 'friends', 'love you', 'like you', 'best')) return out(C.friend, 'hug');
  if (has(t, 'thank you', 'thanks')) return out(C.thanks, 'flap');
  if (has(t, 'sorry')) return out(C.sorry, 'hug');
  if (has(t, 'learn', 'school', 'lesson', 'teach', 'study', 'homework')) return out(C.learn, 'flap');
  if (has(t, 'play', 'game', 'games', 'bored')) return out(C.play, 'hop');
  if (has(t, 'bye', 'goodbye', 'see you', 'see ya')) return out(C.bye, 'flap');
  if (has(t, 'sad', 'cry', 'crying', 'scared', 'hurt', 'upset')) return out(C.feelSad, 'hug', 'neutral');
  if (has(t, 'happy', 'excited', 'yay')) return out(C.feelGood, 'dance');
  if (has(t, 'hello', 'hi', 'hey', 'hiya', 'good morning', 'good afternoon', 'good evening', 'salam', 'assalamu', 'marhaba')) {
    return out(C.hello, 'flap', 'happy', 'feeling');
  }
  if (has(t, 'yes', 'yeah', 'yep')) return out(C.yes, 'hop');
  if (has(t, 'no', 'nope')) return out(C.no, 'tilt');
  return out(C.unknown, 'tilt', 'surprised');
}

/** Words that help the iPad's speech recogniser expect what children say to Ollie. */
export const HINTS = ['Ollie', 'hello Ollie', 'tell me a joke', 'tell me a fact', 'dance', 'sing a song', 'fly',
  'how are you', 'what is your name', 'how old are you', 'good night', 'count to ten', 'what does a cow say',
  'plus', 'take away', 'I love you', 'goodbye', 'thank you', ...Object.keys(ANIMALS)];
