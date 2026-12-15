// A throwing scene that belongs to the story: the first knife in the yard, the three knives with 하슬, 미루's first throw,
// and the one throw that answers the darkest night. Same physics, aiming and impacts as the training range.
import * as THREE from 'three';
import { Range } from './range.js';
import { Actor } from './engine.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
export class StoryRange extends Range {
  // o: { region, dists: [m | 0 = no target], R, note(S) → html, people: [{sheet,x,z,flip}], vanish, after(S, i, hit) → promise|void, skew, onDone }
  constructor(G, o) {
    super(G, { mode: 'story', region: o.region, o, onEnd: () => o.onDone && o.onDone(this) }); this.isStory = true;
    this.people = (o.people || []).map(p => { const a = new Actor(p.sheet, { lean: .06 }); a.group.position.set(p.x, 0, p.z || -.5); a.setFrame(p.dir || 'side', 'idle0', !!p.flip); this.root.add(a.group); return a; });
    if (o.sheet) { this.actor.setSheet(o.sheet); } this.foeScore = 0; this.foeThrown = 0; this.wide = false; this.fly = [];
  }
  get o() { return this.cfg.o; }
  setup() { this.maxThrows = this.o.dists.length; this.knivesLeft = Infinity; this.distIdx = 0; }
  newTarget() {
    super.newTarget(); const d = this.o.dists[Math.min(this.thrown, this.o.dists.length - 1)], T = this.target; this.none = !d; T.grp.visible = !!d; T.x = d || 16; T.y = T.y0 = 1.5; T.R = this.o.R || .6; T.grp.position.x = T.x; T.face.scale.setScalar(T.R / .55); this.wind = 0;
  }
  frame() { const f = super.frame(); if (this.none) { f.x1 = 16; f.y1 = 8; } return f; }
  collide(s, live) { return this.none ? this.groundHit(s) : super.collide(s, live); }
  throwKnife() { if (this.holding || this.ended || this.G.dialogOpen) return; super.throwKnife(); }
  canThrow() { return super.canThrow() && !this.holding; }
  onThrow(k) {
    super.onThrow(k); if (k && this.o.skew) { k.s.vx *= .72; k.s.vy = Math.abs(k.s.vy) * 1.25 + 4.5; } if (this.o.breath) audio.play('breath'); this.holding = true;
  }
  onKnifeResult(k, res) {
    const near = k.s.near ?? 99; if ((res.type === 'ground' || res.type === 'lost') && !this.none && near > 2.6) this.wide = true;
    if (this.none) { this.showGrade('', ''); $('grade').classList.add('hidden'); this.registerMiss(); this.afterThrow(false); } else super.onKnifeResult(k, res);
    if (this.o.vanish && (res.type === 'ground' || res.type === 'lost')) { k.mesh.visible = false; if (k.trail) k.trail.m.visible = false; }
  }
  // 하슬's knife: the same arc, turning the other way
  foe(ring) { const T = this.target; this.foeThrown++; return new Promise(r => { const m = new THREE.Mesh(this.knifeGeo, new THREE.MeshBasicMaterial({ map: this.knifeTex, transparent: true, alphaTest: .4, side: THREE.DoubleSide, color: '#c8b0ff' })); this.root.add(m); audio.play('throw', .8); const up = (10 - ring) * .055 * (Math.random() < .5 ? 1 : -1); this.fly.push({ m, t: 0, x1: T.x - .22, y1: T.y + up, r: () => { this.foeScore += ring; audio.play('wood'); r(); } }); if (this.people[0]) { this.people[0].setFrame('side', 'throw', false); setTimeout(() => this.people[0] && this.people[0].setFrame('side', 'idle0', false), 400); } }); }
  async afterThrow(hit) {
    if (this._busyAfter) return; this._busyAfter = true; const i = this.thrown - 1; await new Promise(r => setTimeout(r, 500)); if (this.o.after && !this.ended) await this.o.after(this, i, hit); this._busyAfter = false; if (this.ended) return;
    if (this.stop || this.thrown >= this.maxThrows) return this.end(true); this.newTarget(); this.holding = false;
  }
  updateWorld(dt) { super.updateWorld(dt); if (this.none && this.target) { this.target.hitMark.visible = false; } this.fly = this.fly.filter(f => { f.t += dt; const u = Math.min(1, f.t / .62); f.m.position.set(.4 + (f.x1 - .4) * u, 1.6 + (f.y1 - 1.6) * u + Math.sin(u * Math.PI) * .7, .2); f.m.rotation.z = u >= 1 ? 0 : u * 18.85; if (u >= 1) { f.r(); return false; } return true; }); }
  updateHud() { const h = this.o.note ? this.o.note(this) : ''; if (h !== this._hud) { this._hud = h; $('b-mode').innerHTML = h; } this.G.ui.aimReadout(this); }
  end() { if (this.ended) return; this.ended = true; setTimeout(() => this.cfg.onEnd(), 500); }
}
