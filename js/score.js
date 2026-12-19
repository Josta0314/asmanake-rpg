// The written music of the opening and the title screen. Everything else in the game uses the small sequencer in audio.js.
// One tune (D A G E | F E D) is told five ways: bells, full orchestra, a music box that runs down, a lone flute, and at last in the major when the knife reaches the star.
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const BAR = 3.025; // eight bars of the film end exactly where the logo appears (24.2 s)

// ---------- instruments: every one takes (S, start, midi or list, length, level, brightness) ----------
export class Stage {
  constructor(ctx, dest, level = 1) {
    this.c = ctx; this.out = ctx.createGain(); this.out.gain.value = level; this.out.connect(dest); this.dry = ctx.createGain(); this.dry.gain.value = .8; this.dry.connect(this.out);
    if (!ctx._hall) { const n = Math.floor(ctx.sampleRate * 3.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const u = i / n; y += ((Math.random() * 2 - 1) - y) * (.75 - u * .6); d[i] = y * Math.pow(1 - u, 2.6) * Math.min(1, i / 900); } } ctx._hall = b; const m = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), e = m.getChannelData(0); for (let i = 0; i < e.length; i++) e[i] = Math.random() * 2 - 1; ctx._hiss = m; }
    const r = ctx.createConvolver(); r.buffer = ctx._hall; this.wet = ctx.createGain(); this.wet.gain.value = .85; this.wet.connect(r); r.connect(this.out);
  }
  fade(s = .8) { const t = this.c.currentTime, g = this.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + s); setTimeout(() => this.out.disconnect(), s * 1000 + 200); }
  env(t, a, hold, r, g, send = .5, pan = 0) { const c = this.c, n = c.createGain(), w = c.createGain(); n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + a); n.gain.setValueAtTime(g, t + Math.max(a, hold)); n.gain.setTargetAtTime(0, t + Math.max(a, hold), r / 3.2); w.gain.value = send; let o = n; if (pan && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; n.connect(o); } o.connect(this.dry); o.connect(w); w.connect(this.wet); return n; }
  osc(type, f, t, end, to, det = 0, vib = 0) { const c = this.c, o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; if (vib) { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = 5.1 + Math.random() * .5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vib, t + .7); l.connect(g); g.connect(o.detune); l.start(t); l.stop(end); } o.connect(to); o.start(t); o.stop(end); return o; }
  filt(type, f, q, to) { const n = this.c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; }
  strings(t, N, d, g = .05, b = 1500, a = .55) { const r = 1, end = t + d + r * 2; N.forEach((m, i) => { const e = this.env(t, a, d, r, g, .6, (i / Math.max(1, N.length - 1) - .5) * .8), f = this.filt('lowpass', b * .45, .4, e); f.frequency.setValueAtTime(b * .45, t); f.frequency.linearRampToValueAtTime(b, t + Math.min(d, a * 2)); for (const k of [-8, 7]) this.osc('sawtooth', hz(m), t, end, f, k + i, 9); }); }
  swell(t, N, d, g = .06, b = 2400) { const end = t + d + .5; N.forEach((m, i) => { const e = this.env(t, d * .95, d, .5, g, .6, (i % 2 - .5) * .6), f = this.filt('lowpass', 300, .5, e); f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(b, t + d); for (const k of [-9, 8]) this.osc('sawtooth', hz(m), t, end, f, k, 8); }); }
  choir(t, N, d, g = .05, a = .8) { const end = t + d + 2.2; N.forEach((m, i) => { const e = this.env(t, a, d, 1.4, g, 1, (i / Math.max(1, N.length - 1) - .5) * .9), src = this.c.createGain(); for (const [f, q, v] of [[640, 5, 1], [1090, 7, .5], [2500, 8, .16]]) { const x = this.c.createGain(); x.gain.value = v * 2.2; x.connect(e); src.connect(this.filt('bandpass', f, q, x)); } const lo = this.filt('lowpass', 420, .3, e); src.connect(lo); for (const k of [-11, 4, 12]) { this.osc('sawtooth', hz(m), t, end, src, k + i * 2, 16); } }); }
  brass(t, m, d, g = .07, b = 2300) { const end = t + d + .6, e = this.env(t, .07, d, .35, g, .45, -.15), f = this.filt('lowpass', 400, 1, e); f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(b, t + .16); f.frequency.linearRampToValueAtTime(b * .6, t + d); for (const k of [-5, 5]) this.osc('sawtooth', hz(m), t, end, f, k, 6); this.osc('triangle', hz(m - 12), t, end, f); }
  flute(t, m, d, g = .1) { const end = t + d + .5, e = this.env(t, .09, d, .3, g, .8, .1); this.osc('sine', hz(m), t, end, e, 0, 14); const h = this.c.createGain(); h.gain.value = .16; h.connect(e); this.osc('triangle', hz(m + 12), t, end, h, 0, 14); this.hiss(t, d, hz(m) * 2, 3, g * .1, .05); }
  pluck(t, m, g = .09, d = 1.5, pan = 0) { const e = this.env(t, .004, .005, d, g, .55, pan); this.osc('triangle', hz(m), t, t + d * 1.6, e); const h = this.env(t, .003, .004, d * .35, g * .4, .4, pan); this.osc('sine', hz(m + 12), t, t + d, h); }
  bell(t, m, g = .08, d = 3, pan = 0) { [[1, 1, 1], [2, .5, .7], [2.76, .34, .45], [5.4, .16, .22]].forEach(([k, v, l]) => this.osc('sine', hz(m) * k, t, t + d * l * 1.7, this.env(t, .003, .004, d * l, g * v, .9, pan))); }
  low(t, m, d, g = .16) { const e = this.env(t, .12, d, .6, g, .12); this.osc('sine', hz(m), t, t + d + 1.2, e); const h = this.c.createGain(); h.gain.value = .22; h.connect(e); this.osc('triangle', hz(m + 12), t, t + d + 1.2, h); }
  drum(t, g = .5, f = 88) { const e = this.env(t, .003, .01, .55, g, .4), o = this.osc('sine', f, t, t + 1.1, e); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * .52, t + .32); this.hiss(t, .03, 420, .6, g * .5, .002, 'lowpass', .18); }
  hiss(t, d, f, q, g, a = .01, type = 'bandpass', r = .3, f2 = 0, send = .5) { const s = this.c.createBufferSource(); s.buffer = this.c._hiss; s.loop = true; const e = this.env(t, a, d, r, g, send), n = this.filt(type, f, q, e); if (f2) { n.frequency.setValueAtTime(f, t); n.frequency.exponentialRampToValueAtTime(f2, t + d); } s.connect(n); s.start(t, Math.random()); s.stop(t + d + r * 2); }
}

