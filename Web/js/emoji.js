// Shows emoji as glossy 3D pictures (Microsoft Fluent Emoji 3D, MIT licence, bundled in
// img/emoji so it works offline). Screens keep using plain emoji characters in their code;
// this swaps them for pictures as they appear. Emoji without a bundled picture stay as text.
import { EMOJI_FILES } from './emojiList.js';

const EMOJI_RE = /(?:\p{RI}\p{RI}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{EMod})?(?:‍\p{Extended_Pictographic}(?:️|\p{EMod})?)*)/gu;
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'TITLE', 'CANVAS']);

export const emojiName = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');

/** Path of the 3D picture for an emoji, or null if it has none. */
export function emojiSrc(ch) {
  const name = emojiName(ch);
  return EMOJI_FILES.has(name) ? `img/emoji/${name}.webp` : null;
}

function skipNode(el) {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (SKIP.has(e.tagName) || e.isContentEditable || e.namespaceURI === 'http://www.w3.org/2000/svg' || (e.classList && e.classList.contains('no-emo'))) return true;
  }
  return false;
}

function replaceText(node) {
  const text = node.nodeValue;
  EMOJI_RE.lastIndex = 0;
  if (!text || !EMOJI_RE.test(text)) return;
  EMOJI_RE.lastIndex = 0;
  const frag = document.createDocumentFragment();
  let last = 0;
  let changed = false;
  for (const m of text.matchAll(EMOJI_RE)) {
    const src = emojiSrc(m[0]);
    if (!src) continue;
    if (m.index > last) frag.append(text.slice(last, m.index));
    const img = document.createElement('img');
    img.className = 'emo';
    img.src = src;
    img.alt = m[0];
    img.draggable = false;
    img.decoding = 'async';
    frag.append(img);
    last = m.index + m[0].length;
    changed = true;
  }
  if (!changed) return;
  if (last < text.length) frag.append(text.slice(last));
  node.replaceWith(frag);
}

/** Replaces emoji inside an element (and everything in it). */
export function parseEmoji(root) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) {
    if (root.parentElement && !skipNode(root.parentElement)) replaceText(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE || skipNode(root)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (skipNode(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(replaceText);
}

/** Keeps every screen (and pop-up layer) showing 3D emoji as the app draws them. */
export function startEmoji(...roots) {
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') parseEmoji(m.target);
      else m.addedNodes.forEach(parseEmoji);
    }
  });
  for (const r of roots) {
    if (!r) continue;
    parseEmoji(r);
    obs.observe(r, { childList: true, subtree: true, characterData: true });
  }
}
