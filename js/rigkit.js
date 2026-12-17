// Bestiary art kit: drawing helpers per material and a rig wrapper that blends between animation states.
// Every creature in art_*.js has its own drawing and its own motion function; nothing here defines a look by itself.
import { mk, H, RIGS } from './monsters.js';
import { ramp, col, shade, pack, seeded } from './pixel.js';
export { H, RIGS, ramp, col, shade, pack, seeded };
export const WHITE = pack(255, 255, 255), INK = col('#17121e');
export const dark = (R, f = .72) => R.map(c => shade(c, f));
export const sin = Math.sin, cos = Math.cos, PI = Math.PI;
export const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

// part: like mk, plus glow (keeps its colour in the bloom mask)
export function part(id, w, h, draw, o = {}) { const p = mk(id, w, h, draw, o); p.glow = !!o.glow; p.noGlow = o.glow === false; p.rot0 = o.rot0 || 0; return p; }

// two-segment limb, drawn hanging down. id = upper part, id + '2' = lower part (child, bends at the joint)
export function limb(id, x, y, l1, l2, r, R, o = {}) {
  const pad = o.pad ?? 5, w = Math.ceil(Math.max(...r) * 2 + pad * 2), c = w / 2, R2 = o.R2 || R;
  const up = part(id, w, l1 + r[0] + r[1] + 3, p => { p.shLine(c, r[0] + 1, c, r[0] + 1 + l1, r[0], R, r[1]); if (o.up) o.up(p, c, r[0] + 1, l1); }, { piv: [c, r[0] + 1], x, y, z: o.z ?? 1, parent: o.parent, ol: o.ol, label: o.label || '다리', hits: [H(c, r[0] + l1 / 2, r[0] + 1, l1 / 2 + r[0], o.zone || 'body', o.mult ?? .7)] });
  const lo = part(id + '2', w + 6, l2 + r[1] + r[2] + 9, p => { const q = c + 3; p.shLine(q, r[1] + 1, q, r[1] + 1 + l2, r[1], R2, r[2]); if (o.foot) o.foot(p, q, r[1] + 1 + l2, R2); }, { piv: [c + 3, r[1] + 1], x: c, y: r[0] + 1 + l1, z: (o.z ?? 1) + (o.lz ?? .01), parent: id, ol: o.ol, label: o.label || '다리', hits: [H(c + 3, r[1] + l2 / 2, r[1] + 1, l2 / 2 + r[1], o.zone || 'body', o.mult ?? .7)] });
  return [up, lo];
}
export const paw = (p, x, y, R) => p.shEll(x + 1.5, y, 4, 2.6, R);
export const hoof = c => (p, x, y) => { p.rect(x - 2, y - 2, 5, 4, c[1]); p.rect(x - 2, y - 2, 5, 1, c[3]); };
export const claw = (c, n = 3) => (p, x, y, R) => { p.shEll(x + 1, y - 1, 4, 3, R); for (let i = 0; i < n; i++) p.line(x - 2 + i * 3, y + 1, x - 1 + i * 3, y + 4, c[3]); };
// swing one limb; forward = towards the player (the rig faces right)
export function step(P, id, ph, amp = .5, lift = .9) { P[id].rot += -sin(ph) * amp; if (P[id + '2']) P[id + '2'].rot += Math.max(0, cos(ph)) * lift; }

