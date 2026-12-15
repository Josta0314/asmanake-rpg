// Central input manager. One set of window listeners, registered exactly once.
// Every key is tracked independently (keydown adds, keyup removes); nothing ever overwrites another key's state.
// Movement is recomputed every frame from the keys held right now — no direction is cached between frames.

// Physical-key fallbacks for when e.code is missing or the Korean IME reports "Process" / keyCode 229.
const BY_KEYCODE = { 87: 'KeyW', 65: 'KeyA', 83: 'KeyS', 68: 'KeyD', 69: 'KeyE', 81: 'KeyQ', 80: 'KeyP', 77: 'KeyM', 32: 'Space', 13: 'Enter', 27: 'Escape', 9: 'Tab', 16: 'ShiftLeft', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' };
const BY_JAMO = { 'ㅈ': 'KeyW', 'ㅉ': 'KeyW', 'ㅁ': 'KeyA', 'ㄴ': 'KeyS', 'ㅇ': 'KeyD', 'ㄷ': 'KeyE', 'ㄸ': 'KeyE', 'ㅂ': 'KeyQ', 'ㅃ': 'KeyQ', 'ㅔ': 'KeyP', 'ㅖ': 'KeyP', 'ㅡ': 'KeyM' };
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyP', 'KeyM', 'Space', 'Enter', 'Escape', 'Tab', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export function keyCodeOf(e) {
  if (e.code && e.code !== 'Unidentified') return e.code;
  if (e.key && BY_JAMO[e.key]) return BY_JAMO[e.key];
  return BY_KEYCODE[e.keyCode] || e.key || '';
}
// Where typed keys belong to the page instead of the game.
function isTextEntry(t) {
  if (!t || !t.tagName) return false;
  if (t.isContentEditable || t.tagName === 'TEXTAREA') return true;
  if (t.tagName === 'INPUT') return !['range', 'checkbox', 'radio', 'button', 'submit'].includes((t.type || '').toLowerCase());
  return false;
}

export const input = {
  keys: new Set(),        // keys physically held and accepted by the game right now
  hits: new Set(),        // keys whose press started since the last frame (edge-triggered)
  muted: new Set(),       // held through a reset: ignored (incl. OS auto-repeat) until released and pressed again
  joy: { x: 0, y: 0, active: false },
  aiming: false,
  capture: null,          // settings screen: the next key press goes here instead of to the game
  touchMove: 0,           // on-screen ◀ ▶ buttons in battle (-1, 0, 1)
  stats: { down: 0, up: 0, resets: 0, lastReset: '' },
  held(k) { return k === 'aiming' ? this.aiming : this.keys.has(k); },
  pressed(k) { return this.hits.has(k); },
  endFrame() { this.hits.clear(); },
  // Release everything (focus loss, menus, pause, scene change). Keys still physically down stay muted until re-pressed,
  // so the state after a reset is always "nothing held" — never "only the last auto-repeating key held".
  reset(reason = '') {
    for (const k of this.keys) this.muted.add(k);
    this.keys.clear(); this.hits.clear(); this.aiming = false; this.touchMove = 0; this.releaseJoy();
    this.stats.resets++; this.stats.lastReset = reason;
  },
  setJoy(x, y) { const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.joy.x = x; this.joy.y = y; this.joy.active = true; },
  releaseJoy() { this.joy.x = this.joy.y = 0; this.joy.active = false; if (this.onJoyRelease) this.onJoyRelease(); },
  // Raw intent in screen space: x right, y down (towards the camera). Length ≤ 1.
  axes() {
    let x = 0, y = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    const kl = Math.hypot(x, y); if (kl > 0) { x /= kl; y /= kl; }   // diagonal = same speed as straight
    let mag = kl > 0 ? 1 : 0;
    if (this.joy.active) { const jl = Math.hypot(this.joy.x, this.joy.y); if (jl > .12 && jl >= mag * .99) { x = this.joy.x / jl; y = this.joy.y / jl; mag = Math.min(1, jl); } }
    return { x: x * mag, y: y * mag, mag, run: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || (this.joy.active && Math.hypot(this.joy.x, this.joy.y) > .92) };
  },
  // World-space XZ direction for the current camera: W = away from the camera, D = camera right.
  moveVector(cam) {
    const a = this.axes(); if (a.mag === 0) return { x: 0, z: 0, mag: 0, run: false };
    let fx = 0, fz = -1;
    if (cam) { const e = cam.matrixWorld.elements; fx = -e[8]; fz = -e[10]; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
    const rx = -fz, rz = fx; // camera right on the ground plane
    return { x: rx * a.x - fx * a.y, z: rz * a.x - fz * a.y, mag: a.mag, run: a.run };
  },
};

let installed = false;
export function installInput(onAnyKey) {
  if (installed) return; installed = true; // guards against double registration
  addEventListener('keydown', e => {
    const code = keyCodeOf(e); input.stats.down++;
    if (input.capture) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; input.muted.add(code); input.capture(code); return; }
    if (isTextEntry(e.target)) return;
    // Dropdowns in menus keep their own arrow/enter navigation; movement is blocked while menus are open anyway.
    if (e.target && e.target.tagName === 'SELECT' && !['Escape', 'Tab'].includes(code)) return;
    if (GAME_KEYS.has(code) && (SCROLL_KEYS.has(code) || (e.target && e.target.tagName === 'INPUT'))) e.preventDefault(); // stop sliders/page from eating game keys
    if (input.muted.has(code)) { if (e.repeat) return; input.muted.delete(code); } // fresh press after a reset
    if (!input.keys.has(code)) { input.keys.add(code); input.hits.add(code); }
    if (onAnyKey) onAnyKey(code);
  }, true);
  addEventListener('keyup', e => {
    const code = keyCodeOf(e); input.stats.up++;
    input.keys.delete(code); input.muted.delete(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') { input.keys.delete('ShiftLeft'); input.keys.delete('ShiftRight'); }
    if (code.startsWith('Meta') || code.startsWith('OS')) input.reset('meta'); // macOS drops letter keyups while ⌘ is held
  }, true);
  addEventListener('blur', () => input.reset('blur'));
  addEventListener('pagehide', () => input.reset('pagehide'));
  addEventListener('contextmenu', () => input.reset('contextmenu'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) input.reset('hidden'); });
}
