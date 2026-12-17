// Part-based pixel monster rigs. Each part has its own transform, hit ellipses and zone (weak/body/armor/wing).
// Rigs are drawn facing RIGHT; the battle scene mirrors them so they face the player.
import { PX, ramp, col, shade, pack, seeded } from './pixel.js';

// ---------- affine helpers ----------
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const inv = m => { const det = m[0] * m[3] - m[1] * m[2]; return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]; };
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
function localM(p) { const c = Math.cos(p.rot), s = Math.sin(p.rot); const a = c * p.sx, b = s * p.sx, cc = -s * p.sy, d = c * p.sy; return [a, b, cc, d, p.x - (a * p.piv[0] + cc * p.piv[1]), p.y - (b * p.piv[0] + d * p.piv[1])]; }

export function mk(id, w, h, draw, o = {}) {
  const p = new PX(w, h); draw(p); p.outline(o.ol ?? .34);
  return { id, kind: 'img', img: p.toCanvas(), white: p.silhouette(pack(255, 255, 255)).toCanvas(), black: p.silhouette(pack(0, 0, 0)).toCanvas(), w, h, piv: o.piv || [w / 2, h / 2], bx: o.x || 0, by: o.y || 0, x: o.x || 0, y: o.y || 0, rot: 0, sx: 1, sy: 1, z: o.z || 0, parent: o.parent || null, hits: o.hits || [], label: o.label || id, armor: o.armor ? { hp: o.armor, max: o.armor } : null, broken: false, hidden: false, flash: 0, alpha: o.alpha ?? 1 };
}
export const RIGS = {}; // bestiary rigs register themselves here (art_*.js): one function per creature
export const H = (cx, cy, rx, ry, zone = 'body', mult = 1) => ({ cx, cy, rx, ry, zone, mult });

// ---------- ARCHETYPES ----------
function slime(def) {
  const [m, s, a] = def.pal; const M = ramp(m), A = ramp(a), S = ramp(s);
  const W = 56, Hh = 50; const parts = [];
  parts.push(mk('body', 44, 36, p => {
    p.shEll(22, 20, 20, 16, M, { clip: (x, y) => y < 34 });
    p.rect(4, 33, 36, 1, M[1]);
    p.shEll(14, 11, 5, 2.5, [M[3], M[4], M[4], pack(255, 255, 255)]);
    p.rect(27, 16, 2, 4, col('#1a1020')); p.rect(34, 16, 2, 4, col('#1a1020')); p.set(27, 16, col('#ffffff')); p.set(34, 16, col('#ffffff'));
    p.rect(30, 23, 3, 1, S[0]);
  }, { piv: [22, 35], x: 26, y: 48, z: 1, hits: [H(37, 26, 6, 6, 'weak', 2.2), H(22, 20, 20, 16, 'body', 1)], label: '몸통' }));
  parts.push(mk('core', 12, 12, p => { p.shEll(6, 6, 5, 5, A, { bias: .3 }); p.set(4, 4, pack(255, 255, 255)); }, { piv: [6, 6], x: 0, y: 0, z: 2, parent: 'body', label: '핵' }));
  parts[1].x = 37; parts[1].y = 26; parts[1].bx = 37; parts[1].by = 26;
  if (def.form === 'shroom') parts.push(mk('cap', 50, 22, p => { p.shEll(25, 14, 24, 12, ramp(m), { clip: (x, y) => y < 18 }); for (let i = 0; i < 7; i++) p.shEll(8 + i * 6, 6 + (i % 2) * 4, 2.5, 2, ramp('#fff4e0')); }, { piv: [25, 18], x: 22, y: 8, z: 3, parent: 'body', hits: [H(25, 12, 24, 10, 'body', .8)], label: '갓' }));
  return {
    W, H: Hh, parts, foot: 48,
    anim(r, st) {
      const b = r.p.body; const t = st.t; let sq = Math.sin(t * 4) * .06;
      if (st.state === 'windup') sq = -.18 * Math.min(1, st.k * 1.5) + Math.sin(t * 30) * .02;
      if (st.state === 'attack') sq = .12;
      if (st.state === 'hurt') sq = -.1;
      b.sy = 1 + sq; b.sx = 1 - sq * .8; b.y = b.by;
      r.p.core.sx = r.p.core.sy = 1 + Math.sin(t * 6) * .08;
    }
  };
}

