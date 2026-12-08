import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBrain, toNumber, matchOption, saidRoughly, allFixedLines } from '../Web/js/ollieChat.js';

const data = JSON.parse(fs.readFileSync(new URL('../Web/content/talk.json', import.meta.url)));
const facts = {};
const brain = (o = {}) => createBrain({ name: 'Yusuf', age: 6, data, memory: { get: () => facts, set: (k, v) => { facts[k] = v; } }, ...o });

assert.equal(toNumber('seven'), 7);
assert.equal(toNumber('to', true), 2);
assert.equal(matchOption('a hedge hog', ['a hedgehog', 'a spoon', 'an olive tree']), 0);
assert.equal(matchOption('the spoon', ['a hedgehog', 'a spoon', 'an olive tree']), 1);
assert.equal(matchOption('the last one', ['eyes', 'nose', 'ears']), 2);
assert.equal(matchOption('banana', ['eyes', 'nose', 'ears']), -1);
assert.ok(saidRoughly('obzerve', 'observe', 0.7));

let b = brain();
assert.match(b.respond('hello ollie').say, /how are you|hello/i);
assert.match(b.respond('I am happy').say, /yay|hooray|wonderful/i);
assert.match(b.respond('what is two plus three').say, /2 plus 3 makes 5/);
assert.match(b.respond('what does a cow say').say, /moo/);
assert.match(b.respond('where does a penguin live').say, /cold/);
assert.match(b.respond('what colour is a banana').say, /yellow/);
assert.match(b.respond('what is the opposite of hot').say, /cold/);
assert.match(b.respond('why is the sky blue').say, /scatter/);
assert.equal(b.respond('how do you spell cat').script.length, 5);
assert.equal(b.respond('count to three').script.length, 5);

// Dictionary from lessons
const word = Object.keys(data.dict)[0];
const d = b.respond(`what does ${word} mean`);
assert.deepEqual(d.read, [word, data.dict[word]]);

// Memory
assert.match(b.respond('my favourite colour is blue').say, /blue/);
assert.match(b.respond('what is my favourite colour').say, /blue/);
b.respond('I have a dog called max');
assert.match(b.respond('what do you know about me').say, /dog called max/);

// Quiz: answer every question correctly
b = brain();
let r = b.respond('quiz me');
assert.ok(r.listen && r.read.length >= 1);
let stars = 0;
for (let i = 0; i < 5; i++) {
  assert.ok(b.inGame, 'still in quiz');
  const q = data.quiz.find((x) => x.q === r.read[0] && JSON.stringify(x.o || []) === JSON.stringify(r.choices));
  r = b.respond(q.o ? q.o[q.c] : q.a[0]);
  stars += r.stars;
}
assert.equal(stars, 5);
assert.match(r.say, /5 out of 5/);
assert.ok(!b.inGame);
r = b.respond('yes');
assert.ok(b.inGame, 'play again starts a new quiz');
assert.match(b.respond('stop').say, /game over|all done/i);

// Maths with a wrong then right answer
b = brain({ age: 4 });
r = b.respond('maths game');
const m = r.say.match(/What is (\d+) (plus|take away) (\d+)/);
const ans = m[2] === 'plus' ? +m[1] + +m[3] : m[1] - m[3];
r = b.respond(String(ans));
assert.equal(r.stars, 1);

// Guess the animal
b = brain();
r = b.respond('guess the animal');
assert.ok(r.listen);
r = b.respond('is it a giraffe'); // probably wrong → another clue, or right
assert.ok(r.say.length > 3);

// Rhymes, opposites, say the word, Ollie says, story
b = brain(); r = b.respond('rhyme game'); const rw = r.say.match(/rhymes with (\w+)/)[1];
const fam = (await import('../Web/js/ollieKnowledge.js')).RHYMES.find((f) => f[0] === rw);
assert.equal(b.respond(fam[1]).stars, 1);
b = brain(); r = b.respond('opposites'); const ow = r.say.match(/opposite of (\w+)/)[1];
const pair = (await import('../Web/js/ollieKnowledge.js')).OPPOSITES.find(([a]) => a === ow);
assert.equal(b.respond(pair[1]).stars, 1);
b = brain({ recent: [Object.keys(data.words)[0]] }); r = b.respond('say the word');
assert.equal(b.respond(r.read[0]).stars, 1);
assert.ok(brain().respond('ollie says').script.length >= 7);
b = brain(); r = b.respond('tell me a story'); assert.ok(r.listen);
r = b.respond('a rocket'); assert.ok(r.script.length >= 7); assert.ok(r.script.some((s) => /Yusuf/.test(s.say)));

// Unknown → smart brain when available
assert.equal(brain({ smartAvailable: true }).respond('why do cars have wheels').smart, true);
assert.ok(!brain().respond('why do cars have wheels').smart);
assert.ok(allFixedLines().length > 100);
console.log('ollie chat tests passed');
