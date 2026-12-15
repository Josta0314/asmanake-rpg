// Procedural chibi characters (HD-2D style pixel sprites) and knife sprites.
import { PX, ramp, col, shade, pack } from './pixel.js';

export const FW = 24, FH = 36;
export const FRAMES = ['idle0', 'idle1', 'walk0', 'walk1', 'walk2', 'walk3', 'ready', 'throw', 'hurt', 'victory'];
export const DIRS = ['down', 'up', 'side'];
const POSE = {
  idle0: { b: 0 }, idle1: { b: 1 },
  walk0: { b: 0, st: 2, sw: 1 }, walk1: { b: 1, st: 0, lift: 1, sw: 0 }, walk2: { b: 0, st: -2, sw: -1 }, walk3: { b: 1, st: 0, lift: -1, sw: 0 },
  ready: { b: 0, arm: 'ready' }, throw: { b: 0, arm: 'throw', lean: 1 }, hurt: { b: 1, arm: 'hurt', lean: -1 }, victory: { b: 0, arm: 'up' },
};
const BANG = [0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 0, 1, 2];

function drawHuman(p, dir, pose, L) {
  const b = pose.b || 0, st = pose.st || 0, sw = pose.sw || 0, lean = pose.lean || 0;
  const SK = ramp(L.skin), HR = ramp(L.hair), MN = ramp(L.main), SC = ramp(L.sec), PN = ramp(L.pants), BT = ramp(L.boots || '#3e2c1e');
  const CP = L.cape ? ramp(L.cape) : null, AP = L.apron ? ramp(L.apron) : null;
  const eye = col('#20141a'), blush = col('#f09a9a');
  const ty = 18 + b; // torso top
  if (dir === 'side') {
    const lx = lean;
    // cape behind
    if (CP) p.shPoly([[9 + lx, ty], [14 + lx, ty], [12 + lx - st * .2, 32], [5 + lx - Math.abs(st) * .3, 31]], CP.map(c => shade(c, .9)));
    if (L.hairStyle === 'long') p.shEll(10 + lx, 16 + b, 4, 6, HR.map(c => shade(c, .85)));
    // back leg
    const bl = 11 - st, fl = 11 + st;
    const legY = 27 + b, liftB = pose.lift === -1 ? 1 : 0, liftF = pose.lift === 1 ? 1 : 0;
    p.shBox(bl, legY, 3, 8 - liftB, PN.map(c => shade(c, .75)));
    p.rect(bl, 33 - liftB, 4, 2, BT[1]);
    // back arm
    const shX = 12 + lx, shY = ty + 1;
    let bh = [shX - sw * 2 - 1, ty + 7];
    if (pose.arm === 'up' || pose.arm === 'ready') bh = [shX - 2, ty + 6];
    p.shLine(shX, shY, bh[0], bh[1], 1.2, MN.map(c => shade(c, .7)));
    p.rect(bh[0] - .5, bh[1], 2, 2, SK[1]);
    // torso
    p.shBox(9 + lx, ty, 7, 10, MN);
    p.rect(9 + lx, ty + 7, 7, 1, SC[1]); p.rect(14 + lx, ty, 2, 6, SC[3]);
    if (AP) p.shBox(12 + lx, ty + 3, 4, 7, AP);
    p.rect(9 + lx, ty + 9, 7, 1, MN[1]);
    // front leg
    p.shBox(fl, legY, 3, 8 - liftF, PN);
    p.rect(fl, 33 - liftF, 4, 2, BT[2]); p.set(fl + 3, 33 - liftF, BT[3]);
    // head
    const hx = 12.5 + lx, hy = 13 + b;
    p.shEll(hx, hy, 6, 5.8, SK);
    if (L.hairStyle !== 'bald') {
      p.shEll(hx - .6, hy - 1.2, 6.4, 5.4, HR, { clip: (x, y) => (y < hy - 1.5 + (BANG[(x + 3) % 13] * .6)) || x < hx - 1.5 });
      if (L.hairStyle === 'long') p.shBox(7 + lx, hy, 4, 7, HR);
      if (L.hairStyle === 'ponytail') { p.shEll(6 + lx, hy + 1, 2.2, 3.5, HR); }
      if (L.hairStyle === 'spiky') { p.poly([[hx - 6, hy - 3], [hx - 9, hy - 5], [hx - 4, hy - 5]], HR[2]); p.poly([[hx - 2, hy - 5], [hx - 1, hy - 9], [hx + 2, hy - 5]], HR[3]); }
    } else { p.shEll(hx - 3, hy + 1, 2.5, 3, HR, { clip: (x) => x < hx - 2 }); }
    p.set(hx - 1.5, hy + 1, SK[1]); p.set(hx - 1.5, hy + 2, SK[1]); // ear
    if (pose.arm === 'hurt') { p.set(hx + 2.5, hy + 1.5, eye); p.set(hx + 1.5, hy + 1.5, eye); }
    else { p.set(hx + 2.5, hy + 1, eye); p.set(hx + 2.5, hy + 2, eye); p.set(hx + 3.5, hy + 3, blush); }
    if (L.beard) p.shEll(hx + 1.5, hy + 4, 3, 2, ramp(L.beard));
    // front arm
    let fh = [shX + 1 + sw * 2, ty + 7];
    if (pose.arm === 'ready') fh = [shX - 4, ty - 5];
    if (pose.arm === 'throw') fh = [shX + 8, ty + 1];
    if (pose.arm === 'hurt') fh = [shX - 3, ty + 4];
    if (pose.arm === 'up') fh = [shX + 2, ty - 8];
    p.shLine(shX + 1, shY, fh[0], fh[1], 1.3, MN);
    p.rect(fh[0] - .5, fh[1] - .5, 2, 2, SK[3]);
    if (pose.arm === 'ready' && L.knife) { p.line(fh[0] - 1, fh[1] - 1, fh[0] - 4, fh[1] - 5, col('#d8dee6')); p.set(fh[0] - 4, fh[1] - 5, col('#ffffff')); }
    drawHat(p, 'side', hx, hy, L);
  } else {
    const back = dir === 'up';
    if (L.hairStyle === 'long' && !back) p.shEll(12, 17 + b, 6.6, 6.5, HR.map(c => shade(c, .8)));
    if (CP && !back) { p.shBox(6, ty, 12, 12, CP.map(c => shade(c, .8))); }
    // legs
    const legY = 27 + b; const lL = pose.lift === 1 ? 1 : 0, lR = pose.lift === -1 ? 1 : 0;
    const stL = st > 0 ? -1 : 0, stR = st < 0 ? -1 : 0;
    p.shBox(8, legY, 3, 8 - lL + stL, PN); p.shBox(13, legY, 3, 8 - lR + stR, PN);
    p.rect(7.5, 33 - lL + stL, 4, 2, BT[2]); p.rect(12.5, 33 - lR + stR, 4, 2, BT[1]);
    // arms (behind torso edges)
    const aL = sw, aR = -sw;
    let lh = [5.5, ty + 7 + aL], rh = [18.5, ty + 7 + aR];
    if (pose.arm === 'ready') rh = [19, ty - 3];
    if (pose.arm === 'throw') rh = [18, ty + 2];
    if (pose.arm === 'up') rh = [18.5, ty - 7];
    if (pose.arm === 'hurt') { lh = [5, ty + 4]; rh = [19, ty + 4]; }
    p.shLine(6.5, ty + 1.5, lh[0], lh[1], 1.3, MN.map(c => shade(c, .85)));
    p.shLine(17.5, ty + 1.5, rh[0], rh[1], 1.3, MN.map(c => shade(c, .85)));
    p.rect(lh[0] - 1, lh[1], 2, 2, SK[2]); p.rect(rh[0] - 1, rh[1], 2, 2, SK[2]);
    // torso
    p.shBox(7, ty, 10, 10, MN);
    if (!back) { p.rect(10, ty, 4, 1, SC[3]); p.rect(11.5, ty + 1, 1, 6, SC[2]); }
    p.rect(7, ty + 7, 10, 1, SC[1]); p.set(11.5, ty + 7, SC[4]);
    if (AP && !back) p.shBox(8, ty + 3, 8, 7, AP);
    p.rect(7, ty + 9, 10, 1, MN[1]);
    if (CP && back) { p.shBox(6, ty, 12, 13, CP); p.rect(8, ty, 8, 1, CP[4]); }
    // head
    const hx = 12, hy = 13 + b;
    p.shEll(hx, hy, 6.2, 5.8, SK);
    if (L.hairStyle !== 'bald') {
      if (back) { p.shEll(hx, hy - .3, 6.7, 6.1, HR); if (L.hairStyle === 'ponytail') p.shEll(hx, hy + 6, 2, 3, HR); if (L.hairStyle === 'long') p.shBox(6, hy, 12, 8, HR); }
      else {
        p.shEll(hx, hy - .5, 6.7, 6, HR, { clip: (x, y) => y < hy - 1.5 + BANG[(x + 13) % 13] * .7 || ((x < hx - 4.5 || x > hx + 4) && y < hy + (L.hairStyle === 'long' ? 6 : 2.5)) });
        if (L.hairStyle === 'spiky') { p.poly([[hx - 5, hy - 4], [hx - 7, hy - 8], [hx - 2, hy - 5]], HR[3]); p.poly([[hx - 1, hy - 5], [hx + 1, hy - 10], [hx + 3, hy - 5]], HR[3]); p.poly([[hx + 3, hy - 5], [hx + 7, hy - 8], [hx + 5, hy - 3]], HR[2]); }
      }
    } else { p.shEll(hx - 5, hy + 1, 1.5, 2.5, HR); p.shEll(hx + 5, hy + 1, 1.5, 2.5, HR); }
    if (!back) {
      if (pose.arm === 'hurt') { p.rect(8.5, hy + 1.5, 2, 1, eye); p.rect(13.5, hy + 1.5, 2, 1, eye); }
      else { p.rect(9, hy + 1, 1, 2, eye); p.rect(14, hy + 1, 1, 2, eye); p.set(9, hy + 1, col('#5a3a3a')); p.set(14, hy + 1, col('#5a3a3a')); }
      p.set(8, hy + 3, blush); p.set(15, hy + 3, blush);
      if (L.beard) { p.shEll(12, hy + 4.2, 3.6, 2.2, ramp(L.beard)); }
    }
    drawHat(p, back ? 'up' : 'down', hx, hy, L);
  }
}
function drawHat(p, dir, hx, hy, L) {
  if (!L.hat || L.hat === 'none') return; const R = ramp(L.hatColor || '#7a5a3a');
  switch (L.hat) {
    case 'cowboy': p.shEll(hx, hy - 3.5, 9, 2, R, { ly: -.9 }); p.shBox(hx - 4, hy - 9, 8, 5.5, R); p.rect(hx - 4, hy - 4.5, 8, 1, R[0]); p.rect(hx - 3, hy - 9, 6, 1, R[3]); break;
    case 'feather': p.shEll(hx, hy - 4, 6.5, 3, R); p.rect(hx - 6, hy - 3, 12, 1, R[1]); p.line(hx + 3, hy - 5, hx + 7, hy - 11, col('#f0e0b0')); p.line(hx + 4, hy - 5, hx + 8, hy - 10, col('#c84a3a')); break;
    case 'hood': p.shEll(hx, hy - .5, 7.4, 6.8, R, { clip: (x, y) => dir !== 'down' || y < hy - 1.5 || x < hx - 4.5 || x > hx + 4.5 || y > hy + 4.5 }); break;
    case 'wizard': p.shPoly([[hx - 6, hy - 4], [hx + 6, hy - 4], [hx + (dir === 'side' ? -4 : 2), hy - 14]], R); p.shEll(hx, hy - 4, 8, 1.8, R); p.rect(hx - 5, hy - 6, 10, 1, col('#e8c860')); break;
    case 'bandana': p.rect(hx - 6, hy - 4, 12, 2, R[2]); p.rect(hx - 6, hy - 4, 12, 1, R[3]); if (dir !== 'down') { p.rect(hx - 8, hy - 3, 2, 3, R[1]); } break;
    case 'crown': p.rect(hx - 4, hy - 7, 8, 3, col('#e8c040')); [hx - 4, hx - 1, hx + 2].forEach(x => p.rect(x, hy - 9, 2, 2, col('#f8e070'))); break;
  }
}

