// Starts the app and moves between screens (#/home, #/s/…, #/u/…, #/l/…).
import { h } from './util.js';
import { loadCatalog, stages } from './content.js';
import { activeProfile } from './store.js';
import { on } from './bridge.js';
import { toast } from './ui.js';
import { go, setRenderer } from './nav.js';
import * as kid from './views/kid.js';
import { viewLesson } from './views/lesson.js';
import { viewExam } from './views/exam.js';
import { viewParent } from './views/parent.js';
import { studioScreen, viewDrawings } from './views/studio.js';
import { viewTalk } from './views/talk.js';
import { startEmoji } from './emoji.js';
import './fun.js';
import { warmUpVoice } from './speech.js';

const app = document.getElementById('app');
startEmoji(app, document.getElementById('layer'));

const ROUTES = [
  [/^#\/?$/, () => (activeProfile() ? go('#/home') : kid.viewProfiles())],
  [/^#\/profiles$/, () => kid.viewProfiles()],
  [/^#\/home(?:\/([\w-]+))?$/, (st) => kid.viewHome(st), true],
  [/^#\/s\/([\w-]+)\/([\w-]+)$/, (st, sub) => kid.viewSubject(st, sub), true],
  [/^#\/u\/([\w-]+)\/([\w-]+)\/([\w-]+)$/, (st, sub, u) => kid.viewUnit(st, sub, u), true],
  [/^#\/l\/([\w-]+)\/([\w-]+)\/([\w-]+)\/([\w-]+)(?:\/([\w-]+)(?:\/(\d+))?)?$/, (st, sub, u, l, step, n) => viewLesson(st, sub, u, l, step, n), true],
  [/^#\/x\/([\w-]+)\/([\w-]+)\/([\w-]+)$/, (st, sub, u) => viewExam(st, sub, u), true],
  [/^#\/stickers$/, () => kid.viewStickers(), true],
  [/^#\/studio$/, () => studioScreen(null), true],
  [/^#\/drawings$/, () => viewDrawings(), true],
  [/^#\/talk$/, () => viewTalk(), true],
  [/^#\/parent(?:\/([\w-]+))?(?:\/(.*))?$/, (section, rest) => viewParent(section, rest)],
];


let renderId = 0;
async function render() {
  const id = ++renderId;
  const hash = location.hash || '#/';
  // a new screen closes any pop-up left open by the previous one
  document.querySelectorAll('#layer .modal-wrap, #layer .busy').forEach((el) => el.remove());
  for (const [re, fn, needsChild] of ROUTES) {
    const m = hash.match(re);
    if (!m) continue;
    if (needsChild && !activeProfile()) { go('#/profiles', true); return; }
    try {
      const el = await fn(...m.slice(1));
      if (id !== renderId || !el) return;
      app.replaceChildren(el);
      app.scrollTop = 0;
    } catch (e) {
      console.error(e);
      app.replaceChildren(h('div', { class: 'empty-note' }, '😕 Something went wrong: ', e.message, h('div', null, h('button', { class: 'btn btn-blue', onclick: () => go('#/home') }, 'Go home'))));
    }
    return;
  }
  go('#/', true);
}

async function boot() {
  try {
    await loadCatalog();
  } catch (e) {
    app.replaceChildren(h('div', { class: 'empty-note' }, 'Could not load the lessons. ', e.message));
    return;
  }
  if (!stages().length) {
    app.replaceChildren(h('div', { class: 'empty-note' }, 'No lessons found.'));
    return;
  }
  window.__appStarted = true;
  setRenderer(render);
  window.addEventListener('hashchange', render);
  on('inboxChanged', () => toast('📥 New video received. Open the Parent Zone > Videos to match it to a lesson.', 4000));
  on('packAdded', () => toast('📦 New content pack added. It will appear after the app restarts.', 4000));
  render();
  // Load the natural voice once the first screen is up (it takes a moment on the iPad).
  setTimeout(warmUpVoice, 1200);
}

boot();