// ---------- materials ----------
export function strands(p, x, y, n, len, a0, a1, R, seed = 1, wd = 1) { const r = seeded(seed); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + r() * .6) / n, l = len * (.65 + r() * .5); p.line(x, y, x + cos(a) * l, y + sin(a) * l, R[1 + Math.floor(r() * 4)], wd); } }
export function fringe(p, x0, y0, x1, y1, n, len, R, seed = 2) { const r = seeded(seed); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = len * (.6 + r() * .6); p.poly([[x - 2.4, y - 1], [x + 2.4, y - 1], [x + (r() - .5) * 2, y + l]], R[1 + Math.floor(r() * 3)]); } }
export function moss(p, pts, R, seed = 3) { const r = seeded(seed); for (const [x, y, s] of pts) { for (let i = 0; i < 5; i++) p.shEll(x + (r() - .5) * s * 1.6, y + (r() - .5) * s * .7, s * (.4 + r() * .3), s * (.3 + r() * .25), R); p.line(x, y, x + (r() - .5) * 2, y + s * (.7 + r() * .6), R[1], 2); } }
// faceted crystal from a base point, pointing along ang (radians; -PI/2 = up)
export function gem(p, x, y, len, wid, ang, R) {
  const dx = cos(ang), dy = sin(ang), nx = -dy, ny = dx, w = wid / 2, k = .72, at = (l, s) => [x + dx * len * l + nx * w * s, y + dy * len * l + ny * w * s];
  p.poly([at(0, -.7), at(k, -1), at(1, 0), at(0, 0)], R[nx > 0 ? 3 : 1]); p.poly([at(0, .7), at(k, 1), at(1, 0), at(0, 0)], R[nx > 0 ? 1 : 3]);
  const a = at(0, 0), b = at(1, 0), c = at(k, nx > 0 ? -1 : 1); p.line(a[0], a[1], b[0], b[1], R[4]); p.line(c[0], c[1], b[0], b[1], R[4]);
}
export function plate(p, pts, R, rivets = []) { p.shPoly(pts, R); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; p.line(a[0], a[1], b[0], b[1], (b[0] - a[0]) - (b[1] - a[1]) > 0 ? R[4] : R[0]); } for (const [x, y] of rivets) { p.rect(x, y, 2, 2, R[0]); p.set(x, y, R[4]); } }
export function cloth(p, pts, R, folds = []) { p.shPoly(pts, R); for (const [a, b, c, d] of folds) { p.line(a, b, c, d, R[0]); p.line(a + 1, b, c + 1, d, R[3]); } }
// surface textures applied only to pixels that are already drawn. Marks are at least two pixels long so they never read as noise.
export function grain(p, R, x0, y0, w, h, n, seed = 5, len = 7) { const r = seeded(seed); for (let i = 0; i < n; i++) { const x = x0 + r() * w, y = y0 + r() * h, l = len * (.5 + r()); for (let k = 0; k < l; k++) if (p.get(x + sin(k * .5) * .8, y + k)) p.set(x + sin(k * .5) * .8, y + k, R[r() < .75 ? 0 : 3]); } }
export function scales(p, R, x0, y0, w, h, s = 5) { for (let j = 0; j * s * .7 < h; j++) for (let i = -1; i * s < w; i++) { const cx = x0 + i * s + (j % 2) * s / 2, cy = y0 + j * s * .7; for (let a = .2; a < PI - .1; a += .35) { const x = cx + cos(a) * s * .5, y = cy + sin(a) * s * .5; if (p.get(x, y)) p.set(x, y, R[1]); } if (p.get(cx, cy + 1)) p.set(cx, cy + 1, R[4]); } }
export function crack(p, pts, R) { for (let i = 0; i + 1 < pts.length; i++) { p.line(...pts[i], ...pts[i + 1], R[0]); p.line(pts[i][0] + 1, pts[i][1], pts[i + 1][0] + 1, pts[i + 1][1], R[3]); } }
export function vein(p, pts, R, wd = 2) { for (let i = 0; i + 1 < pts.length; i++) p.line(...pts[i], ...pts[i + 1], R[2], wd); for (let i = 0; i + 1 < pts.length; i++) p.line(...pts[i], ...pts[i + 1], R[4]); }
// feathered wing: a fan of long feathers from a shoulder, drawn far to near
export function feathers(p, x, y, n, a0, a1, l0, l1, R, o = {}) { const r = seeded(o.seed || 9); for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1), a = a0 + (a1 - a0) * t, l = l0 + (l1 - l0) * (o.curve ? Math.sin(t * PI) : t), w = o.w || 3.4; const ex = x + cos(a) * l, ey = y + sin(a) * l; const K = i % 2 ? R : R.map(c => shade(c, .9)); p.shLine(x + cos(a) * l * .12, y + sin(a) * l * .12, ex, ey, w * .45, K, w * .9); p.line(x + cos(a) * l * .2, y + sin(a) * l * .2, ex, ey, R[4]); if (o.tip) { p.shLine(x + cos(a) * l * .86, y + sin(a) * l * .86, ex + cos(a) * w * .5, ey + sin(a) * w * .5, w * .86, o.tip, w * .4); p.line(x + cos(a) * l * .7, y + sin(a) * l * .7, ex, ey, o.tip[4]); } } }
// ---------- eyes ----------
export const eyes = {
  round(p, x, y, r, iris) { p.ell(x, y, r, r, WHITE); p.ell(x + r * .2, y + .3, r * .66, r * .72, iris[2]); p.ell(x + r * .3, y + .4, r * .36, r * .42, INK); p.rect(x - r * .2, y - r * .55, Math.max(1, r * .4), Math.max(1, r * .4), WHITE); },
  dot(p, x, y, r) { p.ell(x, y, r, r * 1.25, INK); p.rect(x - r * .4, y - r * .8, Math.max(1, r * .6), Math.max(1, r * .6), WHITE); },
  glow(p, x, y, r, R) { p.ell(x, y, r + 1, r + 1, R[1]); p.ell(x, y, r, r, R[3]); p.ell(x, y, r * .5, r * .5, WHITE); },
  slit(p, x, y, r, R) { p.ell(x, y, r * 1.25, r * .8, R[3]); p.line(x + .4, y - r * .7, x + .4, y + r * .7, INK, r > 3 ? 2 : 1); p.line(x - r * 1.3, y - r * .8, x + r * 1.3, y - r * .5, INK); },
  angry(p, x, y, r, R) { p.poly([[x - r, y - r * .8], [x + r * 1.3, y - r * .05], [x + r * .9, y + r * .7], [x - r * .5, y + r * .5]], R[3]); p.rect(x, y - .4, Math.max(1, r * .5), Math.max(1, r * .5), WHITE); },
};

