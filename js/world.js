// Diorama world: per-region themes, grid terrain mesher, buildings/props, water, lighting.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { reliefOf, SURF, tex, glowTex, shaftTex, waterNormal, floraTex, clumpTex, fringeTex, FLORA } from './textures.js';
import { bakeGround, PPU } from './ground.js';
import { contactMap, groundShade, daylight } from './daylight.js';
import { makeSky, GFX } from './engine.js';
import { LIFE, lifeMats, clothMat, windMat, addLife } from './life.js';
import { inParts } from './perf.js';
import { makeAir, makeWater, shoreMist, fallTex } from './atmos.js';
import { seeded } from './pixel.js';
import { placeRelics, relicBodies, relicArt } from './relics.js';

export const THEMES = {
  village: { sky: ['#4f8fd6', '#d4e6ee', '#9ab07a'], sun: [-.55, .85, .6], sunCol: '#fff1d6', sunI: 2.7, hemi: ['#cfe0ff', '#5a6a3a', 1.0], fog: ['#c4d8de', .011], grade: { tint: '#fff6ea', sat: 1.14, contrast: 1.06, vig: .38 }, tops: { g: ['grass', '#6c9c40', '#e8d06a'], p: ['dirt', '#a07e54'], c: ['cobble', '#a8a090'], b: ['plank', '#8a6a44'] }, side: ['cliff', '#857563', '#5a8a3a'], water: '#3a86a8', wl: -.35, trees: 'oak', leaf: '#4f8a36', weather: 'motes', amb: { birds: 1, water: .3 } },
  forest: { sky: ['#3f7ab0', '#bcd8c8', '#2a4a2a'], sun: [-.4, .9, .5], sunCol: '#fff3c8', sunI: 2.4, hemi: ['#bfe0c8', '#2a3a1a', .85], fog: ['#7fa88a', .022], grade: { tint: '#f4fbe8', sat: 1.18, contrast: 1.08, vig: .48 }, tops: { g: ['grass', '#4e8a32', '#c8e070'], p: ['dirt', '#8a6a44'], c: ['cobble', '#8a8a7a'] }, side: ['cliff', '#6a6450', '#4a8a3a'], water: '#2f7a7a', wl: -.35, trees: 'oak', leaf: '#3a7a2a', weather: 'shafts', amb: { birds: 1.4, water: .4 } },
  bridge: { sky: ['#5a92c8', '#dce8ea', '#7a8a7a'], sun: [-.5, .8, .55], sunCol: '#fff4dc', sunI: 2.6, hemi: ['#d4e4f4', '#4a4a3a', .95], fog: ['#c8d6dc', .016], grade: { tint: '#f8f8f4', sat: 1.1, contrast: 1.07, vig: .4 }, tops: { g: ['grass', '#7a9a48', '#d8d080'], p: ['dirt', '#9a8460'], c: ['cobble', '#9a9284'] }, side: ['cliff', '#8a7a66', '#6a8a4a'], water: '#3a8aa8', wl: -4.3, trees: 'pine', leaf: '#3e6a3a', weather: 'mist', amb: { wind: .4, water: .8, birds: .6 } },
  western: { sky: ['#d07a4a', '#f4c890', '#8a5a3a'], sun: [-.75, .45, .5], sunCol: '#ffc890', sunI: 2.6, hemi: ['#ffd8b0', '#6a3a1a', .8], fog: ['#d8a070', .016], grade: { tint: '#fff0dc', sat: 1.16, contrast: 1.08, vig: .48, lift: '#1a0800' }, tops: { g: ['sand', '#c8985e'], p: ['dirt', '#a87a4a'], c: ['plank', '#8a6040'], b: ['plank', '#7a5434'] }, side: ['cliff', '#a06a44', null], water: '#4a7a8a', wl: -.4, trees: 'cactus', leaf: '#5a7a3a', weather: 'dust', amb: { wind: .35 } },
  cliff: { sky: ['#3a6aa8', '#c8dcec', '#9aa8b8'], sun: [-.5, .9, .4], sunCol: '#ffffff', sunI: 2.5, hemi: ['#dce8ff', '#4a4a4a', 1.0], fog: ['#b8c8d8', .014], grade: { tint: '#f4f8ff', sat: 1.05, contrast: 1.08, vig: .4 }, tops: { g: ['grass', '#7a8a52', '#d8d8a0'], p: ['dirt', '#8a7a64'], c: ['cobble', '#8a8a88'] }, side: ['cliff', '#7a7470', '#8a9a6a'], water: '#4a7a9a', wl: -30, trees: 'pine', leaf: '#3a5a3a', weather: 'wind', amb: { wind: 1 } },
  snow: { sky: ['#7a98c0', '#e0eaf4', '#c8d4e0'], sun: [-.5, .7, .55], sunCol: '#f4f8ff', sunI: 2.2, hemi: ['#e8f0ff', '#8a98a8', 1.15], fog: ['#d8e4f0', .03], grade: { tint: '#eef6ff', sat: .95, contrast: 1.05, vig: .36 }, tops: { g: ['snow', '#e8eef6'], p: ['snow', '#cfd8e4'], c: ['cobble', '#a8b0b8'], i: ['ice', '#a8d8f0'] }, side: ['cliff', '#8a96a6', '#ffffff'], water: '#6aa8d0', wl: -.4, trees: 'snowpine', leaf: '#2e4a3e', weather: 'snow', amb: { wind: .5 } },
  ruins: { sky: ['#6a8ab0', '#dad6c4', '#7a7a6a'], sun: [-.6, .75, .5], sunCol: '#ffe8c0', sunI: 2.5, hemi: ['#e0dcd0', '#4a4a3a', .9], fog: ['#c8c0a8', .018], grade: { tint: '#fbf4e4', sat: 1.0, contrast: 1.1, vig: .46 }, tops: { g: ['grass', '#6a8a48', '#c8c880'], p: ['ruin', '#a09a88', '#5a7a3a'], c: ['ruin', '#9a9482', '#4a7a3a'] }, side: ['ruin', '#8a8472', '#5a8a3a'], water: '#3a7a7a', wl: -.4, trees: 'oak', leaf: '#4a6a32', weather: 'motes', amb: { wind: .25, birds: .4 } },
  magic: { sky: ['#1a1a40', '#5a3a7a', '#1a1a2a'], sun: [-.4, .8, .5], sunCol: '#e0c8ff', sunI: 1.7, hemi: ['#b09ae8', '#24304a', 1.0], fog: ['#3a2a5a', .03], grade: { tint: '#f0e8ff', sat: 1.25, contrast: 1.1, vig: .55 }, tops: { g: ['grass', '#2e5a5a', '#7af0c8'], p: ['dirt', '#4a4060'], c: ['cobble', '#5a5a7a'] }, side: ['cliff', '#3a3a52', '#5ad0a8'], water: '#3a5ab0', wl: -.35, trees: 'magic', leaf: '#9a5ab8', weather: 'fireflies', amb: { crickets: 1 } },
  dragon: { sky: ['#2a1a22', '#b0684a', '#3a2018'], sun: [-.6, .7, .5], sunCol: '#ffc090', sunI: 2.3, hemi: ['#e0b090', '#2a1410', .85], fog: ['#6a4038', .016], grade: { tint: '#fff4ec', sat: 1.0, contrast: 1.08, vig: .5, lift: '#140400' }, tops: { g: ['dirt', '#86624e', '#a07a5e'], p: ['dirt', '#6a4434'], c: ['cobble', '#5a4a44'] }, side: ['cliff', '#6a3a2a', null], water: '#ff5a1a', wl: -.5, lava: true, trees: 'dead', leaf: '#3a2a20', weather: 'embers', amb: { wind: .4 } },
  abyss: { sky: ['#06040c', '#2a1038', '#050308'], sun: [-.4, .8, .5], sunCol: '#c8a0ff', sunI: 2.6, hemi: ['#a88ae0', '#3a2a58', 2.4], fog: ['#1a0e26', .02], grade: { tint: '#f4eaff', sat: 1.05, contrast: 1.0, vig: .45 }, tops: { g: ['dark', '#3a3044', '#a05aff'], p: ['dark', '#4a3a54', '#ff3a6a'], c: ['ruin', '#4a4250', '#7a3aaa'] }, side: ['dark', '#2a2232', '#8a3aff'], water: '#40107a', wl: -30, trees: 'crystal', leaf: '#8a3aff', weather: 'ash', amb: { wind: .3 } },
  hollow: { sky: ['#3a3a58', '#d8946a', '#3a3030'], sun: [-.7, .5, .5], sunCol: '#ffc89a', sunI: 2.0, hemi: ['#c0b0c8', '#3a3228', .95], fog: ['#8a7a80', .022], grade: { tint: '#f8ecdf', sat: .96, contrast: 1.08, vig: .52 }, tops: { g: ['grass', '#6e7044', '#b8a868'], p: ['dirt', '#7a6248'], c: ['cobble', '#86807a'], b: ['plank', '#74543a'] }, side: ['cliff', '#6a5c50', '#6a6a3a'], water: '#3a5a5a', wl: -.4, trees: 'dead', leaf: '#6a5a3a', weather: 'mist', amb: { wind: .5, crickets: .6 } },
  plains: { sky: ['#b05a5a', '#ffc078', '#a86a3a'], sun: [-.85, .32, .45], sunCol: '#ffb870', sunI: 2.7, hemi: ['#ffd0a0', '#7a4a24', .9], fog: ['#eca868', .013], grade: { tint: '#fff0da', sat: 1.16, contrast: 1.05, vig: .42 }, tops: { g: ['grass', '#c2963c', '#ffdf80'], p: ['dirt', '#b07c48'], c: ['ruin', '#c8a468', '#a87a34'] }, side: ['cliff', '#b0764a', '#c89a3a'], water: '#5a8a8a', wl: -.4, trees: 'oak', leaf: '#c07a2a', weather: 'dust', amb: { wind: .4, crickets: .5 } },
  arena: { sky: ['#1e2248', '#d8b890', '#4a4058'], sun: [-.5, .8, .5], sunCol: '#fff0d0', sunI: 1.9, hemi: ['#e0d8dc', '#5a5068', .95], fog: ['#a8988c', .01], grade: { tint: '#fffaf0', sat: 1.06, contrast: 1.06, vig: .42 }, tops: { g: ['cobble', '#c8bca8'], p: ['ruin', '#e0d4bc', '#c8a860'], c: ['ruin', '#4a4454', '#c8a860'] }, side: ['ruin', '#a89c88', '#c8a860'], water: '#8a9ac8', wl: -30, trees: 'crystal', leaf: '#ffe0a0', weather: 'motes', amb: { wind: .5 } },
};

// ---------- map builder ----------
class MapB {
  constructor(W, D, h = 0, t = 'g') { this.W = W; this.D = D; this.c = []; for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) this.c.push({ h, t, blk: false }); this.props = []; this.npcs = []; this.chests = []; this.landmarks = []; this.zones = []; this.lights = []; this.secrets = []; this.signs = []; }
  at(x, z) { x = Math.floor(x); z = Math.floor(z); if (x < 0 || z < 0 || x >= this.W || z >= this.D) return null; return this.c[z * this.W + x]; }
  fill(x0, z0, x1, z1, o) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const c = this.at(x, z); if (c) Object.assign(c, typeof o === 'function' ? o(x, z, c) : o); } }
  each(fn) { for (let z = 0; z < this.D; z++) for (let x = 0; x < this.W; x++) fn(x, z, this.c[z * this.W + x]); }
  path(pts, w, t, o = {}) { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (let dz = -w; dz <= w; dz++) for (let dx = -w; dx <= w; dx++) { if (dx * dx + dz * dz > w * w + .5) continue; const c = this.at(x + dx, z + dz); if (c && !c.deck && (o.force || (c.t !== 'w' && c.t !== 'void'))) { c.t = t; if (o.h !== undefined) c.h = o.h; if (o.clear) c.blk = false; c.path = true; } } } } }
  circle(cx, cz, r, o) { this.fill(Math.floor(cx - r), Math.floor(cz - r), Math.ceil(cx + r), Math.ceil(cz + r), (x, z, c) => (Math.hypot(x + .5 - cx, z + .5 - cz) <= r ? (typeof o === 'function' ? o(x, z, c) : o) : {})); }
  block(x0, z0, x1, z1) { this.fill(x0, z0, x1, z1, { blk: true }); }
  free(x, z) { const c = this.at(x, z); return c && !c.blk && !c.path && c.t !== 'w' && c.t !== 'void' && !c.keep; }
  add(type, x, z, o = {}) { this.props.push({ type, x, z, ...o }); }
}
function vnoise(seed) { const r = seeded(seed); const g = []; for (let i = 0; i < 256; i++) g.push(r()); const v = (x, z) => g[((x & 15) * 16 + (z & 15)) & 255]; return (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi; const s = t => t * t * (3 - 2 * t); const a = v(xi, zi), b = v(xi + 1, zi), c = v(xi, zi + 1), d = v(xi + 1, zi + 1); return a + (b - a) * s(fx) + (c - a) * s(fz) + (a - b - c + d) * s(fx) * s(fz); }; }

// scatter helper
function scatter(m, type, n, r, area, o = {}) { const [x0, z0, x1, z1] = area || [1, 1, m.W - 2, m.D - 2]; let tries = 0; while (n > 0 && tries++ < n * 40) { const x = x0 + Math.floor(r() * (x1 - x0 + 1)), z = z0 + Math.floor(r() * (z1 - z0 + 1)); if (!m.free(x, z)) continue; const c = m.at(x, z); if (o.tile && !o.tile.includes(c.t)) continue; m.add(type, x + .5, z + .5, { s: (o.s || 1) * (.8 + r() * .5), r: r() * 6.28, ...o.extra }); if (o.block !== false) c.blk = true; n--; } }