function beast(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2 || a);
  const f = def.form; const MD = M.map(c => shade(c, .78));
  if (f === 'rex') return rex(def);
  const cfg = { wolf: { W: 96, H: 62, bw: 46, bh: 20, leg: 20, tail: 26 }, lizard: { W: 112, H: 50, bw: 56, bh: 16, leg: 12, tail: 40 }, ram: { W: 96, H: 68, bw: 48, bh: 26, leg: 18, tail: 8 } }[f];
  const { W, bw, bh, leg } = cfg; const Hh = cfg.H; const foot = Hh - 2;
  const bodyY = foot - leg - bh * .35; const bodyX = W * .46;
  const parts = [];
  const legPart = (id, x, far) => mk(id, 10, leg + 6, p => {
    const R = far ? MD : M; p.shLine(5, 3, 5, leg - 1, f === 'lizard' ? 3.2 : 3, R, 2.2); p.shEll(f === 'lizard' ? 7 : 6, leg + 1, 3.6, 2.4, far ? S.map(c => shade(c, .8)) : S);
    if (f === 'ram') p.rect(3, leg, 5, 2, col('#2a2420'));
  }, { piv: [5, 3], x, y: bodyY + bh * .2, z: far ? 0 : 3, label: '다리', hits: [H(5, leg / 2, 3, leg / 2, 'body', .7)] });
  parts.push(legPart('lbf', bodyX - bw * .3, true), legPart('lff', bodyX + bw * .3, true));
  parts.push(mk('tail', cfg.tail + 4, 14, p => {
    const R = f === 'ram' ? ramp('#f0ece4') : M; p.shLine(cfg.tail + 1, 4, 3, f === 'wolf' ? 9 : 7, f === 'lizard' ? 5 : 3.4, R, f === 'wolf' ? 2.6 : 1);
    if (f === 'wolf') p.shEll(5, 9, 3, 2.4, S);
  }, { piv: [cfg.tail + 1, 4], x: bodyX - bw * .46, y: bodyY - bh * .15, z: 1, label: '꼬리', hits: [H(cfg.tail * .5, 6, cfg.tail * .5, 4, 'body', .6)] }));
  parts.push(mk('body', bw + 4, bh + 6, p => {
    const cx = bw / 2 + 2, cy = bh / 2 + 3;
    if (f === 'ram') { const W2 = ramp('#efe8dc'); p.shEll(cx, cy, bw / 2, bh / 2, W2); const r = seeded(4); for (let i = 0; i < 40; i++) p.shEll(4 + r() * (bw - 4), 3 + r() * (bh - 2), 2.6, 2.2, W2, { clip: (x, y) => ((x - cx) / (bw / 2)) ** 2 + ((y - cy) / (bh / 2)) ** 2 < 1 }); }
    else {
      p.shEll(cx, cy, bw / 2, bh / 2, M);
      p.shEll(cx + 2, cy + bh * .22, bw * .38, bh * .26, S, { clip: (x, y) => y > cy + 1 });
      for (let i = 0; i < bw; i += 3) p.set(4 + i, cy - bh * .28 + Math.sin(i) * 1.5, M[1]);
      if (f === 'lizard') for (let i = 6; i < bw - 4; i += 5) p.poly([[i, cy - bh / 2 + 2], [i + 2, cy - bh / 2 - 4], [i + 4, cy - bh / 2 + 2]], A[2]);
      if (f === 'wolf') for (let i = 0; i < 6; i++) p.line(bw * .6 + i * 2, cy - bh / 2 + 2, bw * .6 + i * 2 + 1, cy - bh / 2 - 1, M[3]);
    }
  }, { piv: [bw / 2 + 2, bh / 2 + 3], x: bodyX, y: bodyY, z: 2, label: '몸통', hits: [H(bw / 2 + 2, bh / 2 + 3, bw / 2, bh / 2, def.weak === 'body' ? 'weak' : 'body', def.weak === 'body' ? 1.8 : 1)] }));
  parts.push(legPart('lbn', bodyX - bw * .26, false), legPart('lfn', bodyX + bw * .34, false));
  // head
  const hw = f === 'lizard' ? 30 : 28, hh = f === 'ram' ? 26 : 20;
  parts.push(mk('head', hw + 4, hh + 4, p => {
    if (f === 'wolf') {
      p.poly([[7, 6], [9, -2], [13, 6]], M[1]); p.poly([[11, 6], [14, -1], [17, 7]], M[2]); p.set(13, 3, A[1]);
      p.shEll(11, 12, 9, 8, M); p.shEll(22, 15, 9, 4.5, M); p.shEll(21, 18, 7, 2.5, S);
      p.rect(29, 13, 2, 2, col('#141014')); p.rect(15, 10, 3, 2, A[3]); p.set(17, 10, pack(255, 255, 255));
    } else if (f === 'lizard') {
      p.shEll(11, 12, 10, 7, M); p.shEll(23, 13, 10, 5, M); p.rect(16, 16, 15, 1, M[0]); p.rect(14, 8, 3, 2, A[3]); p.set(16, 8, pack(255, 255, 255)); p.rect(30, 11, 1, 1, col('#100c10'));
    } else {
      p.shEll(13, 14, 9, 9, ramp('#e8e0d4')); p.shEll(21, 17, 6, 5, ramp('#d8ccc0')); p.rect(25, 16, 2, 1, col('#201818')); p.rect(16, 12, 2, 2, col('#201818'));
    }
  }, { piv: [6, hh * .6], x: bodyX + bw * .44, y: bodyY - bh * .25, z: 4, label: '머리', hits: [H(hw * .55, hh * .6, hw * .48, hh * .42, def.weak === 'head' ? 'weak' : 'body', def.weak === 'head' ? 2 : 1)] }));
  if (f === 'ram') parts.push(mk('horn', 22, 22, p => { const R = A; for (let i = 0; i < 26; i++) { const t = i / 26 * Math.PI * 1.6; p.shEll(11 + Math.cos(t + 2) * 7 * (1 - i / 60), 11 + Math.sin(t + 2) * 7 * (1 - i / 60), 3.4 - i * .07, 3.4 - i * .07, R); } }, { piv: [11, 11], x: 12, y: 9, z: 5, parent: 'head', label: '뿔(단단함)', hits: [H(11, 11, 10, 10, 'armor', 0)] }));
  if (f !== 'ram') parts.push(mk('jaw', 20, 8, p => { p.shEll(9, 3, 9, 3, S); for (let x = 3; x < 18; x += 3) p.set(x, 1, pack(255, 255, 255)); }, { piv: [2, 2], x: 12, y: 17, z: 3.5, parent: 'head', label: '턱', hits: [] }));
  return {
    W, H: Hh, parts, foot,
    anim(r, st) {
      const t = st.t, P = r.p; const walk = st.moving ? t * 9 : 0; const amp = st.moving ? .5 : .05;
      const bob = st.moving ? Math.abs(Math.sin(walk)) * 1.5 : Math.sin(t * 2.4) * .8;
      P.body.y = P.body.by - bob; P.body.rot = 0;
      for (const [id, ph] of [['lbf', 0], ['lff', Math.PI], ['lbn', Math.PI], ['lfn', 0]]) { P[id].rot = Math.sin(walk + ph) * amp; P[id].y = P[id].by - bob * .5; }
      P.tail.rot = Math.sin(t * 3) * .25 + (st.state === 'windup' ? -.4 : 0); P.tail.y = P.tail.by - bob;
      let hr = Math.sin(t * 2) * .05, jaw = 0, hx = 0;
      if (st.state === 'windup') { hr = -.25 + Math.sin(t * 40) * .03; P.body.rot = -.06; jaw = .4; hx = -3; }
      if (st.state === 'attack') { hr = .25; jaw = .7; hx = 4; }
      if (st.state === 'hurt') { hr = -.3; hx = -2; }
      P.head.rot = hr; P.head.x = P.head.bx + hx; P.head.y = P.head.by - bob;
      if (P.jaw) P.jaw.rot = jaw;
    }
  };
}

function rex(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2); const MD = M.map(c => shade(c, .75));
  const W = 230, Hh = 210, foot = 206; const parts = [];
  const legP = (id, x, far) => mk(id, 40, 80, p => { const R = far ? MD : M; p.shLine(20, 10, 18, 40, 15, R, 10); p.shLine(18, 40, 22, 66, 9, R, 7); p.shEll(26, 70, 13, 6, R); for (let i = 0; i < 3; i++) p.poly([[30 + i * 4, 70], [36 + i * 4, 74], [30 + i * 4, 75]], col('#f0e8d0')); }, { piv: [20, 10], x, y: 126, z: far ? 0 : 4, label: '다리', hits: [H(20, 38, 12, 30, 'body', .7)] });
  parts.push(legP('lbf', 92, true));
  parts.push(mk('tail', 110, 50, p => { for (let i = 0; i <= 40; i++) { const t = i / 40; const x = 106 - t * 100, y = 12 + Math.sin(t * 2.2) * 12 + t * 18; p.shEll(x, y, 13 * (1 - t) + 2, 12 * (1 - t) + 2, M); } for (let i = 0; i < 10; i++) { const t = i / 10; p.poly([[100 - t * 90, 3 + t * 14], [96 - t * 90, -4 + t * 16], [92 - t * 90, 4 + t * 14]], A2[2]); } }, { piv: [104, 12], x: 70, y: 106, z: 1, label: '꼬리', hits: [H(55, 24, 50, 16, 'body', .6)] }));
  parts.push(mk('body', 110, 110, p => {
    p.shEll(55, 58, 40, 50, M); p.shEll(68, 72, 22, 34, S, { clip: (x) => x > 52 });
    for (let i = 0; i < 9; i++) p.poly([[26 + i * 3, 20 + i * 9], [12 + i * 3, 16 + i * 9], [24 + i * 3, 28 + i * 9]], A2[2 + (i % 2)]);
    const r = seeded(9); for (let i = 0; i < 80; i++) { const x = 20 + r() * 70, y = 12 + r() * 90; if (((x - 55) / 40) ** 2 + ((y - 58) / 50) ** 2 < .9) p.set(x, y, M[r() < .5 ? 1 : 3]); }
  }, { piv: [55, 100], x: 112, y: 150, z: 2, label: '몸통', hits: [H(55, 58, 38, 48, 'body', 1)] }));
  parts.push(legP('lbn', 112, false));
  parts.push(mk('arm', 30, 34, p => { p.shLine(6, 4, 18, 22, 6, M, 4); for (let i = 0; i < 3; i++) p.line(18, 22, 24 + i * 2, 28 + i, col('#f0e8d0')); }, { piv: [6, 4], x: 150, y: 96, z: 3, label: '팔', hits: [H(13, 14, 8, 12, 'body', .6)] }));
  parts.push(mk('maw', 50, 30, p => { p.shEll(25, 15, 22, 12, ramp('#a0204a')); p.shEll(28, 17, 12, 6, ramp('#e04a7a')); }, { piv: [6, 14], x: 140, y: 62, z: 4.5, label: '입 안(약점)', hits: [H(25, 15, 20, 11, 'weak', 2.6)] }));
  parts.push(mk('head', 84, 56, p => {
    p.shEll(30, 26, 26, 22, M); p.shEll(58, 26, 26, 15, M); p.rect(36, 36, 46, 2, M[0]);
    for (let x = 40; x < 80; x += 5) p.poly([[x, 37], [x + 2, 44], [x + 4, 37]], pack(250, 244, 226));
    p.shEll(42, 16, 6, 4, A); p.rect(42, 15, 3, 2, col('#1a0a10'));
    for (let i = 0; i < 5; i++) p.poly([[10 + i * 8, 8], [6 + i * 8, -2 + i], [16 + i * 8, 6]], A2[2]);
    p.rect(80, 22, 3, 2, col('#1a1010'));
  }, { piv: [14, 30], x: 136, y: 52, z: 5, label: '머리', hits: [H(40, 26, 38, 18, 'weak', 1.8)] }));
  parts.push(mk('jaw', 70, 24, p => { p.shEll(34, 9, 34, 8, S); for (let x = 10; x < 64; x += 5) p.poly([[x, 2], [x + 2, -5], [x + 4, 2]], pack(250, 244, 226)); }, { piv: [8, 6], x: 18, y: 38, z: 4.8, parent: 'head', label: '턱', hits: [H(34, 9, 30, 7, 'body', .8)] }));
  return {
    W, H: Hh, parts, foot,
    anim(r, st) {
      const t = st.t, P = r.p; const walk = st.moving ? t * 6 : 0;
      const bob = st.moving ? Math.abs(Math.sin(walk)) * 3 : Math.sin(t * 1.8) * 1.5;
      P.body.y = P.body.by - bob; P.body.rot = Math.sin(t * 1.8) * .02;
      P.lbf.rot = Math.sin(walk) * .35; P.lbn.rot = Math.sin(walk + Math.PI) * .35;
      P.tail.rot = Math.sin(t * 1.6) * .12; P.tail.y = P.tail.by - bob;
      P.arm.rot = Math.sin(t * 3) * .2; P.arm.y = P.arm.by - bob;
      let hr = Math.sin(t * 1.5) * .05, jaw = .05, hx = 0, hy = 0;
      if (st.state === 'windup') { hr = -.35; jaw = .75 * Math.min(1, st.k * 2); hx = -10; hy = -6; }
      if (st.state === 'attack') { hr = .3; jaw = .9; hx = 26; hy = 18; }
      if (st.state === 'hurt') { hr = -.25; hx = -6; }
      if (st.atk === 'roar' && st.state !== 'idle') { jaw = 1.0; hr = -.5; }
      P.head.rot = hr; P.head.x = P.head.bx + hx; P.head.y = P.head.by - bob + hy; P.jaw.rot = jaw;
      P.maw.x = P.head.x + 6; P.maw.y = P.head.y + 12; P.maw.rot = hr + jaw * .5;
    }
  };
}

