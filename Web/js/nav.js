// Moving between screens. main.js registers the renderer.
let renderFn = null;
export const setRenderer = (fn) => { renderFn = fn; };

export function go(hash, replace = false) {
  if (location.hash === hash) { if (renderFn) renderFn(); return null; }
  if (replace) {
    history.replaceState(null, '', hash);
    if (renderFn) renderFn();
  } else {
    location.hash = hash;
  }
  return null;
}