// ---------- REGION LAYOUTS ----------
const LAYOUT = {
  village(m, r) {
    const N = vnoise(3);
    m.fill(0, 0, m.W - 1, 7, { h: 1.5 }); m.fill(20, 0, 29, 9, { h: 1.5 });
    m.path([[0, 18], [12, 18], [24, 19], [36, 18], [47, 18]], 1, 'p');
    m.circle(24, 18, 5, { t: 'c' }); m.path([[24, 14], [24, 10]], 1, 'c'); m.path([[24, 7], [24, 3]], 1, 'c', { h: 1.5 });
    /* stairs to the elder go in LAST: the upper path's brush used to overwrite the middle step to h 1.5 (a 1.0 jump the player cannot climb) */
    m.fill(23, 8, 25, 9, (x, z) => ({ h: z === 9 ? .5 : 1.0, t: 'c', stair: true, blk: false }));
    m.fill(42, 0, 43, m.D - 1, { t: 'w', h: -1.2 }); m.fill(42, 17, 43, 19, { t: 'b', h: 0, deck: true, under: -1.2 }); m.add('bridge', 41.3, 18.5, { x2: 44.7, w: 3, y: 0 });
    // houses (x,z,w,d) footprint
    m.add('house', 8, 12, { w: 6, d: 5, style: 'timber', roof: '#3a6a7a', door: 's', sign: 'inn' }); m.block(5, 10, 10, 14);
    m.add('house', 31, 12, { w: 5, d: 4, style: 'timber', roof: '#9a4a3a', door: 's', sign: 'shop' }); m.block(29, 10, 33, 13);
    m.add('house', 36, 26, { w: 5, d: 4, style: 'stone', roof: '#5a5a62', door: 'n', chimney: true, forge: true }); m.block(34, 24, 38, 27);
    m.add('anvil', 34.5, 22.6); m.block(34, 22, 34, 22); m.add('rack', 38.5, 22.7); m.block(38, 22, 38, 22);
    m.add('house', 24, 3.5, { w: 6, d: 4, style: 'timber', roof: '#6a3a6a', door: 's', y: 1.5 }); m.block(21, 1, 26, 5);
    m.add('house', 14, 27, { w: 4, d: 4, style: 'timber', roof: '#3a6a7a', door: 'n' }); m.block(12, 25, 15, 28);
    m.add('house', 36, 4, { w: 5, d: 4, style: 'timber', roof: '#9a4a3a', door: 's', y: 1.5 }); m.block(34, 2, 38, 5);
    m.add('well', 24.5, 18.5); m.block(24, 18, 24, 18);
    m.landmarks.push({ id: 'village_well', name: '오래된 우물', x: 24.5, z: 18.5 });
    // training ground
    m.fill(4, 24, 11, 32, { t: 'p' }); m.add('fence', 3.5, 23.5, { x2: 11.5, z2: 23.5 }); m.add('fence', 3.5, 32.5, { x2: 11.5, z2: 32.5 });
    m.add('target', 5.5, 26.5, { range: true }); m.add('target', 5.5, 29.5, { range: true }); m.block(5, 26, 5, 26); m.block(5, 29, 5, 29);
    m.npcs.push({ id: 'trainer', x: 9.5, z: 27.5, dir: 'side', flip: true }, { id: 'elder', x: 24.5, z: 6.5, dir: 'down' }, { id: 'merchant', x: 31.5, z: 14.8, dir: 'down' }, { id: 'innkeeper', x: 9.5, z: 15.2, dir: 'down' }, { id: 'smith', x: 36.5, z: 23.4, dir: 'up' }, { id: 'villager1', x: 20.5, z: 21.5, dir: 'side' }, { id: 'villager2', x: 28.5, z: 25.5, dir: 'down' }, { id: 'hunter', x: 39.5, z: 16.5, dir: 'side', flip: true });
    m.chests.push({ id: 'v_c1', x: 18.5, z: 2.5 });
    ['lamp', 'lamp', 'lamp'].forEach((t, i) => m.add('lamp', [19.5, 29.5, 13.5][i], [16.5, 21.5, 20.5][i], { light: i < 2 }));
    for (const [x, z] of [[11, 16], [33, 15], [28, 22], [17, 22], [38, 21]]) { m.add(r() < .5 ? 'barrel' : 'crate', x + .5, z + .5); m.block(x, z, x, z); }
    m.fill(27, 27, 32, 31, { t: 'p', crop: true }); m.add('crops', 27, 27, { w: 6, d: 5 });
    m.add('tree', 44.5, 4.5, { s: 1.8, big: true });
    m.each((x, z, c) => { if ((x < 2 || z > m.D - 3 || (z < 1)) && !c.path && c.t !== 'w') c.edge = true; });
    scatter(m, 'tree', 34, r, null, { tile: ['g'], extra: {} });
    scatter(m, 'flowers', 40, r, null, { tile: ['g'], block: false });
    scatter(m, 'rock', 8, r, null, { tile: ['g'], s: .6 });
    m.entry = { west: null, east: [46.5, 18.5] }; m.start = [27.5, 18.5];
  },
  forest(m, r) {
    const N = vnoise(7);
    m.each((x, z, c) => { c.h = Math.round(N(x * .15, z * .15) * 2) * .5; });
    m.fill(16, 0, 30, 7, { h: 3 }); m.fill(18, 8, 26, 12, { t: 'w', h: -1 }); m.fill(22, 0, 23, 7, { t: 'i', h: 2.7, blk: true });
    m.path([[0, 20], [10, 21], [16, 16], [28, 17], [34, 22], [47, 20]], 1, 'p', { h: 0 });
    m.add('waterfall', 23, 8.03, { top: 2.75, bot: -.4, w: 2 }); m.landmarks.push({ id: 'forest_fall', name: '에메랄드 폭포', x: 22.5, z: 13.5 });
    m.circle(40, 20, 5, { t: 'g', h: 0, keep: true }); m.add('ring', 40, 20, { r: 4 });
    m.boss = { x: 41.5, z: 20.5 };
    // hidden grove behind dense bushes (walkable)
    m.fill(4, 3, 10, 8, { h: 0, t: 'g', keep: true }); m.chests.push({ id: 'f_c1', x: 6.5, z: 4.5 }); m.chests.push({ id: 'f_c2', x: 33.5, z: 30.5 });
    for (let z = 9; z <= 12; z++) { m.add('bush', 7.5, z + .5, { secret: true }); m.at(7, z).keep = true; }
    m.path([[7, 13], [7, 19]], 0, 'g', { h: 0 });
    m.npcs.push({ id: 'hunter', x: 13.5, z: 19.5, dir: 'side' });
    m.zones.push([10, 12, 36, 30]);
    scatter(m, 'tree', 90, r, null, { tile: ['g'] });
    scatter(m, 'flowers', 30, r, null, { tile: ['g'], block: false });
    scatter(m, 'rock', 10, r, null, { s: .8 }); scatter(m, 'mushroom', 14, r, null, { block: false, s: .7 });
    m.add('shafts', 0, 0);
    m.entry = { west: [1, 20.5], east: [46.5, 20.5] };
  },
  bridge(m, r) {
    const N = vnoise(11);
    m.each((x, z, c) => { c.h = Math.round(N(x * .2, z * .2) * 2) * .5; if (z < 3 || z > m.D - 4) c.h = 3 + Math.round(N(x * .3, z) * 2) * .5; });
    m.fill(19, 0, 28, m.D - 1, (x, z) => ({ t: (x > 20 && x < 27) ? 'w' : 'g', h: (x > 20 && x < 27) ? -5.5 : -2.5 }));
    m.path([[0, 16], [12, 15], [19, 16], [29, 16], [37, 19], [47, 18]], 1, 'p', { h: 0 });
    m.fill(19, 15, 28, 17, { t: 'b', h: 0, deck: true, under: -5.5, path: true }); m.add('bridge', 18.6, 16.5, { x2: 29.4, w: 3, y: 0 });
    m.landmarks.push({ id: 'bridge_main', name: '흔들리는 현수교', x: 24, z: 16.5 });
    m.circle(42, 18, 5, { h: 0, t: 'g', keep: true }); m.add('ring', 42, 18, { r: 4 }); m.boss = { x: 43.5, z: 18.5 };
    m.npcs.push({ id: 'guide_bridge', x: 14.5, z: 14.5, dir: 'down' });
    m.chests.push({ id: 'b_c1', x: 4.5, z: 26.5 }, { id: 'b_c2', x: 34.5, z: 6.5 });
    m.add('house', 8, 9, { w: 4, d: 3, style: 'wood', roof: '#5a4a3a', door: 's' }); m.block(6, 8, 9, 10);
    m.zones.push([2, 6, 17, 28], [30, 6, 46, 28]);
    scatter(m, 'tree', 50, r, null, { tile: ['g'] }); scatter(m, 'rock', 26, r, null, { s: 1.2 }); scatter(m, 'flowers', 16, r, null, { tile: ['g'], block: false });
    m.entry = { west: [1, 16.5], east: [46.5, 18.5] };
  },
  western(m, r) {
    m.each((x, z, c) => { c.t = 'g'; c.h = 0; if (z < 2 || z > m.D - 3) c.h = 1; });
    m.path([[0, 18], [47, 18]], 2, 'p', { h: 0 });
    m.fill(16, 22, 32, 23, { t: 'c', h: .5, board: true });
    m.fill(16, 12, 32, 13, { t: 'c', h: .5, board: true });
    // two-storey wooden buildings like a frontier street
    const bs = [[10, 8, 6, 5, 'saloon'], [18, 8, 5, 5], [24, 8, 6, 5, 'shop'], [31, 8, 5, 5], [18, 27, 6, 5], [26, 27, 5, 5], [33, 27, 6, 5]];
    for (const [x, z, w, d, sign] of bs) { m.add('house', x, z, { w, d, style: 'western', roof: '#6a4a32', door: z < 18 ? 's' : 'n', two: true, sign }); m.block(Math.floor(x - w / 2), Math.floor(z - d / 2), Math.ceil(x + w / 2) - 1, Math.ceil(z + d / 2) - 1); }
    m.add('windmill', 5, 27); m.block(4, 26, 6, 28); m.landmarks.push({ id: 'western_mill', name: '서부의 풍차', x: 5, z: 25 });
    m.add('tower', 38.5, 22.5); m.block(38, 22, 39, 23);
    m.circle(43, 18, 4, { h: 0, t: 'p', keep: true }); m.boss = { x: 43.5, z: 17.5 }; m.add('ring', 43, 18, { r: 3.5 });
    m.npcs.push({ id: 'sheriff', x: 14.5, z: 15.5, dir: 'down' }, { id: 'saloon', x: 10.5, z: 11.6, dir: 'down' });
    m.chests.push({ id: 'w_c1', x: 2.5, z: 31.5 }, { id: 'w_c2', x: 44.5, z: 3.5 });
    for (let i = 0; i < 14; i++) { const x = 3 + Math.floor(r() * 40), z = r() < .5 ? 15 : 21; if (m.free(x, z) && !m.at(x, z).path) { m.add(r() < .5 ? 'barrel' : 'crate', x + .5, z + .5); m.block(x, z, x, z); } }
    m.zones.push([2, 2, 46, 6], [2, 30, 46, 33], [36, 10, 46, 30]);
    scatter(m, 'tree', 16, r, null, {}); scatter(m, 'rock', 16, r, null, { s: 1 }); scatter(m, 'wheel', 6, r, null, { block: false });
    m.entry = { west: [1, 18.5], east: [46.5, 18.5] };
  },
  cliff(m, r) {
    const stepH = x => x < 11 ? 0 : x < 23 ? 1 : x < 35 ? 2 : 3;
    m.each((x, z, c) => { c.t = 'g'; if (z < 11) c.h = 7 + Math.floor(r() * 4) * .5; else if (z > 21) { c.t = 'void'; c.h = -30; } else c.h = stepH(x); });
    for (const sx of [10, 22, 34]) m.fill(sx, 11, sx, 21, { h: stepH(sx) + .5, stair: true, t: 'c' });
    m.path([[0, 19], [8, 19], [12, 14], [20, 14], [24, 18], [32, 18], [36, 14], [47, 14]], 1, 'p');
    m.circle(43, 15, 4, { keep: true }); m.boss = { x: 43.5, z: 15.5 }; m.add('ring', 43, 15, { r: 3.4 });
    m.npcs.push({ id: 'climber', x: 6.5, z: 19.5, dir: 'side' });
    m.chests.push({ id: 'c_c1', x: 17.5, z: 13.5 }, { id: 'c_c2', x: 29.5, z: 20.5 });
    m.landmarks.push({ id: 'cliff_view', name: '구름 전망대', x: 28.5, z: 20 });
    m.add('ropefence', 0, 21.4, { x2: 47, z2: 21.4 });
    m.zones.push([8, 12, 40, 21]);
    scatter(m, 'tree', 20, r, [0, 0, 47, 9], {}); scatter(m, 'rock', 22, r, [0, 11, 47, 21], { s: 1.1 });
    m.entry = { west: [1, 19.5], east: [46.5, 14.5] };
  },
  snow(m, r) {
    const N = vnoise(17);
    m.each((x, z, c) => { c.h = Math.round(N(x * .18, z * .18) * 2) * .5; });
    m.circle(30, 18, 7, { t: 'i', h: 0 }); m.landmarks.push({ id: 'snow_lake', name: '얼어붙은 호수', x: 30, z: 18 });
    m.path([[0, 18], [14, 18], [22, 14], [38, 14], [47, 18]], 1, 'p', { h: 0 });
    m.circle(42, 19, 4.5, { h: 0, t: 'i', keep: true }); m.boss = { x: 43.5, z: 19.5 }; m.add('ring', 42, 19, { r: 3.8 });
    m.add('house', 8, 10, { w: 5, d: 4, style: 'wood', roof: '#e8eef4', door: 's', chimney: true, snowy: true }); m.block(6, 8, 10, 11);
    m.npcs.push({ id: 'snowsage', x: 10.5, z: 14.5, dir: 'down' });
    m.chests.push({ id: 's_c1', x: 3.5, z: 30.5 }, { id: 's_c2', x: 24.5, z: 3.5 });
    m.zones.push([12, 4, 40, 30]);
    scatter(m, 'tree', 70, r, null, { tile: ['g'] }); scatter(m, 'rock', 14, r, null, { tile: ['g'], s: 1 }); scatter(m, 'snowmound', 14, r, null, { tile: ['g'], block: false });
    m.add('lamp', 12.5, 16.5, { light: true });
    m.entry = { west: [1, 18.5], east: [46.5, 18.5] };
  },
  ruins(m, r) {
    m.each((x, z, c) => { c.t = 'g'; c.h = 0; });
    m.fill(8, 6, 40, 28, { t: 'c' }); m.fill(14, 10, 34, 24, { h: 1 }); m.fill(14, 16, 15, 18, { h: .5, stair: true }); m.fill(33, 16, 34, 18, { h: .5, stair: true });
    m.path([[0, 17], [14, 17], [34, 17], [47, 17]], 1, 'p');
    for (let x = 10; x <= 38; x += 4) { for (const z of [8, 26]) { m.add('pillar', x + .5, z + .5, { broken: r() < .45 }); m.block(x, z, x, z); } }
    for (let x = 17; x <= 31; x += 7) { for (const z of [12, 22]) { m.add('pillar', x + .5, z + .5, { broken: r() < .3, y: 1 }); m.block(x, z, x, z); } }
    m.add('statue', 24.5, 12.5, { y: 1 }); m.block(24, 12, 24, 12); m.landmarks.push({ id: 'ruins_statue', name: '이름 없는 왕의 석상', x: 24.5, z: 13.5 });
    // hidden room walls (north-east), cracked wall opens with flag
    m.fill(36, 1, 44, 1, { blk: true, wall: true }); m.fill(36, 1, 36, 6, { blk: true, wall: true }); m.fill(44, 1, 44, 6, { blk: true, wall: true }); m.fill(36, 6, 44, 6, { blk: true, wall: true });
    m.fill(37, 2, 43, 5, { t: 'c' }); m.add('walls', 0, 0); m.secrets.push({ id: 'secret_ruins', x: 40, z: 6, need: 'ruins_key' });
    m.chests.push({ id: 'r_c1', x: 40.5, z: 3.5, gold: true }, { id: 'r_c2', x: 3.5, z: 4.5, key: 'ruins_key' });
    m.circle(42, 20, 4.5, { h: 0, t: 'c', keep: true }); m.boss = { x: 43.5, z: 21.5 }; m.add('ring', 42, 20, { r: 3.8 });
    m.npcs.push({ id: 'scholar', x: 6.5, z: 15.5, dir: 'down' });
    m.zones.push([8, 6, 34, 30]);
    scatter(m, 'tree', 26, r, null, { tile: ['g'] }); scatter(m, 'rubble', 26, r, null, { s: .8 });
    m.entry = { west: [1, 17.5], east: [46.5, 17.5] };
  },
  magic(m, r) {
    const N = vnoise(23);
    m.each((x, z, c) => { c.h = Math.round(N(x * .15, z * .15) * 2) * .5; });
    m.circle(22, 10, 5, { t: 'w', h: -1 }); m.landmarks.push({ id: 'magic_pond', name: '별빛 연못', x: 22, z: 14 });
    m.path([[0, 20], [12, 18], [22, 20], [32, 16], [47, 18]], 1, 'p', { h: 0 });
    m.circle(41, 18, 5, { h: 0, t: 'g', keep: true }); m.boss = { x: 42.5, z: 18.5 }; m.add('ring', 41, 18, { r: 4 });
    m.npcs.push({ id: 'fairy', x: 12.5, z: 16.5, dir: 'down' });
    m.chests.push({ id: 'm_c1', x: 4.5, z: 4.5 }, { id: 'm_c2', x: 30.5, z: 30.5 });
    m.zones.push([8, 4, 36, 30]);
    scatter(m, 'tree', 60, r, null, { tile: ['g'] }); scatter(m, 'mushroom', 40, r, null, { block: false, extra: { glow: true } }); scatter(m, 'crystal', 14, r, null, { s: .8 });
    m.entry = { west: [1, 20.5], east: [46.5, 18.5] };
  },
  dragon(m, r) {
    const N = vnoise(31);
    m.each((x, z, c) => { c.h = Math.round(N(x * .2, z * .2) * 2) * .5; if (z < 5 || z > m.D - 6) c.h = 4 + Math.round(N(x * .4, z * .4) * 4) * .5; });
    m.path([[0, 18], [16, 17], [28, 20], [47, 18]], 1, 'p', { h: 0 });
    for (const [x0, x1] of [[10, 12], [30, 33]]) { let zs = 0, zn = 0; m.fill(x0, 5, x1, m.D - 6, (x, z, c) => { if (c.path) { zs += z; zn++; return { t: 'b', deck: true, under: -1.2, h: 0 }; } return { t: 'w', h: -1.2 }; }); m.add('bridge', x0 - .4, zs / zn + .5, { x2: x1 + 1.4, w: 3, y: 0 }); }
    m.add('bones', 22, 10); m.block(19, 8, 25, 11); m.landmarks.push({ id: 'dragon_bones', name: '고룡의 유해', x: 22, z: 13 });
    m.circle(42, 18, 5, { h: 0, t: 'p', keep: true }); m.boss = { x: 43.5, z: 18.5 }; m.add('ring', 42, 18, { r: 4 });
    m.npcs.push({ id: 'dragonknight', x: 6.5, z: 16.5, dir: 'down' });
    m.chests.push({ id: 'd_c1', x: 20.5, z: 27.5 }, { id: 'd_c2', x: 36.5, z: 7.5 });
    m.zones.push([13, 6, 29, 28], [34, 6, 38, 28]);
    scatter(m, 'tree', 18, r, null, {}); scatter(m, 'rock', 30, r, null, { s: 1.3 }); scatter(m, 'crystal', 8, r, null, { extra: { color: '#ff6a2a' } });
    m.entry = { west: [1, 18.5], east: [46.5, 18.5] };
  },
  abyss(m, r) {
    m.each((x, z, c) => { c.t = 'void'; c.h = -30; });
    const isl = [[5, 18, 4.5], [16, 14, 4], [26, 20, 4.5], [36, 15, 3.5], [43, 18, 4.5], [20, 26, 3], [30, 7, 3]];
    isl.forEach(([x, z, rr], i) => m.circle(x, z, rr, { t: 'g', h: [0, .5, 0, 1, 0, .5, 1][i] }));
    /* Causeways between islands. Islands sit at 0, .5 or 1 and one step may rise at most .55, so every causeway runs at .5:
       it used to lie at 0, which left a 1.0 wall in front of the gate island and cut the boss off. Side paths are 3 wide, because
       a 1-wide diagonal only touches corner to corner and the hero's body cannot pass it. */
    m.path([[16, 14], [20, 26]], 1, 'c', { force: true }); m.path([[26, 20], [30, 7]], 1, 'c', { force: true });
    m.path([[0, 18], [5, 18], [16, 14], [26, 20], [36, 15], [43, 18], [47, 18]], 1, 'p', { force: true });
    m.each((x, z, c) => { if (c.path && c.h < -1) c.h = x < 5 || x > 43 ? 0 : .5; });
    m.circle(43, 18, 4.5, { keep: true }); /* no crystals inside the boss arena */
    m.boss = { x: 44.5, z: 18.5 }; m.add('ring', 43, 18, { r: 3.6 });
    m.npcs.push({ id: 'wanderer', x: 4.5, z: 16.5, dir: 'down' });
    m.chests.push({ id: 'a_c1', x: 20.5, z: 27.5 }, { id: 'a_c2', x: 30.5, z: 6.5 });
    m.landmarks.push({ id: 'abyss_gate', name: '심연의 문', x: 36, z: 15 });
    m.zones.push([12, 10, 38, 24]);
    scatter(m, 'crystal', 24, r, null, { tile: ['g'], s: 1.1 }); scatter(m, 'spike', 14, r, null, { tile: ['g'] });
    m.add('floaters', 0, 0);
    m.entry = { west: [1, 18.5], east: [46.5, 18.5] }; /* beyond it: the arena. (formerly the last region) nothing else lies east of it */
  },
};