function flyer(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2 || a); const MD = M.map(c => shade(c, .7));
  const f = def.form; const big = f === 'roc' || f === 'queen'; const k = big ? 3.2 : 1;
  const W = Math.round(84 * k), Hh = Math.round(66 * k); const cx = W / 2, cy = Hh * .48; const parts = [];
  const wingW = Math.round(40 * k), wingH = Math.round(30 * k);
  const wing = (id, far) => mk(id, wingW, wingH, p => {
    const R = far ? MD : M;
    if (f === 'bat') { p.shPoly([[2, 4], [wingW - 2, 1], [wingW - 6, 12], [wingW * .7, 9], [wingW * .62, 20], [wingW * .42, 13], [wingW * .3, 24], [4, 10]], R); for (const tx of [wingW - 3, wingW * .66, wingW * .34]) p.line(2, 4, tx, tx > wingW * .8 ? 2 : tx > wingW * .5 ? 10 : 16, far ? S[0] : S[1]); }
    else if (f === 'moth' || f === 'queen') {
      p.shEll(wingW * .55, wingH * .35, wingW * .44, wingH * .34, R); p.shEll(wingW * .35, wingH * .72, wingW * .3, wingH * .26, R.map(c => shade(c, .9)));
      p.shEll(wingW * .62, wingH * .34, wingW * .13, wingW * .13, far ? A.map(c => shade(c, .8)) : A, { bias: .3 }); p.shEll(wingW * .62, wingH * .34, wingW * .05, wingW * .05, ramp('#20102a'));
      p.shEll(wingW * .34, wingH * .74, wingW * .08, wingW * .08, A2);
    } else {
      p.shPoly([[2, 6 * k], [wingW * .5, 0], [wingW - 2, 4 * k], [wingW - 4, 12 * k], [wingW * .6, 20 * k], [wingW * .2, wingH - 3]], R);
      for (let i = 0; i < 7; i++) { const x0 = wingW * (.2 + i * .11); p.line(x0, 10 * k, x0 - 3 * k, wingH - 6 * k + i * k, R[i % 2 ? 1 : 0]); }
      if (f === 'roc') for (let i = 0; i < 5; i++) p.line(wingW * .4 + i * 10, 6, wingW * .4 + i * 10 + 4, 20, A2[3]);
    }
  }, { piv: [3 * k, 5 * k], x: cx - 4 * k, y: cy - 6 * k, z: far ? 0 : 4, label: '날개', hits: [H(wingW * .5, wingH * .4, wingW * .45, wingH * .32, def.weak === 'wing' ? 'weak' : 'wing', .55)] });
  parts.push(wing('wingB', true));
  if (f === 'bird' || f === 'roc') parts.push(mk('tail', 24 * k, 14 * k, p => { p.shPoly([[22 * k, 4 * k], [2, 0], [0, 7 * k], [2, 13 * k], [22 * k, 9 * k]], M); }, { piv: [22 * k, 6 * k], x: cx - 12 * k, y: cy + 2 * k, z: 1, label: '꼬리', hits: [] }));
  parts.push(mk('body', 34 * k, 30 * k, p => {
    const bx = 17 * k, by = 15 * k;
    if (f === 'bat') { p.shEll(bx, by, 11, 11, M); p.poly([[bx - 2, by - 9], [bx, by - 17], [bx + 4, by - 9]], M[2]); p.poly([[bx + 4, by - 9], [bx + 8, by - 16], [bx + 9, by - 7]], M[3]); p.rect(bx + 3, by - 3, 2, 2, A[3]); p.rect(bx + 7, by - 3, 2, 2, A[3]); p.set(bx + 4, by + 3, pack(255, 255, 255)); p.set(bx + 7, by + 3, pack(255, 255, 255)); }
    else if (f === 'moth' || f === 'queen') {
      p.shEll(bx - 4 * k, by + 4 * k, 7 * k, 10 * k, S); for (let i = 0; i < 4; i++) p.rect(bx - 10 * k, by + (i * 4 - 2) * k, 12 * k, 1, S[0]);
      p.shEll(bx + 3 * k, by - 2 * k, 8 * k, 8 * k, ramp('#f0e8f8')); p.shEll(bx + 9 * k, by - 6 * k, 5 * k, 5 * k, M);
      p.line(bx + 10 * k, by - 10 * k, bx + 16 * k, by - 15 * k, A[1], k > 1 ? 2 : 1); p.line(bx + 8 * k, by - 10 * k, bx + 12 * k, by - 16 * k, A[1], k > 1 ? 2 : 1);
      p.rect(bx + 11 * k, by - 7 * k, 2 * k, 2 * k, col('#1a1020'));
    } else { p.shEll(bx - 2 * k, by + 2 * k, 13 * k, 9 * k, M); p.shEll(bx + 1 * k, by + 5 * k, 8 * k, 5 * k, S); }
  }, { piv: [17 * k, 15 * k], x: cx, y: cy, z: 2, label: '몸통', hits: [H(17 * k, 15 * k, 12 * k, 10 * k, def.weak === 'body' ? 'weak' : 'body', def.weak === 'body' ? 1.8 : 1)] }));
  if (f === 'queen') parts.push(mk('core', 18, 18, p => { p.shEll(9, 9, 8, 8, A, { bias: .4 }); p.set(6, 6, pack(255, 255, 255)); }, { piv: [9, 9], x: 17 * k + 3 * k, y: 15 * k - 1 * k, z: 2.5, parent: 'body', label: '가슴 핵', hits: [H(9, 9, 8, 8, 'weak', 2.6)] }));
  if (f === 'bird' || f === 'roc') parts.push(mk('head', 22 * k, 16 * k, p => {
    p.shEll(8 * k, 8 * k, 7 * k, 6.5 * k, f === 'roc' ? M : ramp('#cfc0a8')); p.shPoly([[13 * k, 6 * k], [21 * k, 9 * k], [13 * k, 11 * k]], ramp('#e8b040')); p.rect(9 * k, 5 * k, 2 * k, 2 * k, f === 'roc' ? A[3] : col('#1a1010'));
    if (f === 'roc') for (let i = 0; i < 4; i++) p.line(3 * k - i * 3, 3 * k, -4 + i * 4, -1, A2[3], 2);
  }, { piv: [4 * k, 9 * k], x: cx + 11 * k, y: cy - 6 * k, z: 3, label: '머리', hits: [H(8 * k, 8 * k, 7 * k, 6.5 * k, 'weak', 2)] }));
  if (f !== 'moth' && f !== 'queen') parts.push(mk('talon', 14 * k, 12 * k, p => { p.line(4 * k, 0, 6 * k, 8 * k, col('#3a2e20'), k > 1 ? 3 : 1.5); p.line(6 * k, 8 * k, 11 * k, 10 * k, col('#e8d8a0'), k > 1 ? 2 : 1); p.line(6 * k, 8 * k, 3 * k, 11 * k, col('#e8d8a0'), k > 1 ? 2 : 1); }, { piv: [4 * k, 0], x: cx, y: cy + 8 * k, z: 1.5, label: '발톱', hits: [] }));
  parts.push(wing('wingF', false));
  return {
    W, H: Hh, parts, foot: Hh - 2, fly: true,
    anim(r, st) {
      const t = st.t, P = r.p; const sp = st.state === 'windup' ? 16 : st.state === 'attack' ? 20 : 9;
      const fl = Math.sin(t * sp * (big ? .6 : 1));
      P.wingF.rot = -fl * .7 - .1; P.wingB.rot = -fl * .6 - .25; P.wingF.sy = .75 + .25 * Math.abs(fl); P.wingB.sy = .7 + .3 * Math.abs(fl);
      P.wingB.x = P.wingB.bx - 6 * k;
      const hover = Math.sin(t * 3) * 2 * k; for (const id of ['body', 'wingF', 'wingB', 'head', 'tail', 'talon']) if (P[id]) P[id].y = P[id].by + hover;
      P.body.rot = st.state === 'attack' ? .3 : st.state === 'windup' ? -.2 : 0;
      if (P.head) P.head.rot = st.state === 'windup' ? -.3 : 0;
      if (P.talon) P.talon.rot = st.state === 'attack' ? -.8 : Math.sin(t * 2) * .1;
    }
  };
}

