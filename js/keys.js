// Rebindable throwing controls (Settings → 조작 키). Pure data + helpers; the bindings are stored in settings.keys.
export const ACTIONS = [
  ['powDown', '투척 세기 감소'], ['powUp', '투척 세기 증가'], ['angDown', '투척 각도 감소'], ['angUp', '투척 각도 증가'],
  ['throw', '투척'], ['dodge', '회피'], ['left', '뒤로 이동'], ['right', '앞으로 이동'],
];
export const DEFAULT_KEYS = { powDown: 'KeyQ', powUp: 'KeyE', angDown: 'KeyS', angUp: 'KeyW', throw: 'Space', dodge: 'ShiftLeft', left: 'KeyA', right: 'KeyD' };
// The arrow keys also work, but only while the player has not bound them to something else.
const ALT = { angDown: 'ArrowDown', angUp: 'ArrowUp', left: 'ArrowLeft', right: 'ArrowRight' };
const RESERVED = /^(Escape|Tab|Enter|NumpadEnter|KeyP|F\d+|Meta.*|OS.*|Control.*|Alt.*|ContextMenu|CapsLock|Process|Lang\d|Backquote|PrintScreen|)$/;
export const normKey = c => (c === 'ShiftRight' ? 'ShiftLeft' : c);
export const actionName = a => (ACTIONS.find(x => x[0] === a) || [])[1] || a;

// Anything missing, malformed or duplicated falls back to the complete default layout, so two actions can never share a key.
export function cleanKeys(k) {
  const out = {}; const seen = new Set();
  for (const [a] of ACTIONS) { const c = normKey(k && typeof k[a] === 'string' ? k[a] : DEFAULT_KEYS[a]); if (RESERVED.test(c) || seen.has(c)) return { ...DEFAULT_KEYS }; seen.add(c); out[a] = c; }
  return out;
}
// → { keys } when the key can be used, { error } with the reason when it cannot.
export function rebind(keys, action, code) {
  code = normKey(code); if (RESERVED.test(code)) return { error: `${keyName(code) || '이 키'}는 게임에서 따로 쓰는 키라 지정할 수 없습니다.` };
  const used = ACTIONS.find(([a]) => a !== action && keys[a] === code); if (used) return { error: `${keyName(code)} 키는 이미 「${used[1]}」에 사용 중입니다.` };
  return { keys: { ...keys, [action]: code } };
}
export function keyName(c) {
  const n = { Space: 'Space', ShiftLeft: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert' }[c];
  return n || String(c || '').replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}
const codes = (keys, a) => { const l = [keys[a]]; if (keys[a] === 'ShiftLeft') l.push('ShiftRight'); if (ALT[a] && !Object.values(keys).includes(ALT[a])) l.push(ALT[a]); return l; };
export const actHeld = (input, keys, a) => codes(keys, a).some(c => input.held(c));
export const actPressed = (input, keys, a) => codes(keys, a).some(c => input.pressed(c));