// ---------- geometry helpers ----------
class Batch { constructor() { this.g = {}; } add(key, geo, mat4) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (mat4) g.applyMatrix4(mat4); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a); if (!g.attributes.color) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); } if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); (this.g[key] = this.g[key] || []).push(g); } }
const M4 = (x, y, z, ry = 0, s = 1, sy) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, sy ?? s, s));
function tint(geo, color, jitter = 0, r) { const c = new THREE.Color(color); const n = geo.attributes.position.count; const a = new Float32Array(n * 3); const pos = geo.attributes.position; for (let i = 0; i < n; i++) { const j = jitter ? 1 - jitter + (r ? r() : Math.random()) * jitter * 2 : 1; const y = pos.getY(i); a[i * 3] = c.r * j; a[i * 3 + 1] = c.g * j; a[i * 3 + 2] = c.b * j; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
function boxUV(w, h, d, S = 1.5) { const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); const fw = nx > .5 ? d : w, fh = ny > .5 ? d : h; uv.setXY(i, uv.getX(i) * fw / S, uv.getY(i) * fh / S); } return g; }
// a house wall that is darker up under the eaves and where it meets the corner posts
function wallShade(w, h, d) { const g = new THREE.BoxGeometry(w, h, d, 10, 8, 10), b = boxUV(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = new Float32Array(p.count * 3); b.dispose();
  for (let i = 0; i < p.count; i++) { const sx = Math.abs(n.getX(i)) > .5, sy = Math.abs(n.getY(i)) > .5; uv.setXY(i, uv.getX(i) * (sx ? d : w) / 1.5, uv.getY(i) * (sy ? d : h) / 1.5); const e = sx ? d / 2 - Math.abs(p.getZ(i)) : w / 2 - Math.abs(p.getX(i)), k = (1 - .42 * Math.exp(-(h / 2 - p.getY(i)) * 3.2)) * (1 - .16 * Math.exp(-e * 3.5)); c.set([k, k * (1 - (1 - k) * .04), k * (1 + (1 - k) * .12)], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function gable(w, d, h) { // roof prism along x, ridge height h
  const hw = w / 2 + .35, hd = d / 2 + .45; const v = [[-hw, 0, -hd], [hw, 0, -hd], [hw, h, 0], [-hw, h, 0], [-hw, 0, hd], [hw, 0, hd]];
  const pos = [], uv = []; const quad = (a, b, c, d2, U, V) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d2); uv.push(0, 0, U, 0, U, V, 0, 0, U, V, 0, V); };
  const sl = Math.hypot(hd, h); quad(v[0], v[3], v[2], v[1], 0, 0); quad(v[4], v[5], v[2], v[3], 0, 0);
  const g = new THREE.BufferGeometry(); const p2 = [], u2 = [];
  const push = (a, b, c, ua, ub, uc) => { p2.push(...a, ...b, ...c); u2.push(...ua, ...ub, ...uc); };
  const W = hw * 2 / 1.2, L = sl / 1.2;
  push(v[1], v[0], v[3], [W, 0], [0, 0], [0, L]); push(v[1], v[3], v[2], [W, 0], [0, L], [W, L]);
  push(v[4], v[5], v[2], [0, 0], [W, 0], [W, L]); push(v[4], v[2], v[3], [0, 0], [W, L], [0, L]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); g.computeVertexNormals(); return g;
}
function gableEnds(w, d, h) { const hw = w / 2, hd = d / 2; const p = [-hw, 0, -hd, -hw, 0, hd, -hw, h, 0, hw, 0, hd, hw, 0, -hd, hw, h, 0]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, d / 1.5, 0, d / 3, h / 1.5, 0, 0, d / 1.5, 0, d / 3, h / 1.5], 2)); g.computeVertexNormals(); return g; }
// top-lit canopy: darker underside, brighter crown (keeps the vertex tint, only scales it by local height)
function shadeY(geo, lo, hi) { const p = geo.attributes.position, c = geo.attributes.color; if (!c) return geo; geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, y1 = geo.boundingBox.max.y, dy = Math.max(.001, y1 - y0); for (let i = 0; i < p.count; i++) { const k = lo + (hi - lo) * Math.pow((p.getY(i) - y0) / dy, .8); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } c.needsUpdate = true; return geo; }
// soft canopy lighting: blend the faceted normals toward a round blob's normals so leaves read as volume, not facets
function softN(geo, k) { const p = geo.attributes.position, n = geo.attributes.normal; geo.computeBoundingBox(); const c = new THREE.Vector3(); geo.boundingBox.getCenter(c); const v = new THREE.Vector3(), f = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z).normalize(); f.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(v, k).normalize(); n.setXYZ(i, f.x, f.y, f.z); } n.needsUpdate = true; return geo; }
// corners shared by several faces move together (they used to split, which left black cracks); the rolls are still all spent
function noisy(geo, amt, r) { const p = geo.attributes.position, at = new Map(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 999) + '_' + Math.round(y * 999) + '_' + Math.round(z * 999), q = [1 + (r() - .5) * amt, 1 + (r() - .5) * amt, 1 + (r() - .5) * amt]; if (!at.has(k)) at.set(k, q); const f = at.get(k); p.setXYZ(i, x * f[0], y * f[1], z * f[2]); } geo.computeVertexNormals(); return geo; }