function golem(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2 || m); const MD = M.map(c => shade(c, .72));
  const f = def.form; const k = f === 'colossus' ? 3 : f === 'titan' ? 3.2 : 1; const stone = f === 'stone' || f === 'titan';
  const W = Math.round(72 * k), Hh = Math.round(84 * k), foot = Hh - 2; const cx = W * .5; const parts = [];
  const legH = 26 * k, torsoW = 32 * k, torsoH = 30 * k; const hipY = foot - legH;
  const plate = (p, x, y, w, h, R) => { p.shBox(x, y, w, h, R); p.rect(x, y, w, 1, R[4]); p.rect(x, y + h - 1, w, 1, R[0]); if (!stone) for (const [px, py] of [[x + 2, y + 2], [x + w - 3, y + 2], [x + 2, y + h - 3], [x + w - 3, y + h - 3]]) p.set(px, py, R[4]); else { const r = seeded(w * h); for (let i = 0; i < w * h / 40; i++) p.set(x + r() * w, y + r() * h, R[0]); } };
  const leg = (id, x, far) => mk(id, 14 * k, legH + 4, p => { const R = far ? MD : M; plate(p, 2, 0, 10 * k - 2, legH * .55, R); plate(p, 1, legH * .5, 12 * k - 2, legH * .5, R); }, { piv: [7 * k, 1], x, y: hipY, z: far ? 0 : 3, label: '다리', hits: [H(7 * k, legH / 2, 6 * k, legH / 2, stone ? 'armor' : 'body', .6)] });
  parts.push(leg('legB', cx - 7 * k, true));
  const arm = (id, far) => mk(id, 18 * k, 34 * k, p => { const R = far ? MD : M; plate(p, 2, 2, 14 * k, 12 * k, R); plate(p, 3, 13 * k, 12 * k, 12 * k, R); p.shEll(9 * k, 28 * k, 7 * k, 5.5 * k, R); if (f === 'knight' && !far) { p.rect(8 * k, 30 * k, 2, 4, S[1]); } }, { piv: [9 * k, 6 * k], x: far ? cx - torsoW * .45 : cx + torsoW * .42, y: hipY - torsoH + 6 * k, z: far ? .5 : 4, label: '팔', hits: [H(9 * k, 17 * k, 7 * k, 15 * k, 'armor', 0)] });
  parts.push(arm('armB', true));
  if (f === 'titan') parts.push(mk('hump', 34 * k, 18 * k, p => { p.shEll(17 * k, 12 * k, 16 * k, 10 * k, A2); p.shEll(17 * k, 10 * k, 6 * k, 5 * k, A, { bias: .4 }); }, { piv: [17 * k, 14 * k], x: cx - 8 * k, y: hipY - torsoH, z: 1, label: '등의 핵', hits: [H(17 * k, 10 * k, 7 * k, 6 * k, 'weak', 2.6)] }));
  if (f === 'titan') parts.push(mk('humpArmor', 36 * k, 18 * k, p => { plate(p, 2, 4 * k, 32 * k, 10 * k, MD); for (let i = 0; i < 4; i++) p.rect(4 * k + i * 8 * k, 4 * k, 1, 10 * k, M[0]); }, { piv: [18 * k, 12 * k], x: cx - 8 * k, y: hipY - torsoH - 1 * k, z: 1.2, label: '등껍질', armor: 3, hits: [H(18 * k, 9 * k, 16 * k, 6 * k, 'armor', 0)] }));
  parts.push(mk('torso', torsoW + 4, torsoH + 4, p => { plate(p, 2, 2, torsoW, torsoH, M); p.rect(2, torsoH * .55, torsoW, 2, M[0]); if (stone) { p.line(6, 6, 12, 20, M[0]); p.line(torsoW - 6, 4, torsoW - 10, 14, M[0]); } }, { piv: [torsoW / 2 + 2, torsoH], x: cx, y: hipY + 2, z: 2, label: '몸통', hits: [H(torsoW / 2 + 2, torsoH / 2 + 2, torsoW / 2, torsoH / 2, 'body', stone ? .7 : .8)] }));
  parts.push(mk('core', 12 * k, 12 * k, p => { p.shEll(6 * k, 6 * k, 5 * k, 5 * k, A, { bias: .45 }); p.set(4 * k, 4 * k, pack(255, 255, 255)); }, { piv: [6 * k, 6 * k], x: torsoW + 1 - 3 * k, y: torsoH * .45, z: 2.3, parent: 'torso', label: '동력 핵', hits: [H(6 * k, 6 * k, 5.5 * k, 5.5 * k, 'weak', f === 'knight' || f === 'stone' ? 2.2 : 2.6)] }));
  if (k > 1) parts.push(mk('plate', 16 * k, 20 * k, p => { plate(p, 1, 1, 13 * k, 18 * k, A2); p.rect(3, 9 * k, 11 * k, 2, A2[0]); }, { piv: [8 * k, 10 * k], x: torsoW + 1 - 4 * k, y: torsoH * .45 + 6 * k, z: 2.6, parent: 'torso', label: '가슴 장갑', armor: f === 'titan' ? 4 : 3, hits: [H(8 * k, 10 * k, 7.5 * k, 9.5 * k, 'armor', 0)] }));
  parts.push(mk('head', 20 * k, 20 * k, p => {
    if (f === 'knight') { plate(p, 3, 3, 14, 14, M); p.rect(10, 9, 7, 2, A[3]); p.poly([[8, 3], [10, -4], [12, 3]], A2[3]); }
    else if (f === 'stone') { p.shEll(10, 10, 8, 8, M); p.rect(11, 8, 6, 2, A[3]); }
    else if (f === 'titan') { p.shEll(10 * k, 11 * k, 9 * k, 8 * k, M); p.shEll(15 * k, 8 * k, 3 * k, 3 * k, A, { bias: .5 }); p.rect(13 * k, 12 * k, 5 * k, 2 * k, A[2]); }
    else { plate(p, 3 * k, 4 * k, 14 * k, 12 * k, M); p.rect(10 * k, 9 * k, 7 * k, 2 * k, A[3]); p.rect(4 * k, 2 * k, 2 * k, 4 * k, S[1]); }
  }, { piv: [10 * k, 18 * k], x: cx + 2 * k, y: hipY - torsoH + 4 * k, z: 2.5, label: f === 'titan' ? '이마 문양' : '머리', hits: [H(10 * k, 10 * k, 8 * k, 8 * k, f === 'titan' ? 'weak' : 'body', f === 'titan' ? 2 : .9)] }));
  parts.push(leg('legF', cx + 6 * k, false));
  if (f === 'knight') parts.push(mk('shield', 16, 30, p => { p.shPoly([[2, 2], [14, 2], [14, 18], [8, 28], [2, 18]], A2); p.rect(7, 4, 2, 20, A[2]); p.rect(3, 10, 10, 2, A[2]); }, { piv: [4, 14], x: cx + torsoW * .62, y: hipY - torsoH * .45, z: 5, label: '방패', hits: [H(8, 14, 6.5, 13, 'armor', 0)] }));
  parts.push(arm('armF', false));
  return {
    W, H: Hh, parts, foot,
    anim(r, st) {
      const t = st.t, P = r.p; const walk = st.moving ? t * 5 : 0; const bob = st.moving ? Math.abs(Math.sin(walk)) * 1.5 * k : Math.sin(t * 1.6) * .6 * k;
      P.legB.rot = Math.sin(walk) * .3; P.legF.rot = Math.sin(walk + Math.PI) * .3;
      P.torso.y = P.torso.by - bob; P.head.y = P.head.by - bob;
      let aF = Math.sin(t * 1.6) * .08, aB = -Math.sin(t * 1.6) * .08, armY = 0;
      if (st.state === 'windup') { aF = -2.4 * Math.min(1, st.k * 1.6); aB = -1.6 * Math.min(1, st.k * 1.6); P.torso.rot = -.08; }
      else if (st.state === 'attack') { aF = .4; aB = .3; P.torso.rot = .1; }
      else P.torso.rot = 0;
      if (st.state === 'guard' && P.shield) { P.shield.x = P.shield.bx + 2; P.shield.y = P.shield.by - 10; } else if (P.shield) { P.shield.x = P.shield.bx; P.shield.y = P.shield.by - bob; }
      P.armF.rot = aF; P.armB.rot = aB; P.armF.y = P.armF.by - bob + armY; P.armB.y = P.armB.by - bob;
      if (P.hump) { P.hump.y = P.hump.by - bob; P.humpArmor.y = P.humpArmor.by - bob; }
      P.core.sx = P.core.sy = 1 + Math.sin(t * 5) * .1;
    }
  };
}