export function makeCharSheet(look) {
  const L = Object.assign({ skin: '#f0c8a0', hair: '#4a3020', hairStyle: 'short', main: '#5a6e3a', sec: '#8a6a3e', pants: '#4a3a2a' }, look);
  const c = document.createElement('canvas'); c.width = FW * FRAMES.length; c.height = FH * DIRS.length;
  const ctx = c.getContext('2d');
  DIRS.forEach((d, r) => FRAMES.forEach((f, i) => {
    const p = new PX(FW, FH); drawHuman(p, d, POSE[f], L); p.outline(.32);
    if (L.small) { const q = new PX(FW, FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const sx = Math.floor(12 + (x - 12) / .85), sy = Math.floor(35 - (35 - y) / .85); const v = p.get(sx, sy); if (v) q.set(x, y, v); } ctx.drawImage(q.toCanvas(), i * FW, r * FH); }
    else ctx.drawImage(p.toCanvas(), i * FW, r * FH);
  }));
  return c;
}

// ---- knives: 22x7, tip pointing right ----
export function makeKnife(k, scale = 1) {
  const p = new PX(22, 7); const B = ramp(k.blade), G = ramp(k.guard), H = ramp(k.handle);
  // handle
  p.shBox(1, 2, 6, 3, H); p.rect(2, 2, 1, 3, H[0]); p.rect(4, 2, 1, 3, H[0]); p.rect(0, 2.5, 1, 2, G[2]);
  p.rect(7, 1, 1, 5, G[2]); p.set(7, 1, G[4]); p.rect(8, 1.5, 1, 4, G[1]);
  const edge = col('#ffffff');
  switch (k.shape) {
    case 'clip': p.poly([[9, 2], [19, 2], [21, 3.5], [18, 5], [9, 5]], B[2]); p.rect(9, 2, 9, 1, B[4]); p.rect(9, 4, 10, 1, B[1]); break;
    case 'tanto': p.poly([[9, 2], [18, 2], [21, 3], [19, 5], [9, 5]], B[2]); p.rect(9, 2, 9, 1, B[3]); p.line(18, 2, 19, 5, B[4]); break;
    case 'crystal': p.poly([[9, 1.5], [15, 1], [21, 3.5], [15, 6], [9, 5.5]], B[2]); p.line(9, 3.5, 21, 3.5, B[4]); p.line(12, 1.5, 15, 5.5, B[3]); p.set(20, 3, edge); break;
    case 'wide': p.poly([[9, 1], [18, 1.5], [21, 3.5], [18, 5.5], [9, 6]], B[2]); p.rect(10, 2.5, 7, 2, B[1]); p.set(12, 3, col('#8fe0c8')); p.set(15, 3, col('#8fe0c8')); break;
    case 'serrated': p.poly([[9, 2], [19, 2], [21, 3.5], [19, 5], [9, 5]], B[2]); for (let x = 10; x < 19; x += 2) p.set(x, 5, B[0]); p.rect(9, 2, 10, 1, B[4]); break;
    case 'flame': p.poly([[9, 2], [13, 1], [16, 2.5], [21, 3.5], [16, 5], [13, 6], [9, 5]], B[2]); p.rect(10, 3, 9, 1, col('#ffe07a')); p.set(20, 3, edge); break;
    case 'astral': p.poly([[9, 1.5], [19, 2], [21.5, 3.5], [19, 5], [9, 5.5]], B[2]); p.line(9, 3.5, 21, 3.5, B[4]); [11, 14, 17].forEach(x => p.set(x, 3, col('#fff6c0'))); break;
    case 'twin': p.poly([[9, 2.5], [14, 1], [21.5, 3.5], [14, 6], [9, 4.5]], B[2]); p.line(9, 3.5, 21, 3.5, B[4]); p.rect(9, 2, 5, 1, B[3]); p.rect(9, 5, 5, 1, B[1]); p.set(20, 3, edge); break;
    case 'bolt': p.poly([[9, 2], [13, 2], [12, 3], [17, 2.5], [16, 3.5], [21.5, 3.5], [16, 5], [17, 4.5], [12, 5], [9, 5]], B[2]); p.line(10, 3.5, 20, 3.5, B[4]); p.set(20, 3, edge); break;
    case 'reaper': p.poly([[9, 3], [14, 1.5], [19, 1], [21.5, 2], [19, 3.5], [14, 4.5], [9, 5]], B[2]); p.line(10, 3, 20, 1.5, B[4]); p.set(21, 2, edge); p.set(12, 4, col('#c8a0ff')); break;
    default: p.poly([[9, 2], [19, 2.2], [21.5, 3.5], [19, 4.8], [9, 5]], B[2]); p.rect(9, 2, 10, 1, B[4]); p.rect(9, 4, 10, 1, B[1]);
  }
  p.outline(.35);
  const c = p.toCanvas();
  if (scale === 1) return c;
  const s = document.createElement('canvas'); s.width = 22 * scale; s.height = 7 * scale; const x = s.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, s.width, s.height); return s;
}

