// Procedural audio: SFX, ambience and a small sequencer for region music.
import { Score } from './score.js';
const THEMES = {
  title:   { bpm: 72, root: 50, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], lead: 'triangle', arp: 'sine', drums: 0, seed: 3, bright: 1 },
  village: { bpm: 88, root: 55, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], lead: 'triangle', arp: 'triangle', drums: 0, seed: 11, bright: 1 },
  forest:  { bpm: 80, root: 52, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 6, 3, 4], lead: 'sine', arp: 'triangle', drums: 0, seed: 21, bright: .8 },
  valley:  { bpm: 92, root: 50, scale: [0, 2, 4, 7, 9], prog: [0, 4, 5, 3], lead: 'triangle', arp: 'sine', drums: 0, seed: 31, bright: .9 },
  western: { bpm: 104, root: 52, scale: [0, 3, 5, 6, 7, 10], prog: [0, 3, 4, 0], lead: 'square', arp: 'triangle', drums: 1, seed: 41, bright: .7 },
  cliff:   { bpm: 96, root: 57, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 4, 0], lead: 'triangle', arp: 'sine', drums: 0, seed: 51, bright: .9 },
  snow:    { bpm: 70, root: 59, scale: [0, 2, 3, 7, 8], prog: [0, 5, 3, 4], lead: 'sine', arp: 'sine', drums: 0, seed: 61, bright: 1.2 },
  ruins:   { bpm: 76, root: 48, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], lead: 'triangle', arp: 'sine', drums: 0, seed: 71, bright: .6 },
  magic:   { bpm: 84, root: 60, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 3, 5, 4], lead: 'sine', arp: 'triangle', drums: 0, seed: 81, bright: 1.3 },
  dragon:  { bpm: 112, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], lead: 'sawtooth', arp: 'triangle', drums: 1, seed: 91, bright: .6 },
  abyss:   { bpm: 66, root: 43, scale: [0, 1, 3, 6, 7, 10], prog: [0, 1, 3, 0], lead: 'sine', arp: 'sine', drums: 0, seed: 101, bright: .4 },
  battle:  { bpm: 138, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], lead: 'square', arp: 'sawtooth', drums: 2, seed: 7, bright: .8 },
  boss:    { bpm: 150, root: 45, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], lead: 'sawtooth', arp: 'square', drums: 3, seed: 13, bright: .7 },
  hollow:  { bpm: 78, root: 51, scale: [0, 2, 3, 6, 7, 8, 11], prog: [0, 5, 1, 4], lead: 'triangle', arp: 'triangle', drums: 0, seed: 111, bright: .7 },
  plains:  { bpm: 90, root: 53, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 6, 0], lead: 'triangle', arp: 'sine', drums: 1, seed: 121, bright: .9 },
  arena:   { bpm: 100, root: 48, scale: [0, 2, 4, 7, 9, 11], prog: [0, 3, 5, 4], lead: 'triangle', arp: 'triangle', drums: 1, seed: 131, bright: 1 },
  boss_ancienttreant:   { bpm: 104, root: 40, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 6, 4], lead: 'triangle', arp: 'triangle', drums: 2, seed: 201, bright: .7, lift: 2 },
  boss_abandonedmayor:  { bpm: 126, root: 51, scale: [0, 2, 3, 6, 7, 8, 11], prog: [0, 4, 1, 4], lead: 'square', arp: 'triangle', drums: 2, seed: 211, bright: .8, lift: 1 },
  boss_peaktitan:       { bpm: 92, root: 36, scale: [0, 3, 5, 7, 10], prog: [0, 0, 3, 4], lead: 'sawtooth', arp: 'sawtooth', drums: 3, seed: 221, bright: .5, lift: 3 },
  boss_frostemperor:    { bpm: 112, root: 47, scale: [0, 2, 3, 7, 8, 11], prog: [0, 5, 2, 4], lead: 'sine', arp: 'sine', drums: 2, seed: 231, bright: 1.2, lift: 2 },
  boss_eternalsentinel: { bpm: 132, root: 45, scale: [0, 2, 4, 6, 8, 10], prog: [0, 2, 4, 1], lead: 'square', arp: 'square', drums: 2, seed: 241, bright: .8, lift: 2 },
  boss_solarcolossus:   { bpm: 118, root: 41, scale: [0, 1, 4, 5, 7, 8, 11], prog: [0, 1, 4, 0], lead: 'sawtooth', arp: 'triangle', drums: 3, seed: 251, bright: .8, lift: 1 },
  boss_crystalqueen:    { bpm: 138, root: 54, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 5, 4], lead: 'sine', arp: 'triangle', drums: 2, seed: 261, bright: 1.3, lift: 3 },
  boss_vorath:          { bpm: 152, root: 38, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 5, 1, 6], lead: 'sawtooth', arp: 'sawtooth', drums: 3, seed: 271, bright: .6, lift: 2 },
  boss_abyssalking:     { bpm: 84, root: 33, scale: [0, 1, 3, 6, 7, 10], prog: [0, 1, 0, 3], lead: 'sawtooth', arp: 'sine', drums: 3, seed: 281, bright: .4, lift: -1 },
  boss_eternalsovereign:{ bpm: 144, root: 43, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 5, 3, 4], lead: 'triangle', arp: 'square', drums: 3, seed: 291, bright: 1, lift: 2 },
  finale:  { bpm: 76, root: 55, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 4, 5, 3], lead: 'triangle', arp: 'sine', drums: 0, seed: 301, bright: 1.2 },
  range:   { bpm: 96, root: 55, scale: [0, 2, 4, 7, 9], prog: [0, 4, 5, 3], lead: 'triangle', arp: 'triangle', drums: 1, seed: 17, bright: 1 },
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

