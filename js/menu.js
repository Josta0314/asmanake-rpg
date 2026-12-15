// Title-screen backdrop (PART 35): the game's own Emerald Forest stage, re-lit as night around a campfire.
// It is a real 3D scene from world.js (same terrain, trees, rocks, grass); nothing here takes input or starts play.
import * as THREE from 'three';
import { buildRegion, ARENA_ORIGIN } from './world.js';
import { Actor, Particles, Weather } from './engine.js';
import { glowTex } from './textures.js';
import { titleStars } from './stages.js';

export class MenuScene {
  constructor(G) {
    const R = this.R = buildRegion('forest', G.save || { flags: {} }, true);
    const S = this.scene = R.scene; this.t = 0;
    const O = this.O = new THREE.Vector3(ARENA_ORIGIN.x + 6, 0, ARENA_ORIGIN.z - 4.5); // camp sits at the forest edge
    // night: dim moonlight, dark green fog, sky dome hidden
    S.traverse(o => { if (o.geometry && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius >= 300) o.visible = false; });
    S.background = new THREE.Color('#05090a'); S.fog = new THREE.FogExp2('#0a1418', .03); S.userData.air = null; // the camp keeps its own night air
    R.sun.color.set('#9ab8f0'); R.sun.intensity = 1.5; R.sun.position.set(O.x - 14, 18, O.z + 16); R.sun.target.position.copy(O);
    R.hemi.color.set('#5a70a8'); R.hemi.groundColor.set('#10140c'); R.hemi.intensity = .55;
    S.children.filter(o => o.isMesh && o.material && o.material.transparent && o.material.opacity < .5 && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.height === 16).forEach(o => o.visible = false); // daylight shafts
    // clearing at the forest edge: trees and rocks around the camp (same low-poly look as the world's oaks)
    { const bark = new THREE.MeshLambertMaterial({ color: '#4a3826' }), leafM = new THREE.MeshLambertMaterial({ color: '#4aa83a', emissive: '#061206', flatShading: true }), rockM = new THREE.MeshLambertMaterial({ color: '#6a665c', flatShading: true });
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const spots = [[-6.5, -4], [-4, -6.5], [-1, -8], [2.5, -7], [5.5, -5.5], [7.5, -3], [-8.5, -1], [9, -.5], [-3, -10], [4.5, -10.5], [0.5, -12], [-7, -9], [8, -9]];
      for (const [dx, dz] of spots) { const s = .9 + rnd() * .6, x = O.x + dx, z = O.z + dz, th = 2.4 * s, gy = (R.map.at(x, z) || { h: 0 }).h;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(.16 * s, .28 * s, th, 7), bark); tr.position.set(x, gy + th / 2, z); tr.castShadow = true; S.add(tr);
        for (let i = 0; i < 5; i++) { const lf = new THREE.Mesh(new THREE.IcosahedronGeometry((.9 + rnd() * .5) * s, 1), leafM); lf.position.set(x + (rnd() - .5) * 1.5 * s, gy + th + (rnd() - .2) * 1.2 * s, z + (rnd() - .5) * 1.2 * s); lf.rotation.set(rnd() * 6, rnd() * 6, 0); lf.castShadow = true; S.add(lf); } }
      for (const [dx, dz, r] of [[-3.2, -1.5, .5], [3.6, -2.2, .7], [-5, 1.5, .4], [4.8, 1.8, .45], [1.2, -3.6, .35]]) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockM); rk.position.set(O.x + dx, (R.map.at(O.x + dx, O.z + dz) || { h: 0 }).h + r * .5, O.z + dz); rk.scale.y = .7; rk.rotation.y = rnd() * 6; rk.castShadow = rk.receiveShadow = true; S.add(rk); }
      const log2 = new THREE.Mesh(new THREE.CylinderGeometry(.22, .25, 1.8, 8), bark); log2.rotation.z = Math.PI / 2; log2.position.set(O.x + 1.9, .22, O.z + 1.9); log2.rotation.y = -.4; log2.castShadow = true; S.add(log2); } // a log seat
    // campfire: stone ring, crossed logs, animated flame sprites, flickering light, sparks
    const fire = this.fire = new THREE.Group(); fire.position.set(O.x, 0, O.z + 1.2); S.add(fire);
    const stone = new THREE.MeshLambertMaterial({ color: '#5a5650' }), log = new THREE.MeshLambertMaterial({ color: '#4a3220' });
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(.17, 0), stone); st.position.set(Math.cos(a) * .55, .08, Math.sin(a) * .55); st.scale.set(1, .7, 1); st.castShadow = true; fire.add(st); }
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .8, 6), log); l.rotation.set(Math.PI / 2 - .5, i * Math.PI / 2 + .4, 0); l.position.y = .18; fire.add(l); }
    const ember = new THREE.Mesh(new THREE.CircleGeometry(.35, 16), new THREE.MeshBasicMaterial({ color: '#ff6a20', toneMapped: false })); ember.rotation.x = -Math.PI / 2; ember.position.y = .03; fire.add(ember);
    this.flames = []; const fm = c => new THREE.SpriteMaterial({ map: glowTex(c, 64, .25), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(fm(i < 3 ? 'rgba(255,200,90,0.95)' : 'rgba(255,110,30,0.8)')); s.position.set((Math.random() - .5) * .25, .35, (Math.random() - .5) * .2); fire.add(s); this.flames.push({ s, ph: Math.random() * 6, k: i < 3 ? .7 : 1 }); }
    const halo = new THREE.Sprite(fm('rgba(255,140,50,0.35)')); halo.scale.set(3.4, 2.4, 1); halo.position.y = .7; fire.add(halo); this.halo = halo;
    this.light = new THREE.PointLight('#ff9a4a', 9, 11, 1.7); this.light.position.set(0, .9, 0); this.light.castShadow = true; this.light.shadow.mapSize.set(512, 512); fire.add(this.light);
    this.sparks = new Particles(160, { additive: true }); S.add(this.sparks.points);
    // fireflies drifting through the trees
    this.flies = new Weather('fireflies', 140); this.flies.box = [26, 6, 16]; S.add(this.flies.p.points);
    // the hero resting by the fire (player's own sprite; no control is attached)
    this.actor = new Actor(G.playerSheet); this.actor.group.position.set(O.x - 1.35, 0, O.z + 1.5); this.actor.setFrame('side', 'idle0', false); S.add(this.actor.group);
    this.cam = new THREE.PerspectiveCamera(38, 1, .3, 600);
  }
  // the knives of whoever has seen the ending
  sky() { let o = null; try { o = JSON.parse(localStorage.getItem('fl_sky') || 'null'); } catch { } if (this.stars) { this.scene.remove(this.stars); this.stars = null; } if (o && o.n > 0) this.stars = titleStars(this.scene, this.O, +o.n); }
  setHero(sheet) { this.actor.setSheet(sheet); }
  update(dt, engine) {
    this.t += dt; const t = this.t; if (this.stars) this.stars.rotation.z += dt * .012;
    for (const f of this.flames) { const k = (t * 1.6 + f.ph) % 1; f.s.position.y = .25 + k * .9 * f.k; const sc = (1 - k) * .9 * f.k + .2; f.s.scale.set(sc * .8, sc * 1.25, 1); f.s.material.opacity = 1 - k; f.s.position.x = Math.sin(t * 3 + f.ph) * .08 * (1 - k); }
    this.light.intensity = 8 + Math.sin(t * 9.3) * 1.2 + Math.sin(t * 23.7) * .8 + Math.random() * .6; this.halo.material.opacity = .8 + Math.sin(t * 7) * .1;
    if (Math.random() < dt * 14) { const p = this.fire.position; this.sparks.emit(p.x + (Math.random() - .5) * .3, .5, p.z + (Math.random() - .5) * .3, (Math.random() - .5) * .3, 1.2 + Math.random() * 1.2, (Math.random() - .5) * .3, 1.4 + Math.random(), .07, Math.random() < .5 ? '#ffb040' : '#ff7020', { g: .2 }); }
    this.sparks.update(dt); this.R.anim.forEach(f => f(dt, t));
    this.actor.setFrame('side', 'idle' + (Math.floor(t * 1.2) % 2), false);
    // slow cinematic drift around the fire; composition keeps the title area (top) dark and the fire low-centre
    const O = this.O, a = Math.sin(t * .05) * .22;
    this.cam.position.set(O.x + Math.sin(a) * 8.5, 2.2 + Math.sin(t * .11) * .15, O.z + 1.2 + Math.cos(a) * 8.5); this.cam.lookAt(O.x, 2.6, O.z - 3);
    this.flies.update(dt, new THREE.Vector3(O.x, 1.8, O.z - 2), 0);
    this.sparks.setScale(innerHeight); this.flies.p.setScale(innerHeight);
    engine.focus(9.5, .002, .008);
  }
}
