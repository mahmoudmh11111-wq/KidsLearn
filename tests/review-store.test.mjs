// Small dependency-free regression test for the offline spaced-review store.
// Run with: node --experimental-default-type=module tests/review-store.test.mjs

globalThis.window = {};
globalThis.document = { addEventListener() {}, hidden: false };
globalThis.localStorage = { getItem() { return null; }, setItem() {} };

const store = await import('../Web/js/store.js');
const childA = store.addProfile({ name: 'Test A', age: 3 });
const childB = store.addProfile({ name: 'Test B', age: 6 });
store.setActive(childA.id);

store.recordMissedQuestion('stage__maths__unit__lesson', 'Counting', {
  q: 'Which group shows two?',
  o: [{ t: 'Two', e: '2️⃣', c: 1 }, { t: 'Three', e: '3️⃣' }],
});
if (store.dueReviews(childA.id).length !== 1) throw new Error('A missed question should be due immediately');
if (store.dueReviews(childB.id).length !== 0) throw new Error('Review queues must be private to each child profile');

const item = store.dueReviews(childA.id)[0];
store.recordReviewResult(item.id, true);
if (store.dueReviews(childA.id).length !== 0) throw new Error('A correct answer should schedule the next review in the future');
const saved = JSON.parse(store.exportState());
const savedItem = saved.progress[childA.id].review[0];
if (savedItem.interval !== 3) throw new Error('The first successful recall should extend the interval to three days');

store.recordReviewResult(item.id, false);
if (store.dueReviews(childA.id).length !== 0) throw new Error('An incorrect answer should be scheduled for tomorrow, not repeated immediately');
if (JSON.parse(store.exportState()).progress[childA.id].review[0].interval !== 1) throw new Error('An incorrect answer should reset the interval');
console.log('Review store regression tests passed.');

// The deck keeps the 80 most urgent items when it is full (added by Claude's review).
for (let i = 0; i < 90; i++) store.recordMissedQuestion('k' + i, 'L', { q: 'Question ' + i, o: [{ t: 'a', c: 1 }, { t: 'b' }] });
const deck = JSON.parse(store.exportState()).progress[childA.id].review;
if (deck.length !== 80) throw new Error('The review deck should be capped at 80 items');
if (!deck.some((x) => x.q === 'Question 89')) throw new Error('A question missed just now (due today) must be kept');
console.log('Review deck cap test passed.');