// simple target board face (for the training range)
export function makeTargetFace(size = 48) {
  const p = new PX(size, size); const c = size / 2;
  const rings = ['#e9dcc0', '#c0392b', '#e9dcc0', '#c0392b', '#e9dcc0', '#c0392b', '#f4d03f'];
  rings.forEach((h, i) => { const r = c - 1 - i * (c - 2) / rings.length; p.shEll(c, c, r, r, ramp(h, .4), { lx: -.2, ly: -.3, dither: .5 }); });
  p.outline(.4, col('#4a3520'));
  return p.toCanvas();
}

// ----- accessory icons (24x24 pixel art, same lighting as the knives: light from the upper left) -----
function clearEll(p, cx, cy, rx, ry) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry; if (nx * nx + ny * ny <= 1 && x >= 0 && y >= 0 && x < p.w && y < p.h) p.d[y * p.w + x] = 0; } }
function ring(p, cx, cy, rx, ry, th, R) { p.shEll(cx, cy, rx, ry, R, { bias: .1 }); clearEll(p, cx, cy, rx - th, ry - th); }
function gem(p, cx, cy, r, hex) { const G = ramp(hex); p.shEll(cx, cy, r, r, G, { bias: .35 }); p.set(cx - r * .45, cy - r * .45, pack(255, 255, 255)); }
const ACC_DRAW = {
  band(p) { const L = ramp('#8a5a32'); ring(p, 12, 13, 9, 6.5, 3.2, L); /* stitches */ for (let a = 0; a < 6.28; a += .55) p.set(12 + Math.cos(a) * 7.4, 13 + Math.sin(a) * 5, ramp('#e8d0a0')[2]);
    const M = ramp('#b8b0a0'); p.shBox(16, 15, 5, 4, M); p.rect(17, 16, 3, 2, L[0]); p.set(18, 16, M[4]); },
  silver(p) { ring(p, 12, 14, 8, 6, 2.2, ramp('#c8ccd4', 1.2)); p.shPoly([[9, 8], [12, 4], [15, 8], [12, 10]], ramp('#d8dce4')); gem(p, 12, 6.5, 2.2, '#bfe8ff'); },
  precision(p) { ring(p, 12, 15, 8, 6, 2.2, ramp('#e0b040', 1.1)); p.shPoly([[7, 9], [12, 3], [17, 9], [12, 12]], ramp('#e8c050')); gem(p, 12, 7.2, 3.2, '#40c8e8');
    const W = pack(255, 255, 255); p.rect(12, 4.5, 1, 1, W); p.rect(12, 9, 1, 1, W); p.rect(9.5, 7, 1, 1, W); p.rect(14.5, 7, 1, 1, W); p.set(12, 7, col('#0a3a4a')); },
  emblem(p) { const G = ramp('#e0a830', 1.1), R = ramp('#b02a24');
    p.shPoly([[3, 4], [21, 4], [20, 14], [12, 22], [4, 14]], G); p.shPoly([[5.5, 6], [18.5, 6], [17.8, 13.4], [12, 19.5], [6.2, 13.4]], R);
    const D = ramp('#ffd860'); /* dragon head silhouette */ p.poly([[8, 15], [9, 10], [12, 8], [15, 9], [16.5, 11], [14, 11.5], [13.5, 13], [11, 12.5], [10, 15]], D[3]); p.set(13, 10, col('#3a0a08')); p.line(9, 9, 7, 7, D[2]); p.line(11, 8, 10, 6, D[2]); },
  bracelet(p) { const cols = ['#e84a4a', '#f0c040', '#40b0f0', '#60d060', '#c070f0']; let i = 0;
    for (let a = 0; a < 6.283; a += .5236) { const x = 12 + Math.cos(a) * 8, y = 13 + Math.sin(a) * 6.2; const back = Math.sin(a) < -.2; const R = ramp(cols[i++ % cols.length]).map(c => back ? shade(c, .72) : c); p.shEll(x, y, 2.3, 2.3, R, { bias: .2 }); } },
  amulet(p) { const C = ramp('#6a4a30'); p.line(5, 2, 12, 11, C[2]); p.line(19, 2, 12, 11, C[2]); p.line(6, 2, 12, 10, C[1]);
    const G = ramp('#e0a830'); p.shEll(12, 15, 6.5, 7, G, { bias: .2 }); const F = ramp('#e8401a', 1.1); p.shEll(12, 15.5, 4.6, 5, F, { bias: -.1 });
    p.poly([[10, 17], [12, 11.5], [14, 17], [12, 19]], ramp('#ffd060')[4]); p.poly([[11.2, 17], [12, 14.5], [12.8, 17], [12, 18]], pack(255, 250, 230)); },
};
export function makeAccessory(id, scale = 1) {
  const p = new PX(24, 24); (ACC_DRAW[id] || (q => q.shEll(12, 12, 6, 6, ramp('#888888'))))(p); p.outline(.34);
  const c = p.toCanvas(); if (scale === 1) return c;
  const s = document.createElement('canvas'); s.width = 24 * scale; s.height = 24 * scale; const x = s.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, s.width, s.height); return s;
}

