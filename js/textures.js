// Pixel-art surface textures for the 3D diorama (crisp up close, mip-mapped far away).
import * as THREE from 'three';
import { PX, ramp, col, shade, mix, seeded, pack } from './pixel.js';

const cache = new Map();
function finish(p, key, o = {}) {
  const c = p.toCanvas(); const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4;
  if (o.unit) { t.userData = { k: o.unit / c.width, kv: o.unit / c.height }; t.repeat.set(t.userData.k, t.userData.kv); } // a larger picture at the same pixel size: the pattern repeats four times less often
  if (o.kind) { t.userData.kind = o.kind; t.userData.key = key; Object.defineProperty(t.userData, 'px', { value: p }); } // px stays out of texture.clone()
  cache.set(key, t); return t;
}
// ---------- relief ----------
// The relief is read from the drawing itself: what the artist drew as a gap, seam or crack lies low, every drawn face is one flat level.
// Differences of tone between two stones or boards therefore never turn into bumps that are not in the picture.
// [height of the groove, how matt (1 = chalk)]
export const SURF = { brick: [.62, .84], cliff: [.8, .88], plank: [.5, .8], vplank: [.5, .8], timber: [.5, .82], roof: [.6, .74], bark: [.8, .95], ruin: [.6, .84], leaf: [.6, .96], door: [.55, .62], crate: [.55, .78], dark: [.5, .62], ice: [.4, .2], metal: [0, .42] };
export function reliefData(h, gloss, W, H, k, wrap) { // rgb: direction of the surface, a: how matt it is
  const d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) { const yo = y * W, yu = (y ? y - 1 : wrap ? H - 1 : 0) * W, yd = (y < H - 1 ? y + 1 : wrap ? 0 : y) * W, o0 = (H - 1 - y) * W; for (let x = 0; x < W; x++) {
    const xl = x ? x - 1 : wrap ? W - 1 : 0, xr = x < W - 1 ? x + 1 : wrap ? 0 : x, nx = (h[yo + xl] - h[yo + xr]) * k, ny = (h[yd + x] - h[yu + x]) * k, l = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), i = (o0 + x) * 4; d[i] = nx * l + 127.5; d[i + 1] = ny * l + 127.5; d[i + 2] = l + 127.5; d[i + 3] = gloss ? gloss(yo + x) * 255 : 255; } }
  const t = new THREE.DataTexture(d, W, H); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function reliefOf(t) {
  const { kind, key, px: p } = t.userData, S = SURF[kind]; if (!p || !S) return null; const nk = key + '#relief'; if (cache.has(nk)) return cache.get(nk);
  const im = p.toCanvas().getContext('2d').getImageData(0, 0, p.w, p.h).data, N = p.w * p.h, L = new Float32Array(N), h = new Float32Array(N); for (let i = 0; i < N; i++) L[i] = im[i * 4] * .3 + im[i * 4 + 1] * .59 + im[i * 4 + 2] * .11;
  const q = Float32Array.from(L).sort(), lo = q[N * .02 | 0], mid = q[N * (kind === 'leaf' ? .8 : .5) | 0], span = Math.max(8, mid - lo);
  for (let i = 0; i < N; i++) { const v = Math.max(0, Math.min(1, (L[i] - lo) / span)); h[i] = kind === 'timber' ? (v < .6 ? 1 : 0) : v; } // on a timber wall the dark beams stand out of the plaster
  const n = reliefData(h, i => 1 - .12 * h[i], p.w, p.h, S[0], true); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.copy(t.repeat); cache.set(nk, n); return n;
}
// rock face: irregular wrapped blocks, each lit along its top edge and dark along its foot
function blocks(p, R, r, n, sx, sy) { const S = []; for (let i = 0; i < n; i++) S.push([r() * p.w, r() * p.h, r() * 3 | 0]); const W = p.w, H = p.h;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 1e9, b = 1e9, s0 = null, ox = 0, oy = 0; for (const q of S) { let dx = x - q[0], dy = y - q[1]; if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W; if (dy > H / 2) dy -= H; if (dy < -H / 2) dy += H; const d = Math.abs(dx) / sx + Math.abs(dy) / sy + Math.hypot(dx / sx, dy / sy) * .6; if (d < a) { b = a; a = d; s0 = q; ox = dx / sx; oy = dy / sy; } else if (d < b) b = d; }
    const e = b - a; let t = 1 + s0[2] * .5; if (e < .13) t = e < .07 ? 0 : .6; else if (e < .5) t += oy < -.1 && Math.abs(oy) > Math.abs(ox) * .5 ? 1.6 : oy > .1 ? -1 : ox < 0 ? .6 : -.5; p.set(x, y, R[Math.max(0, Math.min(4, Math.round(t + .25)))]); } }