// ---------- the opening, written against the seconds of the film ----------
const opening = () => {
  const E = [], at = (t, k, ...a) => E.push([t, k, a]);
  // A. the turning sky: an open fifth, far bells say the tune
  at(0, 'low', 26, 8.6, .15); at(0, 'strings', [50, 57], 5.8, .03, 700, 2); at(1.4, 'choir', [62, 69], 5.6, .022, 2.4);
  [[.5, 74], [1.25, 81], [2, 79], [2.75, 76], [3.55, 77], [4.3, 76], [5.05, 74]].forEach(([t, m], i) => { at(t, 'bell', m, .085, 3.4, i % 2 ? .35 : -.35); at(t + .375, 'bell', m + 12, .02, 2, i % 2 ? -.6 : .6); });
  at(3.02, 'strings', [53, 58, 65], 2.8, .032, 1000, 1.2); at(6, 'swell', [48, 55, 64, 67, 72], 1.9, .045, 2600); at(6.2, 'hiss', 1.7, 5200, .5, .05, 1.6, 'highpass', .5); [60, 64, 67, 72, 76, 79, 84, 88].forEach((m, i) => at(6.9 + i * .125, 'pluck', m, .06, 1.2, -.6 + i * .17));
  // B. over the clouds: the whole orchestra, a knife rises on almost every beat
  const b = BAR / 4, B = 7.94; const full = (t, root, ch, d) => { at(t, 'low', root, d, .2); at(t, 'strings', ch, d, .056, 2500, .12); at(t, 'choir', ch.slice(1).map(m => m + 12), d, .036, .25); ch.concat(ch.map(m => m + 12)).forEach((m, i) => { for (let r = 0; r * b * 2 < d - .1; r++) at(t + r * b * 2 + i * b / 4, 'pluck', m + 12, .035, .9, (i % 4 - 1.5) * .4); }); };
  full(B, 29, [53, 60, 65, 69], b * 3.6); full(B + b * 4, 24, [55, 60, 64, 67], b * 1.8); full(B + b * 6, 26, [57, 62, 65, 69], b * 1.5);
  [[0, 69, 1], [1, 76, 1], [2, 74, 1], [3, 72, 1], [4, 72, 1], [5, 71, .5], [5.5, 72, .5], [6, 69, 1.4]].forEach(([k, m, d]) => { at(B + k * b, 'brass', m - 12, d * b * .92, .078, 2700); at(B + k * b, 'strings', [m, m + 12], d * b * .95, .03, 3200, .08); });
  for (const [k, g] of [[0, .62], [1.5, .3], [2, .42], [3, .3], [3.5, .34], [4, .55], [5.5, .3], [6, .5]]) at(B + k * b, 'drum', g, k % 4 ? 96 : 76); at(B, 'hiss', .05, 4800, .4, .12, .004, 'highpass', 1.6);
  // C. the sky slows: a music box running down, each note later than the last
  at(13.5, 'strings', [50, 55, 58], 4.4, .026, 650, .9); at(13.5, 'low', 31, 3.4, .12); let t = 13.6, gap = .3; [86, 93, 91, 88, 89, 88, 86, 81, 79, 74].forEach((m, i) => { at(t, 'bell', m, .062 - i * .003, 1.5, (i % 3 - 1) * .3); at(t, 'pluck', m - 12, .03, 1); t += gap; gap *= 1.16; });
  // D. one person sets out: a flute alone, then everything leans toward the throw
  at(18.6, 'strings', [46, 53, 62], 2.5, .03, 900, .8); at(18.6, 'low', 34, 2.4, .12); [[18.85, 74, .5], [19.4, 81, .6], [20.05, 79, .4], [20.5, 77, .3], [20.85, 76, .45]].forEach(([x, m, d]) => at(x, 'flute', m, d, .085));
  at(21.15, 'swell', [45, 52, 57, 62, 64, 69], 1.8, .05, 3600); at(21.15, 'low', 33, 1.7, .17); at(21.3, 'flute', 79, 1.3, .07); [0, .45, .8, 1.08, 1.3, 1.47, 1.6, 1.71].forEach((x, i) => at(21.15 + x, 'drum', .14 + i * .055, 92)); at(21.3, 'hiss', 1.62, 900, .7, .07, 1.5, 'bandpass', .12, 5200);
  at(22.98, 'choir', [86, 93], .9, .014, .5); at(23, 'bell', 98, .03, 2.4); // the throw: only the air
  return E.sort((x, y) => x[0] - y[0]);
};