// ----- material / item icons (16x16), shape picked from the material id, tinted with its codex colour -----
const MAT_SHAPE = id => /scroll/.test(id) ? 'scroll' : /fang|horn|bone/.test(id) ? 'fang' : /feather|plume/.test(id) ? 'feather' : /herb|wood|thorn/.test(id) ? 'leaf'
  : /silk|pelt/.test(id) ? 'cloth' : /scale/.test(id) ? 'scale' : /gear/.test(id) ? 'gear' : /scrap|forge_stone|shard/.test(id) ? 'ore' : /crystal|lucky|prot/.test(id) ? 'crystal' : 'orb';
const MAT_DRAW = {
  orb(p, R) { p.shEll(8, 8.5, 5.5, 5.5, R, { bias: .3 }); p.set(6, 6, pack(255, 255, 255)); },
  crystal(p, R) { p.shPoly([[8, 1], [13, 6], [11, 14], [5, 14], [3, 6]], R, { bias: .2 }); p.line(8, 2, 8, 13, R[4]); p.line(4, 6, 12, 6, R[3]); },
  ore(p, R) { const G = ramp('#7a7468'); p.shPoly([[2, 9], [5, 4], [10, 3], [14, 7], [13, 13], [5, 14]], G); p.shPoly([[6, 6], [9, 5], [10, 8], [7, 9]], R, { bias: .3 }); p.shPoly([[9, 10], [11, 9], [12, 12], [10, 12]], R, { bias: .3 }); },
  scroll(p, R) { const P = ramp('#efe2c0'); p.shBox(3, 4, 10, 9, P); p.shEll(3, 8.5, 1.6, 5, ramp('#b89a6a')); p.shEll(13, 8.5, 1.6, 5, ramp('#b89a6a')); for (let y = 6; y < 12; y += 2) p.line(5, y, 11, y, P[1]); p.shEll(8, 12, 2.2, 2.2, R, { bias: .3 }); },
  fang(p, R) { p.shPoly([[4, 2], [12, 2], [10, 9], [7, 15], [6, 9]], R, { bias: .3 }); p.line(5, 3, 7, 12, R[4]); },
  feather(p, R) { p.shPoly([[13, 1], [15, 3], [6, 12], [3, 13], [4, 10]], R, { bias: .2 }); p.line(14, 2, 2, 14, R[0]); },
  leaf(p, R) { p.shPoly([[2, 14], [3, 7], [8, 2], [14, 2], [13, 8], [8, 13]], R, { bias: .2 }); p.line(3, 13, 12, 4, R[1]); },
  cloth(p, R) { p.shPoly([[2, 4], [14, 3], [13, 13], [3, 12]], R, { bias: .2 }); p.line(3, 7, 13, 6, R[4]); p.line(3, 10, 13, 9, R[1]); },
  scale(p, R) { for (const [x, y] of [[5, 5], [11, 5], [8, 9], [5, 12], [11, 12]]) p.shEll(x, y, 3.4, 3, R, { bias: .3 }); },
  gear(p, R) { for (let a = 0; a < 6.28; a += .785) p.shEll(8 + Math.cos(a) * 5.5, 8 + Math.sin(a) * 5.5, 1.8, 1.8, R); p.shEll(8, 8, 5, 5, R, { bias: .2 }); clearEll(p, 8, 8, 1.8, 1.8); },
};
export function makeMatIcon(id, color, scale = 1) {
  const p = new PX(16, 16); MAT_DRAW[MAT_SHAPE(id)](p, ramp(color || '#cccccc')); p.outline(.32);
  const c = p.toCanvas(); if (scale === 1) return c;
  const s = document.createElement('canvas'); s.width = 16 * scale; s.height = 16 * scale; const x = s.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, s.width, s.height); return s;
}