export class GameAudio {
  constructor() { this.ctx = null; this.theme = null; this.step = 0; this.next = 0; this.vol = { music: .45, sfx: .7 }; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = .9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.mus = c.createGain(); this.sfx = c.createGain(); this.amb = c.createGain();
    this.mus.connect(this.master); this.sfx.connect(this.master); this.amb.connect(this.master);
    // reverb-ish delay for music
    const dl = c.createDelay(); dl.delayTime.value = .27; const fb = c.createGain(); fb.gain.value = .28; const wet = c.createGain(); wet.gain.value = .25;
    this.musBus = c.createGain(); this.musBus.connect(this.mus); this.musBus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.mus);
    const len = c.sampleRate * 2; const nb = c.createBuffer(1, len, c.sampleRate); const d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.applyVol();
    this._ambNodes = {};
    setInterval(() => this.tick(), 25);
  }
  setVol(m, s) { this.vol.music = m; this.vol.sfx = s; this.applyVol(); }
  applyVol() { if (!this.ctx) return; this.mus.gain.value = this.vol.music * .5; this.sfx.gain.value = this.vol.sfx; this.amb.gain.value = this.vol.sfx * .5; }
  noise(t, dur, { type = 'lowpass', f = 1000, f2 = null, q = 1, g = .3, attack = .005, dest = null } = {}) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(gn); gn.connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  tone(t, f, dur, { wave = 'sine', g = .2, f2 = null, attack = .005, dest = null, detune = 0 } = {}) {
    const c = this.ctx; const o = c.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(dest || this.sfx); o.start(t); o.stop(t + dur + .05);
  }
  play(name, p = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime + .005;
    switch (name) {
      case 'discover': [587, 740, 880, 1175].forEach((f, i) => this.tone(t + i * .1, f, .6, { wave: 'sine', g: .09 })); break;
      case 'throw': this.noise(t, .22, { type: 'bandpass', f: 2400, f2: 500, q: 1.4, g: .35 }); this.tone(t, 300, .12, { wave: 'triangle', g: .05, f2: 120 }); break;
      case 'whir': this.noise(t, .07, { type: 'bandpass', f: 1600 * p, q: 3, g: .08 }); break;
      case 'wood': this.tone(t, 190, .14, { g: .5, f2: 80 }); this.noise(t, .06, { f: 2500, g: .35 }); this.noise(t, .25, { type: 'bandpass', f: 420, q: 4, g: .15 }); break;
      case 'flesh': this.tone(t, 140, .16, { g: .45, f2: 60 }); this.noise(t, .14, { f: 900, g: .4 }); break;
      case 'metal': [820, 1270, 1930, 2710].forEach((f, i) => this.tone(t, f * p, .5 - i * .08, { g: .12, wave: 'sine' })); this.noise(t, .05, { type: 'highpass', f: 3000, g: .3 }); break;
      case 'bounce': this.tone(t, 640 * p, .09, { wave: 'triangle', g: .18, f2: 380 }); this.noise(t, .04, { f: 3000, g: .15 }); break;
      case 'ground': this.noise(t, .16, { f: 500, g: .35 }); this.tone(t, 90, .1, { g: .2, f2: 50 }); break;
      case 'step': this.noise(t, .05, { type: 'bandpass', f: 600 + Math.random() * 500, q: 1.5, g: .06 * p }); break;
      case 'ui': this.tone(t, 880, .06, { wave: 'triangle', g: .1 }); break;
      case 'confirm': this.tone(t, 660, .07, { wave: 'triangle', g: .12 }); this.tone(t + .07, 990, .1, { wave: 'triangle', g: .12 }); break;
      case 'deny': this.tone(t, 220, .12, { wave: 'square', g: .06 }); this.tone(t + .1, 180, .15, { wave: 'square', g: .06 }); break;
      case 'coin': this.tone(t, 1320, .06, { wave: 'square', g: .06 }); this.tone(t + .06, 1760, .14, { wave: 'square', g: .06 }); break;
      case 'chest': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * .07, f, .3, { wave: 'triangle', g: .12 })); break;
      case 'levelup': [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(t + i * .08, f, .5, { wave: 'triangle', g: .13 })); this.noise(t + .4, .8, { type: 'highpass', f: 6000, g: .06, attack: .2 }); break;
      case 'roar': { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110 * p, t); o.frequency.linearRampToValueAtTime(70 * p, t + .9);
        const l = this.ctx.createOscillator(); l.frequency.value = 22; const lg = this.ctx.createGain(); lg.gain.value = 18; l.connect(lg); lg.connect(o.frequency);
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + 1);
        o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); l.start(t); o.stop(t + 1.05); l.stop(t + 1.05);
        this.noise(t, .9, { f: 700, g: .2, attack: .05 }); break; }
      case 'hurt': this.tone(t, 420, .2, { wave: 'square', g: .12, f2: 140 }); this.noise(t, .12, { f: 1200, g: .25 }); break;
      case 'dodge': this.noise(t, .18, { type: 'bandpass', f: 900, f2: 2400, q: 1, g: .2 }); break;
      case 'victory': [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(t + i * .12, f, i === 5 ? .9 : .2, { wave: 'square', g: .07 })); break;
      case 'defeat': [440, 415, 392, 330].forEach((f, i) => this.tone(t + i * .22, f, .4, { wave: 'triangle', g: .12 })); break;
      case 'perfect': [1568, 2093, 2637].forEach((f, i) => this.tone(t + i * .04, f, .6, { wave: 'sine', g: .1 })); break;
      case 'warn': this.tone(t, 880, .12, { wave: 'square', g: .05 }); this.tone(t + .15, 880, .12, { wave: 'square', g: .05 }); break;
      case 'break': this.noise(t, .5, { f: 1800, f2: 200, g: .45 }); this.tone(t, 120, .35, { g: .35, f2: 40 }); break;
      case 'breath': this.noise(t, 1.1, { type: 'bandpass', f: 600, f2: 1800, q: .7, g: .35, attack: .15 }); break;
      case 'slam': this.tone(t, 70, .4, { g: .6, f2: 30 }); this.noise(t, .35, { f: 600, g: .45 }); break;
      case 'swoosh': this.noise(t, .5, { type: 'bandpass', f: 400, f2: 3000, q: .8, g: .2, attack: .15 }); break;
      case 'splash': this.noise(t, .4, { type: 'bandpass', f: 1500, f2: 400, q: .6, g: .25 }); break;
      case 'zap': this.noise(t, .18, { type: 'bandpass', f: 3200 * p, q: 6, g: .25 }); this.tone(t, 1800, .08, { wave: 'square', g: .05, f2: 600 }); this.tone(t + .05, 2400, .06, { wave: 'square', g: .04, f2: 900 }); break;
      case 'fire': this.noise(t, .45, { type: 'bandpass', f: 700, f2: 1800, q: .7, g: .3, attack: .04 }); this.tone(t, 160, .3, { g: .15, f2: 60 }); break;
      case 'frost': [2637, 3136, 3520].forEach((f, i) => this.tone(t + i * .03, f * p, .35, { wave: 'sine', g: .06 })); this.noise(t, .2, { f: 5000, g: .12 }); break;
      case 'shatter': for (let i = 0; i < 5; i++) this.tone(t + i * .025, 2000 + Math.random() * 2500, .2, { wave: 'triangle', g: .05 }); this.noise(t, .15, { f: 4000, g: .2 }); break;
      case 'anvil': [520, 1180, 1760, 2650].forEach((f, i) => this.tone(t, f * p, .7 - i * .1, { g: .16 - i * .03, wave: 'sine' })); this.noise(t, .04, { f: 4000, g: .4 }); break;
      case 'forgeok': [523, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(t + i * .09, f, .7, { wave: 'triangle', g: .12 })); this.noise(t, .6, { type: 'bandpass', f: 3000, q: .5, g: .1 }); break;
      case 'forgefail': this.noise(t, .7, { f: 900, f2: 120, g: .35 }); [392, 330, 262].forEach((f, i) => this.tone(t + .1 + i * .16, f, .35, { wave: 'triangle', g: .1 })); break;
      case 'combo': this.tone(t, 660 * p, .08, { wave: 'triangle', g: .1 }); this.tone(t + .06, 990 * p, .14, { wave: 'triangle', g: .1 }); break;
      case 'equip': this.noise(t, .12, { type: 'bandpass', f: 3000, q: 2, g: .2 }); [1320, 1980].forEach((f, i) => this.tone(t + .05 + i * .05, f * p, .25, { wave: 'sine', g: .06 })); break;
      case 'magic': [880, 1109, 1319, 1760].forEach((f, i) => this.tone(t + i * .05, f, .4, { wave: 'sine', g: .07 })); break;
    }
  }
  // ---- ambience ----
  setAmbient({ wind = 0, water = 0, birds = 0, crickets = 0 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime;
    const ensure = (k, mk) => { if (!this._ambNodes[k]) this._ambNodes[k] = mk(); return this._ambNodes[k]; };
    const windN = ensure('wind', () => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = c.createGain(); g.gain.value = 0;
      const l = c.createOscillator(); l.frequency.value = .13; const lg = c.createGain(); lg.gain.value = 260; l.connect(lg); lg.connect(f.frequency); l.start(); s.connect(f); f.connect(g); g.connect(this.amb); s.start(); return g; });
    const waterN = ensure('water', () => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = .6; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.amb); s.start(); return g; });
    windN.gain.setTargetAtTime(wind * .5, now, .8); waterN.gain.setTargetAtTime(water * .35, now, .8);
    this.birds = birds; this.crickets = crickets;
  }
  // ---- music ----
  setMusic(key) {
    if (!this.ctx || this.themeKey === key || (key === 'title' && this.themeKey === 'reveal')) return; this.themeKey = key;
    if (this.score) { this.score.stop(key === 'reveal' ? .25 : .9); this.score = null; }
    if (key === 'opening' || key === 'reveal' || key === 'title') { this.theme = null; this.score = new Score(this.ctx, this.mus, key); return; } // written music: see score.js
    const th = THEMES[key] || THEMES.village; this.theme = th; this.step = 0; this.next = this.ctx.currentTime + .1;
    const r = rng(th.seed); this.melody = []; let deg = 0;
    for (let i = 0; i < 32; i++) { if (r() < .32) this.melody.push(null); else { deg = Math.max(-2, Math.min(9, deg + Math.floor(r() * 5) - 2)); this.melody.push(deg); } }
    this.arpPat = [0, 2, 4, 2, 0, 2, 4, 6].map(x => x + (r() < .3 ? 1 : 0));
  }
  // a boss theme grows with the fight: faster, one step higher, more drums
  musicPhase(p) { if (!this.theme) return; const th = THEMES[this.themeKey] || this.theme; this.theme = { ...th, bpm: th.bpm * (1 + .08 * (p - 1)), root: th.root + (p - 1) * (th.lift ?? 1), drums: Math.min(3, (th.drums || 1) + p - 1), arp: p >= 3 ? 'square' : th.arp }; }
  // creature voices: one formula, different numbers for every creature. v = [wave, Hz, wobble Hz, noise Hz]
  voice(v, kind, p = 1) {
    if (!this.ctx || !v) return; const c = this.ctx, t = c.currentTime + .005; const [wave, f0, wob, nf] = v; const f = f0 * p; const low = f0 < 200; const soft = wave === 'sine' || wave === 'triangle' ? 1 : .42;
    const K = { spawn: [[1, 1.35, .28], [1.3, .9, .4]], attack: [[1.1, 1.6, .16], [1.5, .8, .18]], special: [[1, 2, .45], [2, 1.5, .4]], hit: [[1.5, .7, .12]], defeat: [[1.2, .8, .3], [.95, .6, .35], [.7, .3, .7]], rare: [[1, 1.5, .18], [1.5, 2, .18], [2, 3, .5]], phase: [[.7, 1.4, .6], [1, .5, .8]] }[kind] || [[1, 1, .2]];
    let at = t; for (const [a, b, d0] of K) { const d = d0 * (low ? 1.5 : 1); const o = c.createOscillator(); o.type = wave; o.frequency.setValueAtTime(Math.max(28, f * a), at); o.frequency.exponentialRampToValueAtTime(Math.max(24, f * b), at + d); const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wob; lg.gain.value = f * .12; l.connect(lg); lg.connect(o.frequency);
      const g = c.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime((low ? .34 : .16) * soft, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + d); o.connect(g); g.connect(this.sfx); o.start(at); l.start(at); o.stop(at + d + .05); l.stop(at + d + .05); this.noise(at, d * .8, { type: 'bandpass', f: nf, f2: nf * b / a, q: 1.2, g: kind === 'hit' ? .1 : .07 }); at += d * .72; }
  }
  stopMusic() { this.theme = null; this.themeKey = null; if (this.score) { this.score.stop(.9); this.score = null; } }
  // one clear bell for every knife thrown from the title screen, always in tune with the music
  skyNote(n) { if (!this.score) return; const N = [74, 76, 78, 81, 83, 86, 88, 90, 93]; this.score.S.bell(this.ctx.currentTime + .01, N[((n % 9) + 9) % 9], .09, 2.6); }
  deg2midi(th, d, oct = 0) { const n = th.scale.length; const o = Math.floor(d / n); const i = ((d % n) + n) % n; return th.root + th.scale[i] + 12 * (o + oct); }
  tick() {
    if (!this.ctx) return; const c = this.ctx;
    // random ambience events
    if (this.birds && Math.random() < .012 * this.birds) { const t = c.currentTime; const f = 2500 + Math.random() * 1800; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(t + i * .09, f, .07, { f2: f * 1.3, g: .03, dest: this.amb }); }
    if (this.crickets && Math.random() < .03 * this.crickets) { const t = c.currentTime; for (let i = 0; i < 4; i++) this.tone(t + i * .045, 4200, .03, { g: .015, wave: 'square', dest: this.amb }); }
    if (this.score) this.score.run();
    const th = this.theme; if (!th) return;
    const spb = 60 / th.bpm / 2; // 8th notes
    while (this.next < c.currentTime + .15) {
      const t = this.next, s = this.step; const bar = Math.floor(s / 8) % th.prog.length; const chordDeg = th.prog[bar];
      const out = this.musBus;
      if (s % 8 === 0) { // pad + bass
        [0, 2, 4].forEach(k => this.tone(t, mtof(this.deg2midi(th, chordDeg + k, 0)), spb * 8, { wave: 'triangle', g: .03, attack: .3, dest: out, detune: (k - 1) * 6 }));
        this.tone(t, mtof(this.deg2midi(th, chordDeg, -2)), spb * 3.5, { wave: 'sine', g: .12, attack: .02, dest: out });
      }
      if (s % 8 === 4) this.tone(t, mtof(this.deg2midi(th, chordDeg + 4, -2)), spb * 2, { wave: 'sine', g: .08, dest: out });
      // arpeggio
      const ad = chordDeg + this.arpPat[s % 8];
      this.tone(t, mtof(this.deg2midi(th, ad, 1)), spb * .9, { wave: th.arp, g: th.arp === 'sawtooth' || th.arp === 'square' ? .012 : .035, dest: out });
      // melody: every 2 steps
      if (s % 2 === 0) { const m = this.melody[(s / 2) % 32]; if (m !== null) this.tone(t, mtof(this.deg2midi(th, chordDeg + m, 1)), spb * 1.8, { wave: th.lead, g: th.lead === 'sine' || th.lead === 'triangle' ? .05 : .018, dest: out, attack: .02 }); }
      // drums
      if (th.drums) {
        if (s % 4 === 0 || (th.drums > 1 && s % 8 === 6)) this.tone(t, 120, .18, { g: .25, f2: 40, dest: out });
        if (s % 4 === 2) this.noise(t, .12, { type: 'bandpass', f: 1800, q: .8, g: .08 * th.drums, dest: out });
        if (th.drums > 1) this.noise(t, .03, { type: 'highpass', f: 7000, g: .03, dest: out });
      }
      this.step++; this.next += spb;
    }
  }
}
export const audio = new GameAudio();