function treant(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), L = ramp(a2); const MD = M.map(c => shade(c, .75)); const LD = L.map(c => shade(c, .75));
  const W = 240, Hh = 250, foot = 248; const cx = 118; const parts = [];
  const bark = (p, x, y, w, h, R) => { p.shBox(x, y, w, h, R); const r = seeded(w + h); for (let i = 0; i < w * h / 25; i++) { const xx = x + r() * w, yy = y + r() * h; p.line(xx, yy, xx + (r() - .5) * 2, yy + 4 + r() * 8, R[0]); } };
  const leaves = (p, cxx, cyy, rx, ry, R, n = 14, seed = 1) => { const r = seeded(seed); for (let i = 0; i < n; i++) p.shEll(cxx + (r() - .5) * rx * 1.6, cyy + (r() - .5) * ry * 1.4, rx * (.35 + r() * .3), ry * (.35 + r() * .3), R); };
  parts.push(mk('armB', 80, 70, p => { p.shLine(6, 8, 60, 40, 9, MD, 5); p.shLine(40, 30, 70, 20, 4, MD, 2); leaves(p, 62, 30, 18, 16, LD, 10, 3); }, { piv: [6, 8], x: cx - 34, y: 104, z: 0, label: '가지 팔', hits: [H(40, 30, 32, 18, 'body', .5)] }));
  parts.push(mk('roots', 120, 50, p => { for (let i = 0; i < 6; i++) p.shLine(60, 2, 6 + i * 21, 44 + (i % 2) * 3, 10, M, 4); }, { piv: [60, 2], x: cx, y: foot - 46, z: 1, label: '뿌리', hits: [H(60, 26, 54, 20, 'body', .5)] }));
  parts.push(mk('trunk', 90, 160, p => { bark(p, 10, 0, 70, 160, M); p.shEll(46, 50, 16, 20, ramp('#2a1e14')); }, { piv: [45, 160], x: cx, y: foot - 36, z: 2, label: '줄기', hits: [H(45, 80, 36, 78, 'body', .7)] }));
  parts.push(mk('heart', 30, 30, p => { p.shEll(15, 15, 13, 13, A, { bias: .45 }); p.shEll(12, 11, 4, 3, ramp('#ffffff')); }, { piv: [15, 15], x: 74, y: 84, z: 2.2, parent: 'trunk', label: '빛나는 심장', hits: [H(15, 15, 13, 13, 'weak', 2.8)] }));
  parts.push(mk('bark', 40, 50, p => { bark(p, 2, 2, 34, 46, S.map(c => shade(c, 1.4))); p.rect(2, 24, 34, 2, S[0]); }, { piv: [20, 25], x: 76, y: 84, z: 2.4, parent: 'trunk', label: '껍질 갑옷', armor: 3, hits: [H(20, 25, 18, 23, 'armor', 0)] }));
  parts.push(mk('face', 70, 56, p => { bark(p, 4, 4, 62, 48, M); p.shEll(40, 20, 6, 4, A, { bias: .5 }); p.shEll(58, 20, 5, 4, A, { bias: .5 }); p.rect(36, 36, 26, 4, ramp('#1a120c')[1]); for (let i = 0; i < 4; i++) p.rect(39 + i * 6, 36, 2, 3, A[1]); }, { piv: [35, 52], x: 50, y: 42, z: 2.5, parent: 'trunk', label: '가면 얼굴', hits: [H(46, 26, 22, 20, 'body', 1.1)] }));
  parts.push(mk('crown', 220, 120, p => { leaves(p, 110, 64, 90, 46, L, 26, 7); leaves(p, 110, 50, 60, 30, L.map(c => shade(c, 1.1)), 12, 9); for (let i = 0; i < 9; i++) p.shEll(30 + i * 20, 20 + Math.sin(i) * 14, 3, 3, A); }, { piv: [110, 110], x: cx, y: foot - 168, z: 3, label: '잎관', hits: [H(110, 60, 96, 46, 'leaf', .3)] }));
  parts.push(mk('armF', 96, 80, p => { p.shLine(6, 8, 70, 50, 11, M, 6); p.shLine(50, 38, 88, 26, 5, M, 2); p.shLine(60, 44, 84, 64, 4, M, 2); leaves(p, 74, 34, 20, 18, L, 12, 5); }, { piv: [6, 8], x: cx + 26, y: 108, z: 4, label: '가지 팔', hits: [H(50, 38, 40, 22, 'body', .5)] }));
  return {
    W, H: Hh, parts, foot,
    anim(r, st) {
      const t = st.t, P = r.p; const sw = Math.sin(t * 1.3);
      P.crown.rot = sw * .03; P.crown.x = P.crown.bx + sw * 2;
      let aF = sw * .1, aB = -sw * .1;
      if (st.state === 'windup') { aF = -1.0 * Math.min(1, st.k * 1.5); aB = -.8 * Math.min(1, st.k * 1.5); }
      if (st.state === 'attack') { aF = .7; aB = .5; }
      P.armF.rot = aF; P.armB.rot = aB; P.trunk.rot = st.state === 'attack' ? .05 : sw * .015;
      P.heart.sx = P.heart.sy = 1 + Math.sin(t * 4) * .08;
    }
  };
}