const wrapSet = (p, x, y, c) => p.set(((x % p.w) + p.w) % p.w, ((y % p.h) + p.h) % p.h, c);
function noiseFill(p, R, r, bias = 0, amt = 1) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const n = r() * amt + bias; p.set(x, y, R[Math.max(0, Math.min(R.length - 1, Math.floor(1.2 + n * 2.6)))]); } }

export function tex(kind, c1 = '#5a8a3a', c2 = '#3a5a2a') {
  const key = kind + c1 + c2; if (cache.has(key)) return cache.get(key);
  const r = seeded(kind.length * 977 + parseInt(c1.slice(1), 16) % 9973);
  let p, big = 0;
  switch (kind) {
    case 'grass': { p = new PX(32, 32); const R = ramp(c1, .6); noiseFill(p, R, r, 0, .8);
      for (let i = 0; i < 60; i++) { const x = r() * 32, y = r() * 32; p.set(x, y, R[3]); p.set(x, y - 1, R[4]); p.set(x + 1, y + 1, R[1]); }
      for (let i = 0; i < 6; i++) { const x = r() * 32, y = r() * 32; p.set(x, y, mix(R[2], col(c2), .7)); } break; }
    case 'dirt': { p = new PX(32, 32); const R = ramp(c1, .5); noiseFill(p, R, r, 0, .7); for (let i = 0; i < 18; i++) { const x = r() * 32, y = r() * 32; p.set(x, y, R[4]); p.set(x + 1, y, R[3]); p.set(x, y + 1, R[0]); } break; }
    case 'sand': { p = new PX(32, 32); const R = ramp(c1, .35); noiseFill(p, R, r, .1, .5); for (let y = 0; y < 32; y += 6) for (let x = 0; x < 32; x++) if (Math.sin(x * .4 + y) > .6) p.set(x, y + Math.sin(x * .3) * 1.5, R[3]); break; }
    case 'snow': { p = new PX(32, 32); const R = ramp(c1, .25); noiseFill(p, R, r, .3, .5); for (let i = 0; i < 14; i++) p.set(r() * 32, r() * 32, pack(255, 255, 255)); break; }
    case 'cobble': { p = new PX(32, 32); const R = ramp(c1, .6); p.rect(0, 0, 32, 32, R[0]);
      for (let y = 0; y < 32; y += 8) for (let x = (y / 8 % 2) * 4 - 4; x < 32; x += 8) { const w = 6 + Math.floor(r() * 2), h = 6; const sh = r() * .4; p.shEll(x + w / 2 + .5, y + h / 2 + .5, w / 2, h / 2, R.map(c => shade(c, .85 + sh)), { dither: .6 }); } break; }
    case 'brick': { p = new PX(128, 128); big = 32; const R = ramp(c1, .55); p.rect(0, 0, 128, 128, R[0]);
      for (let y = 0; y < 128; y += 8) { const L = []; let sum = 0; while (sum < 128) { const w = Math.min(128 - sum, 10 + Math.floor(r() * 9)); if (w < 6) { L[L.length - 1] += w; } else L.push(w); sum += w; } let x = Math.floor(r() * 16); for (const w of L) { const sh = [.9, .97, 1, 1.05, 1.1][Math.floor(r() * 5)]; for (let j = 1; j < 8; j++) for (let i = 1; i < w; i++) { if ((i === 1 || i === w - 1) && (j === 1 || j === 7)) continue; wrapSet(p, x + i, y + j, shade(j === 1 ? R[4] : j === 7 || i === w - 1 ? R[1] : i === 1 ? R[3] : R[2], sh)); } if (r() < .3) for (let i = 0; i < 3; i++) wrapSet(p, x + 4 + i, y + 4 + (i > 1 ? 1 : 0), R[1]); x += w; } }
      if (c2) for (let i = 0; i < 9; i++) { const x = r() * 128, y = Math.floor(r() * 16) * 8; for (let j = 0; j < 7; j++) { wrapSet(p, Math.floor(x + j), y, col(c2)); if (r() < .5) wrapSet(p, Math.floor(x + j), y + 1, shade(col(c2), 1.2)); } } break; }
    case 'cliff': { p = new PX(128, 128); big = 32; const R = ramp(c1, .62); blocks(p, R, r, 84, 9, 7);
      for (let i = 0; i < 26; i++) { let x = r() * 128, y = r() * 128; for (let j = 0; j < 3 + r() * 6; j++) { wrapSet(p, Math.floor(x), Math.floor(y), R[1]); y++; x += r() - .5; } }
      if (c2) for (let i = 0; i < 16; i++) { const x = Math.floor(r() * 128), y = Math.floor(r() * 128), L = 3 + r() * 7; for (let j = 0; j < L; j++) { wrapSet(p, x + j, y, col(c2)); if (r() < .6) wrapSet(p, x + j, y + 1, shade(col(c2), .78)); } } break; }
    case 'plank': { p = new PX(128, 128); big = 32; const R = ramp(c1, .6);
      for (let y = 0; y < 128; y += 8) { const sh = [.88, .95, 1, 1.06, 1.12][Math.floor(r() * 5)]; p.rect(0, y, 128, 8, shade(R[2], sh)); p.rect(0, y, 128, 1, shade(R[3], sh)); p.rect(0, y + 6, 128, 1, shade(R[1], sh)); p.rect(0, y + 7, 128, 1, R[0]);
        for (let i = 0; i < 9; i++) { const x = Math.floor(r() * 128), yy = y + 2 + Math.floor(r() * 4), L = 5 + r() * 15; for (let j = 0; j < L; j++) wrapSet(p, x + j, yy, shade(r() < .9 ? R[1] : R[2], sh)); }
        if (r() < .5) { const x = Math.floor(r() * 120) + 2; p.rect(x, y + 3, 3, 2, shade(R[1], sh)); p.set(x + 1, y + 3, R[0]); p.rect(x, y + 2, 3, 1, shade(R[3], sh)); }
        for (let k = 0, jx = Math.floor(r() * 50); k < 2; k++, jx += 45 + Math.floor(r() * 30)) { const x = jx % 128; p.rect(x, y, 1, 7, R[0]); wrapSet(p, x + 2, y + 3, R[0]); wrapSet(p, x - 2, y + 3, R[0]); wrapSet(p, x + 1, y + 1, R[4]); } } break; }
    case 'vplank': { p = new PX(128, 128); big = 32; const R = ramp(c1, .6);
      for (let x = 0; x < 128; x += 8) { const sh = [.9, .96, 1, 1.05, 1.1][Math.floor(r() * 5)]; p.rect(x, 0, 8, 128, shade(R[2], sh)); p.rect(x, 0, 1, 128, R[0]); p.rect(x + 1, 0, 1, 128, shade(R[3], sh)); p.rect(x + 7, 0, 1, 128, shade(R[1], sh));
        for (let i = 0; i < 9; i++) { const y = Math.floor(r() * 128), xx = x + 2 + Math.floor(r() * 4), L = 5 + r() * 16; for (let j = 0; j < L; j++) wrapSet(p, xx, y + j, shade(R[1], sh)); }
        if (r() < .5) { const y = Math.floor(r() * 120) + 2; p.rect(x + 3, y, 2, 3, shade(R[1], sh)); p.set(x + 3, y + 1, R[0]); } const jy = Math.floor(r() * 128); p.rect(x + 1, jy, 7, 1, R[0]); wrapSet(p, x + 4, jy + 2, R[0]); wrapSet(p, x + 4, jy - 2, R[0]); } break; }
    case 'timber': { p = new PX(32, 32); const R = ramp(c1, .3), B = ramp(c2, .5); p.rect(0, 0, 32, 32, R[2]);
      for (let i = 0; i < 7; i++) { const x = 4 + r() * 22, y = 4 + r() * 22; p.rect(x, y, 2 + r() * 4, 1, R[3]); } for (let i = 0; i < 5; i++) p.rect(4 + r() * 22, 4 + r() * 22, 2 + r() * 3, 1, R[1]);
      p.line(3, 3, 29, 29, B[2], 3); for (let i = 4; i < 29; i++) { p.set(i + 1, i - 1, B[3]); p.set(i - 1, i + 2, B[0]); }
      p.rect(0, 0, 32, 3, B[2]); p.rect(0, 29, 32, 3, B[2]); p.rect(0, 0, 3, 32, B[2]); p.rect(29, 0, 3, 32, B[2]); p.rect(0, 0, 32, 1, B[3]); p.rect(3, 3, 26, 1, shade(R[0], .85)); p.rect(3, 4, 1, 25, R[1]); p.rect(0, 29, 32, 1, B[3]); p.rect(0, 31, 32, 1, B[0]); p.rect(2, 3, 1, 26, B[1]); p.rect(29, 3, 1, 26, B[3]); p.rect(31, 0, 1, 32, B[1]);
      for (const [x, y] of [[1, 1], [30, 1], [1, 30], [30, 30]]) p.set(x, y, B[0]); break; }
    case 'roof': { p = new PX(128, 128); big = 32; const R = ramp(c1, .72);
      for (let y = 0, row = 0; y < 128; y += 8, row++) for (let x = (row % 2) * 4; x < 128 + (row % 2) * 4; x += 8) { const q = r(), sh = q < .08 ? .78 : q < .3 ? .92 : q > .9 ? 1.14 : 1; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const round = j === 7 && (i < 2 || i > 5) || j === 6 && (i < 1 || i > 6); wrapSet(p, x + i, y + j, round || i === 7 && j < 7 ? R[0] : j === 7 ? R[0] : shade(j === 6 ? R[1] : j === 0 ? R[1] : i === 0 ? R[3] : j === 1 || j === 2 && i < 4 ? R[4] : j < 4 ? R[3] : R[2], sh)); } } break; }
    case 'bark': { p = new PX(32, 64); big = 32; const R = ramp(c1, .62); p.rect(0, 0, 32, 64, R[2]); for (let x = 0; x < 32; x += 4) { const ph = r() * 6; for (let y = 0; y < 64; y++) { const xx = Math.round(x + Math.sin(y * Math.PI / 16 + ph)); if ((y + x * 5) % 23 > 2) { wrapSet(p, xx, y, R[0]); wrapSet(p, xx + 1, y, R[3]); } else wrapSet(p, xx, y, R[1]); } } for (let i = 0; i < 3; i++) { const x = r() * 28 | 0, y = r() * 58 | 0; p.rect(x, y, 3, 4, R[1]); p.rect(x + 1, y + 1, 1, 2, R[0]); } break; }
    case 'ruin': { p = new PX(128, 128); big = 32; const R = ramp(c1, .52), Mo = ramp(c2, .5); p.rect(0, 0, 128, 128, R[0]);
      for (let y = 0, row = 0; y < 128; y += 16, row++) { let x = Math.floor(r() * 20), end = x + 128; while (x < end) { let w = 14 + Math.floor(r() * 14); if (end - x - w < 12) w = end - x; const sh = .92 + Math.floor(r() * 4) * .05; for (let j = 1; j < 16; j++) for (let i = 1; i < w; i++) { if ((i === 1 || i === w - 1) && (j === 1 || j === 15)) continue; wrapSet(p, x + i, y + j, shade(j === 1 ? R[4] : j < 3 ? R[3] : j > 13 || i === w - 1 ? R[1] : i === 1 ? R[3] : R[2], sh)); }
        if (r() < .45) { let a = x + 4 + r() * (w - 8), b = y + 2; for (let j = 0; j < 9; j++) { wrapSet(p, Math.floor(a), b, R[0]); wrapSet(p, Math.floor(a) + 1, b, R[3]); b++; a += (r() - .5) * 2; } }
        if (r() < .5) { const L = 4 + r() * w * .5 | 0, a = x + Math.floor(r() * (w - L)); for (let i = 0; i < L; i++) { const d = 1 + Math.floor(r() * 4); for (let j = 0; j < d; j++) wrapSet(p, a + i, y + j, Mo[j === 0 ? 3 : j === d - 1 ? 1 : 2]); } } x += w; } } break; }
    case 'dark': { p = new PX(64, 64); const R = ramp(c1, .5); noiseFill(p, R, r, -.2, .6); /* obsidian: short broken cracks with a dim glow; only their hearts are bright. (three full neon lines per tile used to read as a corrupt texture) */
      const mixc = k => '#' + new THREE.Color(c1).lerp(new THREE.Color(c2), k).getHexString(); for (let i = 0; i < 7; i++) { let x = r() * 64, y = r() * 64, a = r() * 6.28; const n = 8 + Math.floor(r() * 12); for (let j = 0; j < n; j++) { const e = 1 - Math.abs(j / n * 2 - 1); p.set((x + 64) % 64, (y + 64) % 64, col(mixc(.14 + e * (i < 2 ? .5 : .2)))); a += (r() - .5) * 1.1; x += Math.cos(a); y += Math.sin(a); } } break; }
    case 'lava': { p = new PX(32, 32); const R = ramp(c1, .5); noiseFill(p, R, r, -.2, .6); for (let i = 0; i < 4; i++) { let x = r() * 32, y = r() * 32; for (let j = 0; j < 30; j++) { p.set(x, y, col(c2)); x += (r() - .5) * 2.2; y += (r() - .3) * 1.2; } } break; }
    case 'window': { p = new PX(16, 16); const F = ramp(c2, .5), G = ramp(c1, .5); p.rect(0, 0, 16, 16, F[1]); p.rect(0, 0, 16, 1, F[3]); p.rect(0, 0, 1, 16, F[2]); p.rect(15, 0, 1, 16, F[0]); p.rect(0, 15, 16, 1, F[0]); p.rect(2, 2, 12, 12, G[2]); for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) { p.rect(x, y, 5, 5, y > 5 ? G[3] : G[2]); p.rect(x, y, 5, 1, G[1]); p.rect(x, y, 1, 5, G[1]); p.set(x + 3, y + 2, G[4]); p.set(x + 2, y + 3, G[4]); } p.rect(7, 1, 2, 14, F[2]); p.rect(1, 7, 14, 2, F[2]); p.rect(8, 2, 1, 12, F[1]); p.rect(2, 8, 12, 1, F[1]); p.rect(7, 7, 2, 2, F[3]); break; }
    case 'door': { p = new PX(18, 30); const R = ramp(c1, .62); p.rect(0, 0, 18, 30, R[0]); p.rect(1, 1, 16, 29, R[3]); p.rect(2, 2, 14, 28, R[0]); for (let x = 3; x < 15; x += 4) { p.rect(x, 3, 4, 27, R[2]); p.rect(x, 3, 1, 27, R[3]); p.rect(x + 3, 3, 1, 27, R[1]); for (let i = 0; i < 3; i++) p.rect(x + 1 + Math.floor(r() * 2), 5 + r() * 20, 1, 3, R[1]); } for (const y of [7, 22]) { p.rect(3, y, 9, 2, col('#4a4a52')); p.rect(3, y, 9, 1, col('#7a7a84')); p.set(4, y + 1, col('#22222a')); p.set(9, y + 1, col('#22222a')); } p.rect(12, 15, 2, 3, col('#e8c060')); p.set(13, 17, col('#8a6020')); p.rect(2, 28, 14, 2, R[1]); break; }
    case 'leaf': { p = new PX(128, 128); big = 32; const R = ['#8f97a6', '#b4bcc2', '#d3dad4', '#ecf0e2', '#ffffff'].map(h => col(h)); p.rect(0, 0, 128, 128, R[1]);
      for (let i = 0; i < 900; i++) { const x = Math.floor(r() * 128), y = Math.floor(r() * 128), k = r() < .3 ? 1 : 0, f = r() < .5 ? 1 : -1; for (const [a, b, t] of [[0, 3, 0], [1, 3, 0], [2, 2, 0], [3, 1, 1], [0, 1, 3], [1, 1, 3], [1, 0, 4], [2, 0, 4], [2, 1, 2], [0, 2, 2], [1, 2, 2]]) wrapSet(p, x + a * f, y + b, R[Math.max(0, t - k)]); } break; }
    case 'crystal': { p = new PX(16, 32); const R = ramp(c1, .8); for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) p.set(x, y, R[Math.floor((x / 16 + y / 64) * 4.9) % 5]); break; }
    case 'ice': { p = new PX(32, 32); const R = ramp(c1, .3); noiseFill(p, R, r, .3, .4); for (let i = 0; i < 5; i++) { let x = r() * 32, y = r() * 32; for (let j = 0; j < 14; j++) { p.set(x, y, pack(255, 255, 255)); x += r() * 2 - .5; y += r() - .5; } } break; }
    case 'crate': { p = new PX(16, 16); const R = ramp(c1, .62); p.rect(0, 0, 16, 16, R[2]); for (let y = 2; y < 14; y += 4) { p.rect(2, y + 3, 12, 1, R[0]); p.rect(2, y, 12, 1, R[3]); } for (let i = 2; i < 14; i++) { p.set(i, 15 - i, R[3]); p.set(i, 14 - i, R[4]); p.set(i, 16 - i, R[1]); } p.rect(0, 0, 16, 2, R[3]); p.rect(0, 0, 16, 1, R[4]); p.rect(0, 14, 16, 2, R[2]); p.rect(0, 15, 16, 1, R[0]); p.rect(0, 0, 2, 16, R[3]); p.rect(14, 0, 2, 16, R[2]); p.rect(15, 0, 1, 16, R[0]); for (const [x, y] of [[1, 1], [14, 1], [1, 14], [14, 14]]) p.set(x, y, R[0]); break; }
    default: p = new PX(8, 8); p.rect(0, 0, 8, 8, col(c1));
  }
  return finish(p, key, { unit: big, kind });
}
// Small plants, drawn at the density of the characters: 10 pictures of 16 x 16 pixels side by side.
export const FLORA = { tuft: 0, tall: 1, weed: 2, fern: 3, dry: 4, flower: 5, ivy: 9 };
export function floraTex(c1, c2, petals) {
  const key = 'flora' + c1 + c2 + petals; if (cache.has(key)) return cache.get(key); const p = new PX(160, 16), G = ramp(c1, .62), D = ramp('#' + new THREE.Color(c1).lerp(new THREE.Color(c2), .5).getHexString(), .5), r = seeded(411);
  const blade = (o, x, h, lean, R, t = 2) => { for (let j = 0; j < h; j++) { const k = j / h, xx = x + Math.round(lean * k * k); if (xx < 1 || xx > 14) continue; p.set(o * 16 + xx, 15 - j, R[k < .25 ? Math.max(0, t - 2) : k < .55 ? t - 1 : k < .85 ? t : Math.min(4, t + 1)]); if (k < .4) p.set(o * 16 + xx + 1, 15 - j, R[Math.max(0, t - 2)]); } };
  for (const [x, h, l] of [[3, 4, -2], [5, 6, -1], [7, 7, 0], [9, 5, 1], [11, 6, 2], [13, 3, 1]]) blade(0, x, h, l, G, 2 + (x % 3 ? 1 : 0));
  for (const [x, h, l] of [[3, 8, -2], [5, 11, -1], [7, 13, 1], [8, 9, 3], [10, 12, 1], [12, 7, 2], [6, 6, -3]]) blade(1, x, h, l, G, 2 + (x % 2));
  for (const [x, h, l] of [[4, 5, -3], [6, 6, -2], [8, 7, 0], [10, 6, 2], [12, 5, 2]]) { blade(2, x, h, l, G, 3); p.rect(32 + x + l - 1, 15 - h, 3, 1, G[3]); p.set(32 + x + l, 14 - h, G[4]); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 13 - i * 3, L = 6 - i; for (let j = 0; j < L; j++) { p.set(48 + 8 + s * (j + 1), y - (j >> 1), G[j > L - 3 ? 4 : 3]); p.set(48 + 8 + s * (j + 1), y + 1 - (j >> 1), G[1]); } } p.rect(56, 3, 1, 13, G[1]);
  for (const [x, h, l] of [[5, 9, -2], [7, 12, 0], [9, 10, 2], [11, 7, 2]]) { for (let j = 0; j < h; j++) { const k = j / h, X = 64 + x + Math.round(l * k * k); p.set(X, 15 - j, k < .4 ? G[1 + (j & 1)] : D[k < .7 ? 2 : 3]); } p.rect(64 + x + l, 15 - h, 1, 3, D[4]); }
  petals.split(',').forEach((h, i) => { const F = ramp(h, .5), o = 5 + i; blade(o, 4, 4, -2, G, 2); blade(o, 11, 4, 2, G, 2); for (const [x, y] of [[5, 5], [10, 8], [7, 10]]) { p.rect(o * 16 + x, y + 1, 1, 15 - y, G[1]); p.set(o * 16 + x - 1, y, F[3]); p.set(o * 16 + x + 1, y, F[2]); p.set(o * 16 + x, y - 1, F[4]); p.set(o * 16 + x, y + 1, F[1]); p.set(o * 16 + x, y, col(h === '#f4e06a' ? '#c07820' : '#f6d860')); } });
  for (let i = 0; i < 26; i++) { const y = r() * 14 | 0, x = 2 + r() * 11 * (.45 + y / 26) | 0; p.set(144 + x, y + 1, G[1]); p.rect(144 + x, y, 2, 1, G[3]); p.set(144 + x, y, G[4]); p.set(144 + x + 1, y + 1, G[2]); }
  const t = canvasTex(p.toCanvas()); cache.set(key, t); return t;
}
// Leaf clumps that break up the outline of a tree crown (4 pictures of 24 x 24); white, coloured by the crown they sit on.
export function clumpTex() {
  if (cache.has('clump')) return cache.get('clump'); const p = new PX(96, 24), r = seeded(77), R = ['#7c8494', '#a6afb6', '#ccd4cc', '#ebf0e0', '#ffffff'].map(h => col(h));
  for (let o = 0; o < 4; o++) for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 8.4, x = Math.round(12 + Math.cos(a) * d - 1), y = Math.round(12 + Math.sin(a) * d * .85 - 1), t = y < 9 ? 1 : y > 14 ? -1 : 0, f = r() < .5 ? 1 : -1; for (const [u, v, k] of [[0, 2, 0], [1, 2, 1], [0, 1, 2], [1, 1, 3], [2, 1, 2], [1, 0, 3], [2, 0, 3]]) { const X = x + u * f; if (X > 0 && X < 23) p.set(o * 24 + X, y + v, R[Math.max(0, Math.min(4, k + t))]); } }
  const t = canvasTex(p.toCanvas()); cache.set('clump', t); return t;
}
// Grass or snow hanging over the top of a ledge.
export function fringeTex(kind, c1) {
  const key = 'fringe' + kind + c1; if (cache.has(key)) return cache.get(key); const p = new PX(128, 10), R = ramp(c1, kind === 'snow' ? .3 : .6), r = seeded(91); let h = 5;
  for (let x = 0; x < 128; x++) { h = kind === 'snow' ? Math.max(3, Math.min(8, h + (r() * 3 | 0) - 1)) : 2 + (r() * 3 | 0) + (x % 5 === 0 ? 3 : 0); for (let y = 0; y < h; y++) p.set(x, y, R[y === 0 ? 4 : y === h - 1 ? 0 : y > h - 3 ? 1 : 2 + (x % 2)]); }
  const t = canvasTex(p.toCanvas()); t.wrapS = THREE.RepeatWrapping; cache.set(key, t); return t;
}