// ---------- state blending ----------
// w: move run windup attack guard hurt stun notice special intro — each eases to 0..1, so poses never snap.
const RATE = { move: 7, run: 6, windup: 10, attack: 24, guard: 10, hurt: 26, stun: 9, notice: 12, special: 10, intro: 5, calm: 4 };
export function rig(W, Hh, foot, parts, motion, o = {}) {
  parts = parts.flat(); const R = { W, H: Hh, foot, parts, chains: [], fly: o.fly, root: { x: 0, y: 0, rot: 0, sx: 1, sy: 1 }, w: {}, v2: true, death: o.death || 'topple', phases: !!o.phases, head: o.head || [W * .6, 10] };
  for (const k in RATE) R.w[k] = 0;
  for (const p of parts) { p.r0 = p.rot0 || 0; p.a0 = p.alpha; p.rel = !!p.parent && (!!o.phases || (!!o.rel && Math.abs(p.z) < .6)); } // rel: depth counted from the parent part
  R.anim = (r, st) => {
    const dt = r._t === undefined ? 1 : Math.max(0, Math.min(.06, st.t - r._t)); r._t = st.t; const s = st.raw || st.state, w = r.w;
    const on = { move: st.moving && s !== 'attack', run: st.moving && st.run, windup: s === 'windup', attack: s === 'attack', guard: s === 'guard', hurt: s === 'hurt', stun: s === 'stagger' || s === 'exposed' || s === 'dead', notice: s === 'notice', special: s === 'special' || s === 'phase', intro: s === 'intro', calm: s === 'idle' || s === 'move' };
    for (const k in RATE) w[k] += ((on[k] ? 1 : 0) - w[k]) * Math.min(1, dt * RATE[k]);
    w.k = s === 'windup' ? ease(st.k * 1.4) : w.windup; w.ph = st.phase || 1; w.atk = st.atk;
    if (o.phases) { const po = st.pose || 'swing'; for (const q of ['swing', 'cast', 'slam', 'rush']) w[q] = (w[q] || 0) + ((po === q ? 1 : 0) - (w[q] || 0)) * Math.min(1, dt * 12); for (const q of [2, 3]) w['p' + q] = (w['p' + q] || 0) + ((w.ph >= q ? 1 : 0) - (w['p' + q] || 0)) * Math.min(1, dt * 2.2); }
    const C = r.root; C.x = C.y = C.rot = 0; C.sx = C.sy = 1;
    for (const p of r.parts) { p.x = p.bx; p.y = p.by; p.rot = p.r0; p.sx = p.sy = 1; p.alpha = p.a0; }
    motion(r.p, w, st.t, st, r);
    C.x += sin(st.t * 60) * 1.6 * w.hurt; C.rot += -.06 * w.hurt;
    if (w.stun > .02 && s !== 'dead') { C.rot += sin(st.t * 3.2) * .035 * w.stun; C.y += 1 * w.stun; }
    if (s === 'dead') die(r, Math.max(0, st.dead || 0));
  };
  return R;
}
export const rigRel = (W, Hh, foot, parts, motion, o = {}) => rig(W, Hh, foot, parts, motion, { ...o, rel: true });
// Defeat motions. d = seconds since death; the battle scene dissolves the sprite afterwards.
function die(r, d) {
  const C = r.root, k = ease(d / .9), P = r.parts; const rnd = i => ((Math.sin(i * 91.7 + 3) * 43758.5) % 1 + 1) % 1;
  switch (r.death) {
    case 'topple': C.rot += -1.35 * k * k; C.x -= 4 * k; C.y -= r.W * .27 * k * k; break;                       // falls over backwards
    case 'kneel': C.sy *= 1 - .22 * k; C.rot += .22 * k; C.y += 2 * k; break;          // sinks to its knees, head down
    case 'melt': C.sy *= 1 - .82 * k; C.sx *= 1 + .5 * k; break;                       // becomes a puddle
    case 'crumble': P.forEach((p, i) => { if (p.parent) return; const q = ease((d - rnd(i) * .35) / .6); p.y += (r.foot - p.by) * .55 * q * q; p.x += (rnd(i + 9) - .5) * 24 * q; p.rot += (rnd(i + 5) - .5) * 2.4 * q; }); break; // falls apart
    case 'burst': P.forEach((p, i) => { if (p.parent) return; const q = ease(d / 1.1), a = rnd(i) * 6.28; p.x += cos(a) * 30 * q; p.y += sin(a) * 22 * q - 8 * q; p.rot += (rnd(i + 2) - .5) * 4 * q; p.alpha *= 1 - .6 * q; }); break; // flies apart
    case 'rise': C.y -= 22 * k; C.sx *= 1 - .45 * k; C.sy *= 1 + .3 * k; P.forEach(p => { p.alpha *= 1 - .45 * k; }); break; // released upwards
    case 'implode': C.sx *= Math.max(.08, 1 - k * k); C.sy *= Math.max(.08, 1 - k * k); C.y -= r.H * .35 * k * k; C.rot += 3 * k * k; break; // pulled into its own core
    case 'fall': C.y -= r.W * .06 * k; C.rot += -.75 * k; C.x += r.W * .2 * k; break;                  // drops out of the air
    case 'strings': P.forEach((p, i) => { const q = ease((d - rnd(i) * .5) / .4); p.rot += (rnd(i + 3) - .5) * 1.6 * q; }); C.sy *= 1 - .45 * ease((d - .3) / .7); break; // strings cut one by one
    case 'curl': { const h = r.H * .32, s = 1 - .3 * k; C.rot += 2.6 * k; C.sx *= s; C.sy *= s; C.x -= sin(2.6 * k) * h * s; C.y += cos(2.6 * k) * h * s - h * (1 + .2 * k); break; }
  }
}