function dragon(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2); const MD = M.map(c => shade(c, .7));
  const W = 320, Hh = 250, foot = 246; const parts = []; const bx = 150, by = 150;
  const wing = (id, far) => mk(id, 150, 120, p => { const R = far ? MD : M; p.shPoly([[6, 100], [40, 20], [90, 2], [146, 10], [120, 40], [130, 70], [100, 60], [96, 96], [70, 80], [50, 112]], R.map(c => shade(c, .95))); for (const [tx, ty] of [[146, 10], [130, 70], [96, 96], [50, 112]]) p.line(40, 20, tx, ty, far ? S[0] : S[1], 3); p.line(6, 100, 90, 2, R[3], 4); }, { piv: [10, 100], x: bx - 10, y: by - 50, z: far ? 0 : 6, label: '날개', hits: [H(80, 50, 60, 36, 'wing', .45)] });
  parts.push(wing('wingB', true));
  const legP = (id, x, far, front) => mk(id, 40, 64, p => { const R = far ? MD : M; p.shLine(18, 6, 14, 36, 12, R, 8); p.shLine(14, 36, 22, 54, 8, R, 6); p.shEll(26, 56, 11, 5, R); for (let i = 0; i < 3; i++) p.poly([[30 + i * 3, 56], [36 + i * 3, 61], [30 + i * 3, 61]], col('#f0e8d0')); }, { piv: [18, 6], x, y: foot - 60, z: far ? 1 : 5, label: '다리', hits: [H(18, 30, 10, 26, 'body', .6)] });
  parts.push(legP('lbf', bx - 40, true), legP('lff', bx + 34, true));
  parts.push(mk('body', 150, 90, p => { p.shEll(75, 45, 70, 38, M); p.shEll(84, 60, 52, 20, S, { clip: (x, y) => y > 52 }); for (let i = 0; i < 12; i++) p.rect(40 + i * 7, 62, 1, 14, S[1]); for (let i = 0; i < 10; i++) p.poly([[20 + i * 12, 12], [24 + i * 12, -2 + (i % 2) * 3], [30 + i * 12, 10]], A2[2]); }, { piv: [75, 45], x: bx, y: by, z: 2, label: '몸통', hits: [H(75, 45, 68, 36, 'body', 1)] }));
  if (def.form === 'frost' || def.form === 'legend') parts.push(mk('heart', 26, 26, p => { p.shEll(13, 13, 11, 11, A2, { bias: .5 }); p.set(9, 9, pack(255, 255, 255)); }, { piv: [13, 13], x: 128, y: 52, z: 2.5, parent: 'body', label: def.form === 'frost' ? '얼음 심장' : '역린', hits: [H(13, 13, 11, 11, 'weak', 2.6)] }));
  parts.push(legP('lbn', bx - 30, false), legP('lfn', bx + 44, false));
  parts.push(mk('head', 80, 54, p => { p.shEll(28, 26, 22, 18, M); p.shEll(56, 30, 22, 12, M); p.rect(34, 38, 42, 2, M[0]); for (let i = 0; i < 3; i++) p.poly([[12 + i * 6, 14], [-2 + i * 4, 0 + i * 2], [16 + i * 6, 8]], A2[3]); p.shEll(40, 20, 5, 4, A, { bias: .5 }); p.rect(41, 19, 2, 2, col('#100810')); p.rect(74, 26, 3, 2, col('#100810')); for (let x = 40; x < 74; x += 5) p.poly([[x, 39], [x + 2, 45], [x + 4, 39]], pack(250, 244, 226)); }, { piv: [10, 30], x: bx + 120, y: by - 80, z: 7, label: '머리', hits: [H(40, 28, 36, 16, 'weak', 2)] }));
  parts.push(mk('jaw', 60, 18, p => { p.shEll(30, 7, 29, 6, S); for (let x = 10; x < 56; x += 5) p.poly([[x, 2], [x + 2, -4], [x + 4, 2]], pack(250, 244, 226)); }, { piv: [6, 4], x: 20, y: 40, z: 6.8, parent: 'head', label: '턱', hits: [] }));
  parts.push(wing('wingF', false));
  const chainR = M; const r = { W, H: Hh, parts, foot, chains: [{ id: 'tail', z: 1.5, R: chainR, pts: [], zone: 'body', mult: .6, label: '꼬리' }, { id: 'neck', z: 3, R: chainR, pts: [], zone: 'body', mult: .9, label: '목' }] };
  r.anim = (rg, st) => {
    const t = st.t, P = rg.p; const walk = st.moving ? t * 5 : 0; const bob = st.moving ? Math.abs(Math.sin(walk)) * 3 : Math.sin(t * 1.5) * 2;
    P.body.y = P.body.by - bob;
    for (const [id, ph] of [['lbf', 0], ['lff', Math.PI], ['lbn', Math.PI], ['lfn', 0]]) P[id].rot = Math.sin(walk + ph) * .35;
    const fl = Math.sin(t * (st.state === 'windup' ? 7 : 2.6));
    P.wingF.rot = -fl * .35 - .1; P.wingB.rot = -fl * .3 - .3; P.wingF.y = P.wingF.by - bob; P.wingB.y = P.wingB.by - bob;
    let hx = 0, hy = 0, hr = Math.sin(t * 1.4) * .06, jaw = .05;
    if (st.state === 'windup') { hx = -34; hy = -22; hr = -.45; jaw = .6 * Math.min(1, st.k * 2); }
    if (st.state === 'attack') { hx = st.atk === 'lunge' ? 40 : 10; hy = st.atk === 'lunge' ? 46 : 6; hr = st.atk === 'lunge' ? .4 : .15; jaw = 1; }
    if (st.state === 'hurt') { hx = -14; hr = -.3; }
    P.head.x = P.head.bx + hx + Math.sin(t * 1.4) * 4; P.head.y = P.head.by - bob + hy + Math.cos(t * 1.4) * 3; P.head.rot = hr; P.jaw.rot = jaw;
    // neck chain from body front to head
    const n0 = [bx + 54, by - 22 - bob], n1 = [P.head.x + 10, P.head.y + 2]; const mid = [(n0[0] + n1[0]) / 2 + 6, Math.min(n0[1], n1[1]) - 18];
    const neck = rg.chains[1]; neck.pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; const x = (1 - u) ** 2 * n0[0] + 2 * (1 - u) * u * mid[0] + u * u * n1[0], y = (1 - u) ** 2 * n0[1] + 2 * (1 - u) * u * mid[1] + u * u * n1[1]; neck.pts.push({ x, y, r: 17 - u * 5 }); }
    const tail = rg.chains[0]; tail.pts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; tail.pts.push({ x: bx - 60 - u * 118, y: by + 6 - bob + u * 60 + Math.sin(t * 2 + u * 4) * 10 * u, r: 16 * (1 - u) + 3 }); }
  };
  return r;
}