// ---------- build ----------
// Side-view battle stage for a region: a clear flat band along z≈20.5, scenery behind and in front.
// Stage regions added with the bestiary. Same building blocks as the regions above.
Object.assign(LAYOUT, {
  hollow(m, r) { // an empty village around a square with a stage; some windows are still lit
    const N = vnoise(41); m.each((x, z, c) => { c.h = z < 5 ? 1.5 : z > 30 ? .5 : N(x * .14, z * .14) > .86 && z > 23 ? .5 : 0; });
    m.path([[0, 18], [10, 18], [24, 18], [38, 17]], 1, 'p', { h: 0 }); m.circle(25, 18, 5.5, { t: 'c', h: 0, keep: true }); m.path([[25, 22], [25, 28]], 1, 'p', { h: 0 }); m.path([[12, 18], [12, 26]], 1, 'p', { h: 0 });
    for (const [x, z, w, d, st, rf, dr] of [[8, 11, 6, 5, 'timber', '#5a4a44', 's'], [16, 10, 5, 4, 'plain', '#4a4238', 's'], [32, 10, 6, 5, 'timber', '#6a4438', 's'], [40, 11, 5, 4, 'plain', '#4a4238', 's'], [18, 28, 5, 4, 'timber', '#5a4a44', 'n'], [33, 27, 6, 4, 'plain', '#5a3e34', 'n']]) { m.add('house', x, z, { w, d, style: st, roof: rf, door: dr }); m.block(Math.floor(x - w / 2), Math.floor(z - d / 2), Math.ceil(x + w / 2) - 1, Math.ceil(z + d / 2) - 1); }
    m.fill(22, 10, 27, 12, { t: 'b', h: .5, board: true, keep: true }); m.fill(22, 8, 27, 9, { t: 'b', h: 1, board: true, blk: true }); for (const x of [21.5, 28.5]) { m.add('lamp', x, 13.5, { light: true }); m.block(Math.floor(x), 13, Math.floor(x), 13); }
    m.add('well', 25.5, 18.5); m.block(25, 18, 25, 18); m.add('fence', 4, 23.5, { x2: 10, z2: 23.5 }); m.block(4, 23, 10, 23); m.add('crops', 4, 25, { w: 6, d: 5 }); m.add('windmill', 43, 25); m.block(42, 24, 44, 26);
    m.landmarks.push({ id: 'hollow_stage', name: '버려진 무대', x: 25, z: 12 }); m.chests.push({ id: 'h_c1', x: 44.5, z: 17.5 }, { id: 'h_c2', x: 7.5, z: 28.5 }); m.zones.push([5, 14, 20, 22], [29, 13, 44, 24], [11, 22, 30, 29]);
    scatter(m, 'tree', 20, r, null, {}); scatter(m, 'crate', 8, r, [4, 14, 44, 22], {}); scatter(m, 'barrel', 8, r, [4, 14, 44, 22], {}); scatter(m, 'wheel', 7, r, null, { block: false }); scatter(m, 'rock', 10, r, null, {}); m.entry = { west: [1, 18.5], east: null };
  },
  plains(m, r) { // rolling gold grass, a half-buried statue court and old bones
    const N = vnoise(57); m.each((x, z, c) => { c.h = Math.max(0, Math.round((N(x * .1, z * .12) * 2.4 - 1.1) * 2) / 2); if (z < 3 || z > 31) c.h = 2; });
    m.path([[0, 18], [12, 17], [24, 20], [35, 15], [42, 15]], 1, 'p', { h: 0 }); m.each((x, z, c) => { if (c.h > .5 && z >= 3 && z <= 31) { let n = 9; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = m.at(x + a, z + b); if (q) n = Math.min(n, q.h); } c.h = Math.min(c.h, n + .5); } });
    m.circle(38, 15, 5, { t: 'c', h: 0, keep: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .5, x = Math.floor(38 + Math.cos(a) * 5), z = Math.floor(15 + Math.sin(a) * 4.4); m.add('pillar', x + .5, z + .5, { broken: i % 2 }); m.block(x, z, x, z); }
    m.add('bones', 18, 27); m.fill(14, 26, 23, 28, { h: 0 }); m.block(14, 26, 23, 27); m.add('statue', 26.5, 8.5); m.block(26, 8, 26, 8); m.landmarks.push({ id: 'plains_dial', name: '멈춘 해시계', x: 38, z: 15 }); m.chests.push({ id: 'p_c1', x: 6.5, z: 6.5 }, { id: 'p_c2', x: 44.5, z: 27.5 });
    m.zones.push([5, 6, 20, 24], [22, 10, 33, 28], [32, 20, 45, 29]); scatter(m, 'tree', 18, r, null, { s: 1.15 }); scatter(m, 'rock', 16, r, null, { s: 1 }); scatter(m, 'bush', 22, r, null, {}); m.entry = { west: [1, 18.5], east: null };
  },
  arena(m, r) { // a coliseum floating above the clouds: a bridge, an outer ring, the inner court
    m.each((x, z, c) => { c.t = 'void'; c.h = -30; }); m.circle(27, 17, 14.5, { t: 'g', h: 0 }); m.circle(27, 17, 8.5, { t: 'p', h: 0 }); m.circle(27, 17, 4.5, { t: 'c', h: 0, keep: true }); m.path([[0, 18], [14, 18]], 1, 'p', { h: 0, force: true }); m.circle(5, 18, 3.5, { t: 'g', h: 0 }); m.path([[32, 17], [44, 17]], 1, 'p', { h: 0, force: true }); m.circle(44, 17, 3, { t: 'c', h: 0 });
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; if (Math.abs(Math.sin(a)) < .2) continue; const x = Math.floor(27 + Math.cos(a) * 12.8), z = Math.floor(17 + Math.sin(a) * 12.8); if (!m.at(x, z) || m.at(x, z).t === 'void') continue; m.add(i % 4 === 2 ? 'statue' : 'pillar', x + .5, z + .5, { broken: i % 5 === 0 }); m.block(x, z, x, z); }
    m.add('floaters', 0, 0); m.add('ring', 27, 17, { r: 4.4 }); m.add('ring', 27, 17, { r: 8.4 }); m.landmarks.push({ id: 'arena_court', name: '도전자의 뜰', x: 27, z: 17 }); m.chests.push({ id: 'l_c1', x: 45.5, z: 16.5, gold: true }, { id: 'l_c2', x: 27.5, z: 6.5 }); m.zones.push([16, 8, 25, 26], [28, 8, 38, 26]); scatter(m, 'rubble', 12, r, [14, 4, 40, 30], { s: .8 }); m.entry = { west: [1, 18.5], east: null };
  },
});
// Finds a level, reachable 3×3 clearing for a gate or an altar, far from everything that is already there. Deterministic: same map, same place.
function clearing(m, far, seedZ) {
  const s = m.entry.west || m.entry.east || m.start; const Q = [[Math.floor(s[0]), Math.floor(s[1])]], seen = new Set([Q[0].join()]); const ok = c => c && !c.blk && !c.wall && c.t !== 'void' && (c.t !== 'w' || c.deck);
  while (Q.length) { const [x, z] = Q.shift(); const c = m.at(x, z); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = m.at(x + a, z + b), k = (x + a) + ',' + (z + b); if (ok(q) && Math.abs(q.h - c.h) <= .55 && !seen.has(k)) { seen.add(k); Q.push([x + a, z + b]); } } }
  const pts = [...far, m.boss, ...m.npcs, ...m.chests, ...m.landmarks, m.entry.west && { x: m.entry.west[0], z: m.entry.west[1] }, m.entry.east && { x: m.entry.east[0], z: m.entry.east[1] }].filter(Boolean); let best = null, bs = -1;
  for (const k of seen) { const [x, z] = k.split(',').map(Number); if (x < 3 || z < 3 || x > m.W - 4 || z > m.D - 4) continue; const h = m.at(x, z).h; let flat = true; for (let a = -1; a <= 1 && flat; a++) for (let b = -1; b <= 1; b++) { const q = m.at(x + a, z + b); if (!seen.has((x + a) + ',' + (z + b)) || q.h !== h || q.stair || q.deck || q.crop) { flat = false; break; } } if (!flat) continue;
    const d = Math.min(9, ...pts.map(p => Math.hypot(p.x - x - .5, p.z - z - .5))), v = d - (m.at(x, z).path ? 2.5 : 0) - Math.abs(z - (seedZ ?? 12)) * .05; if (v > bs) { bs = v; best = { x: x + .5, z: z + .5 }; } }
  if (best) { m.at(best.x, best.z).blk = true; /* no tree may stand between the camera (south) and the stone */ m.props = m.props.filter(p => { const hide = ['tree', 'crystal', 'pine', 'cactus'].includes(p.type) && Math.abs(p.x - best.x) < 3 && p.z - best.z > -2.4 && p.z - best.z < 5.5; if (hide && !p.big) { const c = m.at(p.x, p.z); if (c) c.blk = false; } return !hide || p.big; }); }
  return best;
}
function arenaLayout(id, r) {
  const m = new MapB(110, 36); const N = vnoise(id.length * 5 + 1);
  m.each((x, z, c) => { c.h = 0; c.t = 'g'; if (z < 13) c.h = Math.max(0, Math.round((N(x * .12, z * .2) * 2.2 + (13 - z) * .18) * 2) * .5); });
  m.fill(0, 15, 109, 26, { keep: true }); m.fill(0, 18, 109, 23, { t: 'p', keep: true });
  const back = [1, 1, 108, 12], front = [1, 28, 108, 35];
  const T = THEMES[id];
  if (id === 'hollow') { for (let i = 0; i < 7; i++) { const x = 7 + i * 14 + r() * 3; m.add('house', x, 8, { w: 6, d: 4, style: i % 2 ? 'timber' : 'plain', roof: ['#5a4a44', '#4a4238', '#6a4438'][i % 3], door: 's', two: i % 3 === 0 }); m.block(Math.floor(x - 3), 6, Math.ceil(x + 3), 10); } m.add('fence', 2, 14, { x2: 108, z2: 14 }); for (let i = 0; i < 4; i++) m.add('lamp', 10 + i * 17, 14.5, { light: i < 2 }); scatter(m, 'wheel', 8, r, back, { block: false }); }
  if (id === 'plains') { m.add('bones', 44, 6); for (let i = 0; i < 5; i++) m.add('pillar', 9 + i * 9, 11.5, { broken: i % 2 }); m.add('statue', 22.5, 8.5); }
  if (id === 'arena') { m.each((x, z, c) => { if (z < 13 || z > 28) { c.t = 'void'; c.h = -30; } }); for (let x = 3; x < 108; x += 5) m.add(x % 4 === 0 ? 'statue' : 'pillar', x + .5, 14.5, { broken: r() < .15 }); m.add('floaters', 0, 0); }
  if (id === 'village') { for (let i = 0; i < 6; i++) { const x = 8 + i * 13 + r() * 3; m.add('house', x, 8, { w: 5, d: 4, style: i % 3 ? 'timber' : 'stone', roof: ['#3a6a7a', '#9a4a3a', '#6a3a6a'][i % 3], door: 's' }); m.block(Math.floor(x - 2.5), 6, Math.ceil(x + 2.5), 10); } m.add('fence', 2, 14, { x2: 108, z2: 14 }); for (let i = 0; i < 4; i++) m.add('lamp', 12 + i * 18, 14.5, { light: i < 3 }); }
  if (id === 'forest') { m.add('shafts', 0, 0); scatter(m, 'bush', 20, r, back, {}); }
  if (id === 'bridge') { m.fill(0, 5, 109, 11, { t: 'w', h: -2.5 }); m.fill(0, 0, 109, 4, { h: 4 }); m.fill(0, 29, 109, 35, { h: -1 }); }
  if (id === 'western') { for (let i = 0; i < 6; i++) { const x = 8 + i * 12; m.add('house', x, 9, { w: 6, d: 5, style: 'western', roof: '#6a4a32', door: 's', two: true, sign: i % 2 }); m.block(x - 3, 6, x + 3, 12); } m.add('windmill', 74, 4); m.add('tower', 6.5, 4.5); for (let i = 0; i < 10; i++) m.add(r() < .5 ? 'barrel' : 'crate', 4 + r() * 76, 14.3); }
  if (id === 'cliff') { m.each((x, z, c) => { if (z < 13) c.h = 6 + Math.floor(r() * 4) * .5; if (z > 27) { c.t = 'void'; c.h = -30; } }); }
  if (id === 'snow') { m.fill(0, 4, 109, 9, { t: 'i' }); scatter(m, 'snowmound', 20, r, back, { block: false }); }
  if (id === 'ruins') { for (let x = 4; x < 108; x += 6) { m.add('pillar', x + .5, 12.5, { broken: r() < .4 });  } m.add('statue', 40.5, 6.5); scatter(m, 'rubble', 30, r, back, { s: .8 }); }
  if (id === 'magic') { m.fill(20, 4, 60, 9, { t: 'w', h: -1 }); scatter(m, 'mushroom', 50, r, [1, 1, 108, 35], { block: false, extra: { glow: true } }); scatter(m, 'crystal', 16, r, back, {}); }
  if (id === 'dragon') { m.fill(0, 5, 109, 9, { t: 'w', h: -1 }); m.add('bones', 50, 3); scatter(m, 'crystal', 10, r, back, { extra: { color: '#ff6a2a' } }); }
  if (id === 'abyss') { m.each((x, z, c) => { if (z < 14 || z > 27) { c.t = 'void'; c.h = -30; } }); m.add('floaters', 0, 0); scatter(m, 'crystal', 18, r, [1, 14, 108, 15], {}); scatter(m, 'crystal', 18, r, [1, 26, 108, 27], {}); }
  if (!['abyss', 'arena'].includes(id)) { scatter(m, 'tree', id === 'western' || id === 'plains' ? 12 : id === 'cliff' ? 16 : id === 'hollow' ? 26 : 60, r, back, {}); scatter(m, 'flowers', id === 'cliff' ? 0 : 14, r, front, { block: false }); scatter(m, 'rock', 14, r, back, { s: 1 }); if (['village', 'forest', 'bridge', 'magic'].includes(id)) scatter(m, 'flowers', 30, r, [1, 13, 108, 35], { block: false }); }
  return m;
}
export const ARENA_ORIGIN = { x: 16, z: 20.5 };

