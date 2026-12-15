// Exploration mode: walk the diorama, talk, loot, discover, and bump into monsters.
import * as THREE from 'three';
import { buildRegion } from './world.js';
import { Actor, Weather, Particles } from './engine.js';
import { makeCharSheet } from './sprites.js';
import { buildRig, updateRig, drawRig } from './monsters.js';
import { canvasTex, tex, glowTex, releaseScene } from './textures.js';
import { hourOf, daylight, applyDay, placeSun, sunDepth } from './daylight.js';
import { NPCS, MONSTERS, BOSSES, regionById } from './data.js';
import { audio } from './audio.js';
import { rollSpawns, stageOfRegion, altarLock, AWAKE, CREATURE, GRADES, RELICS } from './bestiary.js';

const npcSheets = {};
const fieldRigs = {};
export class Explore {
  constructor(G, regionId, from) {
    this.G = G; this.id = regionId; this.reg = regionById(regionId);
    const R = this.R = buildRegion(regionId, G.save); this.scene = R.scene; this.map = R.map; applyCutout(this.scene);
    this.cam = new THREE.PerspectiveCamera(30, 1, .3, 600);
    this.t = 0; this.camPos = new THREE.Vector3();
    // player
    if ((from === 'east' && !this.map.entry.east) || (from === 'west' && !this.map.entry.west)) from = undefined;
    let sp = from === 'east' ? this.map.entry.east : from === 'west' ? this.map.entry.west : (G.save.pos && G.save.region === regionId ? G.save.pos : (this.map.start || this.map.entry.west || this.map.entry.east));
    if (from === 'portal' && this.map.portal) { sp = [this.map.portal.x, this.map.portal.z + 1.5]; }
    this.p = { x: sp[0], z: sp[1], y: this.heightAt(sp[0], sp[1]), dir: 'side', flip: from === 'east', walk: 0 };
    if (from === 'east') this.p.x -= 1.2; else if (from === 'west') this.p.x += 1.2;
    this.unstick();
    this.actor = new Actor(G.playerSheet); this.scene.add(this.actor.group);
    // npcs
    this.npcs = this.map.npcs.map(n => { const d = NPCS[n.id]; if (!npcSheets[n.id]) npcSheets[n.id] = makeCharSheet(d.look); const a = new Actor(npcSheets[n.id]); a.group.position.set(n.x, this.heightAt(n.x, n.z), n.z); a.setFrame(n.dir, 'idle0', !!n.flip); this.scene.add(a.group); return { ...n, a, def: d, ph: Math.random() * 3 }; });
    // markers above npcs with quests
    this.markTex = canvasTex(markCanvas());
    this.npcs.forEach(n => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.markTex, depthWrite: false, toneMapped: false })); s.scale.set(.32, .42, 1); s.position.set(0, 2.15, 0); n.a.group.add(s); n.mark = s; });
    // chests
    this.chests = this.map.chests.map(c => this.makeChest(c));
    // field monsters
    this.mons = []; this.spawnMonsters(); this.spawnBoss(); this.buildGates();
    // exits
    this.exits = [];
    for (const side of ['west', 'east']) { const e = this.map.entry[side]; if (!e) continue; const g = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: glowTex('rgba(255,236,180,0.55)', 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.rotation.y = Math.PI / 2; g.position.set(side === 'west' ? .05 : this.map.W - .05, this.heightAt(e[0], e[1]) + 1.4, e[1]); this.scene.add(g); this.exits.push({ side, x: e[0], z: e[1], g }); }
    // secrets
    this.secrets = this.map.secrets.filter(s => !G.save.flags[s.id]);
    this.weather = new Weather(R.theme.weather, 500); this.scene.add(this.weather.p.points);
    this.fx = new Particles(300); this.scene.add(this.fx.points);
    this.minimap = this.drawMinimapBase();
    this.near = null; this.encounterCd = 1.5; this.stepT = 0;
    this.updateMarks();
  }
  heightAt(x, z) { const c = this.map.at(x, z); return c ? c.h : 0; }
  walkable(x, z, fromH) {
    const c = this.map.at(x, z); if (!c) return false; if (c.blk && !c.secretOpen) return false; if (c.t === 'void') return false; if (c.t === 'w' && !c.deck) return false;
    return Math.abs(c.h - fromH) <= .55;
  }
  bodyFits(x, z, h = this.heightAt(x, z)) { const r = .28; return [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]].every(([a, b]) => this.walkable(x + a, z + b, h)); }
  // A saved position can end up inside a wall or over the void when a map changes: move to the nearest spot the body fits.
  unstick() { const P = this.p; if (this.bodyFits(P.x, P.z)) return; for (let d = .2; d < 14; d += .2) for (let a = 0; a < 6.28; a += .26) { const x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; if (this.bodyFits(x, z)) { P.x = x; P.z = z; P.y = this.heightAt(x, z); return; } } }
  makeChest(c) {
    const opened = this.G.save.chests.includes(c.id); const grp = new THREE.Group(); const y = this.heightAt(c.x, c.z);
    const wood = new THREE.MeshLambertMaterial({ map: tex('plank', c.gold ? '#8a3a2a' : '#8a5a34') }); const band = new THREE.MeshLambertMaterial({ color: c.gold ? '#e8c050' : '#b08a3a', emissive: c.gold ? '#3a2a00' : '#000' });
    const base = new THREE.Mesh(new THREE.BoxGeometry(.8, .45, .55), wood); base.position.y = .225; base.castShadow = true; grp.add(base);
    const lidP = new THREE.Group(); lidP.position.set(0, .45, -.275); const lid = new THREE.Mesh(new THREE.CylinderGeometry(.275, .275, .8, 10, 1, false, 0, Math.PI), wood); lid.rotation.z = Math.PI / 2; lid.position.z = .275; lid.castShadow = true; lidP.add(lid); grp.add(lidP);
    for (const dx of [-.28, .28]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.06, .47, .57), band); b.position.set(dx, .235, 0); grp.add(b); }
    if (opened) lidP.rotation.x = -1.9;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,220,140,0.8)', 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(1.4, 1.4, 1); glow.position.y = .5; glow.visible = !opened; grp.add(glow);
    grp.position.set(c.x, y, c.z); this.scene.add(grp); const cell = this.map.at(c.x, c.z); if (cell) cell.blk = true;
    return { ...c, grp, lidP, glow, opened };
  }
  spawnMonsters() {
    const reg = this.reg; if (!this.map.zones.length || (!reg.mons.length && !stageOfRegion(this.id))) return;
    const zones = this.map.zones; const list = rollSpawns(this.G.save, this.id, reg.mons); const lead = {};
    for (let i = 0; i < list.length; i++) {
      const o = list[i], id = o.id; let z = zones[o.g % zones.length]; const L = o.pack && lead[o.g]; if (L) z = [L.x - 1.8, L.z - 1.8, L.x + 1.8, L.z + 1.8]; // a pack stays together
      let x, zz, tries = 0; do { x = z[0] + Math.random() * (z[2] - z[0]); zz = z[1] + Math.random() * (z[3] - z[1]); tries++; } while (tries < 50 && (!this.walkable(x, zz, this.heightAt(x, zz)) || Math.hypot(x - this.p.x, zz - this.p.z) < 7));
      if (tries >= 50) continue; const M = this.makeMon(id, x, zz, false, o.rare); this.mons.push(M); if (!L) lead[o.g] = M;
    }
  }
  spawnBoss() {
    const reg = this.reg; if (reg.boss && !BOSSES[reg.boss].awakened && !this.G.save.bosses.includes(reg.boss) && this.map.boss) this.mons.push(this.makeMon(reg.boss, this.map.boss.x, this.map.boss.z, true));
  }
  // a region that has been cleared fills again, out of sight
  refill() { if (this.mons.filter(m => !m.boss).length <= 2) { const old = this.mons.filter(m => !m.boss); old.forEach(m => this.scene.remove(m.grp)); this.mons = this.mons.filter(m => m.boss); this.spawnMonsters(); } }
  // ---------- the gate to a side region and the altar of the awakened boss ----------
  buildGates() {
    const st = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }); const glow = (c, s) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(c, 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); q.scale.set(s, s, 1); return q; };
    const box = (g, w, h, d, c, x, y, z, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), st(c)); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const P = this.map.portal; if (P) { const g = new THREE.Group(); const to = P.to === 'hollow'; box(g, .34, 2.3, .34, to ? '#5a4030' : '#c89a5a', -.95, 1.15, 0); box(g, .34, 2.3, .34, to ? '#5a4030' : '#c89a5a', .95, 1.15, 0); box(g, 2.6, .3, .42, to ? '#6a4a36' : '#d8ac68', 0, 2.36, 0, to ? .04 : 0); const v = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.1), new THREE.MeshBasicMaterial({ map: glowTex(to ? '#b8a0ff' : '#ffc060', 128), color: to ? '#c8b0ff' : '#ffd080', transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); v.position.y = 1.1; g.add(v); g.position.set(P.x, this.heightAt(P.x, P.z), P.z); this.scene.add(g); this.portal = { ...P, g, v }; }
    const A = this.map.altar, S = stageOfRegion(this.id); if (A && S) { const g = new THREE.Group(), c = AWAKE[S.boss].accent; box(g, 1.5, .26, 1.3, '#5c5864', 0, .13, 0); box(g, 1.05, .3, .9, '#736e7c', 0, .41, 0); box(g, .24, 1.5, .24, '#4c4854', -.62, 1.0, -.3, .08); box(g, .24, 1.5, .24, '#4c4854', .62, 1.0, -.3, -.08);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(.3, 0), new THREE.MeshLambertMaterial({ color: RELICS[S.relic][1], emissive: c, emissiveIntensity: 0, flatShading: true })); orb.position.y = 1.15; orb.castShadow = true; g.add(orb); const gl = glow(c, 2.6); gl.position.y = 1.15; g.add(gl); const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 9), new THREE.MeshBasicMaterial({ map: glowTex(c, 64), color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); beam.position.set(0, 4.5, -.4); g.add(beam); g.position.set(A.x, this.heightAt(A.x, A.z), A.z); this.scene.add(g); this.altar = { ...A, g, orb, gl, beam, S, c }; this.refreshAltar(); }
  }
  refreshAltar() { const a = this.altar; if (!a) return; const s = this.G.save; a.won = s.bosses.includes(a.S.boss); a.lock = a.won ? null : altarLock(s, a.S.n); }
  updateGates(dt) {
    const p = this.portal; if (p) { p.v.scale.x = 1 + .08 * Math.sin(this.t * 2.4); p.v.material.opacity = .6 + .25 * Math.sin(this.t * 1.7); } const a = this.altar; if (!a) return; const on = !a.lock && !a.won; a.orb.rotation.y += dt * (on ? 2.4 : .5); a.orb.position.y = 1.15 + Math.sin(this.t * 2) * (on ? .12 : .03); a.orb.material.emissiveIntensity = on ? .8 + .4 * Math.sin(this.t * 4) : a.won ? .35 : 0; a.gl.material.opacity = on ? .75 : a.won ? .3 : .06; a.beam.material.opacity = on ? .3 + .1 * Math.sin(this.t * 3) : 0;
    if (on && Math.random() < dt * 9) this.fx.emit(a.x + (Math.random() - .5), this.heightAt(a.x, a.z) + .5, a.z + .3, 0, 1 + Math.random(), 0, 1.2, .16, a.c);
  }
  makeMon(id, x, z, boss, rare) {
    const def = boss ? BOSSES[id] : MONSTERS[id];
    if (!fieldRigs[id]) { const rig = buildRig(def); fieldRigs[id] = { rig, tex: canvasTex(rig.canvas), last: -1 }; }
    const F = fieldRigs[id]; const k = (boss ? .028 : .03) * (def.scale || 1) * (boss ? 1 : 1.0);
    const W = F.rig.W * k, H = F.rig.H * k; const geo = new THREE.PlaneGeometry(F.rig.cw * k, F.rig.ch * k); geo.translate((F.rig.pr - F.rig.pl) / 2 * k, (F.rig.ch / 2 - (F.rig.H + F.rig.pb - F.rig.foot)) * k, 0);
    const mat = new THREE.MeshLambertMaterial({ map: F.tex, alphaTest: .4, side: THREE.DoubleSide, color: this.id === 'snow' ? '#c4c8d2' : '#ffffff' }); /* white fur on white snow: keep it below the bloom threshold */ const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true;
    mesh.customDepthMaterial = sunDepth(F.tex, .4); mesh.rotation.x = -.5;
    const grp = new THREE.Group(); grp.add(mesh); grp.position.set(x, this.heightAt(x, z) + (def.fly ? .8 : 0), z); this.scene.add(grp);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(W * .3, 16), new THREE.MeshBasicMaterial({ map: glowTex('rgba(0,0,0,0.5)', 64), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .04 - (def.fly ? .8 : 0); grp.add(blob);
    if (boss) { const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(200,60,50,0.42)', 64), transparent: true, depthWrite: false })); aura.scale.set(W * 1.2, H * 1.2, 1); aura.position.set(0, H * .45, -.6); grp.add(aura); }
    let crown = null; const C = CREATURE[id]; if (rare || (C && ['ELITE', 'LEGENDARY', 'MYTHIC'].includes(C.grade))) { const col = rare ? '#ffe98a' : GRADES[C.grade].color; const r = new THREE.Mesh(new THREE.RingGeometry(W * .34, W * .4, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); r.rotation.x = -Math.PI / 2; r.position.y = .05 - (def.fly ? .8 : 0); grp.add(r); const au = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(col, 64), transparent: true, opacity: .34, depthWrite: false })); au.scale.set(W * 1.3, H * 1.3, 1); au.position.set(0, H * .45, -.1); grp.add(au); if (rare) { crown = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), new THREE.MeshBasicMaterial({ color: '#ffe98a', toneMapped: false })); crown.position.y = H * .95 + .3; grp.add(crown); } }
    return { rare: !!rare, crown, ai: C && C.ai, id, boss, def, grp, mesh, x, z, hx: x, hz: z, tx: x, tz: z, wait: Math.random() * 2, stun: 0, F, fly: !!def.fly };
  }
  updateMarks() {
    for (const n of this.npcs) { const st = this.G.npcQuestState(n.id), tale = this.G.story && this.G.story.pending(n.id); n.mark.visible = !!st || !!tale; n.mark.material.color.set(tale ? '#9ad0ff' : st === 'ready' ? '#80ff90' : '#ffe070'); }
  }
  update(dt, input) {
    this.t += dt; const P = this.p;
    // movement
    // Direction is rebuilt from the keys held this frame (camera-relative, diagonals normalised); nothing carries over.
    const mv = this.G.blocked() ? { x: 0, z: 0, mag: 0, run: false } : input.moveVector(this.cam);
    let vx = mv.x, vz = mv.z; const len = mv.mag; const run = mv.run; this.lastMove = mv;
    if (len > .05) {
      const sp = (run ? 6.2 : 4.2) * len * ((this.G.dev && this.G.dev.speed) || 1); const l = Math.hypot(vx, vz) || 1; vx = vx / l * sp; vz = vz / l * sp;
      const r = .28; const tryMove = (nx, nz) => (this.G.dev && this.G.dev.noclip && !!this.map.at(nx, nz)) || [[-r, -r], [r, -r], [-r, r], [r, r]].every(([ox, oz]) => this.walkable(nx + ox, nz + oz, this.heightAt(P.x, P.z)));
      const nx = P.x + vx * dt, nz = P.z + vz * dt;
      const ddx = vx * dt, ddz = vz * dt; let moved = false;
      if (tryMove(nx, nz)) { P.x = nx; P.z = nz; moved = true; } else if (Math.abs(ddx) > 1e-4 && tryMove(nx, P.z)) { P.x = nx; moved = true; } else if (Math.abs(ddz) > 1e-4 && tryMove(P.x, nz)) { P.z = nz; moved = true; }
      if (!moved) { /* corner assist: pushing into the edge of a staircase / doorway slides the body sideways onto the opening instead of sticking */
        /* also frees a body whose shoulder ended up inside a ledge after stepping down onto a lower stair. The smallest clear offset wins, so the shift is usually < 0.1 */
        const ax = Math.abs(vx) >= Math.abs(vz);
        search: for (const off of [.04, .08, .12, .18, .26, .36, .46]) for (const sg of [1, -1]) { const tx = P.x + (ax ? ddx : sg * off), tz = P.z + (ax ? sg * off : ddz);
          if (tryMove(tx, tz)) { P.x = tx; P.z = tz; break search; } } }
      P.x = Math.max(.2, Math.min(this.map.W - .2, P.x)); P.z = Math.max(.3, Math.min(this.map.D - .3, P.z));
      if (Math.abs(vx) > Math.abs(vz) * .8) { P.dir = 'side'; P.flip = vx < 0; } else P.dir = vz < 0 ? 'up' : 'down';
      P.walk += dt * (run ? 12 : 9); this.stepT -= dt; if (this.stepT <= 0) { this.stepT = run ? .24 : .32; audio.play('step', this.map.at(P.x, P.z)?.t === 'b' ? 2 : 1); }
    } else P.walk = 0;
    const th = this.heightAt(P.x, P.z); P.y += (th - P.y) * Math.min(1, dt * 14);
    const fr = P.walk ? 'walk' + (Math.floor(P.walk) % 4) : 'idle' + (Math.floor(this.t * 1.6) % 2);
    this.actor.setFrame(P.dir, fr, P.dir === 'side' && P.flip); this.actor.group.position.set(P.x, P.y, P.z);
    // npcs idle / face player when near
    for (const n of this.npcs) { const d = Math.hypot(n.x - P.x, n.z - P.z); let dir = n.dir, flip = !!n.flip; if (d < 2.2) { const dx = P.x - n.x, dz = P.z - n.z; if (Math.abs(dx) > Math.abs(dz)) { dir = 'side'; flip = dx < 0; } else dir = dz < 0 ? 'up' : 'down'; } n.a.setFrame(dir, 'idle' + (Math.floor(this.t * 1.4 + n.ph) % 2), flip); n.mark.position.y = 2.15 + Math.sin(this.t * 3 + n.ph) * .06; }
    // monsters
    this.encounterCd -= dt;
    for (const m of this.mons) {
      m.stun -= dt;
      if (!m.boss) {
        m.wait -= dt; if (m.wait <= 0) { m.tx = m.hx + (Math.random() - .5) * 6; m.tz = m.hz + (Math.random() - .5) * 6; m.wait = 2 + Math.random() * 3; }
        const dp = Math.hypot(P.x - m.x, P.z - m.z); let tx = m.tx, tz = m.tz; const sees = dp < (m.ai === 'defensive' ? 3 : m.ai === 'aggressive' ? 6.5 : 5) && m.stun <= 0; if (sees && !m.saw) { m.saw = true; m.alert = .7; } else if (!sees && dp > 7) m.saw = false; m.alert = Math.max(0, (m.alert || 0) - dt);
        if (sees) { if (m.ai === 'timid') { tx = m.x + (m.x - P.x); tz = m.z + (m.z - P.z); } /* runs away, but slower than the hero */ else if (m.ai === 'curious' && dp > 1.6 && Math.sin(this.t * .9 + m.hx) > .2) { tx = m.x + (P.z - m.z); tz = m.z - (P.x - m.x); } /* circles */ else { tx = P.x; tz = P.z; } if (m.alert > 0) { tx = m.x; tz = m.z; } }
        const dx = tx - m.x, dz = tz - m.z, dl = Math.hypot(dx, dz); if (dl > .2) { const s = (sees ? (m.ai === 'timid' ? 2.2 : m.ai === 'aggressive' ? 3.1 : m.ai === 'defensive' ? 1.7 : 2.6) : 1.2) * dt; const nx = m.x + dx / dl * s, nz = m.z + dz / dl * s; if (this.walkable(nx, nz, this.heightAt(m.x, m.z)) || m.fly) { m.x = nx; m.z = nz; } else m.wait = 0; m.mesh.scale.x = dx < 0 ? 1 : -1; m.moving = true; } else m.moving = false;
        m.grp.position.set(m.x, this.heightAt(m.x, m.z) + (m.fly ? .8 + Math.sin(this.t * 3 + m.hx) * .15 : 0), m.z);
      }
      m.mesh.material.opacity = 1; m.grp.visible = !(m.stun > 0 && Math.floor(this.t * 10) % 2); if (m.crown) m.crown.rotation.y += dt * 2;
      if (m.F.last !== Math.floor(this.t * 12)) { m.F.last = Math.floor(this.t * 12); updateRig(m.F.rig, { t: this.t, state: 'idle', raw: m.alert > 0 ? 'notice' : 'idle', run: m.saw, phase: 1, pose: 'swing', moving: !m.boss && m.moving, k: 0 }); drawRig(m.F.rig); m.F.tex.needsUpdate = true; }
      const d = Math.hypot(P.x - m.x, P.z - m.z);
      if (!m.boss && d < 1.0 && m.stun <= 0 && this.encounterCd <= 0 && !this.G.blocked() && !this.G.story.dark && !(this.G.dev && this.G.dev.noEnc)) { this.encounterCd = 1; this.G.startBattle({ monster: m.id, field: m, rare: m.rare }); return; }
    }
    // interactions
    this.near = this.findNear();
    // exits
    if (P.x < .5 && this.map.entry.west) this.G.tryExit('west');
    if (P.x > this.map.W - .5 && this.map.entry.east) this.G.tryExit('east');
    // discovery of landmarks by proximity
    for (const l of this.map.landmarks) if (!this.G.save.landmarks.includes(l.id) && Math.hypot(P.x - l.x, P.z - l.z) < 3) this.G.discoverLandmark(l);
    // world anim
    this.R.anim.forEach(f => f(dt, this.t)); this.updateGates(dt); this.fx.update(dt);
    for (const c of this.chests) if (c.opening) { c.lidP.rotation.x = Math.max(-1.9, c.lidP.rotation.x - dt * 6); }
    this.exits.forEach(e => { e.g.material.opacity = .5 + .3 * Math.sin(this.t * 2); });
    this.updateCamera(dt);
    this.weather.update(dt, new THREE.Vector3(P.x, P.y, P.z), this.id === 'cliff' ? 6 : 0);
  }
  findNear() {
    const P = this.p; let best = null, bd = 1.7;
    for (const n of this.npcs) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = { kind: 'npc', n, label: `${this.G.story.npcName(n.id)}와(과) 대화` }; } }
    for (const c of this.chests) if (!c.opened) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; best = { kind: 'chest', c, label: '보물 상자 열기' }; } }
    for (const pr of this.map.props) if (pr.type === 'target' && pr.range) { const d = Math.hypot(pr.x - P.x, pr.z - P.z); if (d < 2) { bd = d; best = { kind: 'range', label: '훈련장 (게임 모드)' }; } }
    for (const s of this.secrets) { const d = Math.hypot(s.x + .5 - P.x, s.z + .5 - P.z); if (d < 2) best = { kind: 'secret', s, label: '갈라진 벽 조사' }; }
    { const p = this.portal, a = this.altar; if (p && Math.hypot(p.x - P.x, p.z - P.z) < 2) best = { kind: 'portal', to: p.to, label: `${regionById(p.to).ko}(으)로 가는 문` }; if (a && Math.hypot(a.x - P.x, a.z - P.z) < 2.1) best = { kind: 'altar', a, label: a.won ? '잠든 제단 · 다시 도전' : a.lock ? '침묵하는 제단' : '깨어난 제단' }; }
    for (const m of this.mons) if (m.boss) { const d = Math.hypot(m.x - P.x, m.z - P.z); if (d < 3) best = { kind: 'boss', m, label: `${m.def.ko}에게 도전` }; }
    { const q = this.G.story.near(P); if (q && (!best || (best.kind === 'npc' && q.d < Math.hypot(best.n.x - P.x, best.n.z - P.z)) || (best.kind === 'range' && q.d < 1.2))) best = q; }
    return best;
  }
  openChest(c) { c.opened = true; c.opening = true; c.glow.visible = false; this.fx.burst(c.x, this.heightAt(c.x, c.z) + .6, c.z, 30, { speed: 3, color: '#ffe8a0', size: .25, g: -3, life: .9 }); audio.play('chest'); }
  updateCamera(dt) {
    const P = this.p; const tgt = new THREE.Vector3(P.x, P.y + .8, P.z);
    const off = new THREE.Vector3(0, 12.5, 17.5); const want = tgt.clone().add(off);
    if (!this.camInit) { this.camPos.copy(want); this.camInit = true; }
    this.camPos.lerp(want, 1 - Math.exp(-dt * 4)); this.cam.position.copy(this.camPos); this.cam.lookAt(this.camPos.x - off.x, this.camPos.y - off.y, this.camPos.z - off.z);
    this.G.engine.focus(off.length(), .0022, .01); this.scene.userData.air.p = [P.x, P.z]; CUT.uKP.value.set(P.x, P.y + .9, P.z); CUT.uKC.value.copy(this.cam.position);
    this.dayT = (this.dayT || 0) - dt; if (this.dayT <= 0) { this.dayT = .2; applyDay(this.R, daylight(this.R.theme, this.id, hourOf(this.G.save, this.id))); }
    placeSun(this.R.sun, this.R.day.dir, P.x, P.y, P.z - 5);
    this.fx.setScale(innerHeight); this.weather.p.setScale(innerHeight);
  }
  drawMinimapBase() {
    const m = this.map; const c = document.createElement('canvas'); c.width = m.W * 3.5; c.height = m.D * 3.7; const x = c.getContext('2d');
    const sx = c.width / m.W, sz = c.height / m.D;
    m.each((cx, cz, cell) => { let col; if (cell.t === 'void') col = '#0a0a12'; else if (cell.t === 'w' && !cell.deck) col = this.id === 'dragon' ? '#a03a1a' : '#2a5a7a'; else if (cell.deck) col = '#8a6a44'; else if (cell.blk) col = '#2a3424'; else if (cell.path) col = '#a89070'; else { const l = 30 + Math.max(-4, Math.min(8, cell.h)) * 4; col = `hsl(${this.id === 'snow' ? 210 : this.id === 'arena' ? 42 : this.id === 'plains' || this.id === 'western' || this.id === 'dragon' ? 25 : 95},${this.id === 'snow' ? 15 : 30}%,${l}%)`; } x.fillStyle = col; x.fillRect(cx * sx, cz * sz, sx + .5, sz + .5); });
    return { c, sx, sz };
  }
  drawMinimap(ctx) {
    const M = this.minimap; ctx.clearRect(0, 0, 168, 126); ctx.drawImage(M.c, 0, 0, 168, 126); const kx = 168 / this.map.W, kz = 126 / this.map.D;
    for (const n of this.npcs) { ctx.fillStyle = '#f0e0a0'; ctx.fillRect(n.x * kx - 1.5, n.z * kz - 1.5, 3, 3); }
    for (const o of this.storyPts || []) if (o.main || (o.fresh && !o.id.startsWith('lm_'))) { ctx.fillStyle = o.main ? '#ffe070' : '#9ad0ff'; ctx.beginPath(); ctx.arc(o.x * kx, o.z * kz, o.main ? 3.4 : 2, 0, 7); ctx.fill(); }
    for (const c of this.chests) if (!c.opened) { ctx.fillStyle = '#ffcc40'; ctx.fillRect(c.x * kx - 2, c.z * kz - 2, 4, 4); }
    for (const m of this.mons) { ctx.fillStyle = m.boss ? '#ff4040' : '#e07070'; const s = m.boss ? 6 : 3; ctx.fillRect(m.x * kx - s / 2, m.z * kz - s / 2, s, s); }
    if (this.portal) { ctx.fillStyle = '#c0a0ff'; ctx.fillRect(this.portal.x * kx - 2.5, this.portal.z * kz - 2.5, 5, 5); } if (this.altar) { ctx.fillStyle = this.altar.lock ? '#807a90' : this.altar.c; ctx.beginPath(); ctx.arc(this.altar.x * kx, this.altar.z * kz, 3.4, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.stroke(); }
    for (const e of this.exits) { ctx.fillStyle = '#80d0ff'; ctx.fillRect(e.side === 'west' ? 0 : 164, e.z * kz - 4, 4, 8); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(this.p.x * kx, this.p.z * kz, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.stroke();
  }
  dispose() { releaseScene(this.scene); }
}
function markCanvas() { const c = document.createElement('canvas'); c.width = 8; c.height = 11; const x = c.getContext('2d'); x.fillStyle = '#2a1a0a'; x.fillRect(2, 0, 4, 8); x.fillRect(2, 9, 4, 2); x.fillStyle = '#ffffff'; x.fillRect(3, 1, 2, 6); x.fillRect(3, 9, 2, 1); return c; }
// See-through cutout: dither away anything between the camera and the player (HD-2D style occlusion fade).
const CUT = { uKP: { value: new THREE.Vector3() }, uKC: { value: new THREE.Vector3() } };
function applyCutout(scene) {
  scene.traverse(o => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      if (!(m.isMeshLambertMaterial || m.userData.shade) || m.userData.cut) continue; m.userData.cut = true;
      const shade = m.userData.shade; m.onBeforeCompile = sh => {
        if (shade) shade(sh);
        sh.uniforms.uKP = CUT.uKP; sh.uniforms.uKC = CUT.uKC;
        sh.vertexShader = 'varying vec3 vKW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 kwp = vec4(transformed, 1.0);\n #ifdef USE_INSTANCING\n kwp = instanceMatrix * kwp;\n #endif\n vKW = (modelMatrix * kwp).xyz;');
        sh.fragmentShader = 'uniform vec3 uKP; uniform vec3 uKC; varying vec3 vKW;\nfloat kBayer(vec2 p){ vec2 q = mod(floor(p), 4.0); int i = int(q.x + q.y * 4.0); float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.; for(int k=0;k<16;k++){ if(k==i) return (m[k]+.5)/16.; } return .5; }\n' +
          sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n { vec3 kd = uKC - uKP; float kL = length(kd); vec3 kdir = kd / max(kL, .001); vec3 kr = vKW - uKP; float kt = dot(kr, kdir);\n if (kt > 1.2 && kt < kL) { float krad = min(3.2, (kt - 1.2) * 1.1); float kdist = length(kr - kdir * kt); float ka = smoothstep(krad * .55, krad, kdist); if (kBayer(gl_FragCoord.xy) > ka * .9 + .1 && kdist < krad) discard; } }');
      };
      const ck = shade ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => 'kcut' + ck; m.needsUpdate = true;
    }
  });
}