// Creature AI for the bestiary. A creature notices, watches, closes in or keeps away, defends, uses named moves, recovers.
// Its personality decides distances, pauses and preferences; its own move list (bestiary.js) decides what it can actually do.
// Every attack has a visible wind-up and a label; everything that blocks a knife says so.
import * as THREE from 'three';
import { glowTex } from './textures.js';
import { audio } from './audio.js';
import { GRADES } from './bestiary.js';

// near = the distance it likes, gap = pause between actions, wu = wind-up, guard/hide = liking for defensive and trick moves, sway = how restlessly it moves
const P = {
  timid:      { near: 10.5, gap: 2.5, wu: 1.2, guard: 1, trick: 2.2, sway: 1.6, flee: 6 },
  curious:    { near: 6.5, gap: 2.2, wu: 1.25, guard: .6, trick: 1, sway: 2.6 },
  defensive:  { near: 8, gap: 2.4, wu: 1.3, guard: 2.4, trick: 1, sway: .5 },
  aggressive: { near: 5.6, gap: 1.35, wu: 1.02, guard: .5, trick: .8, sway: 1.1 },
  magical:    { near: 9, gap: 2, wu: 1.15, guard: .8, trick: 2.4, sway: 1.8 },
  elite:      { near: 6.8, gap: 1.75, wu: 1.1, guard: 1.2, trick: 1.4, sway: 1.2 },
};
const TRICK = ['blink', 'vanish', 'decoy', 'burrow', 'trap', 'pull'];
const DEF = ['guard', 'heal', 'shield'];
export class MonBrain {
  constructor(B, ATK) {
    this.B = B; this.ATK = ATK; this.def = B.def; this.p = P[B.def.ai] || P.curious; this.hist = []; this.queue = []; this.heals = 0; this.decoys = []; this.traps = []; this.seen = {}; this.alertT = 0; this.gap = 1.1; this.swayT = 0; this.swayX = 0; this.reborn = false; this.guarding = false; this.hidden = false; this.t = 0;
    B.mon.state = 'notice'; B.mon.st = 0; this.moves = B.def.moves.map(([k, label, o]) => ({ ...ATK[k], key: k, label, ...o }));
    const G = GRADES[this.def.grade] || GRADES.NORMAL; this.G = G; this.entrance();
  }
  say(txt, col = '#ffb0a0', big = false, up = .95) { const B = this.B; B.floatText(B.mon.x, B.mon.y + Math.min(5.5, B.rig.H * B.S * up), txt, col, big); }
  // ---------- entrance by grade ----------
  entrance() {
    const B = this.B, m = B.mon, g = this.def.grade, c = B.rare ? '#ffe98a' : this.G.color; audio.voice(this.def.voice, 'spawn');
    if (g === 'NORMAL' && !B.rare) { B.fxN.burst(m.x, .2, 0, 10, { speed: 2, color: '#d8d0b8', size: .3, g: 1, life: .5 }); return; }
    const ring = (r0, dur, y = .06) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0 * .86, r0, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); q.rotation.x = -Math.PI / 2; q.position.set(m.x, y, 0); B.root.add(q); (this.ents = this.ents || []).push({ q, t: 0, dur, y }); return q; };
    ring(1.4, 1.2); if (g !== 'UNCOMMON') { const L = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 9), new THREE.MeshBasicMaterial({ map: glowTex(c, 64), color: c, transparent: true, opacity: .6, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); L.position.set(m.x, 4, -.2); B.root.add(L); (this.ents = this.ents || []).push({ q: L, t: 0, dur: 1.4, col: true }); }
    if (g === 'ELITE') { B.G.engine.shake = .5; audio.play('slam', .7); ring(2.6, 1.5); } if (g === 'LEGENDARY') { ring(2.4, 2, 5).userData.fall = true; audio.play('magic', .7); } if (g === 'MYTHIC') { for (let i = 0; i < 5; i++) ring(1 + i * .7, 1.6 + i * .25, .06 + i * .9); audio.play('magic', .5); B.G.engine.flash(.4, c); }
    if (g !== 'UNCOMMON' || B.rare) this.say((B.rare ? '희귀 개체! ' : '') + `${this.G.ko} · ${this.def.name}`, c, true, 1.05); if (B.rare) audio.voice(this.def.voice, 'rare');
  }
  // ---------- choice ----------
  pick() {
    const B = this.B, m = B.mon, d = m.x - B.player.x, h = this.hist; const w = this.moves.map((A, i) => {
      let k = 1; if (A.fam === 'rebirth') return 0; if (TRICK.includes(A.fam)) k *= this.p.trick; if (DEF.includes(A.fam)) k *= this.p.guard;
      if (A.fam === 'heal' && (m.hp > m.max * .75 || this.heals >= 2)) return 0; if (A.fam === 'guard' && this.def.drops && B.rig.parts.some(q => q.armor && q.broken)) return 0; // a broken shield cannot be raised
      if (A.fam === 'decoy' && this.decoys.length) return 0; if (A.fam === 'trap' && this.traps.length) return 0; if (A.fam === 'area') k *= d < 7.5 ? 2 : .25; if (A.fam === 'proj' || A.fam === 'beam' || A.fam === 'sky') k *= d > 7 ? 1.6 : .9; if (A.fam === 'melee') k *= d > 4.5 ? 1.3 : .8;
      if (this.p.flee && d < 6 && TRICK.includes(A.fam)) k *= 2; if (h[h.length - 1] === i) k *= .12; if (h[h.length - 2] === i) k *= .55; return k; });
    let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0 && w[i] > 0) return i; } return 0;
  }
  begin(i, quick = 1) {
    const B = this.B, m = B.mon, A = this.moves[i]; this.hist.push(i); if (this.hist.length > 6) this.hist.shift(); this.cur = A; this.seen[A.label] = (this.seen[A.label] || 0) + 1;
    m.atk = A.key; m.A = A; B.pose = ['melee', 'area', 'wave'].includes(A.fam) ? 'swing' : 'cast'; m.dmg = this.def.atk.dmg; m.st = 0; m.hitDone = false;
    if (A.fam === 'guard') { m.state = 'guard'; this.guarding = true; this.gHit = 0; this.say(A.label, '#8ab0ff'); audio.play('metal', .7); return; }
    if (['heal', 'blink', 'vanish', 'burrow', 'decoy', 'trap', 'pull'].includes(A.fam)) { m.state = 'special'; this.sp = {}; this.say('! ' + A.label, A.fam === 'heal' ? '#a0ffb0' : '#d8c0ff'); audio.voice(this.def.voice, 'special'); return; }
    m.state = 'windup'; m.windup = Math.max(.8, this.p.wu * quick / (m.enr ? 1.12 : 1)); if (A.fam === 'mark' || A.fam === 'sky') B.placeMarks(A); audio.play('warn'); audio.voice(this.def.voice, 'attack'); this.say('! ' + A.label);
  }
  next() { // after an action: the second half of a combo, or a pause
    const m = this.B.mon; if (this.queue.length) { this.begin(this.queue.shift(), .78); return; } m.state = 'recover'; m.st = 0; m.A = null; this.recT = this.lastCombo ? 1.5 : 1; this.lastCombo = false; this.gap = this.p.gap * (.85 + Math.random() * .35) / (this.B.rare ? 1.2 : 1);
  }
  decide() {
    const C = this.def.combos, rare = this.B.rare; if (C && Math.random() < (this.B.mon.hp < this.B.mon.max * .5 ? .75 : .45)) { const c = C[Math.floor(Math.random() * C.length)]; if (c.every(i => this.ok(i))) { this.queue = c.slice(1); this.lastCombo = true; this.say('연속 행동', '#ffd060', true, 1.1); this.begin(c[0]); return; } }
    const i = this.pick(); if (rare && Math.random() < .4) { const j = this.pick(); if (j !== i && this.ok(j)) { this.queue = [j]; this.lastCombo = true; } } this.begin(i);
  }
  ok(i) { const f = this.moves[i].fam; return !(f === 'decoy' && this.decoys.length) && !(f === 'heal' && this.heals >= 2) && !(f === 'guard' && this.B.rig.parts.some(q => q.armor && q.broken)); }
  // ---------- per frame: returns true while walking ----------
  update(dt, spd) {
    const B = this.B, m = B.mon, pl = B.player; this.t += dt; const d = m.x - pl.x; const hi = m.home + 3, lo = pl.x + 3.2 + B.rig.W * B.S * .18;
    switch (m.state) {
      case 'notice': if (m.st > .9) { m.state = 'idle'; m.st = 0; } return false;
      case 'idle': case 'move': { // observe, keep the favourite distance, sway
        this.gap -= dt * spd; this.swayT -= dt; if (this.swayT <= 0) { this.swayT = .9 + Math.random() * 1.6; this.swayX = (Math.random() - .5) * this.p.sway * 2; }
        let near = this.p.near + this.swayX + (this.def.ai === 'curious' ? Math.sin(this.t * .7) * 2 : 0); const scared = this.p.flee && d < this.p.flee; if (scared) near += 3; const want = Math.max(lo, Math.min(hi, pl.x + near)); let mv = false; m.run = scared || Math.abs(want - m.x) > 3;
        if (Math.abs(want - m.x) > .35) { m.x += Math.sign(want - m.x) * Math.min(Math.abs(want - m.x), (this.def.speed || 1.5) * (m.run ? 1.5 : .8) * spd * dt); mv = true; m.state = 'move'; } else m.state = 'idle';
        if (m.fly) m.y += (m.baseY + Math.sin(B.t * 1.7) * .45 - m.y) * Math.min(1, dt * 4); if (this.gap <= 0 && pl.state !== 'dead' && !B.ended) this.decide(); return mv; }
      case 'windup': if (m.st >= m.windup) { m.state = 'attack'; m.st = 0; B.startAttack(); } return false;
      case 'attack': { const mv = B.runAttack(dt); if (m.state === 'recover') this.next(); return mv; }
      case 'guard': return this.runGuard(dt);
      case 'special': return this.runSpecial(dt);
      case 'recover': { if (m.st > this.recT) { m.state = 'idle'; m.st = 0; } const back = Math.max(lo, Math.min(hi, pl.x + this.p.near)); if (m.st > .45 && Math.abs(back - m.x) > .4) { m.x += Math.sign(back - m.x) * Math.min(5, Math.abs(back - m.x) * 2.4) * dt; if (m.fly) m.y += (m.baseY - m.y) * dt * 3; return true; } if (m.fly && m.st > .3) m.y += (m.baseY - m.y) * dt * 3; return false; }
    }
    return false;
  }
  runGuard() { const m = this.B.mon, A = this.cur; if (m.st > A.dur) { this.guarding = false; if (A.counter) { const i = this.moves.findIndex(x => x.fam !== 'guard' && !DEF.includes(x.fam) && !TRICK.includes(x.fam)); this.queue = []; this.begin(Math.max(0, i), .82); this.lastCombo = true; } else this.next(); } return false; }
  blocked() { this.gHit++; this.B.floatText(this.B.mon.x, this.B.mon.y + 2, '방어 중', '#8ab0ff'); }
  puff(c, n = 22) { const B = this.B, m = B.mon; B.fx.burst(m.x, m.y + 1.1, .3, n, { speed: 3, color: c, size: .34, g: 0, life: .6 }); }
  hide(on) { this.hidden = on; this.B.mesh.visible = !on; this.B.blob.visible = !on; }
  runSpecial(dt) {
    const B = this.B, m = B.mon, A = this.cur, s = this.sp, pl = B.player, t = m.st; const hi = m.home + 3, lo = pl.x + 4;
    switch (A.fam) {
      case 'heal': if (Math.random() < .5) B.fx.emit(m.x + (Math.random() - .5) * 2, m.y + .2, .3, 0, 2, 0, .8, .22, '#a0ffb0'); if (t > 1.9) { this.heals++; const h = Math.round(m.max * A.amt); m.hp = Math.min(m.max, m.hp + h); B.floatText(m.x, m.y + 2.4, '+' + h, '#a0ffb0', true); audio.play('magic', 1.3); this.next(); } return false;
      case 'blink': if (t > .35 && !s.a) { s.a = 1; this.puff(A.color); this.hide(true); audio.play('magic', 1.6); } if (t > .8 && !s.b) { s.b = 1; let x; do { x = Math.max(lo + 1, Math.min(hi, pl.x + 5 + Math.random() * 7)); } while (Math.abs(x - m.x) < 1.5 && hi - lo > 4); m.x = x; this.hide(false); this.puff(A.color); } if (t > 1.15) this.next(); return false;
      case 'vanish': if (t > .45 && !s.a) { s.a = 1; this.puff(A.color, 30); this.hide(true); } if (s.a && !s.b && Math.random() < .35) B.fx.emit(s.x = m.x + (Math.random() - .5), m.y + Math.random() * 1.6, .2, 0, .4, 0, .5, .2, '#ffffff', { alpha: .5 }); if (s.a && !s.b) { const w = Math.max(lo, pl.x + 5.5); m.x += Math.sign(w - m.x) * Math.min(Math.abs(w - m.x), 5 * dt); }
        if (t > 1.5 && !s.b) { s.b = 1; this.hide(false); this.puff(A.color); const i = this.moves.findIndex(x => x.fam === 'melee' || x.fam === 'area' || x.fam === 'proj'); if (!this.queue.length) { this.queue = [Math.max(0, i)]; this.lastCombo = true; } this.next(); } return false;
      case 'burrow': if (t < .5) { if (Math.random() < .6) B.fxN.emit(m.x + (Math.random() - .5), .1, 0, (Math.random() - .5) * 3, 2 + Math.random() * 2, 0, .5, .35, '#a88a60', { g: -7 }); return false; }
        if (!s.a) { s.a = 1; this.hide(true); s.x = m.x; audio.play('ground'); const g = s.ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.1, 28), new THREE.MeshBasicMaterial({ color: '#ff5040', transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); g.rotation.x = -Math.PI / 2; g.position.set(s.x, .05, 0); B.root.add(g); (this.junk = this.junk || []).push(g); }
        if (!s.b) { const k = t - .5; if (k < 1.5) { s.x += Math.sign(pl.x - s.x) * Math.min(Math.abs(pl.x - s.x), 7.5 * dt); B.fxN.emit(s.x + (Math.random() - .5), .05, 0, 0, 1.5 + Math.random(), 0, .4, .3, '#a88a60', { g: -5 }); } else if (!s.lock) { s.lock = 1; s.ring.material.color.set('#ffffff'); audio.play('ui', 1.4); } s.ring.position.x = s.x;
          if (k > 2.05) { s.b = 1; s.t = t; B.root.remove(s.ring); m.x = Math.max(s.x + 1.2, pl.x + 1.6); this.hide(false); B.fxN.burst(s.x, .1, 0, 26, { speed: 5, color: '#b89a6a', size: .4, g: -8, life: .7 }); audio.play('slam', 1.2); B.G.engine.shake = .3; if (Math.abs(pl.x - s.x) < 1.35) B.damagePlayer(m.dmg * (A.hit || 1)); else B.floatText(pl.x, 2, '회피', '#c0f0ff'); } return false; }
        m.y = m.baseY + Math.max(0, Math.sin(Math.min(1, (t - s.t) / .4) * Math.PI)) * 1.4; if (t - s.t > .5) { m.y = m.baseY; this.next(); this.recT = 1.5; } return false;
      case 'decoy': if (t > .6 && !s.a) { s.a = 1; this.puff(A.color, 30); const xs = [0, 1, 2].map(i => Math.max(lo, Math.min(hi, pl.x + 5.2)) + i * 2.6); for (let i = 2; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } m.x = xs[0]; for (const x of xs.slice(1)) { const g = new THREE.Mesh(B.mesh.geometry, B.mmat); g.position.set(x, 0, -.03); B.root.add(g); this.decoys.push({ x, g, t: 0, c: A.color }); B.fx.burst(x, m.y + 1, .3, 14, { speed: 2, color: A.color, size: .3, g: 0, life: .5 }); } audio.play('magic', 1.1); B.floatText(m.x, m.y + 3.4, '진짜는 그림자가 있다', '#d8d0ff'); } if (t > 1.2) this.next(); return false;
      case 'trap': if (t > .5 && !s.a) { s.a = 1; for (const x of [pl.x - .2, pl.x + 3.1]) { const g = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ map: glowTex(A.color, 64), color: A.color, transparent: true, opacity: .25, depthWrite: false, toneMapped: false })); g.scale.set(1.15, .8, 1); g.rotation.x = -Math.PI / 2; g.position.set(x, .05, 0); B.root.add(g); this.traps.push({ x, g, t: 0, tick: 0 }); } audio.play('magic', .8); } if (t > 1.1) this.next(); return false;
      case 'pull': { const on = t > .5 && t < 2.1; pl.push = on ? 2.1 : 0; if (on) { const a = Math.random() * 6.28; B.fx.emit(m.x + Math.cos(a) * 4, m.y + 2 + Math.sin(a) * 2, .3, -Math.cos(a) * 5, -Math.sin(a) * 2.5, 0, .7, .24, '#b06aff'); } if (t > 2.2) { pl.push = 0; this.next(); } return false; }
    }
    this.next(); return false;
  }
  // always running: decoys, traps, entrance effects
  updateFx(dt) {
    const B = this.B, m = B.mon, pl = B.player; for (const e of this.ents || []) { e.t += dt; const k = e.t / e.dur; e.q.material.opacity = Math.max(0, .9 * (1 - k)); if (e.col) e.q.scale.x = Math.max(.05, 1 - k); else if (e.q.userData.fall) e.q.position.y = Math.max(.06, 5 - 5 * k * 1.3); else e.q.scale.setScalar(1 + k * .8); if (k >= 1) { B.root.remove(e.q); e.dead = true; } } if (this.ents) this.ents = this.ents.filter(e => !e.dead);
    for (const q of this.decoys) { q.t += dt; q.g.position.set(q.x + Math.sin(q.t * 1.3) * .2, B.mesh.position.y, -.03); q.g.visible = !this.hidden; if (q.t > 6.5 || m.state === 'dead') this.popDecoy(q, false); } this.decoys = this.decoys.filter(q => !q.dead);
    for (const q of this.traps) { q.t += dt; q.tick -= dt; const arm = q.t > 1; q.g.material.opacity = arm ? .75 + .2 * Math.sin(q.t * 9) : .2 + .3 * q.t; if (arm && q.tick <= 0 && Math.abs(pl.x - q.x) < 1.15 && pl.inv <= 0 && pl.state !== 'dodge') { q.tick = .9; B.damagePlayer(this.def.atk.dmg * .5); } if (q.t > 6 || m.state === 'dead') { q.dead = true; B.root.remove(q.g); } } this.traps = this.traps.filter(q => !q.dead);
  }
  popDecoy(q, byKnife) { if (q.dead) return; q.dead = true; this.B.root.remove(q.g); this.B.fx.burst(q.x, this.B.mon.y + 1, .3, 20, { speed: 3, color: q.c, size: .3, g: 0, life: .5 }); if (byKnife) { this.B.floatText(q.x, this.B.mon.y + 2.6, '분신이었다', '#d8d0ff'); audio.play('magic', 1.8); } }
  // a weak-point hit breaks healing and rebirth; returns true if it interrupted something
  onHit(weak) { const m = this.B.mon; if (m.state === 'rebirth') { this.rb--; this.B.floatText(m.x, m.y + 2.6, this.rb > 0 ? `불씨가 흔들린다 (${this.rb})` : '불씨가 꺼졌다!', '#ffd060', true); if (this.rb <= 0) { this.B.kill(); } return true; } if (weak && m.state === 'special' && this.cur && this.cur.fam === 'heal') { this.say('회복을 끊었다!', '#ffe080', true); this.queue = []; m.state = 'recover'; m.st = 0; this.recT = 1.3; return true; } return false; }
  // the phoenix: once, instead of dying
  tryRebirth() { const A = this.moves.find(x => x.fam === 'rebirth'); if (!A || this.reborn) return false; this.reborn = true; this.stop(); const m = this.B.mon; m.state = 'rebirth'; m.st = 0; this.rb = 3; this.rbAmt = A.amt; m.hp = 1; this.say('재의 불씨 — 세 번 맞혀 막아라!', '#ffd060', true); audio.play('fire', .8); return true; }
  runRebirth() { const B = this.B, m = B.mon; if (Math.random() < .8) B.fx.emit(m.x + (Math.random() - .5) * 2.4, m.y + Math.random(), .3, 0, 3, 0, .7, .35, '#ffc050'); if (m.st > 3.8) { m.hp = Math.round(m.max * this.rbAmt); m.state = 'notice'; m.st = 0; this.gap = 1; this.say('재생!', '#ffe080', true); audio.voice(this.def.voice, 'rare'); B.G.engine.flash(.4, '#ffd060'); } }
  stop() { this.queue = []; this.guarding = false; if (this.hidden) this.hide(false); for (const g of this.junk || []) this.B.root.remove(g); this.junk = []; this.B.player.push = 0; const m = this.B.mon; m.A = null; if (!m.fly) m.y = m.baseY; }
  clear() { this.stop(); this.decoys.forEach(q => this.popDecoy(q, false)); this.traps.forEach(q => this.B.root.remove(q.g)); this.decoys = []; this.traps = []; }
}