export function buildRegion(id, save, arena = false) {
  const T = THEMES[id]; const r = seeded(id.length * 131 + id.charCodeAt(0) * 7 + (arena ? 99 : 0));
  let m; if (arena) m = arenaLayout(id, r); else { m = new MapB(48, 34); LAYOUT[id](m, r); }
  if (!arena) { const GATES = { village: 'hollow', western: 'plains' }; if (GATES[id]) { const p = clearing(m, [], 27); if (p) m.portal = { ...p, to: GATES[id] }; } if (['forest', 'hollow', 'cliff', 'snow', 'ruins', 'plains', 'magic', 'dragon', 'abyss', 'arena'].includes(id)) m.altar = clearing(m, m.portal ? [m.portal] : []); }
  if (id === 'ruins' && save.flags.secret_ruins) { m.fill(39, 6, 41, 6, { blk: false, wall: false, t: 'c' }); }
  if (!arena) placeRelics(id, m); // murals and old stones, on the finished map
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(T.fog[0], T.fog[1]); scene.background = new THREE.Color(T.fog[0]);
  const sky = makeSky(...T.sky, T.sun, T.sunCol); scene.add(sky);
  const hemi = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]); scene.add(hemi);
  const sun = new THREE.DirectionalLight(T.sunCol, T.sunI); sun.position.set(...T.sun).multiplyScalar(30); sun.castShadow = true;
  sun.shadow.mapSize.set(GFX.shadow, GFX.shadow); const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 110; sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
  sun.userData.still = { n: 0, map: null }; scene.add(sun); scene.add(sun.target);
  const mats = {};
  // surfaces with a drawn structure answer the light by material (matt wood and stone, glazed tiles, dull iron); plants and plain shapes stay soft
  const lam = (key, o) => { if (mats[key]) return mats[key]; const kind = key === 'metal' ? 'metal' : o.map && o.map.userData.kind, S = SURF[kind], base = { vertexColors: true, side: THREE.DoubleSide, ...o };
    if (GFX.pbr && (S || o.normalMap)) { mats[key] = new THREE.MeshStandardMaterial({ normalMap: S && o.map ? reliefOf(o.map) : null, roughness: S ? S[1] : 1, metalness: kind === 'metal' ? .35 : 0, ...base }); mats[key].userData.spec = { metal: 1, ice: 1, leaf: .08, bark: .15, roof: .35 }[kind] || .3; return mats[key]; } /* dry surfaces give back little: the drawn colour stays the drawn colour */ delete base.normalMap; return mats[key] = new THREE.MeshLambertMaterial(base); };
  // terrain
  const tb = {}; const S = 1.5;
  const push = (key, verts, nrm, uvs, cols) => { const b = tb[key] || (tb[key] = { p: [], n: [], u: [], c: [] }); b.p.push(...verts); for (let i = 0; i < 6; i++) b.n.push(...nrm); b.u.push(...uvs); b.c.push(...cols); };
  // HD-2D diorama skirt: the playable map is framed by rising hills (and trees, below) instead of ending in fog or open water.
  // Purely visual: m.at() is unchanged, so walking, collision and the minimap are unaffected. Exits keep a flat road leading out.
  const SK = arena || id === 'cliff' || id === 'abyss' || id === 'arena' ? 0 : 12; const NS = vnoise(id.length * 17 + 3); const outer = new Map();
  const outH = (x, z) => { const k = x + ',' + z; if (outer.has(k)) return outer.get(k); let v = null;
    const dist = Math.max(-x, x - (m.W - 1), -z, z - (m.D - 1));
    if (SK && dist >= 1 && dist <= SK) { const c = m.at(Math.max(0, Math.min(m.W - 1, x)), Math.max(0, Math.min(m.D - 1, z)));
      if (c && c.t !== 'void') { const base = c.deck ? c.under : c.t === 'w' ? Math.max(c.h, Math.ceil((T.wl + .3) * 2) / 2) : c.h;
        const road = (x < 0 && m.entry.west && Math.abs(z + .5 - m.entry.west[1]) < 1.6) || (x >= m.W && m.entry.east && Math.abs(z + .5 - m.entry.east[1]) < 1.6);
        const south = z >= m.D; const rise = road ? 0 : Math.max(0, Math.round(((dist <= 3 ? dist * .15 : .45 + (dist - 3) * (south ? .3 : .75)) + NS(x * .2, z * .2) * (dist <= 3 ? .6 : 2.2) - .3) * 2) / 2);
        v = { h: base + rise, t: road ? 'p' : 'g', dist, road }; } }
    outer.set(k, v); return v; };
  const hAt = (x, z) => { const c = m.at(x, z); if (!c) { const o = outH(x, z); return o ? o.h : -8; } return c.t === 'void' ? -40 : c.deck ? c.under : c.h; };
  const U = x => (x + SK) / (m.W + SK * 2), V = z => 1 - (z + SK) / (m.D + SK * 2), hang = ['grass', 'snow'].includes(T.tops.g[0]);
  const drawCell = (x, z, h, t, c) => {
    const key = 'ground';
    const ao = (dx, dz) => { let k = 1; for (const [ax, az] of [[dx, 0], [0, dz], [dx, dz]]) if (hAt(x + ax, z + az) > h + .1) k -= .14; return k; };
    r(); const cv = k => [k, k, k]; // (the per-cell brightness jitter used to draw the square grid; the roll stays so that every prop keeps its place)
    const a = ao(-1, -1), b = ao(1, -1), cc = ao(1, 1), d = ao(-1, 1);
    push(key, [x, h, z, x, h, z + 1, x + 1, h, z + 1, x, h, z, x + 1, h, z + 1, x + 1, h, z], [0, 1, 0], [U(x), V(z), U(x), V(z + 1), U(x + 1), V(z + 1), U(x), V(z), U(x + 1), V(z + 1), U(x + 1), V(z)], [...cv(a), ...cv(d), ...cv(cc), ...cv(a), ...cv(cc), ...cv(b)]);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nh = hAt(x + dx, z + dz); if (nh >= h - .01) continue; const lo = Math.max(nh, -14);
      let x0, z0, x1, z1; if (dx === 1) { x0 = x + 1; z0 = z + 1; x1 = x + 1; z1 = z; } else if (dx === -1) { x0 = x; z0 = z; x1 = x; z1 = z + 1; } else if (dz === 1) { x0 = x; z0 = z + 1; x1 = x + 1; z1 = z + 1; } else { x0 = x + 1; z0 = z; x1 = x; z1 = z; }
      const u0 = (dx ? z0 : x0) / S, u1 = (dx ? z1 : x1) / S; const sk = c.stair ? 'side_stair' : c.bridge || c.board ? 'side_wood' : 'side';
      const dk = .62, lk = .95;
      if (hang && t === 'g' && h - lo > .4 && dz !== -1) { const o = .03, f0 = (dx ? z0 : x0) * PPU / 128, f1 = (dx ? z1 : x1) * PPU / 128, hb = h - .5, X0 = x0 + dx * o, X1 = x1 + dx * o, Z0 = z0 + dz * o, Z1 = z1 + dz * o; const fl = (Z1 - Z0) * dx * -1 + (X1 - X0) * dz < 0; const [A, Z, C, D, fa, fb] = fl ? [X1, Z1, X0, Z0, f1, f0] : [X0, Z0, X1, Z1, f0, f1]; push('fringe', [A, hb, Z, C, hb, D, C, h, D, A, hb, Z, C, h, D, A, h, Z], [0, 1, 0], [fa, 0, fb, 0, fb, 1, fa, 0, fb, 1, fa, 1], new Array(18).fill(1)); }
      push(sk, [x0, lo, z0, x1, lo, z1, x1, h, z1, x0, lo, z0, x1, h, z1, x0, h, z0], [dx, 0, dz], [u0, lo / S, u1, lo / S, u1, h / S, u0, lo / S, u1, h / S, u0, h / S], [dk, dk, dk, dk, dk, dk, lk, lk, lk, dk, dk, dk, lk, lk, lk, lk, lk, lk]);
    }
  };
  m.each((x, z, c) => { if (c.t === 'void' || c.deck) return; drawCell(x, z, c.h, c.t, c); });
  if (SK) { const r2 = seeded(id.length * 977 + 5); const kind = T.trees; const dens = { village: .13, forest: .3, bridge: .18, western: .045, snow: .22, ruins: .12, magic: .22, dragon: .05, hollow: .12, plains: .035 }[id] ?? .12;
    for (let x = -SK; x < m.W + SK; x++) for (let z = -SK; z < m.D + SK; z++) { if (m.at(x, z)) continue; const o = outH(x, z); if (!o) continue; drawCell(x, z, o.h, o.t, {});
      if (o.road || o.dist < 4) continue; const q = r2() / (z >= m.D ? .3 : 1); /* camera side stays sparse so it never hides the hero */
      if (q < dens) m.props.push({ type: 'tree', x: x + .5, z: z + .5, y: o.h, s: .85 + r2() * .55, big: kind === 'oak' && r2() < .1, outer: true });
      else if (q < dens + .025) m.props.push({ type: 'rock', x: x + .5, z: z + .5, y: o.h, s: .8 + r2() * .9, r: r2() * 6, outer: true }); } }
  const tmat = k => {
    if (k === 'ground') { const G = bakeGround(m, T, SK, outH, id.length * 31 + id.charCodeAt(0) + (arena ? 500 : 0), GFX.pbr); return lam(k, { map: G.tex, normalMap: G.nrm }); }
    if (k === 'fringe') return lam(k, { side: THREE.FrontSide, map: fringeTex(T.tops.g[0], T.tops.g[1]), alphaTest: .5 });
    if (k === 'side_stair') return lam(k, { map: tex('brick', '#9a9282', '#5a7a3a') });
    if (k === 'side_wood') return lam(k, { map: tex('plank', '#6a4a30') });
    return lam(k, { map: tex(...T.side) });
  };
  const terrain = new THREE.Group();
  for (const k in tb) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tb[k].p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tb[k].n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tb[k].u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(tb[k].c, 3)); const mesh = new THREE.Mesh(g, tmat(k)); mesh.receiveShadow = true; mesh.castShadow = k.startsWith('side'); terrain.add(mesh); }
  scene.add(terrain);
  // water
  const anim = [], unlit = []; let water = null; makeAir(scene, id, T); anim.push((dt, t) => { const a = scene.userData.air; if (a) a.t = t; });
  if (T.wl > -20) {
    if (T.lava) { const wn = waterNormal(); wn.repeat.set(8, 6); const wm = new THREE.MeshStandardMaterial({ color: '#ff5a1a', emissive: '#ff4a10', emissiveIntensity: 1.6, roughness: .6, normalMap: wn });
      water = new THREE.Mesh(new THREE.PlaneGeometry(m.W + 40, m.D + 40), wm); water.rotation.x = -Math.PI / 2; water.position.set(m.W / 2, T.wl, m.D / 2); water.receiveShadow = true; scene.add(water); anim.push((dt, t) => { wn.offset.set(t * .02, t * .013); }); }
    else { water = makeWater(scene, T, m, SK, hAt, sky, sun); const u = scene.userData.water.U; anim.push((dt, t) => { u.uT.value = t; }); shoreMist(scene, m, T, seeded(id.length * 53 + 7), anim, unlit); }
  }
  if (id === 'cliff' || id === 'abyss' || id === 'arena') { // cloud sea / void floor
    const cm = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: id === 'cliff' ? '#e8eef6' : id === 'arena' ? '#e8d0b8' : '#120818', fog: true })); cm.rotation.x = -Math.PI / 2; cm.position.set(24, -18, 17); scene.add(cm); unlit.push(cm.material);
    const pcl = new THREE.Group(); const gm = new THREE.SpriteMaterial({ map: glowTex(id !== 'abyss' ? 'rgba(255,255,255,0.9)' : 'rgba(120,60,180,0.5)', 128), transparent: true, depthWrite: false, fog: true }); unlit.push(gm);
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(gm); s.position.set(r() * 90 - 20, -10 - r() * 6, 24 + r() * 40); s.scale.set(16 + r() * 20, 6 + r() * 6, 1); pcl.add(s); } scene.add(pcl);
    anim.push((dt) => { pcl.children.forEach((s, i) => { s.position.x += dt * (.4 + (i % 5) * .1); if (s.position.x > 80) s.position.x = -30; }); });
  }
  // props
  const B = new Batch(); const dyn = new THREE.Group(); scene.add(dyn); const lights = [], life = { smoke: [], halos: [], r: seeded(id.length * 311 + 17) }; lifeMats(mats);
  const leafCol = new THREE.Color(T.leaf), q = seeded(id.length * 53 + 29); // q: rolls for drawn detail only, so layouts never move
  const flora = (kind, x, y, z, s = .8, yaw = (q() - .5) * .6) => { const g = new THREE.PlaneGeometry(s, s); g.translate(0, s / 2 - .02, 0); const u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < 4; i++) { u.setX(i, (kind + u.getX(i)) / 10); n.setXYZ(i, 0, 1, 0); } B.add('flora', g, M4(x, y, z, yaw)); };
  const crown = (g, rr, key, x, y, z, yaw, n) => { // leaf pixels keep the characters' size, and clumps break the round outline
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(4, Math.round(rr * 4)), u.getY(i) * rr * 2);
    B.add(key, g, M4(x, y, z, yaw)); const cc = g.attributes.color, pc = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = (i + q() * .7) / n * Math.PI * 1.5 - Math.PI * .25, w = 1.05 + q() * .25, c = new THREE.PlaneGeometry(w, w), k = q() * 4 | 0, uu = c.attributes.uv, up = Math.sin(a), nn = c.attributes.normal; for (let j = 0; j < 4; j++) { uu.setX(j, (k + uu.getX(j)) / 4); nn.setXYZ(j, Math.cos(a) * .6, .55 + up * .4, .55); } pc.setRGB(cc.getX(i), cc.getY(i), cc.getZ(i)); const hi = .78 + .3 * Math.max(0, up); tint(c, '#' + leafCol.getHexString()); for (let j = 0; j < 4; j++) c.attributes.color.setXYZ(j, leafCol.r * hi, leafCol.g * hi, leafCol.b * hi); B.add(key === 'leafglow' ? 'clumpglow' : 'clump', c, M4(x + Math.cos(a) * rr * .82, y + up * rr * .8, z + rr * (.25 + q() * .45))); }
  };
  const stoneUV = (g, k) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k * .6); return g; };
  for (const p of m.props) {
    const y0 = p.y ?? (m.at(p.x, p.z)?.h ?? 0);
    switch (p.type) {
      case 'tree': {
        const s = p.s || 1, kind = T.trees, x = p.x + (r() - .5) * .4, z = p.z + (r() - .5) * .4;
        if (kind === 'oak' || kind === 'magic') {
          const th = (p.big ? 3.2 : 1.8) * s; B.add('bark', new THREE.CylinderGeometry(.16 * s, .26 * s, th, 7), M4(x, y0 + th / 2, z, r() * 6));
          const n = p.outer ? 3 : p.big ? 8 : 4 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const rr = (.75 + r() * .5) * s * (p.big ? 1.5 : 1) * (p.outer ? 1.25 : 1); const g = noisy(new THREE.IcosahedronGeometry(rr, 1), .22, r); const c = leafCol.clone().offsetHSL((r() - .5) * (kind === 'magic' ? .2 : .04), 0, (r() - .5) * .08 + (i / n) * .05); tint(g, c, .12, r); shadeY(g, .62, 1.18); softN(g, .55); crown(g, rr, kind === 'magic' ? 'leafglow' : 'leaf', x + (r() - .5) * 1.4 * s, y0 + th + (r() - .2) * 1.1 * s, z + (r() - .5) * 1.2 * s, r() * 6, p.outer ? 3 : 6); }
        } else if (kind === 'pine' || kind === 'snowpine') {
          const th = 1.0 * s; B.add('bark', new THREE.CylinderGeometry(.13 * s, .18 * s, th, 6), M4(x, y0 + th / 2, z));
          for (let i = 0; i < 4; i++) { const g = noisy(new THREE.ConeGeometry((1.15 - i * .24) * s, 1.25 * s, p.outer ? 6 : 8), .1, r); tint(g, leafCol.clone().offsetHSL(0, 0, i * .03), .1, r); shadeY(g, .66, 1.12); stoneUV(g, 4); B.add('leaf', g, M4(x, y0 + th + i * .72 * s, z, r() * 6)); if (kind === 'snowpine') { const sg = new THREE.ConeGeometry((.9 - i * .2) * s, .5 * s, 8); tint(sg, '#f4f8ff', .04, r); B.add('plain', sg, M4(x, y0 + th + i * .72 * s + .42 * s, z, r() * 6)); } }
        } else if (kind === 'cactus') {
          const g = new THREE.CapsuleGeometry(.22 * s, 1.4 * s, 4, 8); tint(g, '#5a8a4a', .1, r); B.add('plain', g, M4(x, y0 + .9 * s, z)); const a = new THREE.CapsuleGeometry(.14 * s, .5 * s, 4, 6); tint(a, '#5a8a4a', .1, r); B.add('plain', a, M4(x + .3 * s, y0 + 1.1 * s, z, 0)); B.add('plain', a.clone(), M4(x - .28 * s, y0 + .8 * s, z));
        } else if (kind === 'dead') {
          B.add('bark', new THREE.CylinderGeometry(.1 * s, .22 * s, 2.4 * s, 6), M4(x, y0 + 1.2 * s, z)); for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(.03 * s, .08 * s, 1.1 * s, 5); const mm = new THREE.Matrix4().compose(new THREE.Vector3(x + (r() - .5) * .6, y0 + (1.4 + i * .35) * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * 1.6, r() * 6, (r() - .5) * 1.6)), new THREE.Vector3(1, 1, 1)); B.add('bark', g, mm); }
        } else if (kind === 'crystal') {
          const g = new THREE.OctahedronGeometry(.6 * s, 0); g.scale(1, 2.6, 1); tint(g, '#8a4aff', .2, r); B.add('crystal', g, M4(x, y0 + 1.4 * s, z, r() * 6));
        }
        break;
      }
      case 'bush': { for (let i = 0; i < 3; i++) { const g = noisy(new THREE.IcosahedronGeometry(.6, 1), .25, r); tint(g, leafCol.clone().offsetHSL(0, 0, -.03), .1, r); shadeY(g, .6, 1.12); softN(g, .55); crown(g, .55, 'leaf', p.x + (r() - .5) * .5, y0 + .35, p.z + (r() - .5) * .5, r() * 6, 4); } break; }
      case 'rock': case 'rubble': { const s = (p.s || 1) * (p.type === 'rubble' ? .6 : 1); const g = noisy(new THREE.DodecahedronGeometry(.55 * s, 0), .35, r); g.scale(1, .7, 1); stoneUV(g, 2.4 * s); const rc = id === 'snow' ? '#a8b4c4' : id === 'dragon' ? '#4a3430' : id === 'abyss' ? '#3a3046' : id === 'western' || id === 'plains' ? '#a87a54' : '#8a8478'; tint(g, rc, .15, r); B.add(p.type === 'rubble' ? 'ruinstone' : 'rock', g, M4(p.x, y0 + .25 * s, p.z, p.r)); break; }
      case 'flowers': { const kinds = id === 'village' ? 4 : 3, a = q() * kinds | 0; /* one patch, one or two colours */ for (let i = 0; i < 5; i++) { const c = r(); flora(FLORA.flower + (c < .7 ? a : (a + 1) % kinds), p.x + (r() - .5) * .9, y0, p.z + (r() - .5) * .9, .7); } break; }
      case 'mushroom': { const s = (p.s || 1) * .6; const st = new THREE.CylinderGeometry(.06 * s, .09 * s, .4 * s, 6); tint(st, '#efe6d8'); B.add('plain', st, M4(p.x, y0 + .2 * s, p.z)); const cap = new THREE.SphereGeometry(.24 * s, 8, 4, 0, 6.3, 0, 1.6); tint(cap, p.glow ? ['#6af0ff', '#ff8ae0', '#b08aff'][Math.floor(r() * 3)] : '#c84a3a', .1, r); B.add(p.glow ? 'glowE' : 'plain', cap, M4(p.x, y0 + .38 * s, p.z)); break; }
      case 'crystal': { const s = p.s || 1; for (let i = 0; i < 3; i++) { const g = new THREE.OctahedronGeometry(.25 * s, 0); g.scale(1, 2.8, 1); tint(g, p.color || (id === 'magic' ? '#7af0ff' : '#a05aff'), .2, r); const mm = new THREE.Matrix4().compose(new THREE.Vector3(p.x + (r() - .5) * .5, y0 + .45 * s, p.z + (r() - .5) * .5), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - .5) * .6, r() * 6, (r() - .5) * .6)), new THREE.Vector3(1, 1, 1)); B.add('glowE', g, mm); } break; }
      case 'spike': { const g = new THREE.ConeGeometry(.3, 2.4, 5); tint(g, '#2a1e34', .2, r); B.add('rock', g, M4(p.x, y0 + 1.2, p.z, r() * 6)); break; }
      case 'snowmound': { const g = new THREE.SphereGeometry(.7, 8, 5, 0, 6.3, 0, 1.4); tint(g, '#f4f8ff', .04, r); B.add('plain', g, M4(p.x, y0 - .2, p.z, 0, 1, .5)); break; }
      case 'wheel': { const g = new THREE.TorusGeometry(.45, .06, 4, 12); tint(g, '#6a4a30'); const mm = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y0 + .08, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + .1, 0, 0)), new THREE.Vector3(1, 1, 1)); B.add('plain', g, mm); break; }
      case 'barrel': { const g = new THREE.CylinderGeometry(.32, .32, .8, 10); g.scale(1, 1, 1); const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const yy = pos.getY(i); const k = 1 + .12 * (1 - (yy / .4) ** 2); pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); } g.computeVertexNormals(); B.add('wall:vplank|#8a6a44', g, M4(p.x, y0 + .4, p.z)); const band = new THREE.TorusGeometry(.35, .025, 4, 12); tint(band, '#3a3a3a'); const mm = new THREE.Matrix4().makeRotationX(Math.PI / 2); for (const yy of [.15, .65]) B.add('plain', band, new THREE.Matrix4().multiplyMatrices(M4(p.x, y0 + yy, p.z), mm)); break; }
      case 'crate': B.add('crate', new THREE.BoxGeometry(.75, .75, .75), M4(p.x, y0 + .375, p.z, r() * .5)); break;
      case 'anvil': { B.add('wood', boxUV(.7, .45, .7), M4(p.x, y0 + .22, p.z)); B.add('metal', boxUV(.32, .25, .3), M4(p.x, y0 + .57, p.z)); B.add('metal', boxUV(.9, .18, .36), M4(p.x, y0 + .78, p.z)); const h = new THREE.ConeGeometry(.12, .4, 4); h.rotateZ(Math.PI / 2); B.add('metal', h, M4(p.x + .62, y0 + .8, p.z)); B.add('wood', boxUV(.06, .06, .5), M4(p.x - .1, y0 + .92, p.z + .1, .6)); B.add('metal', boxUV(.16, .12, .12), M4(p.x - .1, y0 + .92, p.z + .32, .6)); break; }
      case 'rack': { for (const dx of [-.5, .5]) B.add('wood', boxUV(.1, 1.3, .1), M4(p.x + dx, y0 + .65, p.z)); for (const yy of [.45, 1.15]) B.add('wood', boxUV(1.2, .08, .1), M4(p.x, y0 + yy, p.z)); for (let i = 0; i < 4; i++) { B.add('metal', boxUV(.06, .7, .02), M4(p.x - .36 + i * .24, y0 + .85, p.z + .07)); B.add('wood', boxUV(.08, .22, .05), M4(p.x - .36 + i * .24, y0 + .4, p.z + .07)); } break; }
      case 'well': { const g = new THREE.CylinderGeometry(.9, .9, .8, 12, 1, true); B.add('stone', g, M4(p.x, y0 + .4, p.z)); B.add('stone', new THREE.TorusGeometry(.9, .12, 4, 12), new THREE.Matrix4().multiplyMatrices(M4(p.x, y0 + .8, p.z), new THREE.Matrix4().makeRotationX(Math.PI / 2))); for (const dx of [-.8, .8]) B.add('wood', boxUV(.12, 1.6, .12), M4(p.x + dx, y0 + 1.4, p.z)); B.add('roofA', gable(1.6, 1.2, .6), M4(p.x, y0 + 2.2, p.z, Math.PI / 2)); const wtr = new THREE.CircleGeometry(.8, 12); tint(wtr, '#2a5a7a'); B.add('plain', wtr, new THREE.Matrix4().multiplyMatrices(M4(p.x, y0 + .5, p.z), new THREE.Matrix4().makeRotationX(-Math.PI / 2))); break; }
      case 'lamp': { B.add('metal', new THREE.CylinderGeometry(.05, .07, 2.2, 6), M4(p.x, y0 + 1.1, p.z)); const g = new THREE.BoxGeometry(.28, .34, .28); B.add('glowL', g, M4(p.x, y0 + 2.3, p.z)); for (const yy of [2.1, 2.5]) B.add('metal', boxUV(.36, .06, .36), M4(p.x, y0 + yy, p.z)); life.halos.push([p.x, y0 + 2.3, p.z, 2.1]); { const pool = seedColor(new THREE.PlaneGeometry(4.4, 4.4), 2, 0, 0); pool.rotateX(-Math.PI / 2); B.add('winglow', pool, M4(p.x, y0 + .05, p.z)); } if (p.light && lights.length < GFX.lights) { const l = new THREE.PointLight('#ffc070', 6, 7, 1.6); l.position.set(p.x, y0 + 2.3, p.z); scene.add(l); lights.push(l); } break; }
      case 'fence': { const dx = p.x2 - p.x, dz = p.z2 - p.z, L = Math.hypot(dx, dz), a = Math.atan2(-dz, dx); const n = Math.ceil(L / 1.2); for (let i = 0; i <= n; i++) B.add('wood', boxUV(.12, .9, .12), M4(p.x + dx * i / n, y0 + .45, p.z + dz * i / n)); for (const yy of [.35, .7]) B.add('wood', boxUV(L, .08, .06), M4(p.x + dx / 2, y0 + yy, p.z + dz / 2, a)); break; }
      case 'ropefence': { const L = p.x2 - p.x; for (let i = 0; i <= L; i += 2) { const c = m.at(i, Math.floor(p.z - .6)); const yy = c ? c.h : 0; B.add('wood', boxUV(.12, 1, .12), M4(i + .5, yy + .5, p.z)); const c2 = m.at(Math.min(i + 2, m.W - 1), Math.floor(p.z - .6)), y2 = c2 ? c2.h : 0; if (i + 2 > L) continue; /* prayer flags on a line from post to post */ for (let k = 0; k < 8; k++) { const u = (k + .5) / 8, ya = yy + .95 + (y2 - yy) * u - Math.sin(u * Math.PI) * .16; const ln = boxUV(.27, .02, .02); tint(ln, '#c8b080'); B.add('plain', ln, M4(i + .5 + u * 2, ya, p.z)); if (k % 2 === 0) B.add('cloth', cloth(.2, .24, ['#c8483a', '#e0b040', '#4a78b0', '#e8e0d0'][(i / 2 + k / 2) % 4 | 0]), M4(i + .5 + u * 2, ya, p.z + .02)); } } break; }
      case 'crops': { for (let x = 0; x < p.w; x++) for (let z = 0; z < p.d; z++) { const g = new THREE.ConeGeometry(.18, .7, 5); tint(g, '#7aa83a', .2, r); B.add('plain', g, M4(p.x + x + .5, y0 + .35, p.z + z + .5)); } break; }
      case 'target': { B.add('wood', new THREE.CylinderGeometry(.12, .14, 1.4, 6), M4(p.x, y0 + .7, p.z)); const face = new THREE.CylinderGeometry(.55, .55, .14, 16); face.rotateX(Math.PI / 2); B.add('target', face, M4(p.x, y0 + 1.5, p.z, .5)); break; }
      case 'house': buildHouse(B, p, y0, T, r, scene, lights, dyn, id, flora, life); break;
      case 'waterfall': { const fm = new THREE.MeshBasicMaterial({ map: fallTex(p.w, p.top - p.bot), transparent: true, opacity: .9, color: '#e4f4f8' }); unlit.push(fm); const hh = p.top - p.bot; const wf = new THREE.Mesh(new THREE.PlaneGeometry(p.w, hh), fm); wf.position.set(p.x, p.bot + hh / 2, p.z); scene.add(wf); anim.push((dt, t) => { fm.map.offset.y = t * 1.2; });
        const fsm = new THREE.SpriteMaterial({ map: glowTex('rgba(255,255,255,0.7)', 64), transparent: true, depthWrite: false }); unlit.push(fsm); for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(fsm); s.position.set(p.x + (r() - .5) * p.w, p.bot + .3, p.z + .4 + r() * .6); s.scale.set(1.4, 1, 1); scene.add(s); const ph = r() * 6; anim.push((dt, t) => { const k = (t * .8 + ph) % 1; s.scale.set(1 + k * 1.5, .7 + k, 1); s.material.opacity = .7; }); } break; }
      case 'bridge': { const n = Math.round((p.x2 - p.x) / .5); for (let i = 0; i < n; i++) { const x = p.x + i * .5 + .25; const sag = -Math.sin(i / n * Math.PI) * .35; const g = boxUV(.44, .1, p.w); B.add('wood', g, M4(x, y0 + sag - .02, p.z, (r() - .5) * .05)); }
        for (const side of [-1, 1]) { for (const x of [p.x, p.x2]) { B.add('wood', boxUV(.2, 1.6, .2), M4(x, y0 + .8, p.z + side * p.w / 2)); if (side < 0) { B.add('metal', boxUV(.24, .12, .24), M4(x, y0 + 1.64, p.z - p.w / 2)); B.add('glowflame', seedColor(new THREE.PlaneGeometry(.44, .6), (x * .37) % 1, 0, 0), M4(x, y0 + 1.98, p.z - p.w / 2)); life.halos.push([x, y0 + 1.95, p.z - p.w / 2, 1.9]); } } const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(new THREE.Vector3(p.x + (p.x2 - p.x) * u, y0 + 1.1 - Math.sin(u * Math.PI) * .55, p.z + side * p.w / 2)); } const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .035, 4); tint(tg, '#c8b080'); B.add('plain', tg); }
        break; }
      case 'pillar': { const h = p.broken ? 1 + r() * 1.2 : 3.6; B.add('ruinstone', new THREE.CylinderGeometry(.38, .42, h, 10), M4(p.x, y0 + h / 2, p.z)); B.add('ruinstone', boxUV(1.1, .3, 1.1), M4(p.x, y0 + .15, p.z)); if (!p.broken) B.add('ruinstone', boxUV(1.1, .3, 1.1), M4(p.x, y0 + h + .15, p.z)); break; }
      case 'statue': { B.add('ruinstone', boxUV(1.4, .8, 1.4), M4(p.x, y0 + .4, p.z)); const b = new THREE.CapsuleGeometry(.45, 1.1, 4, 8); tint(b, '#a8a490'); B.add('ruinstone', b, M4(p.x, y0 + 1.7, p.z)); const h = new THREE.SphereGeometry(.32, 8, 6); B.add('ruinstone', h, M4(p.x, y0 + 2.7, p.z)); break; }
      case 'walls': { m.each((x, z, c) => { if (c.wall) B.add('ruinstone', boxUV(1, 2.4, 1), M4(x + .5, c.h + 1.2, z + .5)); }); break; }
      case 'ring': { const g = new THREE.RingGeometry(p.r - .15, p.r, 48); const mm = new THREE.MeshBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false }); const ring = new THREE.Mesh(g, mm); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x + .5, y0 + .04, p.z + .5); scene.add(ring); anim.push((dt, t) => { mm.opacity = .22 + .12 * Math.sin(t * 2); }); break; }
      case 'windmill': { B.add('wood', new THREE.CylinderGeometry(.9, 1.5, 6, 8), M4(p.x, y0 + 3, p.z)); B.add('roofA', new THREE.ConeGeometry(1.3, 1.4, 8), M4(p.x, y0 + 6.7, p.z)); const blades = new THREE.Group(); for (let i = 0; i < 4; i++) { const bl = new THREE.Mesh(boxUV(.45, 3.2, .06), lam('wood', { map: tex('plank', '#c8a878') })); bl.position.y = 1.7; const arm = new THREE.Group(); arm.add(bl); arm.rotation.z = i * Math.PI / 2; blades.add(arm); bl.castShadow = true; } blades.position.set(p.x, y0 + 5.2, p.z + 1.1); dyn.add(blades); anim.push((dt) => { blades.rotation.z += dt * .8; }); break; }
      case 'tower': { for (const [dx, dz] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) B.add('wood', boxUV(.15, 3.5, .15), M4(p.x + dx, y0 + 1.75, p.z + dz)); B.add('wood', new THREE.CylinderGeometry(1, 1, 1.6, 12), M4(p.x, y0 + 4.3, p.z)); B.add('roofA', new THREE.ConeGeometry(1.15, .8, 12), M4(p.x, y0 + 5.5, p.z)); break; }
      case 'bones': { for (let i = 0; i < 7; i++) { const t = new THREE.TorusGeometry(1.8 - Math.abs(i - 3) * .18, .12, 5, 12, Math.PI); tint(t, '#e8dcc0', .08, r); B.add('plain', t, M4(p.x - 3 + i, y0, p.z, Math.PI / 2)); } const sk = noisy(new THREE.DodecahedronGeometry(1.1, 0), .2, r); tint(sk, '#e8dcc0'); B.add('plain', sk, M4(p.x + 4.2, y0 + .6, p.z, 0, 1, .7)); const sp = new THREE.CylinderGeometry(.1, .14, 7.5, 6); sp.rotateZ(Math.PI / 2); tint(sp, '#dcd0b4'); B.add('plain', sp, M4(p.x, y0 + 1.6, p.z)); break; }
      case 'floaters': { for (let i = 0; i < 14; i++) { const g = noisy(new THREE.DodecahedronGeometry(1 + r() * 1.6, 0), .4, r); g.scale(1, .6, 1); const mesh = new THREE.Mesh(g, lam('rockF', { map: tex(...T.side) })); mesh.geometry = tint(g, id === 'arena' ? '#c8bca4' : '#5a4a6a', .2, r); mesh.position.set(r() * 60 - 6, -4 - r() * 10, r() * 40 - 4); dyn.add(mesh); const ph = r() * 6; anim.push((dt, t) => { mesh.position.y += Math.sin(t * .4 + ph) * dt * .3; mesh.rotation.y += dt * .05; }); } break; }
      case 'shafts': { const sm = new THREE.MeshBasicMaterial({ map: shaftTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .26, side: THREE.DoubleSide, fog: false }); unlit.push(sm); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2 + r() * 2, 16), sm); s.position.set(4 + i * 5 + r() * 3, 7, 6 + r() * 22); s.rotation.set(0, (r() - .5) * .4, .45); scene.add(s); } break; }
    }
  }
  if (m.relics) relicBodies(id, m, (w, h, d, c, M) => { const g = boxUV(w, h, d); tint(g, c); B.add('ruinstone', g, M); });
  // materials for batches
  const matFor = k => ({
    bark: () => lam('bark', { map: tex('bark', id === 'magic' ? '#3a3050' : '#5a4430') }),
    leaf: () => lam('leaf', { map: tex('leaf', '#ffffff') }),
    leafglow: () => lam('leafglow', { map: tex('leaf', '#ffffff'), emissive: '#5a1a5a', emissiveIntensity: .3 }),
    flora: () => lam('flora', { map: floraTex(T.tops.g[0] === 'grass' ? T.tops.g[1] : '#7a8a4a', T.tops.g[0] === 'grass' ? T.tops.g[2] : '#d8c890', PETALS), alphaTest: .5 }),
    clump: () => lam('clump', { map: clumpTex(), alphaTest: .5 }), clumpglow: () => lam('clumpglow', { map: clumpTex(), alphaTest: .5, emissive: '#5a1a5a', emissiveIntensity: .3 }), crate: () => lam('crate', { map: tex('crate', '#9a7448') }),
    cloth: () => lam('cloth', {}), plain: () => lam('plain', {}), plainE: () => lam('plainE', { emissive: '#222222' }),
    glowE: () => mats.glowE || (mats.glowE = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
    crystal: () => mats.crystal || (mats.crystal = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a1aaa', emissiveIntensity: .9 })),
    rock: () => lam('rock', { map: tex(...T.side) }), ruinstone: () => lam('ruinstone', { map: tex('ruin', '#a8a290', '#5a7a3a') }),
    stone: () => lam('stone', { map: tex('brick', '#9a9488', '#5a7a3a') }), wood: () => lam('wood', { map: tex('plank', id === 'western' ? '#9a6a42' : '#8a6a44') }),
    metal: () => lam('metal', { color: '#3a3a40' }), target: () => mats.target || (mats.target = new THREE.MeshLambertMaterial({ color: '#d8c8a0', map: targetRingTex() })),
    roofA: () => lam('roofA', { map: tex('roof', '#8a4a3a') }),
  }[k] || (() => lam(k, { map: tex(...(k.startsWith('wall:') ? k.slice(5).split('|') : ['plank', '#8a6a44'])) })))();
  const propGroup = new THREE.Group();
  for (const k in B.g) { const geos = B.g[k]; let mat; if (k.startsWith('roof:')) mat = lam(k, { map: tex('roof', k.slice(5)) }); else if (k.startsWith('win')) mat = mats[k] || (mats[k] = new THREE.MeshBasicMaterial({ map: tex('window', '#ffd890', '#4a3020'), toneMapped: false, color: '#ffe8b0' })); else if (k.startsWith('door')) mat = lam(k, { map: tex('door', '#6a4628') }); else mat = matFor(k);
    const g = mergeGeometries(geos, false); if (!g) continue; const mesh = new THREE.Mesh(g, mat); mesh.castShadow = !k.startsWith('glow') && !k.startsWith('win') && k !== 'flora'; mesh.receiveShadow = true; if (k === 'winglow') mesh.renderOrder = 2; propGroup.add(mesh); }
  scene.add(propGroup);
  // contact shading: measured from what really stands on the ground
  const solid = propGroup.children.filter(o => o.castShadow).map(o => o.geometry), AO = contactMap(solid, hAt, m.W, m.D, SK); (scene.userData.own = scene.userData.own || []).push(AO.occ.value, AO.height.value);
  for (const o of [...terrain.children, ...propGroup.children]) if ((o.material.isMeshLambertMaterial || o.material.isMeshStandardMaterial) && o.material !== mats.flora && !o.material.userData.shade) groundShade(o.material, AO, o.material === mats.ground);
  for (const k of ['leaf', 'leafglow', 'clump', 'clumpglow', 'flora']) if (mats[k]) windMat(mats[k], k.startsWith('clump') ? 'clump' : k === 'flora' ? k : 'leaf'); if (mats.cloth) clothMat(mats.cloth);
  addLife(scene, id, m, lights, life, mats, anim, seeded(id.length * 71 + 5));
  // grass tufts (instanced, wind sway)
  if (['village', 'forest', 'bridge', 'cliff', 'ruins', 'magic', 'hollow', 'plains'].includes(id)) scene.add(grassField(m, r, T, anim, SK, outH));
  { const a = relicArt(id, m); if (a) { propGroup.add(a); anim.push(() => { a.material.emissiveIntensity = .08 + .85 * LIFE.uGlow.value; }); } } // the gold star of each picture shows at night
  inParts(terrain, GFX.part); inParts(propGroup, GFX.part);
  return { id, scene, sky, map: m, theme: T, sun, hemi, anim, lights, water, dyn, unlit, day: daylight(T, id, null) };
}

function targetRingTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); ['#e9dcc0', '#c0392b', '#e9dcc0', '#c0392b', '#f4d03f'].forEach((h, i) => { x.fillStyle = h; x.beginPath(); x.arc(32, 32, 31 - i * 6, 0, 7); x.fill(); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

const PETALS = '#f4e06a,#ffffff,#f08aa8,#c8a0f0';
// three rolls kept in the colours of a window (or lamp: first value 2) so that a shader can tell them apart
function seedColor(g, a, b, c) { const n = g.attributes.position.count, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) v.set([a, b, c], i * 3); g.setAttribute('color', new THREE.BufferAttribute(v, 3)); return g; }
// a hanging cloth: top edge held, lower edge free. pennant: held at its left side, running to a point
function cloth(w, h, color, pennant) { const g = new THREE.PlaneGeometry(w, h, pennant ? 8 : 2, pennant ? 2 : 4), p = g.attributes.position, u = g.attributes.uv; tint(g, color); if (pennant) g.translate(w / 2, 0, 0); else g.translate(0, -h / 2, 0); for (let i = 0; i < p.count; i++) { const k = pennant ? u.getX(i) : 1 - u.getY(i); if (pennant) p.setY(i, p.getY(i) * (1 - k * .75)); const c = g.attributes.color, e = .82 + .18 * Math.cos(k * 9); c.setXYZ(i, c.getX(i) * e, c.getY(i) * e, c.getZ(i) * e); u.setXY(i, u.getX(i), k); } return g; }
function buildHouse(B, p, y0, T, r, scene, lights, dyn, rid, flora, life) {
  const lr = life.r, glass = (g, cx, cy, cz, f, side) => { const a = lr(), b = lr(), c = lr(); B.add('win', seedColor(g, a, b, c), M4(cx, cy, cz)); // the pane, its light on the wall, its light on the ground
    const hw = seedColor(new THREE.PlaneGeometry(2.1, 2.1), a, b, 0), hg = seedColor(new THREE.PlaneGeometry(1.7, 2.3), a, b, 1); hg.rotateX(-Math.PI / 2); hg.translate(0, 0, 1.15); if (side) { hw.rotateY(side * Math.PI / 2); hg.rotateY(side * Math.PI / 2); } else if (f < 0) { hw.rotateY(Math.PI); hg.rotateY(Math.PI); }
    const o = .025; B.add('winglow', hw, M4(cx + (side || 0) * o, cy, cz + (side ? 0 : f * o))); if (cy < y0 + 2.4) B.add('winglow', hg, M4(cx, y0 + .05, cz)); };
  const w = p.w, d = p.d, x = p.x, z = p.z; const H1 = p.two ? 2.6 : 2.4; const floors = p.two ? 2 : 1; const Ht = H1 * floors;
  const wallKey = p.style === 'timber' ? 'wall:timber|#efe4cc|#5a3e26' : p.style === 'stone' ? 'wall:brick|#9a9284|#5a7a3a' : p.style === 'western' ? 'wall:vplank|' + (['#9a6a42', '#a87a4a', '#7a5434', '#8a5a3a'][Math.floor(r() * 4)]) : 'wall:vplank|#8a6a44';
  // foundation + walls
  B.add('stone', boxUV(w + .2, .4, d + .2), M4(x, y0 + .2, z));
  B.add(wallKey, wallShade(w, Ht, d), M4(x, y0 + .4 + Ht / 2, z));
  // corner posts / beams
  if (p.style !== 'stone') for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.add('wood', boxUV(.22, Ht, .22), M4(x + dx * w / 2, y0 + .4 + Ht / 2, z + dz * d / 2));
  if (p.two) { B.add('wood', boxUV(w + .3, .2, d + .3), M4(x, y0 + .4 + H1, z)); }
  const roofTop = y0 + .4 + Ht;
  if (p.style === 'western') { // false front facade + flat roof with porch
    const front = p.door === 's' ? 1 : -1;
    B.add(wallKey, boxUV(w + .2, 1.4, .2), M4(x, roofTop + .5, z + front * (d / 2 + .05)));
    B.add('wood', boxUV(w + .4, .14, .3), M4(x, roofTop + 1.2, z + front * (d / 2 + .1)));
    B.add('roof:' + p.roof, boxUV(w + .2, .2, d + .2), M4(x, roofTop + .1, z));
    // porch roof and posts
    B.add('roof:' + p.roof, boxUV(w, .12, 1.4), M4(x, y0 + .4 + H1 - .1, z + front * (d / 2 + .7)));
    for (let i = 0; i <= 2; i++) B.add('wood', boxUV(.14, H1 - .1, .14), M4(x - w / 2 + .2 + i * (w - .4) / 2, y0 + .4 + (H1 - .1) / 2, z + front * (d / 2 + 1.3)));
    if (p.two) { for (let i = 0; i <= 8; i++) B.add('wood', boxUV(.07, .6, .07), M4(x - w / 2 + .2 + i * (w - .4) / 8, y0 + .4 + H1 + .3, z + front * (d / 2 + 1.3))); B.add('wood', boxUV(w, .08, .1), M4(x, y0 + .4 + H1 + .6, z + front * (d / 2 + 1.3))); }
    if (p.sign) { const sg = boxUV(w * .6, .5, .08); B.add('wood', sg, M4(x, roofTop + .5, z + front * (d / 2 + .18))); }
  } else {
    const rh = Math.min(w, d) * .45 + .6;
    B.add('roof:' + p.roof, gable(w, d, rh), M4(x, roofTop, z)); B.add(wallKey, gableEnds(w, d, rh), M4(x, roofTop, z));
    // eaves: a board under the roof edge, rafter ends below it, and a capped ridge
    for (const s of [-1, 1]) { B.add('wood', boxUV(w + .7, .13, .07), M4(x, roofTop - .02, z + s * (d / 2 + .43))); for (let i = 0; i <= w * 1.5; i++) B.add('wood', boxUV(.1, .1, .34), M4(x - w / 2 + i / 1.5, roofTop - .08, z + s * (d / 2 + .22))); }
    if (!p.snowy) B.add('roof:' + p.roof, boxUV(w + .78, .16, .26), M4(x, roofTop + rh, z));
    if (p.snowy) { const sg = gable(w + .1, d + .1, rh + .05); tint(sg, '#f4f8ff'); B.add('plain', sg, M4(x, roofTop + .08, z)); }
    if (p.chimney || (['village', 'bridge'].includes(rid) && (x * 3 | 0) % 4 !== 1)) { const cx = x + w * .3, cz = z - d * .15, cy = roofTop + rh * .6; B.add('stone', boxUV(.6, 1.6, .6), M4(cx, cy, cz)); B.add('stone', boxUV(.74, .14, .74), M4(cx, cy + .8, cz)); life.smoke.push({ x: cx, y: cy + .9, z: cz, seed: lr(), kind: p.forge ? 1 : 0 }); }
  }
  // windows + door on facing side, each set in a real frame that throws its own shadow
  const frame = (cx, cy, cz, fw, fh, side, sill = true) => { const b = (a, h, u, v) => B.add('wood', side ? boxUV(.1, h, a) : boxUV(a, h, .1), side ? M4(cx, cy + v, cz + u) : M4(cx + u, cy + v, cz)); for (const s of [-1, 1]) b(.06, fh + .04, s * (fw / 2 + .01), 0); b(fw + .14, .08, 0, fh / 2 + .03); if (!sill) return; b(fw + .12, .07, 0, -fh / 2 - .02); };
  const f = p.door === 's' ? 1 : -1; const fz = z + f * (d / 2 + .02);
  const winY = [y0 + .4 + 1.3]; if (p.two) winY.push(y0 + .4 + H1 + 1.3);
  const nwin = Math.max(1, Math.floor(w / 2));
  for (const wy of winY) for (let i = 0; i < nwin; i++) { const wx = x - w / 2 + (i + .5) * w / nwin; if (wy < y0 + 2 && Math.abs(wx - x) < .6) continue; const g = new THREE.PlaneGeometry(.7, .7); if (f < 0) g.rotateY(Math.PI); glass(g, wx, wy, fz, f); frame(wx, wy, fz + f * .04, .7, .7); const sh = boxUV(.85, .1, .12); B.add('wood', sh, M4(wx, wy - .42, fz + f * .05)); }
  // lived-in details kept flat against the wall, so nothing new stands in the way
  if (p.style !== 'western' && ['village', 'bridge', 'hollow'].includes(rid)) { const dead = rid === 'hollow'; for (let i = 0; i < nwin; i++) { const wx = x - w / 2 + (i + .5) * w / nwin, wy = winY[0]; if (Math.abs(wx - x) < .6) continue; B.add('wood', boxUV(.8, .17, .2), M4(wx, wy - .5, fz + f * .13)); for (let k = 0; k < 3; k++) flora(dead ? FLORA.dry : FLORA.flower + (i + (x | 0)) % 4, wx - .25 + k * .25, wy - .45, fz + f * .15, .42, 0); }
    for (const s of [-1, 1]) if ((s + (x | 0)) % 3) for (let k = 0; k < 3; k++) flora(FLORA.ivy, x + s * (w / 2 - .3), y0 + .1 + k * .62, fz + f * .02, .8, 0); }
  // side windows
  for (const sx of [-1, 1]) { const g = new THREE.PlaneGeometry(.6, .6); g.rotateY(sx * Math.PI / 2); glass(g, x + sx * (w / 2 + .02), y0 + .4 + 1.3, z, f, sx); frame(x + sx * (w / 2 + .06), y0 + .4 + 1.3, z, .6, .6, true); }
  const dg = new THREE.PlaneGeometry(.9, 1.5); if (f < 0) dg.rotateY(Math.PI); B.add('door', dg, M4(x, y0 + .4 + .75, fz + f * .01)); frame(x, y0 + .4 + .75, fz + f * .05, .9, 1.5, false, false);
  if (p.sign && p.style !== 'western') { const s = boxUV(.8, .5, .06); B.add('wood', s, M4(x + .9, y0 + 2.2, fz + f * .4)); B.add('metal', boxUV(.04, .4, .04), M4(x + .9, y0 + 2.6, fz + f * .25)); }
  if (p.forge) { const g = new THREE.BoxGeometry(.9, .5, .9); tint(g, '#ff7a2a'); B.add('glowE', g, M4(x - w / 2 - .7, y0 + .3, z)); for (const k of [-1, 0, 1]) B.add('glowflame', seedColor(new THREE.PlaneGeometry(.55, .8 - Math.abs(k) * .2), lr(), 1, 0), M4(x - w / 2 - .7 + k * .24, y0 + .88 - Math.abs(k) * .1, z + k * .12)); if (lights.length < GFX.lights) { const l = new THREE.PointLight('#ff7a3a', 8, 6, 1.5); l.userData.kind = 'forge'; l.position.set(x - w / 2 - .7, y0 + 1, z); scene.add(l); lights.push(l); } }
  // a small lantern beside the door, hung flat against the wall; shops and inns also carry a pennant
  if (rid !== 'hollow') { const lx = x + .78, ly = y0 + 2.02, lz = fz + f * .16; B.add('metal', boxUV(.05, .05, .24), M4(lx, ly + .2, fz + f * .1)); B.add('glowL', new THREE.BoxGeometry(.15, .22, .15), M4(lx, ly, lz)); for (const k of [-.13, .13]) B.add('metal', boxUV(.2, .04, .2), M4(lx, ly + k, lz)); const a = seedColor(new THREE.PlaneGeometry(2.4, 2.4), 2, 0, 0); if (f < 0) a.rotateY(Math.PI); B.add('winglow', a, M4(lx, ly, fz + f * .03)); const b = seedColor(new THREE.PlaneGeometry(2.4, 2.4), 2, 0, 0); b.rotateX(-Math.PI / 2); B.add('winglow', b, M4(lx, y0 + .06, fz + f * .9)); }
  if (p.sign) { const px = x - w / 2 - .12, py = roofTop + (p.style === 'western' ? 1.1 : .5), pz = fz + f * .5; B.add('wood', boxUV(.07, 1.7, .07), M4(px, py, pz)); B.add('cloth', cloth(1, .46, ['#b8403a', '#3a6a9a', '#c89030'][(x | 0) % 3], true), M4(px + .04, py + .58, pz)); }
  if (lights.length < Math.min(4, GFX.lights) && (rid === 'western' || rid === 'snow' || p.sign)) { const l = new THREE.PointLight('#ffc070', 4, 5, 1.6); l.position.set(x, y0 + 1.6, fz + f * 1.2); scene.add(l); lights.push(l); }
}

// Plants follow the land: lush beside water, walls and thickets, short and thin where feet pass, bare on the path itself.
function grassField(m, r, T, anim, SK, outH) {
  const map = floraTex(T.tops.g[1], T.tops.g[2], PETALS), lush = vnoise(m.W * 3 + T.leaf.length + (T.wl * 10 | 0)), sets = [[], [], [], [], []];
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: .5, side: THREE.DoubleSide });
  const uT = { value: 0 }; mat.userData.shade = mat.onBeforeCompile = sh => { sh.uniforms.uT = uT; sh.uniforms.uGust = LIFE.uGust; sh.vertexShader = 'uniform float uT, uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float sw = max(0., position.y) * .3; vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.); float gu = smoothstep(-.3, 1., sin(wp.x*.13 - uT*.55 + sin(wp.z*.21 + uT*.17)*1.6)) * uGust; transformed.x += (sin(uT*1.8 + wp.x*0.7 + wp.z*0.4)*.55 + sin(uT*4.3 + wp.x*1.9)*.3*gu + gu*.6) * sw; transformed.z += cos(uT*1.3 + wp.x*0.3) * sw * .4;'); }; mat.customProgramCacheKey = () => 'grass';
  const E = Math.min(SK, 7); for (let z = -E; z < m.D + E; z++) for (let x = -E; x < m.W + E; x++) {
    const c = m.at(x, z) || outH(x, z); if (!c || c.t !== 'g' || c.path || c.stair || c.h < -3) continue; let path = 0, wall = 0, water = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const o = m.at(x + a, z + b); if (!o) continue; if (o.path || o.t === 'p' || o.t === 'c') path++; if (o.t === 'w') water++; if (o.blk || o.h > c.h + .3) wall++; }
    const n = lush(x * .31, z * .31), d = (c.keep ? .5 : .5 + n * 2.1) + Math.min(3, wall) * .45 + Math.min(3, water) * .7 - Math.min(4, path) * .3; let k = Math.max(0, Math.floor(d + r() * 1.2 - .5)); if (c.blk && m.at(x, z)) k = Math.min(k, 2);
    while (k-- > 0) { const px = x + .06 + r() * .88, pz = z + .1 + r() * .8, e = n + wall * .06 + water * .12 - path * .08, v = c.keep || path > 2 ? 0 : e > .82 ? (r() < .55 ? 1 : 3) : e > .5 ? (r() < .5 ? 2 : r() < .6 ? 0 : 1) : r() < .16 ? 4 : 0; if ((z >= m.D && v) || (m.bare && m.bare.has(x + ',' + z))) continue; sets[v].push([px, c.h, pz, (v === 0 ? .62 : .78) + (r() * 3 | 0) * .06]); } }
  const grp = new THREE.Group(), mm = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  sets.forEach((L, v) => { if (!L.length) return; const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .48, 0); const u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < 4; i++) { u.setX(i, (v + u.getX(i)) / 10); n.setXYZ(i, 0, 1, 0); }
    const C = new Map(); L.forEach(([x, y, z, s], i) => { const yaw = (r() - .5) * .5; if ((i * .618) % 1 > GFX.grass) return; const k = (GFX.part ? Math.floor(x / 28) + ',' + Math.floor(z / 28) : ''); let q = C.get(k); if (!q) C.set(k, q = []); q.push([x, y, z, s, yaw]); }); // squares out of view are skipped
    for (const Q2 of C.values()) { const im = new THREE.InstancedMesh(g, mat, Q2.length); Q2.forEach(([x, y, z, s, yaw], i) => { mm.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, mm); }); im.computeBoundingSphere(); im.boundingSphere.radius += .4; im.receiveShadow = true; grp.add(im); } });
  anim.push((dt, tt) => { uT.value = tt; }); return grp;
}