function wisp(def) {
  const [m, s, a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a);
  const W = 60, Hh = 70; const parts = [];
  parts.push(mk('aura', 48, 58, p => { p.shPoly([[24, 0], [34, 14], [44, 34], [38, 52], [24, 57], [10, 52], [4, 34], [14, 14]], S.map(c => (c & 0x00ffffff) | (150 << 24))); p.shEll(24, 36, 16, 18, M.map(c => (c & 0x00ffffff) | (170 << 24))); p.rect(28, 30, 2, 4, col('#203050')); p.rect(34, 30, 2, 4, col('#203050')); }, { piv: [24, 50], x: 30, y: 58, z: 1, label: '오라', hits: [H(24, 32, 20, 24, 'body', .6)], ol: .6 }));
  parts.push(mk('core', 16, 16, p => { p.shEll(8, 8, 7, 7, A, { bias: .6 }); }, { piv: [8, 8], x: 33, y: 40, z: 2, parent: null, label: '핵', hits: [H(8, 8, 7, 7, 'weak', 2.4)] }));
  return {
    W, H: Hh, parts, foot: Hh - 2, fly: true,
    anim(r, st) { const t = st.t, P = r.p; const h = Math.sin(t * 2.5) * 3; P.aura.y = P.aura.by + h; P.aura.sx = 1 + Math.sin(t * 7) * .06; P.aura.sy = 1 + Math.cos(t * 6) * .05; P.core.y = P.core.by + h; P.core.x = P.core.bx + (st.state === 'windup' ? 3 : 0); P.core.sx = P.core.sy = st.state === 'windup' ? 1.3 : 1 + Math.sin(t * 8) * .1; }
  };
}

function horror(def) {
  const [m, s, a, a2 = a] = def.pal; const M = ramp(m), S = ramp(s), A = ramp(a), A2 = ramp(a2 || a);
  const big = def.form === 'abyssal'; const k = big ? 3.4 : 1.4; const W = Math.round(80 * k), Hh = Math.round(84 * k); const cx = W / 2, cy = Hh * .45; const parts = [];
  if (big) parts.push(mk('shell', 74 * k, 60 * k, p => { p.shEll(37 * k, 32 * k, 35 * k, 27 * k, M); for (let i = 0; i < 9; i++) p.poly([[8 * k + i * 7 * k, 12 * k], [10 * k + i * 7 * k, -2 + (i % 3) * 3], [14 * k + i * 7 * k, 12 * k]], A2[1 + (i % 3)]); const r = seeded(3); for (let i = 0; i < 50; i++) p.set(6 * k + r() * 62 * k, 12 * k + r() * 40 * k, M[r() < .5 ? 0 : 3]); }, { piv: [37 * k, 32 * k], x: cx, y: cy, z: 0, label: '갑각', hits: [H(37 * k, 32 * k, 34 * k, 26 * k, 'body', .7)] }));
  parts.push(mk('eye', 36 * k, 36 * k, p => { const E = ramp('#efe4ea'); p.shEll(18 * k, 18 * k, 16 * k, 16 * k, E); const r = seeded(5); for (let i = 0; i < 10; i++) { const an = r() * 6.28; p.line(18 * k + Math.cos(an) * 15 * k, 18 * k + Math.sin(an) * 15 * k, 18 * k + Math.cos(an) * 9 * k, 18 * k + Math.sin(an) * 9 * k, col('#c04a5a')); } }, { piv: [18 * k, 18 * k], x: cx + (big ? 10 * k : 0), y: cy, z: 1, label: '거대한 눈', hits: [H(18 * k, 18 * k, 16 * k, 16 * k, 'weak', 2.4)] }));
  parts.push(mk('iris', 16 * k, 16 * k, p => { p.shEll(8 * k, 8 * k, 7 * k, 7 * k, A, { bias: .2 }); p.shEll(8 * k, 8 * k, 3 * k, 4.5 * k, ramp('#0a0408')); p.set(5 * k, 5 * k, pack(255, 255, 255)); }, { piv: [8 * k, 8 * k], x: 18 * k, y: 18 * k, z: 1.1, parent: 'eye', label: '동공', hits: [] }));
  parts.push(mk('lidT', 38 * k, 20 * k, p => { p.shEll(19 * k, 20 * k, 18 * k, 18 * k, S, { clip: (x, y) => y < 20 * k }); }, { piv: [19 * k, 20 * k], x: cx + (big ? 10 * k : 0), y: cy, z: 1.2, label: '눈꺼풀', hits: [H(19 * k, 12 * k, 17 * k, 8 * k, 'armor', 0)] }));
  parts.push(mk('lidB', 38 * k, 20 * k, p => { p.shEll(19 * k, 0, 18 * k, 18 * k, S, { clip: (x, y) => y >= 0 }); }, { piv: [19 * k, 0], x: cx + (big ? 10 * k : 0), y: cy, z: 1.2, label: '눈꺼풀', hits: [H(19 * k, 8 * k, 17 * k, 8 * k, 'armor', 0)] }));
  const chains = []; const nT = big ? 6 : 4;
  for (let i = 0; i < nT; i++) chains.push({ id: 't' + i, z: i % 2 ? 2 : .5, R: i % 2 ? S : M, pts: [], zone: big && i % 2 ? 'armor' : 'body', mult: .6, label: '촉수' });
  return {
    W, H: Hh, parts, foot: Hh - 2, fly: !big, chains,
    anim(r, st) {
      const t = st.t, P = r.p; const h = big ? 0 : Math.sin(t * 2) * 3;
      for (const id of ['eye', 'lidT', 'lidB', 'shell']) if (P[id]) P[id].y = P[id].by + h;
      let open = .5 + .5 * Math.sin(t * .7) ** 2; if (st.state === 'windup') open = 1; if (st.state === 'guard' || st.state === 'hurt') open = 0;
      P.lidT.sy = 1 - open * .78; P.lidB.sy = 1 - open * .78;
      P.iris.x = P.iris.bx + 4 * k * (st.lookX ?? 1); P.iris.y = P.iris.by + (st.lookY ?? 0) * 2 * k;
      r.chains.forEach((c, i) => { c.pts = []; const bx0 = cx + (i - nT / 2) * 9 * k * (big ? 1 : .8), by0 = cy + (big ? 20 : 10) * k + h; const guard = big && i % 2 && st.state === 'guard';
        for (let j = 0; j <= 12; j++) { const u = j / 12; let x = bx0 + Math.sin(t * 1.6 + i + u * 3) * 8 * k * u + (i % 2 ? 6 : -4) * u * k, y = by0 + u * (big ? 34 : 26) * k; if (guard) { x = bx0 + 26 * k * u + 10 * k; y = by0 - u * 30 * k; } c.pts.push({ x, y, r: (big ? 4.2 : 2.4) * k * (1 - u * .75) }); } });
    }
  };
}