// ----- standalone equipment icons (32x32): outfits, hats, capes shown as items, not worn -----
const GEAR_DRAW = {
  outfit(p, it) { const M = ramp(it.main), S2 = ramp(it.sec), P = ramp(it.pants);
    p.shPoly([[11, 26], [11, 30], [15, 30], [16, 27], [17, 30], [21, 30], [21, 26]], P); /* trouser legs under the hem */
    p.shPoly([[10, 4], [22, 4], [29, 10], [26, 16], [23, 13], [23, 27], [9, 27], [9, 13], [6, 16], [3, 10]], M, { bias: .1 });
    p.line(23, 13, 23, 26, M[1]); p.line(9, 13, 9, 26, M[3]);
    p.shPoly([[12, 4], [20, 4], [16, 11]], S2, { bias: .2 }); p.poly([[13.5, 4], [18.5, 4], [16, 8]], M[0]); /* collar */
    p.shBox(9, 18, 14, 3, S2); p.shBox(14.5, 17.5, 3, 4, ramp('#e8c870')); p.set(15, 18, pack(255, 248, 220)); /* belt + buckle */
    for (const y of [9, 13]) { p.set(16, y, S2[4]); p.set(16, y + 1, S2[1]); }
    p.line(4, 11, 7, 15, S2[2]); p.line(28, 11, 25, 15, S2[2]); /* cuffs */ },
  hat(p, it) { const C = ramp(it.color || '#7a5a3a');
    switch (it.id) {
      case 'feather': p.shEll(16, 23, 13, 4, C.map(c => shade(c, .85))); p.shEll(15, 17, 8, 7, C, { clip: (x, y) => y < 22 }); p.shBox(7, 19, 17, 3, ramp('#e8c870'));
        p.shPoly([[20, 18], [24, 6], [28, 2], [27, 9], [22, 19]], ramp('#f0f0f0'), { bias: .2 }); p.line(21, 19, 27, 3, ramp('#c03030')[2]); break;
      case 'cowboy': p.shEll(16, 23, 15, 4.5, C.map(c => shade(c, .85))); p.shPoly([[8, 22], [9, 11], [13, 8], [16, 11], [19, 8], [23, 11], [24, 22]], C, { bias: .1 }); p.shBox(8.5, 18, 15, 3, ramp('#4a2a1a')); p.set(14, 19, ramp('#e8c870')[3]); break;
      case 'hood': p.shPoly([[16, 2], [26, 10], [28, 26], [22, 29], [10, 29], [4, 26], [6, 10]], C, { bias: .15 }); p.shEll(16, 19, 7, 8, ramp('#1a1410'), { clip: (x, y) => y > 12 }); p.line(7, 26, 25, 26, C[3]); break;
      case 'wizard': p.shEll(16, 26, 14, 4, C.map(c => shade(c, .85))); p.shPoly([[9, 25], [14, 10], [18, 2], [25, 6], [20, 10], [23, 25]], C, { bias: .2 }); p.shBox(9, 21, 14, 3, ramp('#e8c870'));
        const Y = ramp('#ffe070'); p.poly([[16, 12], [17, 14.5], [19.5, 14.5], [17.5, 16], [18.5, 18.5], [16, 17], [13.5, 18.5], [14.5, 16], [12.5, 14.5], [15, 14.5]], Y[3]); p.set(16, 14, Y[4]); break;
      default: p.shEll(16, 18, 9, 8, C); }
  },
  cape(p, it) { const C = ramp(it.color || '#9a2a2a'), D = C.map(c => shade(c, .62));
    p.shPoly([[10, 4], [22, 4], [27, 28], [22, 30], [16, 28], [10, 30], [5, 28]], C, { bias: .1 });
    p.poly([[13, 7], [19, 7], [23, 27], [16, 25], [9, 27]], D[2]); /* inner lining */
    for (const x of [11, 16, 21]) p.line(x, 9, x + (x - 16) * .3, 28, C[1]);
    p.shPoly([[8, 3], [24, 3], [23, 7], [9, 7]], C, { bias: .3 }); /* collar */
    const G = ramp('#e8c870'); p.shEll(11, 5, 2.3, 2.3, G, { bias: .3 }); p.shEll(21, 5, 2.3, 2.3, G, { bias: .3 }); p.line(13, 5, 19, 5, G[1]); },
};
export function makeGearIcon(kind, it, scale = 1) {
  const p = new PX(32, 32); (GEAR_DRAW[kind] || GEAR_DRAW.outfit)(p, it); p.outline(.3);
  const c = p.toCanvas(); if (scale === 1) return c;
  const s = document.createElement('canvas'); s.width = 32 * scale; s.height = 32 * scale; const x = s.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, s.width, s.height); return s;
}