// ---------- the star is reached: the same tune in the major, then it settles into the title ----------
const finale = () => {
  const E = [], at = (t, k, ...a) => E.push([t, k, a]), b = .78;
  at(0, 'drum', .95, 62); at(0, 'drum', .6, 98); at(0, 'hiss', .08, 4200, .4, .2, .004, 'highpass', 3); at(0, 'bell', 62, .13, 5); at(0, 'bell', 74, .1, 5, .3); at(0, 'bell', 81, .07, 4, -.3);
  const ch = (k, root, N, d) => { at(k * b, 'low', root, d * b, .22); at(k * b, 'strings', N, d * b, .046, 2700, .05); at(k * b, 'choir', N.slice(1).map(m => m + 12), d * b, .032, .08); };
  ch(0, 26, [50, 57, 62, 66], 3.8); ch(4, 31, [55, 59, 62, 67], 1.9); ch(6, 33, [52, 57, 61, 64], 1.9); ch(8, 26, [50, 57, 62, 66, 69], 5);
  [[0, 74, 1], [1, 81, 1], [2, 79, 1], [3, 78, 1], [4, 79, 1], [5, 78, .5], [5.5, 76, .5], [6, 76, 1], [7, 73, 1], [8, 74, 4]].forEach(([k, m, d]) => { at(k * b, 'brass', m - 12, d * b * .94, .07, 2700); at(k * b, 'strings', [m, m + 12], d * b, .034, 3800, .06); });
  [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => at(b * .5 + i * .1, 'pluck', m, .06, 1.4, -.7 + i * .2)); for (const [k, g] of [[2, .34], [3.5, .25], [4, .55], [6, .5], [7, .3], [7.5, .36], [8, .75]]) at(k * b, 'drum', g, 78); at(6.4 * b, 'hiss', 1.2, 5200, .4, .07, 1.15, 'highpass', 1.4);
  return E.sort((x, y) => x[0] - y[0]);
};
const FIN = .78 * 12; // beats until the loop takes over

