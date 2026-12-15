// Story stages: the grandmother's kitchen and the night sky that every thrown knife keeps turning.
// Both are small self-contained scenes; main.js calls update() on the one in G.stage while G.mode === 'story'.
import * as THREE from 'three';
import { Actor } from './engine.js';
import { makeCharSheet, makeKnife } from './sprites.js';
import { reliefOf, tex, glowTex, canvasTex, releaseScene } from './textures.js';
import { KNIVES, NPCS } from './data.js';

const glow = (c, s, o = 1) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c, 64), transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); p.scale.set(s, s, 1); return p; };
const knifeMesh = (id = 'dagger', w = .7) => new THREE.Mesh(new THREE.PlaneGeometry(w, w * 7 / 22), new THREE.MeshBasicMaterial({ map: canvasTex(makeKnife(KNIVES.find(k => k.id === id) || KNIVES[0])), transparent: true, alphaTest: .4, side: THREE.DoubleSide }));
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- the kitchen ----------
export class HomeStage {
  // mood: 'dusk' (steam rises) · 'still' (nothing moves) · 'empty' (after the ending)
  constructor(G, mood = 'dusk') {
    this.G = G; this.t = 0; const S = this.scene = new THREE.Scene(); S.background = new THREE.Color('#0a0808'); this.tweens = [];
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; S.add(o); return o; };
    const mat = (k, c, rx = 1, ry = 1) => { const t = tex(k, c).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx * (t.userData.k || 1), ry * (t.userData.kv || 1)); t.needsUpdate = true; const n = reliefOf(tex(k, c)).clone(); n.repeat.copy(t.repeat); n.needsUpdate = true; return new THREE.MeshLambertMaterial({ map: t, normalMap: n }); };
    const wood = new THREE.MeshLambertMaterial({ map: tex('plank', '#7a5232') }), dark = new THREE.MeshLambertMaterial({ map: tex('plank', '#4e3422') }), clay = new THREE.MeshLambertMaterial({ color: '#b08a62' });
    box(10.4, .3, 5.2, mat('plank', '#8a6240', 7, 4), 0, -.15, 0); box(10.4, 4.6, .3, mat('plank', '#a98a64', 6, 3), 0, 2.3, -2.6); box(.3, 4.6, 5.2, mat('plank', '#9a7a56', 3, 3), -5.2, 2.3, 0); box(10.6, .26, .36, dark, 0, 4.4, -2.4); for (const x of [-3.4, 0, 3.4]) box(.22, .26, 5, dark, x, 4.5, 0);
    // window with the sky in it
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.5), new THREE.MeshBasicMaterial({ color: '#ffb060', toneMapped: false })); this.sky.position.set(1.5, 2.5, -2.43); S.add(this.sky); box(2.1, .12, .12, dark, 1.5, 1.7, -2.36); box(2.1, .12, .12, dark, 1.5, 3.3, -2.36); box(.1, 1.6, .1, dark, 1.5, 2.5, -2.36); for (const x of [.5, 2.5]) box(.12, 1.7, .12, dark, x, 2.5, -2.36);
    this.winStars = []; for (let i = 0; i < 16; i++) { const g = glow('#fff6da', .1 + Math.random() * .12, 0); g.position.set(.65 + Math.random() * 1.7, 1.85 + Math.random() * 1.3, -2.38); S.add(g); this.winStars.push(g); }
    // hearth and pot
    const stone = mat('brick', '#8a7a6c', 2, 2); box(1.9, .7, 1.2, stone, -3.9, .35, -1.9); box(1.9, 1.5, .5, stone, -3.9, 3.8, -2.2); box(.35, 2.4, .6, stone, -4.7, 1.9, -2.1); box(.35, 2.4, .6, stone, -3.1, 1.9, -2.1);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), new THREE.MeshLambertMaterial({ color: '#2e2a2c' })); pot.position.set(-3.9, 1.12, -1.8); pot.scale.y = .8; S.add(pot); this.fire = glow('rgba(255,140,50,.95)', 1.3); this.fire.position.set(-3.9, .78, -1.4); S.add(this.fire);
    // table, bowls, chairs
    const tx = -.4, tz = .1; box(2.6, .12, 1.3, wood, tx, .92, tz); for (const [a, b] of [[-1.1, -.5], [1.1, -.5], [-1.1, .5], [1.1, .5]]) box(.12, .9, .12, dark, tx + a, .45, tz + b);
    this.bowls = [[tx - .7, tz + .1], [tx + .6, tz + .1]].map(([x, z]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.22, .13, .16, 14), clay); b.position.set(x, 1.06, z); b.castShadow = true; S.add(b); const s = new THREE.Mesh(new THREE.CircleGeometry(.19, 14), new THREE.MeshLambertMaterial({ color: '#d8b070' })); s.rotation.x = -Math.PI / 2; s.position.set(x, 1.145, z); S.add(s); return [x, z]; });
    this.chair = new THREE.Group(); const cs = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark); o.position.set(x, y, z); o.castShadow = true; this.chair.add(o); }; cs(.6, .08, .6, 0, .55, 0); cs(.6, .8, .08, 0, .95, -.28); for (const [a, b] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) cs(.07, .55, .07, a, .27, b); this.chair.position.set(-2.4, 0, -.35); S.add(this.chair);
    // knife rack: ten nails, one knife
    box(2, .14, .1, dark, -1.3, 2.95, -2.4); for (let i = 0; i < 10; i++) { const n = new THREE.Mesh(new THREE.SphereGeometry(.028, 6, 6), new THREE.MeshBasicMaterial({ color: '#c8b890' })); n.position.set(-2.16 + i * .19, 2.94, -2.32); S.add(n); } { const k = knifeMesh('dagger', .55); k.rotation.z = -Math.PI / 2; k.position.set(-2.16, 2.66, -2.3); S.add(k); }
    // bed with a box under it, shelf with the storybook, the doorway
    box(1.5, .3, 2.2, dark, 3.7, .35, -1.35); box(1.5, .18, 2.1, new THREE.MeshLambertMaterial({ color: '#8a4a44' }), 3.7, .58, -1.3); box(1.2, .16, .45, new THREE.MeshLambertMaterial({ color: '#e8dcc4' }), 3.7, .72, -2.1); if (mood !== 'dusk') box(.6, .22, .4, new THREE.MeshLambertMaterial({ color: '#b8a070' }), 3.5, .12, -.1);
    box(1.1, .08, .34, dark, 3.2, 2.6, -2.3); this.book = box(.1, .42, .3, new THREE.MeshLambertMaterial({ color: '#7a2e2a' }), 3.0, 2.85, -2.28); for (let i = 0; i < 3; i++) box(.09, .34, .26, new THREE.MeshLambertMaterial({ color: ['#4a5a3a', '#5a4a6a', '#8a6a3a'][i] }), 3.2 + i * .13, 2.81, -2.28);
    box(.22, 3, .3, dark, 4.9, 1.5, 1.2); for (let i = 0; i < 9; i++) box(.14, .025, .02, new THREE.MeshBasicMaterial({ color: '#e8d8b0' }), 4.84, .32 + i * .17, 1.37);
    // steam
    this.steam = []; for (const [x, z] of this.bowls) for (let i = 0; i < 6; i++) { const s = glow('rgba(255,250,240,.55)', .4, .5); s.material.blending = THREE.NormalBlending; s.userData = { x, z, p: i / 6, ph: Math.random() * 6 }; S.add(s); this.steam.push(s); }
    // light
    this.hemi = new THREE.HemisphereLight('#ffe0b8', '#4a3424', 1.1); S.add(this.hemi); this.lampL = new THREE.PointLight('#ffb468', 14, 14, 1.6); this.lampL.position.set(-3.4, 1.7, -.6); S.add(this.lampL); this.sun = new THREE.SpotLight('#ffbe78', 60, 18, .7, .6, 1.4); this.sun.position.set(2.4, 4.2, 5); this.sun.target.position.set(-.4, .6, -.4); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); S.add(this.sun, this.sun.target);
    // people
    const look = NPCS.grandma.look; this.gran = new Actor(makeCharSheet(look), { lean: .12 }); this.gran.group.scale.setScalar(1.16); this.hero = new Actor(G.playerSheet, { lean: .12 }); this.hero.group.scale.setScalar(1.22); S.add(this.gran.group, this.hero.group);
    this.cam = new THREE.PerspectiveCamera(30, 1, .1, 100); this.camTo = new THREE.Vector3(0, 2.9, 11.6); this.lookTo = new THREE.Vector3(0, 1.55, -.4); this.cam.position.copy(this.camTo); this.lookAt = this.lookTo.clone(); this.walking = null;
    this.setMood(mood);
  }
  setMood(m) {
    this.mood = m; const still = m === 'still'; this.move = !still; this.night = m === 'night' || m === 'empty';
    this.sky.material.color.set(this.night ? '#141c3c' : still ? '#e8c08a' : '#ffa458'); this.winStars.forEach(s => s.material.opacity = this.night ? .9 : 0);
    this.hemi.color.set(still ? '#c8ccd8' : this.night ? '#8a90c0' : '#ffe0b8'); this.hemi.intensity = still ? 1.15 : this.night ? .85 : 1; this.lampL.intensity = m === 'empty' ? 0 : still ? 4 : 8; this.sun.intensity = this.night ? 7 : still ? 20 : 24; this.sun.color.set(this.night ? '#8aa0e0' : still ? '#ffe0b0' : '#ffbe78');
    this.fire.visible = m !== 'empty'; this.gran.group.visible = m !== 'empty'; this.steam.forEach(s => s.visible = m !== 'empty');
    if (still) { this.gran.setFrame('side', 'ready', false); this.gran.group.position.set(-1.85, 0, .75); this.hero.setFrame('side', 'idle0', true); this.hero.group.position.set(4.35, 0, 1.35); }
    else if (m === 'dusk') { this.gran.group.position.set(-2.4, .1, .0); this.gran.setFrame('side', 'idle0', false); this.hero.group.position.set(1.4, 0, .35); this.hero.setFrame('side', 'idle0', true); }
    else if (m === 'empty') { this.hero.group.position.set(2.2, 0, .9); this.hero.setFrame('side', 'idle0', true); }
  }
  shot(name) { const C = { wide: [0, 2.9, 11.6, 0, 1.55, -.4], table: [-.5, 2.1, 6.6, -.6, 1.2, -.2], gran: [-1.6, 1.8, 5, -1.9, 1.35, 0], door: [2.7, 2.1, 7.4, 1.3, 1.35, 0] }[name]; this.camTo.set(C[0], C[1], C[2]); this.lookTo.set(C[3], C[4], C[5]); }
  walk(x, z, dur = 1400) { const p = this.hero.group.position, a = { x: p.x, z: p.z }; return new Promise(r => { this.walking = { a, b: { x, z }, t: 0, d: dur / 1000, r }; }); }
  // the knife is the only thing that can cross the threshold
  async throwIn() {
    const k = knifeMesh(this.G.save.equipped.knife, .6); this.scene.add(k); this.hero.setFrame('side', 'throw', true); const t0 = this.t;
    await new Promise(r => this.tweens.push(() => { const u = Math.min(1, (this.t - t0) / .75); k.position.set(3.9 - 5.1 * u, 1.25 + Math.sin(u * Math.PI) * .7 - 1.1 * u, 1.1 - .2 * u); k.rotation.z = u * 20; if (u >= 1) { k.rotation.z = -2.2; k.position.set(-1.2, .22, .95); r(); return true; } }));
    this.G.engine.shake = .12; this.hero.setFrame('side', 'idle0', true);
  }
  update(dt, engine) {
    this.t += dt; const t = this.t; this.tweens = this.tweens.filter(f => !f());
    if (this.move) { this.fire.scale.setScalar(1.25 + Math.sin(t * 9) * .08 + Math.sin(t * 21) * .05); if (this.mood !== 'empty') this.lampL.intensity = 7.6 + Math.sin(t * 8) * .5; }
    for (const s of this.steam) { const u = s.userData; if (this.move) u.p = (u.p + dt * .22) % 1; s.position.set(u.x + Math.sin(u.p * 5 + u.ph) * .07, 1.2 + u.p * .95, u.z); s.scale.setScalar(.16 + u.p * .36); s.material.opacity = Math.sin(u.p * Math.PI) * .42; }
    if (this.walking) { const w = this.walking; w.t += dt; const u = Math.min(1, w.t / w.d); this.hero.group.position.set(w.a.x + (w.b.x - w.a.x) * u, 0, w.a.z + (w.b.z - w.a.z) * u); this.hero.setFrame('side', 'walk' + Math.floor(t * 8) % 4, w.b.x < w.a.x); if (u >= 1) { this.walking = null; this.hero.setFrame('side', 'idle0', this.hero.flip); w.r(); } }
    else if (this.hero.frame.startsWith('idle')) this.hero.setFrame(this.hero.dir, 'idle' + Math.floor(t * 1.5) % 2, this.hero.flip);
    if (this.move && !this.rest) this.gran.setFrame(this.gran.dir, 'idle' + Math.floor(t * 1.1) % 2, this.gran.flip);
    const k = 1 - Math.exp(-dt * 1.8); const asp = innerWidth / innerHeight, far = asp < 1.25 ? Math.min(1.9, 1.25 / asp) : 1; const want = this.camTo.clone().sub(this.lookTo).multiplyScalar(far).add(this.lookTo); this.cam.position.lerp(want, k); this.lookAt.lerp(this.lookTo, k); this.cam.lookAt(this.lookAt);
    engine.focus(this.cam.position.distanceTo(this.lookAt), .0012, .004);
  }
  dispose() { releaseScene(this.scene); }
}