// ----- distinct silhouettes per outfit / cape (not just recolours) -----
const W = pack(255, 255, 255);
const OUTFIT_DRAW = {
  // plain travel tunic with belt
  traveler(p, M, S2, P) { p.shPoly([[11, 26], [11, 30], [15, 30], [16, 27], [17, 30], [21, 30], [21, 26]], P);
    p.shPoly([[10, 4], [22, 4], [29, 10], [26, 16], [23, 13], [23, 27], [9, 27], [9, 13], [6, 16], [3, 10]], M, { bias: .1 });
    p.shPoly([[12, 4], [20, 4], [16, 11]], S2); p.poly([[13.5, 4], [18.5, 4], [16, 8]], M[0]); p.shBox(9, 18, 14, 3, S2); p.shBox(14.5, 17.5, 3, 4, ramp('#e8c870')); },
  // sleeveless leather jerkin: shoulder guards, laced front, diagonal quiver strap, leaf brooch
  ranger(p, M, S2, P) { p.shPoly([[9, 5], [23, 5], [24, 28], [8, 28]], M, { bias: .1 }); p.shPoly([[4, 6], [10, 4], [11, 11], [5, 12]], S2, { bias: .2 }); p.shPoly([[28, 6], [22, 4], [21, 11], [27, 12]], S2, { bias: .2 });
    p.poly([[13, 5], [19, 5], [16, 9]], M[0]); for (let y = 10; y < 26; y += 3) { p.line(14, y, 18, y + 1.5, S2[3]); p.line(18, y, 14, y + 1.5, S2[3]); }
    p.line(10, 6, 23, 25, ramp('#5a3a22')[2], 2); p.shPoly([[24, 6], [27, 5], [27, 9]], ramp('#5ab04a')); p.line(8, 28, 24, 28, S2[1]); for (let x = 9; x < 24; x += 2) p.set(x, 29, M[1]); },
  // long noble coat: tails, gold epaulettes, double button rows, white cravat
  noble(p, M, S2, P) { const G = ramp('#e8c870'); p.shPoly([[10, 4], [22, 4], [27, 9], [27, 22], [24, 16], [24, 31], [17, 26], [16, 31], [15, 26], [8, 31], [8, 16], [5, 22], [5, 9]], M, { bias: .1 });
    p.shPoly([[4, 6], [10, 3], [11, 7], [5, 9]], G, { bias: .3 }); p.shPoly([[28, 6], [22, 3], [21, 7], [27, 9]], G, { bias: .3 });
    for (let i = 0; i < 4; i++) { p.set(13, 10 + i * 3, G[4]); p.set(19, 10 + i * 3, G[4]); } p.shPoly([[14, 4], [18, 4], [17, 10], [16, 12], [15, 10]], ramp('#f4f0e8'), { bias: .3 });
    p.line(5, 21, 8, 21, S2[3]); p.line(27, 21, 24, 21, S2[3]); p.line(8, 16, 8, 30, M[3]); },
  // wide desert robe: wrapped scarf, sash with tassels, flared fringed hem
  desert(p, M, S2, P) { p.shPoly([[11, 6], [21, 6], [30, 14], [27, 17], [23, 14], [27, 30], [5, 30], [9, 14], [5, 17], [2, 14]], M, { bias: .1 });
    p.shPoly([[9, 3], [23, 3], [24, 8], [16, 11], [8, 8]], S2, { bias: .25 }); p.line(10, 6, 22, 6, S2[1]); p.shPoly([[20, 8], [24, 7], [23, 15], [21, 14]], S2);
    p.shBox(8, 18, 16, 3, ramp('#c03a2a')); p.line(12, 21, 11, 25, ramp('#e8c870')[3]); p.line(14, 21, 14, 25, ramp('#e8c870')[3]);
    for (let x = 6; x < 27; x += 2) p.line(x, 30, x, 31, M[1]); for (let y = 23; y < 29; y += 3) p.line(9, y, 23, y, M[3]); },
  // fur parka: puffy quilted body, thick white fur hood ring, cuffs and hem, wooden toggles
  frost(p, M, S2, P) { const F = ramp('#f4f6fa'); p.shEll(16, 18, 11, 11, M, { bias: .1 }); p.shPoly([[5, 12], [2, 22], [7, 23], [9, 15]], M); p.shPoly([[27, 12], [30, 22], [25, 23], [23, 15]], M);
    for (let y = 12; y < 28; y += 4) p.line(7, y, 25, y, M[1]); p.shEll(16, 7, 8, 4.5, F, { bias: .3 }); p.shEll(16, 7, 4, 2, ramp('#3a4a5a'));
    p.shEll(4.5, 23, 3, 2, F); p.shEll(27.5, 23, 3, 2, F); p.shEll(16, 28.5, 10, 2.5, F, { bias: .2 }); for (const y of [13, 18, 23]) p.shBox(15, y, 3, 1.5, ramp('#8a5a32')); p.line(16, 11, 16, 27, S2[2]); },
  // abyss robe: high spiked collar, glowing runes, tattered flame-like hem
  shadow(p, M, S2, P) { p.shPoly([[10, 6], [22, 6], [27, 11], [25, 18], [27, 30], [24, 27], [22, 31], [19, 27], [16, 31], [13, 27], [10, 31], [8, 27], [5, 30], [7, 18], [5, 11]], M, { bias: .05 });
    p.shPoly([[7, 2], [11, 7], [16, 9], [21, 7], [25, 2], [24, 9], [16, 12], [8, 9]], S2.map(c => shade(c, .7)));
    const R = ramp('#c08aff'); p.line(16, 12, 16, 25, R[3]); p.set(14, 15, R[4]); p.set(18, 15, R[4]); p.shEll(16, 16, 2.2, 2.2, R, { bias: .4 }); p.set(16, 16, W); for (const [x, y] of [[11, 20], [21, 20], [12, 24], [20, 24]]) p.set(x, y, R[4]); },
};
GEAR_DRAW.outfit = (p, it) => (OUTFIT_DRAW[it.id] || OUTFIT_DRAW.traveler)(p, ramp(it.main), ramp(it.sec), ramp(it.pants));
const CAPE_DRAW = {
  // classic crimson cape: straight drape, gold disc clasps and chain
  red(p, C, D) { p.shPoly([[10, 4], [22, 4], [27, 28], [22, 30], [16, 28], [10, 30], [5, 28]], C, { bias: .1 }); p.poly([[13, 7], [19, 7], [23, 27], [16, 25], [9, 27]], D[2]);
    for (const x of [11, 16, 21]) p.line(x, 9, x + (x - 16) * .3, 28, C[1]); p.shPoly([[8, 3], [24, 3], [23, 7], [9, 7]], C, { bias: .3 }); const G = ramp('#e8c870'); p.shEll(11, 5, 2.3, 2.3, G, { bias: .3 }); p.shEll(21, 5, 2.3, 2.3, G, { bias: .3 }); p.line(13, 5, 19, 5, G[1]); },
  // guardian leaf cloak: overlapping leaf shingles, ragged leaf hem, wooden toggle
  forest(p, C, D) { p.shPoly([[11, 3], [21, 3], [28, 24], [16, 29], [4, 24]], D, { bias: .1 });
    for (let row = 0; row < 5; row++) for (let i = 0; i <= row + 1; i++) { const y = 7 + row * 4.4, x = 16 + (i - (row + 1) / 2) * (4.2 + row * .2); const L = ramp(row % 2 ? '#4a8a3a' : '#3a6a3a'); p.shPoly([[x, y - 3], [x + 2.6, y + .5], [x, y + 3.5], [x - 2.6, y + .5]], L, { bias: .25 }); p.line(x, y - 2, x, y + 3, L[1]); }
    p.shBox(14, 3, 4, 3, ramp('#8a5a32')); p.line(12, 4, 20, 4, ramp('#6a4a2a')[1]); },
  // sky mantle: short shoulder capelet with feather trim, cloud embroidery, two long swallow tails
  royal(p, C, D) { p.shPoly([[12, 10], [20, 10], [27, 30], [21, 26], [16, 31], [11, 26], [5, 30]], D.map(c => shade(c, 1.25)), { bias: .1 });
    p.shPoly([[9, 3], [23, 3], [29, 12], [3, 12]], C, { bias: .2 }); const F = ramp('#eef4ff'); for (let x = 4; x < 29; x += 3) p.shPoly([[x, 11], [x + 3, 11], [x + 1.5, 15]], F, { bias: .2 });
    const Y = ramp('#ffe070'); p.shEll(13, 21, 2, 1.3, F); p.shEll(15, 20.5, 2, 1.6, F); p.shEll(19, 23, 1.6, 1.2, F); p.set(16, 6, Y[4]); p.set(15, 7, Y[3]); p.set(17, 7, Y[3]); p.set(16, 8, Y[3]); },
  // abyss cloak: spiked high collar, ragged tendril hem, glowing eye sigil
  abyss(p, C, D) { p.shPoly([[10, 6], [22, 6], [27, 22], [29, 31], [25, 26], [23, 31], [20, 25], [17, 31], [14, 25], [11, 31], [8, 25], [6, 31], [3, 31], [5, 22]], C, { bias: .05 });
    p.poly([[12, 9], [20, 9], [24, 24], [8, 24]], D[1]); p.shPoly([[6, 1], [11, 6], [16, 8], [21, 6], [26, 1], [25, 9], [16, 11], [7, 9]], D, { bias: .3 });
    const E = ramp('#ff3a8a'); p.shEll(16, 17, 4, 2.6, E, { bias: .3 }); p.shEll(16, 17, 1.4, 2, ramp('#140810')); p.set(15, 16, W); },
};
GEAR_DRAW.cape = (p, it) => { const C = ramp(it.color || '#9a2a2a'), D = C.map(c => shade(c, .62)); (CAPE_DRAW[it.id] || CAPE_DRAW.red)(p, C, D); };
