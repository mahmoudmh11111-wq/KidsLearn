// Game registry and the screen every game runs in (top bar, round dots, end-of-game stars).
import { h, rng } from '../util.js';
import { screen, celebrate, stars } from '../ui.js';
import { stopSpeaking } from '../speech.js';
import { quiz, match, memory, truefalse, order, sort } from './basic.js';
import { maths } from './maths.js';
import { trace, paint, mix } from './creative.js';
import { music, move, sentence, typing, map, hieroglyph, bot } from './active.js';
import { starsFor } from '../store.js';
import { attachMascot, detachMascot } from '../fun.js';
import { balloons, feed } from './fun.js';

export const ENGINES = { balloons, feed, quiz, match, memory, truefalse, order, sort, maths, trace, paint, mix, music, move, sentence, typing, map, hieroglyph, bot };

/** Can this child play this game? (e.g. typing words needs reading, matching meanings needs pictures for age 3) */
export function canPlay(game, lesson, cfg) {
  const e = ENGINES[game.type];
  if (!e) return false;
  try { return e.available ? !!e.available(game, lesson, cfg) : true; } catch { return false; }
}

/**
 * Opens a game full screen. onExit(result|null) is called when the child leaves;
 * result = {correct, total, stars}.
 */
export function openGame({ game, lesson, lessonKey = '', cfg, color, onExit, onReplay }) {
  const area = h('div', { class: 'game-area' });
  const dots = h('div', { class: 'round-dots' });
  let exited = false;
  const leave = (result) => { if (exited) return; exited = true; stopSpeaking(); detachMascot(); onExit(result); };
  const el = screen({
    title: h('span', null, (game.icon || '🎮') + ' ' + (game.title || 'Game')),
    back: () => leave(null),
    color,
    right: [],
    body: [h('div', { class: 'game-top' }, dots), area],
  });
  attachMascot(el);
  const ctx = {
    area, game, lesson, lessonKey: lessonKey || game.lessonKey || '', cfg, rng: rng(),
    setRounds(n) { dots.innerHTML = ''; for (let i = 0; i < n; i++) dots.appendChild(h('div', { class: 'rd' })); },
    mark(i, ok) {
      const d = dots.children[i];
      if (!d) return;
      d.className = 'rd ' + (ok === null ? 'now' : ok ? 'ok' : 'bad');
    },
  };
  queueMicrotask(async () => {
    let res;
    try {
      res = await ENGINES[game.type].play(ctx);
    } catch (e) {
      console.error(e);
      area.innerHTML = '';
      area.appendChild(h('div', { class: 'empty-note' }, 'Oops! This game could not start. ', e.message || ''));
      return;
    }
    if (exited || !res) return;
    const s = starsFor(res.correct, res.total);
    const result = { ...res, stars: s };
    celebrate({
      title: s === 3 ? 'Amazing!' : s === 2 ? 'Great job!' : s === 1 ? 'Good try!' : 'Keep practising!',
      subtitle: res.total > 1 ? `${Math.round(res.correct)} out of ${res.total} right first time` : null,
      starCount: s, emoji: s >= 2 ? '🏆' : '💪',
      say: s >= 2 ? `Well done! You got ${s} stars!` : 'Good try! Let\'s play again soon.',
      buttons: [
        { label: '➡️ Next', cls: 'btn-green', onClick: () => leave(result) },
        { label: '🔁 Play again', cls: 'btn-yellow', onClick: () => { exited = true; detachMascot(); onExit(result, true); onReplay && onReplay(); } },
      ],
    });
  });
  return el;
}

/** All games for a lesson: its own games plus the bonus games every lesson gets. */
export const BONUS_GAMES = [
  { type: 'balloons', title: 'Balloon pop', icon: '🎈', src: 'starter', bonus: true },
  { type: 'feed', title: 'Feed Ollie', icon: '🦉', src: 'starter', bonus: true },
];
export const lessonGames = (lesson) => [...(lesson.games || []), ...BONUS_GAMES];

export { stars };