// ---------- the title: sixteen quiet bars, round and round ----------
const TB = 60 / 76, LOOP = TB * 64;
const title = () => {
  const E = [], at = (k, n, ...a) => E.push([k * TB, n, a]);
  const CH = [[26, [57, 62, 66]], [35, [54, 59, 62]], [31, [55, 59, 62]], [33, [52, 57, 61]], [30, [54, 57, 61]], [31, [55, 59, 64]], [28, [52, 55, 59]], [33, [57, 62, 64]], [31, [55, 59, 62]], [33, [57, 61, 64]], [30, [54, 57, 61]], [35, [54, 59, 62]], [28, [55, 59, 64]], [33, [52, 57, 61]], [26, [57, 62, 66]], [26, [57, 62, 64]]];
  CH.forEach(([r, N], i) => { const k = i * 4, late = i >= 8; at(k, 'low', r, TB * 3.7, .13); at(k, 'strings', N, TB * 3.9, late ? .03 : .022, late ? 1500 : 950, .9); if (late && i < 14) at(k, 'choir', [N[1] + 12, N[2] + 12], TB * 3.8, .016, 1); [0, 1, 2, 1, 3, 2, 1, 2].forEach((x, j) => at(k + j * .5, 'pluck', (x === 3 ? N[0] + 12 : N[x]) + 12, j ? .034 : .046, 1.3, (j % 4 - 1.5) * .35)); });
  const tune = (o, kind, g) => [[0, 74, 1.5], [1.5, 81, 1.5], [3, 79, 1], [4, 78, 1], [5, 76, 1], [6, 74, 2], [8, 71, 1.5], [9.5, 74, 1.5], [11, 79, 1], [12, 76, 3], [16, 78, 1.5], [17.5, 81, 1.5], [19, 85, 1], [20, 83, 1.5], [21.5, 79, 1.5], [23, 78, 1], [24, 76, 1], [25, 78, 1], [26, 79, 1], [27, 74, 1], [28, 76, 3]].forEach(([k, m, d]) => kind === 'flute' ? at(o + k, 'flute', m, d * TB * .92, g) : at(o + k, 'strings', [m, m - 12], d * TB * .96, g, 2600, .14));
  tune(0, 'flute', .06); [[32, 83, 2], [34, 81, 1], [35, 79, 1], [36, 81, 3], [39, 78, 1], [40, 81, 2], [42, 78, 1], [43, 76, 1], [44, 78, 3], [47, 74, 1], [48, 79, 2], [50, 78, 1], [51, 76, 1], [52, 73, 2], [54, 76, 2], [56, 74, 5]].forEach(([k, m, d]) => { at(k, 'strings', [m, m - 12], d * TB * .96, .032, 2500, .16); at(k, 'bell', m, .018, 2); });
  [[0, 86], [14, 93], [30, 88], [46, 90], [56, 93], [58, 90], [60, 86]].forEach(([k, m], i) => at(k + .5, 'bell', m, .03, 3.4, i % 2 ? .5 : -.5)); for (const k of [32, 36, 40, 44, 48, 52]) at(k, 'drum', .17, 70);
  return E.sort((x, y) => x[0] - y[0]);
};

// ---------- player: the opening follows the film's own clock, the rest follows the sound card ----------
export class Score {
  constructor(ctx, dest, kind) { this.c = ctx; this.S = new Stage(ctx, dest, kind === 'title' ? 1 : 1.55); this.kind = kind; this.i = 0; this.E = kind === 'opening' ? opening() : kind === 'reveal' ? finale() : title(); this.t0 = ctx.currentTime + .03; if (kind !== 'opening') this.run(); }
  hit([, k, a], when) { this.S[k](when, ...a); }
  // film time in seconds; everything due within the next moment is written to the sound card
  film(t) { if (this.i === 0 && t > 1) while (this.i < this.E.length && this.E[this.i][0] < t - .02) this.i++; const now = this.c.currentTime; while (this.i < this.E.length && this.E[this.i][0] < t + .14) { const e = this.E[this.i++]; if (e[0] > t - .4) this.hit(e, now + .03 + Math.max(0, e[0] - t)); } }
  run() { if (this.kind === 'opening') return; const now = this.c.currentTime; for (;;) { if (this.i >= this.E.length) { const len = this.kind === 'reveal' ? FIN : LOOP; if (now < this.t0 + len - .4) return; this.t0 += len; if (this.kind === 'reveal') { this.kind = 'title'; this.E = title(); const g = this.S.out.gain; g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(1, this.t0 + 3); } this.i = 0; } const e = this.E[this.i], w = this.t0 + e[0]; if (w > now + .25) return; this.i++; if (w > now - .25) this.hit(e, Math.max(now, w)); } }
  stop(s) { this.S.fade(s); }
}
