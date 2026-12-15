// Training-ground level flow. Deliberately separate from the blacksmith's state machine (ForgeFlow in forge.js).
// IDLE → PLAYING → RESULT → ADVANCING → PLAYING … or RESULT → EXITING → IDLE. Each result can be answered exactly once.
const NEXT = { IDLE: ['PLAYING'], PLAYING: ['RESULT', 'EXITING'], RESULT: ['ADVANCING', 'EXITING'], ADVANCING: ['PLAYING'], EXITING: ['IDLE'] };
export class TrainingFlow {
  constructor() { this.state = 'IDLE'; this.level = 0; this.trace = []; }
  to(s) { if (!NEXT[this.state].includes(s)) return false; this.trace.push(this.state + '>' + s); if (this.trace.length > 40) this.trace.shift(); this.state = s; return true; }
  begin(level) { if (this.state !== 'IDLE' && this.state !== 'ADVANCING') this.state = 'IDLE'; this.level = level; return this.to('PLAYING'); }
  finish() { return this.to('RESULT'); }
  // The level to load after 계속하기 (cleared: exactly the next one) or 다시 도전 (failed: the same one). null when already answered.
  advance(cleared) { const n = cleared ? this.level + 1 : this.level; return n <= 30 && this.to('ADVANCING') ? n : null; }
  exit() { return this.to('EXITING'); }
  reset() { this.state = 'IDLE'; this.level = 0; }
}
