// Shared side-view throwing stage: aiming, trajectory preview, knife flight, impacts, camera.
import { hourOf, daylight, applyDay, placeSun } from './daylight.js';
import * as THREE from 'three';
import { buildRegion, ARENA_ORIGIN, THEMES } from './world.js';
import { Actor, Particles, Weather } from './engine.js';
import { makeKnife } from './sprites.js';
import { canvasTex, glowTex, releaseScene } from './textures.js';
import { KNIVES, statsOf } from './data.js';
import { actHeld, actPressed } from './keys.js';
import { launch, step, predict, tipOf, pommelOf, grade, bounce, DT, GRADE_MULT, KNIFE_LEN } from './physics.js';
import { audio } from './audio.js';
import { skinKnife } from './bestiary.js';
import { fxOf, flightFx, impactFx as bladeImpact } from './blades.js';

const $ = id => document.getElementById(id);
// PART 39 — dodge: a real, timed movement. dist metres over dur seconds (fast start, slowing down), then rec seconds of recovery in which
// the hero can neither throw, walk nor dodge. The ground changes how far it carries: ice slides, sand and ash drag.
export const DODGE = { fwd: { dist: 2.7, dur: .38, rec: .2 }, back: { dist: 2.3, dur: .32, rec: .16 }, inv: .46, cd: 1.0 };
const GROUND = { snow: 1.25, plains: .92, western: .9, dragon: .92 };
export class ThrowScene {
  constructor(G, regionId) {
    this.G = G; this.regionId = regionId;
    const A = this.arena = buildRegion(regionId, G.save, true);
    const D = daylight(A.theme, regionId, hourOf(G.save, regionId)); applyDay(A, D); A.hemi.intensity += .6 * Math.max(D.night, D.gold * .4); this.light = { sun: D.dir, sunCol: D.sunCol, hemi: D.hemi }; // the hour at which the fight began
    this.scene = A.scene; this.O = new THREE.Vector3(ARENA_ORIGIN.x, 0, ARENA_ORIGIN.z);
    this.cam = new THREE.PerspectiveCamera(32, 1, .3, 600);
    this.root = new THREE.Group(); this.root.position.copy(this.O); this.scene.add(this.root);
    // Anything taken off the stage during a fight (knives, trails, shots, warning rings, minions) frees its GPU buffers at once;
    // releaseScene() only reaches what is still in the scene at the end. Shared geometry/materials are listed in keepGeo / keepMat.
    this.keepGeo = new Set(); this.keepMat = new Set(); { const rm = this.root.remove.bind(this.root); this.root.remove = (...objs) => { rm(...objs); for (const o of objs) if (o && !o.parent) this.release(o); return this.root; }; }
    // Readability fill for very dark arenas: the side-on throw view must show the knife, target and monster clearly.
    const fill = { abyss: [2.4, '#c8b0ff', '#4a3a6a'], magic: [.5, '#d8f0ff', '#3a4a6a'] }[regionId];
    if (fill) { const hl = new THREE.HemisphereLight(fill[1], fill[2], fill[0]); hl.position.set(0, 10, 4); this.scene.add(hl); if (this.scene.fog && regionId === 'abyss') { this.scene.fog.color.set('#3a2a52'); this.scene.fog.density *= .55; } if (regionId === 'abyss') { this.scene.background = new THREE.Color('#1c1230'); } }
    this.fx = new Particles(900, { additive: true }); this.fxN = new Particles(500, { additive: false, tex: glowTex('#ffffff', 32, .5) });
    this.root.add(this.fx.points); this.root.add(this.fxN.points);
    const wk = THEMES[regionId].weather; this.weather = new Weather(wk === 'shafts' ? 'motes' : wk, 380); this.scene.add(this.weather.p.points);
    // player
    this.player = { x: 0, hp: G.maxHp(), state: 'idle', t: 0, inv: 0, dodgeCd: 0, throwCd: 0, anim: 0 };
    this.actor = new Actor(G.playerSheet, { lean: .06 }); this.root.add(this.actor.group);
    this.moveDir = 0; this.angle = 28; this.power = .45; this.wind = 0; this.knives = []; this.timeScale = 1; this.slowT = 0; this.camX = 0; this.camZ = 12; this.camY = 3; this.camTarget = null;
    this.knifeDef = skinKnife(KNIVES.find(k => k.id === G.save.equipped.knife) || KNIVES[0], G.save.equipped.skin);
    this.knifeTex = canvasTex(makeKnife(this.knifeDef));
    this.knifeGeo = new THREE.PlaneGeometry(.78, .25); this.keepGeo.add(this.knifeGeo);
    // preview
    const dm = new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: .9, depthWrite: false, toneMapped: false });
    this.dots = []; for (let i = 0; i < 70; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(.045, 6), dm); d.visible = false; this.root.add(d); this.dots.push(d); }
    this.ghost = new THREE.Mesh(this.knifeGeo, new THREE.MeshBasicMaterial({ map: this.knifeTex, transparent: true, opacity: .45, depthWrite: false })); this.ghost.visible = false; this.root.add(this.ghost);
    this.landMark = new THREE.Mesh(new THREE.RingGeometry(.15, .22, 16), new THREE.MeshBasicMaterial({ color: '#ffe080', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); this.landMark.visible = false; this.root.add(this.landMark);
    this.showPreview = G.save.settings.preview;
    this.kfx = fxOf(this.knifeDef.id); this.hand = statsOf(this.knifeDef.id).hand / 100; // handling: aim speed and throw rate
    this.combo = 0; this.pcombo = 0; this.maxCombo = 0; this.maxPCombo = 0;
    // long-range readability: a screen-sized beacon that follows the flying knife (visual only)
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,250,220,0.9)', 64), transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); this.beacon.visible = false; this.root.add(this.beacon);
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(this.kfx.glint || 'rgba(255,255,255,0.6)', 32), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.glint.visible = !!this.kfx.glint; this.glint.scale.setScalar(.35); this.root.add(this.glint);
    $('combo').classList.add('hidden');
    this.drag = null; this.floaters = [];
    this.t = 0; this.ended = false;
  }
  release(o) { o.traverse(q => { if (q.geometry && !this.keepGeo.has(q.geometry)) q.geometry.dispose(); for (const m of [].concat(q.material || [])) if (m && !this.keepMat.has(m)) m.dispose(); }); }
  maxCamSpan() { return 14; }
  handPos() { return [this.player.x + .32, 1.18]; }
  // ----- input -----
  setAngle(a) { this.angle = Math.max(-20, Math.min(75, a)); }
  setPower(p) { this.power = Math.max(.05, Math.min(1, p)); }
  canThrow() { return this.player.throwCd <= 0 && this.player.state !== 'hurt' && this.player.state !== 'dodge' && this.player.state !== 'recover' && !this.ended && this.throwsLeft() !== 0; }
  throwsLeft() { return -1; }
  throwKnife() {
    if (!this.canThrow()) { if (this.throwsLeft() === 0) audio.play('deny'); return; }
    const [hx, hy] = this.handPos(); const s = launch(this.knifeDef, this.angle, this.power, hx, hy);
    const mesh = new THREE.Mesh(this.knifeGeo, new THREE.MeshBasicMaterial({ map: this.knifeTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide }));
    mesh.position.set(s.x, s.y, .15); this.root.add(mesh);
    const trail = this.makeTrail(this.knifeDef.trail);
    const k = { s, mesh, trail, state: 'fly', life: 0, lastRot: s.th, wind: this.wind, hist: [] }; this.knives.push(k);
    this.player.throwCd = .55 / this.hand; this.player.anim = this.kfx.windup; this.player.state = 'throw';
    const SV = this.G.save; SV.stats.throws++; SV.knifeUse[this.knifeDef.id] = (SV.knifeUse[this.knifeDef.id] || 0) + 1; audio.play('throw', this.kfx.pitch); this.onThrow(k);
  }
  onThrow() { }
  makeTrail(color) {
    const n = 14; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
    const al = new Float32Array(n * 2); for (let i = 0; i < n; i++) { al[i * 2] = al[i * 2 + 1] = 1 - i / n; } geo.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float vA; void main(){ gl_FragColor=vec4(c*1.6, vA*.55); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; this.root.add(m); return { m, n, pts: [] };
  }
  updateTrail(k) {
    const T = k.trail; T.pts.unshift([k.s.x, k.s.y]); if (T.pts.length > T.n) T.pts.pop();
    const p = T.m.geometry.attributes.position.array; for (let i = 0; i < T.n; i++) { const q = T.pts[Math.min(i, T.pts.length - 1)] || [k.s.x, k.s.y]; const w = this.kfx.trailW * (1 - i / T.n); p[i * 6] = q[0]; p[i * 6 + 1] = q[1] + w; p[i * 6 + 2] = .14; p[i * 6 + 3] = q[0]; p[i * 6 + 4] = q[1] - w; p[i * 6 + 5] = .14; }
    T.m.geometry.attributes.position.needsUpdate = true;
  }
  // subclasses override: return {type:'hit'|'bounce'|'ground', ...} or null
  collide(s, live) { return this.groundHit(s); }
  groundHit(s) { const [tx, ty] = tipOf(s), [px, py] = pommelOf(s); if (ty <= 0 || py <= 0) return { type: 'ground', viaTip: ty <= py, n: [0, 1], rim: 0 }; return null; }
  onKnifeResult(k, res) { }
  // ----- preview -----
  updatePreview() {
    const show = this.showPreview && this.canThrow();
    if (!show) { this.dots.forEach(d => d.visible = false); this.ghost.visible = this.landMark.visible = false; this.estDist = null; return; }
    const [hx, hy] = this.handPos(); const s = launch(this.knifeDef, this.angle, this.power, hx, hy);
    const pr = predict(s, this.wind, st => this.collide(st, false), 4);
    const step2 = Math.max(1, Math.ceil(pr.pts.length / this.dots.length));
    for (let i = 0; i < this.dots.length; i++) { const q = pr.pts[i * step2]; const d = this.dots[i]; if (q) { d.visible = true; d.position.set(q[0], q[1], .12); d.scale.setScalar(1 - i / this.dots.length * .5); } else d.visible = false; }
    const e = pr.end; this.ghost.visible = true; this.ghost.position.set(e.x, e.y, .13); this.ghost.rotation.z = e.th;
    this.landMark.visible = !!pr.hit; this.landMark.position.set(e.x, e.y, .2);
    this.estDist = Math.max(0, e.x - hx); this.predHit = pr.hit;
  }
  // ----- per-frame -----
  update(dt, input) {
    this.t += dt; const P = this.player;
    if (this.slowT > 0) { this.slowT -= dt; this.timeScale = .25; } else this.timeScale = Math.min(1, this.timeScale + dt * 3);
    const gdt = dt * this.timeScale;
    // controls
    if (!this.ended && !this.lock) {
      const K = this.G.keys(), held = a => actHeld(input, K, a), hit = a => actPressed(input, K, a);
      if (!input.aiming) { // a finger or mouse that is dragging the aim has priority over the keys
        const ad = (held('angUp') ? 1 : 0) - (held('angDown') ? 1 : 0), pd = (held('powUp') ? 1 : 0) - (held('powDown') ? 1 : 0);
        if (ad) this.setAngle(this.angle + ad * 30 * this.hand * dt); if (pd) this.setPower(this.power + pd * .45 * this.hand * dt);
      }
      const mv = Math.max(-1, Math.min(1, (held('right') ? 1 : 0) - (held('left') ? 1 : 0) + input.touchMove)); this.moveDir = mv;
      if (hit('throw')) this.throwKnife();
      if (hit('dodge')) this.dodge();
      if (P.state !== 'dodge' && P.state !== 'recover' && P.state !== 'hurt' && mv) { P.x += mv * 3.2 * (P.slow || 1) * gdt; P.walk = (P.walk || 0) + gdt * 10; } else P.walk = 0;
      if (P.push && P.state !== 'dodge') P.x += P.push * gdt;
    }
    P.throwCd -= gdt; P.dodgeCd -= gdt; P.inv -= gdt; P.anim -= gdt;
    if (P.state === 'dodge') {
      const D = DODGE[P.dodgeKind]; const h = Math.min(gdt, P.dodgeT); const u = 1 - P.dodgeT / D.dur;
      P.x += P.dodgeDir * D.dist * (GROUND[this.regionId] || 1) * (P.slow ? .85 : 1) / D.dur * (1.6 - 1.2 * Math.min(1, u + h / D.dur / 2)) * h; P.dodgeT -= gdt;
      if (P.dodgeT <= 1e-6) { P.state = 'recover'; P.recT = D.rec; this.fxN.burst(P.x, .1, 0, 6, { speed: 1.2, color: '#d8c8a8', size: .3, g: 1, life: .4 }); }
    } else if (P.state === 'recover') { P.recT -= gdt; if (P.recT <= 0) P.state = 'idle'; }
    if (!this.ended) { const [lo, hi] = this.moveBounds(); P.x = Math.max(lo, Math.min(Math.max(lo, hi), P.x)); } // arena edges and the enemy's body stop walking, pushes and dodges alike
    if (P.state === 'hurt') { P.hurtT -= gdt; if (P.hurtT <= 0) P.state = 'idle'; }
    if (P.state === 'throw' && P.anim <= 0) P.state = 'idle';
    // player sprite
    let fr = 'idle' + (Math.floor(this.t * 2) % 2);
    if (P.walk) fr = 'walk' + (Math.floor(P.walk) % 4);
    if (this.drag || (this.canThrow() && P.state === 'idle' && input.held('aiming'))) fr = 'ready';
    if (P.state === 'throw') fr = P.anim > this.kfx.windup * .6 ? 'ready' : 'throw';
    if (P.state === 'hurt') fr = 'hurt'; if (P.state === 'dodge') fr = P.dodgeKind === 'fwd' ? 'walk1' : 'ready'; if (P.state === 'recover') fr = 'idle0'; if (P.state === 'win') fr = 'victory';
    this.actor.setFrame('side', fr, false); this.actor.group.position.set(P.x, 0, 0); this.poseDodge();
    this.actor.mesh.visible = !(P.inv > 0 && P.state !== 'dodge' && Math.floor(this.t * 20) % 2);
    if (P.state === 'dead') { this.actor.mesh.rotation.z = Math.min(Math.PI / 2, (this.actor.mesh.rotation.z || 0) + dt * 4); }
    // knives
    for (const k of this.knives) this.updateKnife(k, gdt);
    this.knives = this.knives.filter(k => { if (k.dead) { this.root.remove(k.mesh); this.root.remove(k.trail.m); k.mesh.material.dispose(); return false; } return true; });
    this.updateWorld(gdt);
    { const fly = this.knives.find(k => k.state === 'fly'); this.beacon.visible = !!fly && this.camZ > 18; if (fly) { this.beacon.position.set(fly.s.x, fly.s.y, .3); this.beacon.scale.setScalar(this.camZ * .028); }
      const [hx, hy] = this.handPos(); this.glint.position.set(hx, hy + .05, .3); this.glint.material.opacity = this.kfx.glint && this.canThrow() ? .5 + .4 * Math.sin(this.t * 5) : 0; }
    this.updatePreview();
    this.fx.update(gdt); this.fxN.update(gdt);
    this.arena.anim.forEach(f => f(dt, this.t));
    this.updateCamera(dt);
    this.weather.update(dt, new THREE.Vector3(this.O.x + this.camX, 0, this.O.z), this.wind);
    this.updateFloaters(dt);
  }
  moveBounds() { return [-6, 6]; }
  // forward = a low roll around the body's centre; backward = an upright hop that leans away; recovery = a short crouch
  poseDodge() {
    const P = this.player, M = this.actor.mesh; if (P.state === 'dead') return; let rz = 0, sy = 1, dy = 0; const c = .8;
    if (P.state === 'dodge') { const D = DODGE[P.dodgeKind], u = Math.max(0, Math.min(1, 1 - P.dodgeT / D.dur));
      if (P.dodgeKind === 'fwd') { rz = -Math.PI * 2 * u; sy = .82; dy = Math.sin(u * Math.PI) * .12 - .12; } else { rz = Math.sin(u * Math.PI) * .32; dy = Math.sin(u * Math.PI) * .55; } }
    else if (P.state === 'recover') sy = 1 - .14 * Math.sin(Math.PI * Math.max(0, P.recT) / DODGE[P.dodgeKind].rec);
    M.rotation.z = rz; M.scale.y = sy; const roll = P.state === 'dodge' && P.dodgeKind === 'fwd'; M.position.set(roll ? c * sy * Math.sin(rz) : 0, dy + (roll ? c * sy * (1 - Math.cos(rz)) : 0), 0);
  }
  // Direction comes from the movement held at that moment, relative to where the hero faces (always towards the enemy, +x). No direction held = backwards.
  dodge() { const P = this.player; if (this.lock || P.dodgeCd > 0 || P.state === 'hurt' || P.state === 'dodge' || P.state === 'recover' || P.state === 'dead' || this.ended) return; P.dodgeKind = this.moveDir > 0 ? 'fwd' : 'back'; P.dodgeDir = P.dodgeKind === 'fwd' ? 1 : -1; P.state = 'dodge'; P.dodgeT = DODGE[P.dodgeKind].dur; P.inv = Math.max(P.inv, DODGE.inv); P.dodgeCd = DODGE.cd * (1 - (this.G.gearBonus ? this.G.gearBonus().dodge : 0)); audio.play('dodge'); this.fxN.burst(P.x, .1, 0, 8, { speed: 1.5, color: '#d8c8a8', size: .35, g: 1, life: .5 }); }
  updateKnife(k, dt) {
    const s = k.s;
    if (k.state === 'fly') {
      let acc = dt; while (acc > 0 && k.state === 'fly') {
        const h = Math.min(DT, acc); acc -= h; step(s, k.wind, h); const res = this.collide(s, true);
        if (res) { this.resolve(k, res); break; }
        if (s.y < -15 || Math.abs(s.x) > 140) { k.state = 'gone'; k.dead = true; this.onKnifeResult(k, { type: 'lost', g: null }); }
      }
      const rev = Math.floor(-s.th / Math.PI); if (rev !== k.lastRev) { k.lastRev = rev; if (k.state === 'fly') audio.play('whir', 1 + Math.random() * .3); }
      this.updateTrail(k); flightFx(this, this.kfx, s, dt);
    } else if (k.state === 'bounce') {
      s.vy -= 9.81 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.th += s.om * dt;
      if (s.y < .05) { s.y = .05; if (Math.abs(s.vy) > 1.2) { s.vy = -s.vy * .3; s.vx *= .6; s.om *= .5; audio.play('bounce', .7); } else { s.vy = 0; s.vx *= .85; s.om = 0; s.th = Math.round(s.th / Math.PI) * Math.PI + (s.vx > 0 ? .05 : -.05); } }
      k.life += dt; if (k.life > 2.6) k.fade = true;
      k.trail.m.visible = false;
    } else if (k.state === 'stuck') {
      k.life += dt; if (k.follow) { const p = k.follow(); if (p) { s.x = p[0]; s.y = p[1]; s.th = p[2]; } else k.fade = true; }
      if (k.life > (k.keep || 3.2)) k.fade = true; k.trail.m.visible = false;
    }
    if (k.fade) { k.mesh.material.opacity = (k.mesh.material.opacity ?? 1) - dt * 2; k.mesh.material.transparent = true; if (k.mesh.material.opacity <= 0) k.dead = true; }
    k.mesh.position.set(s.x, s.y, .15); k.mesh.rotation.z = s.th;
  }
  resolve(k, res) {
    const s = k.s;
    if (res.type === 'ground') {
      const gr = grade(s, res.n, 0, res.viaTip);
      if (gr.g && gr.g !== 'EDGE') { k.state = 'stuck'; s.y = Math.max(s.y, .02); k.keep = 2.4; audio.play('ground'); this.fxN.burst(s.x, 0, 0, 10, { speed: 2, color: '#a89070', size: .25, g: -4, life: .6 }); }
      else { k.state = 'bounce'; bounce(s, res.n, .25); audio.play('bounce'); this.fxN.burst(s.x, 0, 0, 6, { speed: 1.5, color: '#a89070', size: .2, g: -4, life: .5 }); }
      this.onKnifeResult(k, { type: 'ground', g: null, why: gr.why, x: s.x });
      return;
    }
    this.onImpact(k, res);
  }
  onImpact(k, res) { }
  impactFx(x, y, color = '#ffe8a0', n = 18, big = false) { this.fx.burst(x, y, .2, n, { speed: big ? 7 : 4, color, size: big ? .5 : .3, g: -8, life: .5 }); }
  // ----- camera -----
  frame() { return { x0: -3, x1: 10, y1: 4 }; }
  updateCamera(dt) {
    // PART 38: the camera frames the player (and the opponent / target) only. Knives are never camera targets:
    // their position is not read here at all, so a long or off-screen throw cannot move, pan or zoom the view.
    const f = this.frame(); const cx = (f.x0 + f.x1) / 2; const span = Math.max(8, f.x1 - f.x0 + 4, f.y1 * 1.8);
    const asp = this.cam.aspect || 1.6; const vfov = this.cam.fov * Math.PI / 180;
    const cy = f.cy ?? Math.max(2.2, f.y1 * .42); let needH = Math.max(span / asp, f.y1 + 2); if (f.top) needH = Math.max(needH, 2 * (f.top - cy * .85) / .9); /* whole sprite on screen, under the top HUD */
    const dist = Math.max(8, needH / (2 * Math.tan(vfov / 2)) * 1.08);
    const k = 1 - Math.exp(-dt * 3); this.camX += (cx - this.camX) * k; this.camZ += (dist - this.camZ) * k;
    this.camY += (cy - this.camY) * k;
    this.cam.position.set(this.O.x + this.camX, this.camY + this.camZ * .16, this.O.z + this.camZ); this.cam.lookAt(this.O.x + this.camX, this.camY * .85, this.O.z);
    this.G.engine.focus(this.camZ); this.scene.userData.air.from = this.camZ + 2.5; /* mist stays behind the fight */ if (this.scene.fog) { this.fogBase = this.fogBase || this.scene.fog.density; this.scene.fog.density = this.fogBase * Math.min(1, 24 / this.camZ); }
    placeSun(this.arena.sun, this.light.sun, this.O.x + this.camX, 0, this.O.z - 4);
    this.fx.setScale(innerHeight); this.fxN.setScale(innerHeight); this.weather.p.setScale(innerHeight);
  }
  // ----- floating text -----
  floatText(x, y, text, color = '#fff', big = false) {
    const el = document.createElement('div'); el.textContent = text; el.style.cssText = `position:absolute;z-index:19;pointer-events:none;font:700 ${big ? 26 : 18}px "Cinzel","Noto Sans KR",serif;color:${color};text-shadow:0 2px 0 #000,0 0 10px rgba(0,0,0,.6);transform:translate(-50%,-50%);white-space:nowrap`;
    document.getElementById('app').appendChild(el); this.floaters.push({ el, x, y, t: 0 });
  }
  updateFloaters(dt) {
    const v = new THREE.Vector3(); const w = innerWidth, h = innerHeight;
    this.floaters = this.floaters.filter(f => { f.t += dt; v.set(this.O.x + f.x, f.y + f.t * 1.2, this.O.z).project(this.cam); f.el.style.left = ((v.x * .5 + .5) * w) + 'px'; f.el.style.top = ((-v.y * .5 + .5) * h) + 'px'; f.el.style.opacity = String(Math.max(0, 1 - f.t / 1.1)); if (f.t > 1.1) { f.el.remove(); return false; } return true; });
  }
  // knife-specific impact at the real contact point
  bladeHit(x, y, big) { bladeImpact(this, this.kfx, x, y, big); if (this.kfx.hitSnd) audio.play(this.kfx.hitSnd, .9); }
  // combo bookkeeping (judgement is never changed by combos)
  registerHit(g) {
    this.combo++; this.pcombo = g === 'PERFECT' ? this.pcombo + 1 : 0; this.maxCombo = Math.max(this.maxCombo, this.combo); this.maxPCombo = Math.max(this.maxPCombo, this.pcombo);
    const st = this.G.save.stats; st.bestCombo = Math.max(st.bestCombo || 0, this.combo); st.bestPerfectCombo = Math.max(st.bestPerfectCombo || 0, this.pcombo);
    if (this.combo >= 2) { audio.play('combo', 1 + Math.min(10, this.combo) * .06); this.showCombo(); }
  }
  registerMiss() { if (this.combo >= 2) { const el = $('combo'); el.classList.add('broke'); setTimeout(() => el.classList.add('hidden'), 500); } this.combo = 0; this.pcombo = 0; }
  showCombo() {
    const el = $('combo'); const tier = this.combo >= 20 ? 4 : this.combo >= 10 ? 3 : this.combo >= 5 ? 2 : 1;
    el.className = 'tier' + tier; el.innerHTML = `<b>${this.combo}</b> HIT COMBO` + (this.pcombo >= 2 ? `<small>${this.pcombo} PERFECT COMBO!</small>` : '');
    void el.offsetWidth; el.classList.add('pop');
  }
  showGrade(g, sub) { const el = $('grade'); el.classList.add('hidden'); void el.offsetWidth; const col = { PERFECT: '#ffe9a3', GREAT: '#a8e0ff', GOOD: '#c8f0b0', EDGE: '#e0c8a0', 'NEAR MISS': '#f0b0a0', MISS: '#c8c0c0' }[g] || '#fff'; el.style.color = col; el.innerHTML = g + (sub ? `<small>${sub}</small>` : ''); el.classList.remove('hidden'); }
  worldToScreen(x, y) { const v = new THREE.Vector3(this.O.x + x, y, this.O.z).project(this.cam); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight]; }
  screenToPlane(sx, sy) { const v = new THREE.Vector3(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1, .5).unproject(this.cam); const d = v.sub(this.cam.position).normalize(); const t = (this.O.z - this.cam.position.z) / d.z; return [this.cam.position.x + d.x * t - this.O.x, this.cam.position.y + d.y * t]; }
  dispose() { $('combo').classList.add('hidden'); this.floaters.forEach(f => f.el.remove()); this.floaters = []; releaseScene(this.scene); }
}