export const PADS = {}; // drawing margin per bestiary rig [left, top, right, bottom] in px (rigpads.js): keeps moving wings, tails and weapons from being cut at the canvas edge
const putM = (ctx, m, r) => ctx.setTransform(m[0], m[1], m[2], m[3], m[4] + r.pl, m[5] + r.pt);
const ARCH = { slime, beast, flyer, golem, treant, dragon, wisp, horror };
export function buildRig(def) {
  const r = def.rig ? RIGS[def.rig](def) : ARCH[def.arch](def); r.p = {}; for (const p of r.parts) r.p[p.id] = p; r.chains = r.chains || [];
  { const seen = new Set(), out = []; const add = p => { if (seen.has(p)) return; seen.add(p); if (p.parent && r.p[p.parent]) add(r.p[p.parent]); out.push(p); }; r.parts.forEach(add); r.order = out; } // parents before children
  let [pl, pt, pr, pb] = PADS[def.rig] || [0, 0, 0, 0]; if (r.death === 'topple') pl = Math.max(pl, Math.ceil(r.foot - r.W / 2) + 6); if (r.death === 'rise') pt = Math.max(pt, 34); r.pl = pl; r.pt = pt; r.pr = pr; r.pb = pb; r.cw = Math.ceil(r.W + pl + pr); r.ch = Math.ceil(r.H + pt + pb);
  r.canvas = document.createElement('canvas'); r.canvas.width = r.cw; r.canvas.height = r.ch; r.ctx = r.canvas.getContext('2d'); r.ctx.imageSmoothingEnabled = false;
  r.ballCache = new Map(); r.tint = 0; r.alpha = 1;
  r.gcanvas = document.createElement('canvas'); r.gcanvas.width = r.cw; r.gcanvas.height = r.ch; r.gctx = r.gcanvas.getContext('2d'); r.gctx.imageSmoothingEnabled = false;
  r.anim(r, { t: 0, state: 'idle', k: 0 }); computeM(r);
  return r;
}
const rootM = r => { const C = r.root; if (!C) return null; const c = Math.cos(C.rot), s = Math.sin(C.rot), px = r.W / 2, py = r.foot; const a = c * C.sx, b = s * C.sx, cc = -s * C.sy, d = c * C.sy; return [a, b, cc, d, px + C.x - (a * px + cc * py), py + C.y - (b * px + d * py)]; };
function computeM(r) { const B = rootM(r); for (const p of r.order) { const L = localM(p); const q = p.parent && r.p[p.parent]; p.M = q ? mul(q.M, L) : B ? mul(B, L) : L; p.dz = q && p.rel ? q.dz + p.z : p.z; } }
function ball(r, R, rad) {
  const key = R[2] + ':' + Math.round(rad * 2); let c = r.ballCache.get(key); if (c) return c;
  const s = Math.ceil(rad * 2 + 3); const p = new PX(s, s); p.shEll(s / 2, s / 2, rad, rad, R); c = p.toCanvas(); r.ballCache.set(key, c); return c;
}
export function updateRig(r, st) { r.anim(r, st); computeM(r); }
export function drawRig(r) {
  const ctx = r.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, r.cw, r.ch); ctx.imageSmoothingEnabled = false;
  const items = [...r.parts.filter(p => !p.hidden).map(p => ({ z: p.dz, p })), ...r.chains.filter(c => !c.hidden).map(c => ({ z: c.z, c }))].sort((a, b) => a.z - b.z);
  for (const it of items) {
    if (it.p) { const p = it.p; ctx.globalAlpha = p.alpha * r.alpha; putM(ctx, p.M, r); ctx.drawImage(p.img, 0, 0); if (p.flash > 0) { ctx.globalAlpha = Math.min(1, p.flash) * r.alpha; ctx.drawImage(p.white, 0, 0); } }
    else { const c = it.c; ctx.setTransform(1, 0, 0, 1, r.pl, r.pt); ctx.globalAlpha = r.alpha; for (let i = c.pts.length - 1; i >= 0; i--) { const q = c.pts[i]; const b = ball(r, c.R, q.r); ctx.drawImage(b, Math.round(q.x - b.width / 2), Math.round(q.y - b.height / 2)); } if (c.flash > 0) { ctx.globalAlpha = c.flash * .8; ctx.fillStyle = '#fff'; for (const q of c.pts) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill(); } } }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  if (r.tint > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = `rgba(255,40,30,${r.tint})`; ctx.fillRect(0, 0, r.cw, r.ch); ctx.globalCompositeOperation = 'source-over'; }
}
// HD-2D glow pass: an emissive mask where cores / hearts / irises / auras keep their colour and every other part
// is a black occluder, so only the exposed weak spots bloom. Hit flashes are added in white so impacts flare too.
export const GLOW_PARTS = new Set(['core', 'heart', 'iris', 'aura']);
export function drawGlow(r, flash = 0) {
  const ctx = r.gctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, r.cw, r.ch); ctx.imageSmoothingEnabled = false;
  const items = [...r.parts.filter(p => !p.hidden).map(p => ({ z: p.dz, p })), ...r.chains.filter(c => !c.hidden).map(c => ({ z: c.z, c }))].sort((a, b) => a.z - b.z);
  for (const it of items) {
    if (it.p) { const p = it.p, a = p.alpha * r.alpha; if (a < .02) continue; ctx.globalAlpha = a; putM(ctx, p.M, r); ctx.drawImage((p.glow || (GLOW_PARTS.has(p.id) && !p.noGlow)) && !p.broken ? p.img : p.black, 0, 0); if (p.flash > 0) { ctx.globalAlpha = Math.min(1, p.flash) * .8 * a; ctx.drawImage(p.white, 0, 0); } } // faded parts (phase-only cracks, a fading canopy) glow and occlude only as much as they show
    else { const c = it.c; ctx.setTransform(1, 0, 0, 1, r.pl, r.pt); ctx.globalAlpha = 1; ctx.fillStyle = '#000'; for (const q of c.pts) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r + .5, 0, 7); ctx.fill(); } if (c.flash > 0) { ctx.globalAlpha = c.flash * .8; ctx.fillStyle = '#fff'; for (const q of c.pts) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill(); } } }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (flash > 0) { ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = Math.min(1, flash) * .55; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.cw, r.ch); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = 1;
}
// point (u,v) in rig px → first hit (front-most). Returns {part|chain, zone, mult, nx, ny}
export function hitTest(r, u, v, pad = 0) {
  const items = [...r.parts.filter(p => !p.hidden && p.alpha > .12 && p.hits.length).map(p => ({ z: p.dz, p })), ...r.chains.filter(c => !c.hidden).map(c => ({ z: c.z, c }))].sort((a, b) => b.z - a.z);
  for (const it of items) {
    if (it.p) { const p = it.p; const IM = inv(p.M); const [lx, ly] = apply(IM, u, v);
      for (const h of p.hits) { const dx = (lx - h.cx) / (h.rx + pad), dy = (ly - h.cy) / (h.ry + pad); if (dx * dx + dy * dy <= 1) {
        const nlx = (lx - h.cx) / (h.rx * h.rx), nly = (ly - h.cy) / (h.ry * h.ry); const m = p.M; const det = m[0] * m[3] - m[1] * m[2];
        let nx = (m[3] * nlx - m[1] * nly) / det, ny = (-m[2] * nlx + m[0] * nly) / det; const l = Math.hypot(nx, ny) || 1;
        return { part: p, zone: p.broken ? 'body' : h.zone, mult: h.mult, nx: nx / l, ny: ny / l, rim: Math.sqrt(dx * dx + dy * dy) }; } } }
    else { const c = it.c; for (const q of c.pts) { const d = Math.hypot(u - q.x, v - q.y); if (d <= q.r + pad) return { chain: c, part: c, zone: c.zone, mult: c.mult, nx: (u - q.x) / (d || 1), ny: (v - q.y) / (d || 1), rim: d / q.r }; } }
  }
  return null;
}
// approximate distance (rig px) from point to nearest hit surface
export function nearDist(r, u, v) {
  let best = Infinity;
  for (const p of r.parts) { if (p.hidden) continue; for (const h of p.hits) { const [cx, cy] = apply(p.M, h.cx, h.cy); const rr = Math.max(h.rx, h.ry) * Math.abs(p.sx); best = Math.min(best, Math.hypot(u - cx, v - cy) - rr); } }
  for (const c of r.chains) for (const q of c.pts) best = Math.min(best, Math.hypot(u - q.x, v - q.y) - q.r);
  return best;
}
export function rigBounds(r) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of r.parts) { if (p.hidden) continue; for (const [x, y] of [[0, 0], [p.w, 0], [0, p.h], [p.w, p.h]]) { const [X, Y] = apply(p.M, x, y); x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); } } return { x0, y0, x1, y1 }; }
