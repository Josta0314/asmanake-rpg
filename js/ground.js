// Hand-drawn style ground. The whole floor of a region is painted as ONE pixel picture at the same density as the
// characters (20 pixels per cell), so no square tile ever repeats and dirt, grass, stone and snow meet along ragged pixel edges.
// Purely a picture: cell types, heights and collision are only read.
import * as THREE from 'three';
import { reliefData } from './textures.js';
import { ramp, col, mix, shade, pack, seeded } from './pixel.js';

export const PPU = 20;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
const ramp7 = (c, s) => { const R = ramp(c, s); return [R[0], R[1], mix(R[1], R[2], .5), R[2], mix(R[2], R[3], .5), R[3], R[4]]; };
const SPREAD = { grass: .62, dirt: .5, sand: .4, snow: .3, cobble: .62, ruin: .55, plank: .6, dark: .5, ice: .35 };
function noise2(seed) { const r = seeded(seed), g = new Float32Array(4096); for (let i = 0; i < 64; i++) r(); for (let i = 0; i < 4096; i++) g[i] = r(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = g[(yi & 63) * 64 + (xi & 63)], b = g[(yi & 63) * 64 + (xi + 1 & 63)], c = g[(yi + 1 & 63) * 64 + (xi & 63)], d = g[(yi + 1 & 63) * 64 + (xi + 1 & 63)]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }; }
// [dx, dy, tone step]: small tufts, drawn blade by blade
const TUFTS = [[[0, 0, 2], [0, 1, 1], [0, 2, -1]], [[-1, 0, 1], [-1, 1, 1], [0, 1, 2], [0, 2, -1], [1, 0, 2], [1, 1, 1], [1, 2, -1]], [[-2, 1, 1], [-1, 2, 1], [0, 0, 2], [0, 1, 2], [0, 2, -1], [2, 1, 1], [1, 2, -1]], [[0, 0, 1], [1, 0, 2], [0, 1, -1], [1, 1, -1]], [[0, 0, -1], [1, 0, -1], [2, 1, -1]]];