// soft round particle / glow sprite
// the same colour at zero alpha; fading to transparent black gave every soft particle a dirty dark rim
function fade(c) { const m = /^rgba?\(([^)]+)\)/.exec(c); if (m) return `rgba(${m[1].split(',').slice(0, 3).join(',')},0)`; const h = c.replace('#', ''), f = h.length === 3 ? [...h].map(q => q + q).join('') : h; return /^[0-9a-f]{6}/i.test(f) ? `rgba(${[0, 2, 4].map(i => parseInt(f.slice(i, i + 2), 16)).join(',')},0)` : 'rgba(0,0,0,0)'; }
export function glowTex(color = '#ffffff', size = 64, hard = .0) {
  const key = 'glow' + color + size + hard; if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); g.addColorStop(0, color); g.addColorStop(hard, color); g.addColorStop(1, fade(color));
  x.fillStyle = g; x.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); return t;
}
export function shaftTex() {
  if (cache.has('shaft')) return cache.get('shaft');
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(255,240,200,0.9)'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 256);
  const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set('shaft', t); return t;
}
export function waterNormal() {
  if (cache.has('wn')) return cache.get('wn');
  const S = 128; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const id = x.createImageData(S, S);
  const h = (i, j) => Math.sin(i * .19 + j * .07) * .5 + Math.sin(i * .05 - j * .23) * .5 + Math.sin((i + j) * .11) * .3 + Math.sin(i * .41 + j * .37) * .15;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = h(i + 1, j) - h(i - 1, j), dy = h(i, j + 1) - h(i, j - 1); const n = [-dx, -dy, 1.4]; const l = Math.hypot(...n); const k = (j * S + i) * 4; id.data[k] = (n[0] / l * .5 + .5) * 255; id.data[k + 1] = (n[1] / l * .5 + .5) * 255; id.data[k + 2] = (n[2] / l * .5 + .5) * 255; id.data[k + 3] = 255; }
  x.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; cache.set('wn', t); return t;
}
export function canvasTex(canvas) { const t = new THREE.CanvasTexture(canvas); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; return t; } // mipmapped minification: nearest sampling dropped outline pixels when a creature was drawn small, which showed up as sparkling black dots

// Frees the GPU memory of a scene that is being left. Shared (cached) surface textures stay; textures drawn for this one
// scene and shadow maps go. Anything still referenced elsewhere is simply uploaded again by three.js on its next use.
export function releaseScene(scene) {
  const keep = new Set(cache.values()), drop = t => { if (t && t.isTexture && !keep.has(t)) t.dispose(); };
  for (const t of scene.userData.own || []) t.dispose();
  scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.isLight && o.userData.still && o.userData.still.map) { o.userData.still.map.dispose(); o.userData.still = null; }
    if (o.isLight && o.shadow && o.dispose) o.dispose();
    for (const m of [].concat(o.material || [])) { drop(m.map); drop(m.emissiveMap); drop(m.alphaMap); drop(m.normalMap); if (m.uniforms) for (const k in m.uniforms) drop(m.uniforms[k].value); }
  });
}