// ---------- the sky ----------
export class SkyStage {
  // place: 'arena' (the axis of the world) · 'hill' (above the house)
  constructor(G, place = 'hill', count = 0) {
    this.G = G; this.t = 0; this.place = place; this.spin = 0; this.spinTo = 0; this.shown = 0; this.want = 0; this.rate = 1; this.dawnK = 0; this.dawnTo = 0; this.rises = [];
    const S = this.scene = new THREE.Scene(); this.night = new THREE.Color('#070b1c'); this.morning = new THREE.Color('#f2b27a'); S.background = this.night.clone();
    const ground = new THREE.MeshLambertMaterial({ color: place === 'hill' ? '#1c2c20' : '#4a4658', flatShading: true });
    if (place === 'hill') { const h = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 24), ground); h.position.set(0, -26.1, -2); h.scale.set(1.5, 1, 1); S.add(h); const r = new THREE.MeshBasicMaterial({ color: '#0c1420' }); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(9 + (i * 7) % 6, 8 + (i * 5) % 7, 5), r); m.position.set(-54 + i * 14, -7, -46 - (i % 3) * 5); S.add(m); } this.hills = r;
      const grass = new THREE.MeshLambertMaterial({ color: '#2e4a30', side: THREE.DoubleSide }); for (let i = 0; i < 70; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(.05, .22 + Math.random() * .2), grass); const x = (Math.random() - .5) * 13, z = (Math.random() - .5) * 5; b.position.set(x, -Math.pow(x / 1.5, 2) / 52 - z * z / 52 + .02, z); b.rotation.y = Math.random() * 3; S.add(b); } }
    else { const d = new THREE.Mesh(new THREE.CylinderGeometry(9, 8, .7, 36), new THREE.MeshLambertMaterial({ map: tex('ruin', '#8a84a0', '#c8a860') })); d.position.y = -.35; S.add(d); for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, p = new THREE.Mesh(new THREE.CylinderGeometry(.38, .44, 2.2 + (i * 3) % 4 * .6, 8), ground); p.position.set(Math.cos(a) * 7.6, 1.2, Math.sin(a) * 6.4); S.add(p); } }
    S.add(new THREE.HemisphereLight('#a8b8f0', '#1a2030', 1)); this.moon = new THREE.DirectionalLight('#c8d4ff', 1.2); this.moon.position.set(-6, 10, 10); S.add(this.moon); const fire = new THREE.PointLight('#ffdcae', 34, 16, 1.4); fire.position.set(.4, 2.6, 3.4); S.add(fire); // a little warmth on the people
    // everything that turns hangs on the pole
    const P = this.pole = new THREE.Group(); P.position.set(0, 13, -58); S.add(P); this.axis = glow('#fff4d0', 3.2); this.axis.position.copy(P.position); S.add(this.axis); { const c = glow('#ffffff', 1.1); c.position.copy(P.position); S.add(c); this.core = c; }
    const bg = this.points(420, 1.6, () => [4 + Math.random() * 62, Math.random() * 6.283], () => [.42, .46, .62]); P.add(bg); this.bg = bg;
    const N = this.N = Math.max(0, Math.min(7000, count)); this.count = count; let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const at = []; for (let i = 0; i < N; i++) at.push([2.5 + Math.pow(rnd(), .62) * 46, rnd() * 6.283]);
    const cols = [[1, .93, .74], [1, .82, .5], [.86, .92, 1], [1, .98, .94]]; this.mine = this.points(N, N > 2500 ? 2 : N > 600 ? 2.6 : 3.4, i => at[i], () => cols[Math.floor(rnd() * 4)]); this.mine.geometry.setDrawRange(0, 0); P.add(this.mine);
    { const A = Math.min(N, 2200), n = 7, v = new Float32Array(A * n * 6); let o = 0; for (let i = 0; i < A; i++) for (let j = 0; j < n; j++) for (const q of [j, j + 1]) { const a = at[i][1] - q * .035; v[o++] = Math.cos(a) * at[i][0]; v[o++] = Math.sin(a) * at[i][0]; v[o++] = 0; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); this.trails = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffe6b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); P.add(this.trails); }
    this.hero = new Actor(G.playerSheet, { lean: .05 }); this.hero.group.scale.setScalar(1.25); this.hero.setFrame('up', 'idle0', false); S.add(this.hero.group); this.people = [];
    this.cam = new THREE.PerspectiveCamera(44, 1, .1, 400); this.cy = 2.1; this.look = 5.6; this.lookNow = 4.4; this.hero.group.position.set(place === 'arena' ? 1.1 : 0, 0, 0);
  }
  points(n, size, at, col) { const p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [r, a] = at(i), k = col(i); p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = Math.sin(a) * r; c.set(k, i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size: size * Math.max(1, Math.min(2, devicePixelRatio || 1)) * 2.2, sizeAttenuation: false, map: glowTex('#ffffff', 32, .2), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); o.frustumCulled = false; return o; }
  person(sheetLook, x, z, scale = 1.25, dir = 'up') { const a = new Actor(makeCharSheet(sheetLook), { lean: .05 }); a.group.scale.setScalar(scale); a.group.position.set(x, this.place === 'hill' ? -x * x / 117 : 0, z); a.setFrame(dir, 'idle0', false); this.scene.add(a.group); this.people.push(a); return a; }
  // one knife leaves the ground and stays up there
  rise({ color = '#ffe8b0', size = 1.8, r = 6 + Math.random() * 18, from = null, back = false } = {}) {
    const g = glow(color, size * .62), a = (.15 + Math.random() * .7) * Math.PI + (Math.random() < .25 ? Math.PI : 0); const f = from || [(Math.random() - .5) * 46, -3, -40]; this.scene.add(g); this.rises.push({ g, f: new THREE.Vector3(...f), r, a, t: 0, d: 1.7, back }); return wait(1750);
  }
  // all of the player's knives, over a few seconds
  light(sec = 7) { this.want = this.N; this.rate = Math.max(1, this.N / sec); return wait(this.N ? sec * 1000 : 0); }
  all() { this.want = this.shown = this.N; this.mine.geometry.setDrawRange(0, this.N); }
  turn(v = .14) { this.spinTo = v; }
  dawn() { this.dawnTo = 1; }
  heroThrow() { this.hero.setFrame('up', 'throw', false); setTimeout(() => this.hero.setFrame('up', 'idle0', false), 520); }
  update(dt, engine) {
    this.t += dt; const t = this.t; this.spin += (this.spinTo - this.spin) * Math.min(1, dt * .5); this.pole.rotation.z += this.spin * dt; this.trails.material.opacity += ((this.spinTo > .05 ? .34 : 0) * (1 - this.dawnK) - this.trails.material.opacity) * Math.min(1, dt * .6);
    if (this.shown < this.want) { this.shown = Math.min(this.want, this.shown + this.rate * dt); this.mine.geometry.setDrawRange(0, Math.floor(this.shown)); }
    this.rises = this.rises.filter(k => { k.t += dt; const u = Math.min(1, k.t / k.d), e = 1 - Math.pow(1 - u, 3); const tgt = new THREE.Vector3(Math.cos(k.a) * k.r, Math.sin(k.a) * k.r, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), this.pole.rotation.z).add(this.pole.position); k.g.position.lerpVectors(k.f, tgt, e); if (u >= 1) { this.scene.remove(k.g); this.pole.add(k.g); k.g.position.set(Math.cos(k.a) * k.r, Math.sin(k.a) * k.r, 0); return false; } return true; });
    this.dawnK += (this.dawnTo - this.dawnK) * Math.min(1, dt * .35); this.scene.background.copy(this.night).lerp(this.morning, this.dawnK); const f = 1 - this.dawnK; this.mine.material.opacity = f; this.bg.material.opacity = f; this.pole.children.forEach(c => { if (c.isSprite) c.material.opacity = f; }); this.axis.material.opacity = (.7 + Math.sin(t * 1.3) * .12) * (.25 + .75 * f); this.moon.color.set('#c8d4ff').lerp(new THREE.Color('#ffd8a0'), this.dawnK); this.moon.intensity = 1.2 + this.dawnK * 1.6; if (this.hills) this.hills.color.set('#0c1420').lerp(new THREE.Color('#8a5a5a'), this.dawnK);
    for (const a of [this.hero, ...this.people]) if (a.frame.startsWith('idle')) a.setFrame(a.dir, 'idle' + Math.floor(t * 1.3) % 2, a.flip);
    this.lookNow += (this.look - this.lookNow) * Math.min(1, dt * .5); const asp = innerWidth / innerHeight; this.cam.position.set(Math.sin(t * .07) * .3, this.cy, asp < 1 ? 10.5 : 8.6); this.cam.lookAt(0, this.lookNow, -14); engine.focus(40, 0, 0);
  }
  dispose() { releaseScene(this.scene); }
}

// ---------- the title screen: the knives of whoever reached the end keep turning there ----------
export function titleStars(scene, O, n) {
  const g = new THREE.Group(); g.position.set(O.x, 26, O.z - 62); scene.add(g); const N = Math.min(5000, n); let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const r = 3 + Math.pow(rnd(), .62) * 52, a = rnd() * 6.283; p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = Math.sin(a) * r; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(geo, new THREE.PointsMaterial({ size: N > 1500 ? 3.4 : 5, sizeAttenuation: false, map: glowTex('#ffffff', 32, .2), color: '#ffe2a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); o.frustumCulled = false; g.add(o); const c = glow('#fff4d0', 4); g.add(c); return g;
}