export function bakeGround(m, T, SK, outH, seed, relief) {
  const P = PPU, CW = m.W + SK * 2, CD = m.D + SK * 2, W = CW * P, H = CD * P, N = W * H, r = seeded(seed * 7919 + 13); for (let i = 0; i < 9; i++) r();
  const warpX = noise2(seed + 11), warpY = noise2(seed + 23), big = noise2(seed + 37), hue = noise2(seed + 51);
  const spec = t => T.tops[t] || (t === 'b' ? ['plank', '#8a6a44'] : t === 'w' ? ['dirt', '#5a5040'] : t === 'i' ? ['ice', '#b8e0f0'] : T.tops.g);
  const types = [], cellT = new Int8Array(CW * CD).fill(-1), cellH = new Float32Array(CW * CD), hard = new Uint8Array(CW * CD);
  const tid = t => { let i = types.findIndex(x => x.t === t); if (i < 0) { const [kind, c1, c2] = spec(t); i = types.push({ t, kind, c1, c2 }) - 1; } return i; };
  for (let z = 0; z < CD; z++) for (let x = 0; x < CW; x++) { const c = m.at(x - SK, z - SK) || outH(x - SK, z - SK), i = z * CW + x; if (!c || c.t === 'void') continue; cellT[i] = tid(c.deck ? 'w' : c.t); cellH[i] = c.deck ? c.under : c.h; hard[i] = c.stair || c.board || c.t === 'b' ? 1 : 0; }
  const laid = types.map(t => ['cobble', 'ruin', 'plank'].includes(t.kind)), CT = (x, z) => x < 0 || z < 0 || x >= CW || z >= CD ? -1 : cellT[z * CW + x];
  // 1. which material owns each pixel: borders between materials on the same level are warped, never straight
  const K = new Int8Array(N).fill(-1), O = new Int8Array(N);
  for (let cz = 0; cz < CD; cz++) for (let cx = 0; cx < CW; cx++) {
    const i = cz * CW + cx, t = cellT[i]; if (t < 0) continue; let edge = false;
    if (!hard[i]) for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= CW || nz >= CD) continue; const j = nz * CW + nx; if (cellT[j] >= 0 && cellT[j] !== t && !hard[j] && Math.abs(cellH[j] - cellH[i]) < .26) { edge = true; break; } }
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const px = cx * P + x, py = cz * P + y; let k = t;
      if (edge) { const u = px / P, v = py / P, wx = u + (warpX(u * 1.3, v * 1.3) - .5) * 1.1 + (warpX(u * 4.6, v * 4.6) - .5) * .42, wz = v + (warpY(u * 1.3, v * 1.3) - .5) * 1.1 + (warpY(u * 4.6, v * 4.6) - .5) * .42; const nx = Math.floor(wx), nz = Math.floor(wz);
        if (nx >= 0 && nz >= 0 && nx < CW && nz < CD) { const j = nz * CW + nx; if (cellT[j] >= 0 && !hard[j] && Math.abs(cellH[j] - cellH[i]) < .26) k = cellT[j]; }
        if (laid[t] && laid[k] && k !== t) k = t; // masons cut stone: paving meets paving along a clean, rounded line
        if (laid[t]) { const ax = Math.floor(u - .5), az = Math.floor(v - .5), fx = u - .5 - ax, fy = v - .5 - az, c4 = [CT(ax, az), CT(ax + 1, az), CT(ax, az + 1), CT(ax + 1, az + 1)]; if (laid[k] && c4.every(q => q >= 0 && laid[q])) { const w4 = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]; let bw = 0; for (const q of c4) { let s = 0; for (let e = 0; e < 4; e++) if (c4[e] === q) s += w4[e]; if (s > bw + 1e-6) { bw = s; k = q; } } } } }
      K[py * W + px] = k; }
  }
  // 2. strokes: every blade, pebble and paving stone is stamped once at its own place
  const put = (k, x, y, v) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (K[i] === k) O[i] = v; };
  const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : K[(y | 0) * W + (x | 0)];
  const nearEdge = (k, x, y, d) => at(x - d, y) !== k || at(x + d, y) !== k || at(x, y - d) !== k || at(x, y + d) !== k;
  const C2 = 20, LEAF = 30, TWIG = 40, MOSS = 50; // codes for colours outside the ramp
  types.forEach((ty, k) => {
    const kind = ty.kind, spots = (den, fn) => { const n = N / den; for (let i = 0; i < n; i++) { const x = r() * W | 0, y = r() * H | 0; if (K[y * W + x] === k) fn(x, y); } };
    if (kind === 'grass') {
      spots(27, (x, y) => { const d = big(x / 46, y / 46); if (r() > .12 + d * d * 1.25) return; const s = TUFTS[d > .58 ? r() * 3 | 0 : r() * TUFTS.length | 0], f = r() < .5 ? -1 : 1; for (const [a, b, v] of s) put(k, x + a * f, y + b, v); });
      spots(900, (x, y) => { if (hue(x / 60, y / 60) < .5) return; put(k, x, y, C2); if (r() < .4) put(k, x + 1, y, C2 + 1); put(k, x, y + 1, -1); });
      spots(5200, (x, y) => { for (const [a, b, v] of [[0, 0, 1], [1, 0, 2], [-1, 1, 1], [0, 1, 2], [2, 1, 1], [1, 1, 1], [0, 2, -2], [1, 2, -2], [2, 2, -1]]) put(k, x + a, y + b, v); });
    } else if (kind === 'dirt') {
      spots(120, (x, y) => { const L = 2 + (r() * 4 | 0); for (let i = 0; i < L; i++) put(k, x + i, y, -1); });
      spots(150, (x, y) => { const L = 2 + (r() * 3 | 0); for (let i = 0; i < L; i++) put(k, x + i, y, 1); });
      spots(260, (x, y) => { if (!nearEdge(k, x, y, 9) && r() < .72) return; const w = 2 + (r() * 3 | 0), h = w > 3 ? 2 : 1 + (r() * 2 | 0); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!(h > 1 && j === 0 && (i === 0 || i === w - 1) && w > 3)) put(k, x + i, y + j, j === 0 ? 3 : 1); for (let i = 0; i < w; i++) put(k, x + i, y + h, -2); });
    } else if (kind === 'sand') {
      spots(210, (x, y) => { if (big(x / 70, y / 70) < .42) return; const L = 7 + (r() * 12 | 0), a = r() * 6; for (let i = 0; i < L; i++) { const yy = y + Math.round(Math.sin(a + i * .3) * 1.3); put(k, x + i, yy, 2); if (i && i < L - 1) put(k, x + i, yy + 1, -1); } });
      spots(700, (x, y) => { put(k, x, y, 3); put(k, x + 1, y, 2); put(k, x, y + 1, -2); put(k, x + 1, y + 1, -2); });
    } else if (kind === 'snow') {
      spots(420, (x, y) => { const L = 6 + (r() * 11 | 0); for (let i = 0; i < L; i++) { const yy = y - Math.round(Math.sin(i / L * Math.PI) * 2); put(k, x + i, yy, 2); put(k, x + i, yy + 1, i % 3 ? 1 : 0); if (i > 1 && i < L - 1) put(k, x + i, y + 2, -1); } });
      spots(1300, (x, y) => put(k, x, y, 3));
    } else if (kind === 'cobble' || kind === 'ruin' || kind === 'plank') {
      const ru = kind === 'ruin', pl = kind === 'plank'; for (let i = 0; i < N; i++) if (K[i] === k) O[i] = -3;
      for (let y = 0, row = 0; y < H; row++) { const h = ru ? 13 + (r() * 5 | 0) : pl ? 7 : 6 + (r() * 2 | 0); let x = -(r() * 12 | 0);
        while (x < W) { const w = ru ? 14 + (r() * 14 | 0) : pl ? 34 + (r() * 44 | 0) : 6 + (r() * 6 | 0), tone = pl ? (r() * 3 | 0) - 1 : [0, 0, 1, -1, 0, 1][r() * 6 | 0];
          let any = false; for (let a = 0; a <= w && !any; a += 4) if (at(x + a, y) === k || at(x + a, y + h - 1) === k) any = true;
          if (any) { const top = !ru && !pl ? (r() * 2 | 0) : 0; for (let j = top; j < h; j++) for (let i = 0; i < w; i++) { if (!pl && (j === top || j === h - 1) && (i === 0 || i === w - 1)) continue; put(k, x + i, y + j, j === top ? Math.min(3, tone + 2) : j === h - 1 ? tone - 1 : i === 0 && !pl ? tone + 1 : tone); }
            if (pl) { for (let q = 0; q < w / 9; q++) { const gx = x + r() * w, gy = y + 2 + (r() * 3 | 0), L = 4 + r() * 8; for (let i = 0; i < L; i++) if (gx + i < x + w - 1) put(k, gx + i, gy, tone - 1); } put(k, x + 1, y + 3, -3); put(k, x + w - 2, y + 3, -3); }
            else if (ru) { if (r() < .4) { let a = x + 3 + r() * (w - 6), b = y + 1; for (let j = 1; j < h - 2; j++) { put(k, a, b++, -2); a += (r() - .5) * 2.4; } } if (ty.c2 && r() < .5) { const L = 3 + r() * w * .5, a = x + r() * (w - L); for (let i = 0; i < L; i++) { const d = 1 + (r() * 3 | 0); for (let j = 0; j < d; j++) put(k, a + i, y + h - j, C2 + (j === d - 1 ? 1 : 0)); } } }
            else if (r() < .16) { put(k, x + 2 + r() * (w - 4), y + 3, tone - 1); } }
          x += w + 1; }
        y += h + 1; }
      if (kind === 'cobble' && T.tops.g[0] === 'grass') spots(150, (x, y) => { if (O[y * W + x] === -3 && (nearEdge(k, x, y, 14) || r() < .2)) { put(k, x, y, MOSS); put(k, x + 1, y, MOSS + 1); } });
    } else if (kind === 'ice') {
      spots(520, (x, y) => { const L = 4 + r() * 10; for (let i = 0; i < L; i++) { put(k, x + i, y - i * .5, 3); put(k, x + i, y - i * .5 + 1, 1); } }); spots(1500, (x, y) => { let a = x, b = y; for (let i = 0; i < 12; i++) { put(k, a, b, -2); a += 1; b += r() * 2 - 1; } });
    } else if (kind === 'dark') {
      spots(90, (x, y) => { const L = 2 + r() * 4; for (let i = 0; i < L; i++) { put(k, x + i, y, 1); put(k, x + i, y + 1, -1); } });
      spots(1700, (x, y) => { let a = r() * 6.28, n = 8 + r() * 16 | 0; for (let i = 0; i < n; i++) { const e = 1 - Math.abs(i / n * 2 - 1); put(k, x, y, e > .6 ? C2 + 2 : C2 + 3); put(k, x, y + 1, -2); a += (r() - .5) * 1.1; x += Math.cos(a); y += Math.sin(a); } });
    }
  });
  // 3. what lies on the ground belongs to what stands next to it: leaves and twigs under trees
  const gk = types.map((t, i) => t.kind === 'grass' || t.kind === 'dirt' || t.kind === 'snow' || t.kind === 'cobble' ? i : -1).filter(i => i >= 0), soft = (x, y, v) => { for (const k of gk) put(k, x, y, v); };
  for (const p of m.props) if (p.type === 'tree' && !['cactus', 'crystal'].includes(T.trees)) { const cx = (p.x + SK) * P, cy = (p.z + SK) * P, n = T.trees === 'snowpine' ? 3 : T.trees === 'pine' ? 6 : 11; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = (8 + r() * 26) * (p.s || 1), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; soft(x, y, LEAF + (r() * 2 | 0)); if (r() < .5) soft(x + 1, y, LEAF); soft(x, y + 1, -2); } if (r() < .45) { const x = cx + (r() - .5) * 40, y = cy + 10 + r() * 14, L = 5 + r() * 5, s = (r() - .5) * .8; for (let i = 0; i < L; i++) { soft(x + i, y + i * s, TWIG); soft(x + i, y + i * s + 1, -2); } soft(x + 3, y + 3 * s - 1, TWIG); } }
  // 4. drawn edges: blades hang over the lower side of a border and poke up from the upper side
  const isG = types.map(t => t.kind === 'grass'), isS = types.map(t => t.kind === 'snow'), K0 = K.slice();
  for (let y = 4; y < H - 4; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = K0[i], b = K0[i + W]; if (a === b || a < 0 || b < 0) continue;
    const ca = ((y / P | 0) * CW) + (x / P | 0), cb = (((y + 1) / P | 0) * CW) + (x / P | 0); if (hard[ca] || hard[cb] || Math.abs(cellH[ca] - cellH[cb]) > .26) continue;
    if (isG[a] && !isG[b]) { O[i] = r() < .6 ? 2 : 1; O[i - W] = 1; const L = r() * 3 | 0; for (let j = 1; j <= L; j++) { K[i + W * j] = a; O[i + W * j] = j === L ? -1 : 1; } O[i + W * (L + 1)] = -2; if (r() < .5) O[i + W * (L + 2)] = -1; }
    else if (isG[b] && !isG[a]) { const L = r() < .45 ? 1 + (r() * 3 | 0) : 0; for (let j = 0; j < L; j++) { K[i - W * j] = b; O[i - W * j] = j === L - 1 ? 2 : 1; } }
    else if (isS[a]) { O[i] = 2; O[i + W] = -2; } else if (isS[b]) O[i] = -1; else { O[i + W] = -2; } }
  // a lit rim where the ground drops away toward the viewer, so ledges read as ledges
  for (let cz = 0; cz < CD - 1; cz++) for (let cx = 0; cx < CW; cx++) { const i = cz * CW + cx; if (cellT[i] < 0 || cellH[i + CW] >= cellH[i] - .26) continue; for (let x = 0; x < P; x++) { const j = (cz * P + P - 1) * W + cx * P + x; if (O[j] < 10) { O[j] = 3; if (r() < .6) O[j - W] = 2; } } }
  // 5. colours: a short ramp per material, with broad tonal patches dithered in so large areas stay alive without noise
  const pal = types.map(ty => { const s = SPREAD[ty.kind] ?? .5, c2 = ty.c2 ? col(ty.c2) : 0, A = ramp7(ty.c1, s); const B = ty.kind === 'grass' && c2 ? A.map(c => mix(c, c2, .07)) : A.map(c => shade(c, .95)); return { A, B, c2: c2 || A[6], amt: ty.kind === 'grass' ? 1.5 : ty.kind === 'plank' || ty.kind === 'cobble' ? .6 : 1.05 }; });
  const leaf = col(T.leaf), g1 = ramp7(T.tops.g[1], .5), twig = col('#5c4128'), out = new Uint32Array(N);
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const n = big(x / 62, y / 62) * .7 + big(x / 21 + 9, y / 21 + 5) * .3 - .5, u = hue(x / 85, y / 85) - .5;
    for (let q = 0; q < 4; q++) { const X = x + (q & 1), Y = y + (q >> 1), i = Y * W + X, k = K[i]; if (k < 0) { out[i] = pack(0, 0, 0); continue; } const p = pal[k], g = isG[k], o = O[i], b = BAYER[(Y & 3) * 4 + (X & 3)]; let c;
      if (o >= MOSS) c = g1[o - MOSS ? 2 : 4]; else if (o >= TWIG) c = twig; else if (o >= LEAF) c = shade(leaf, o - LEAF ? 1.25 : .92); else if (o >= C2) c = [mix(p.A[4], p.c2, .75), mix(p.A[3], p.c2, .5), mix(p.A[3], p.c2, .55), mix(p.A[3], p.c2, .24)][o - C2];
      else { const t = Math.round((g ? 2.72 : 3) + n * 2 * p.amt + b * .55) + o; c = (u * 3 + b > .35 ? p.B : p.A)[t < 0 ? 0 : t > 6 ? 6 : t]; }
      out[i] = c; } }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); ctx.putImageData(new ImageData(new Uint8ClampedArray(out.buffer), W, H), 0, 0);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  // relief of the same strokes: joints and cracks lie low, pebbles stand up, turf lies a little above the path beside it
  let nrm = null; if (relief) { const MATT = { grass: .9, dirt: 1, sand: .95, snow: .74, cobble: .78, ruin: .82, plank: .76, ice: .2, dark: .6 }, kd = types.map(q => q.kind), base = kd.map(k => k === 'grass' ? .45 : k === 'snow' ? .35 : 0), mt = kd.map(k => MATT[k] || .9), h = new Float32Array(N);
    for (let i = 0; i < N; i++) { const k = K[i], o = O[i]; if (k < 0) continue; h[i] = laid[k] ? (o >= 10 ? .45 : o <= -3 ? 0 : o === -2 ? .5 : 1) : base[k] + (o >= 10 ? .12 : o * (kd[k] === 'dirt' ? .16 : .1)); }
    nrm = reliefData(h, i => K[i] < 0 ? 1 : laid[K[i]] && O[i] <= -3 ? 1 : mt[K[i]], W, H, .55, false); nrm.anisotropy = 8; }
  return { tex: t, nrm, u: x => (x + SK) / CW, v: z => 1 - (z + SK) / CD };
}
