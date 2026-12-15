// Monster & boss battles built on the shared throwing stage.
import { sunDepth } from './daylight.js';
import * as THREE from 'three';
import { ThrowScene } from './throwscene.js';
import { buildRig, updateRig, drawRig, drawGlow, hitTest, nearDist, apply, rigBounds } from './monsters.js';
import { canvasTex, glowTex } from './textures.js';
import { MONSTERS, BOSSES } from './data.js';
import { grade, bounce, tipOf, pommelOf, GRADE_MULT, KNIFE_LEN } from './physics.js';
import { audio } from './audio.js';
import { BossBrain } from './bossai.js';
import { bossHitBase, bossAssist } from './data.js';
import './bossnew.js';
import { MonBrain } from './monai.js';
import { GRADES } from './bestiary.js';
import { Arena } from './arenas.js';
import { Cine } from './cinema.js';

const $ = id => document.getElementById(id);
// HD-2D sprite material: scene-lit pixel art with a 1-2 texel warm rim on the sun side, a cool back-rim on the other,
// a glow map for weak spots, reduced fog (the monster must read against hazy backdrops) and a pixel dissolve on death.
function spriteMat(tex, emTex, W, H, T) {
  const m = new THREE.MeshLambertMaterial({ map: tex, emissiveMap: emTex, emissive: '#ffffff', emissiveIntensity: 1, alphaTest: .4, side: THREE.DoubleSide });
  const sx = (T && T.sun && T.sun[0]) || -.5; /* uv.x is mirrored on the quad: screen-left = +u */
  const U = m.userData.U = { uTx: { value: new THREE.Vector2(1 / W, 1 / H) }, uLD: { value: new THREE.Vector2(sx < 0 ? .55 : -.55, .83) },
    uRim: { value: new THREE.Color((T && T.sunCol) || '#fff1d6') }, uBack: { value: new THREE.Color((T && T.hemi && T.hemi[0]) || '#c8d8ff').lerp(new THREE.Color('#9ec4ff'), .55) }, uRimK: { value: 1 }, uFogK: { value: .4 }, uDis: { value: 0 }, uEdge: { value: new THREE.Color('#ffb060') } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uTx; uniform vec2 uLD; uniform vec3 uRim; uniform vec3 uBack; uniform vec3 uEdge; uniform float uRimK; uniform float uFogK; uniform float uDis;')
      .replace('#include <opaque_fragment>', `
        {
          vec2 d = uLD * uTx;
          float a1 = texture2D(map, vMapUv + d).a, a2 = texture2D(map, vMapUv + d * 2.0).a, b1 = texture2D(map, vMapUv - d).a;
          float rim = clamp(step(a1, .4) + step(a2, .4) * .5, 0., 1.);
          float back = step(b1, .4) * (1. - rim);
          float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
          outgoingLight += uRim * rim * uRimK * (.42 - lum * .25);
          outgoingLight += uBack * back * uRimK * .24;
          if (uDis > 0.) {
            vec2 cell = floor(vMapUv / uTx);
            float n = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453) * .75 + (1. - vMapUv.y) * .25;
            if (n < uDis) discard;
            if (n < uDis + .07) outgoingLight = uEdge * 2.2;
          }
        }
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        #ifdef FOG_EXP2
          float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
        #else
          float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
        #endif
        gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor * uFogK );
      #endif`);
  };
  m.customProgramCacheKey = () => 'hd2dSprite';
  return m;
}
// attack families
export const ATK = {
  proj1: { fam: 'proj', n: 1, speed: 11, color: '#e0e0c0' }, proj3: { fam: 'proj', n: 3, speed: 13, color: '#e0e0c0' }, stream: { fam: 'proj', n: 6, speed: 13, color: '#ff8a3a', stream: true }, area: { fam: 'area', range: 5 }, mark: { fam: 'mark', delay: .9, radius: 1.2 }, sky: { fam: 'sky', n: 3 }, push: { fam: 'push' }, wave: { fam: 'wave', speed: 10 }, roll: { fam: 'melee', reach: 2.1, speed: 13 },
  guard: { fam: 'guard', dur: 1.7 }, heal: { fam: 'heal', amt: .1 }, blink: { fam: 'blink', color: '#c0e0ff' }, vanish: { fam: 'vanish', color: '#a0a0c0' }, burrow: { fam: 'burrow', hit: 1 }, decoy: { fam: 'decoy', color: '#c0e0ff' }, trap: { fam: 'trap', color: '#c0a0ff' }, pull: { fam: 'pull' }, rebirth: { fam: 'rebirth', amt: .35 },
  lunge: { fam: 'melee', reach: 2.4, speed: 16, label: '돌진' }, charge: { fam: 'melee', reach: 2.6, speed: 18, label: '돌격' }, hop: { fam: 'melee', reach: 1.8, speed: 10, arc: 3, label: '도약' },
  swoop: { fam: 'melee', reach: 2.0, speed: 15, arc: -2.5, label: '급강하' }, tailsweep: { fam: 'area', range: 7, label: '꼬리 휩쓸기' }, tentacle: { fam: 'mark', delay: .9, radius: 1.3, label: '촉수 내려치기' },
  bolt: { fam: 'proj', n: 1, speed: 11, color: '#c8a0ff', label: '마력탄' }, shot: { fam: 'proj', n: 2, speed: 15, color: '#ffb040', label: '포격' }, spit: { fam: 'proj', n: 1, speed: 10, color: '#a0ff60', label: '독침' },
  feathers: { fam: 'proj', n: 3, speed: 14, color: '#d0e8ff', label: '깃털 난사' }, leafstorm: { fam: 'proj', n: 4, speed: 9, color: '#9fff6a', label: '잎사귀 폭풍' }, void: { fam: 'proj', n: 1, speed: 6, color: '#ff3a8a', big: true, label: '공허의 구체' },
  breath: { fam: 'proj', n: 6, speed: 13, color: '#ff8a3a', stream: true, label: '브레스' }, dust: { fam: 'proj', n: 5, speed: 7, color: '#ffe08a', label: '인분 살포' },
  slam: { fam: 'wave', speed: 9, label: '내려찍기' }, quake: { fam: 'wave', speed: 12, label: '지진' }, root: { fam: 'mark', delay: 1.0, radius: 1.2, label: '뿌리 솟구치기' },
  icefall: { fam: 'sky', n: 3, label: '빙하 낙하' }, meteor: { fam: 'sky', n: 4, label: '운석' }, beam: { fam: 'beam', label: '광선' },
  roar: { fam: 'shield', dur: 1.6, label: '포효 (칼 튕겨냄)' }, steam: { fam: 'shield', dur: 1.8, dmgR: 4, label: '증기 분출 (칼 튕겨냄)' }, gust: { fam: 'push', label: '돌풍' },
};
// when the weak point of these creatures is open (the moment their notebook tip describes); everything else keeps its own pose-made openings
const WEAK_OPEN = { hollowscarecrow: ['recover', 'windup'], ancientoracle: ['windup', 'recover'], emberdrake: ['windup'], shadowhound: ['run', 'recover'], darkreaper: ['recover'], voidcolossus: ['special'], eternalbeast: ['recover'] };
const BRAIN_STATES = ['idle', 'move', 'windup', 'attack', 'recover', 'phase', 'exposed'];
const PHASE_AT = [.75, .5, .25]; // boss HP fractions where phases 2, 3 and FINAL begin
const STATE_KO = { notice: '발견!', special: '기술 사용 중', rebirth: '재생 준비!', intro: '등장', exposed: '약점 노출!', phase: '페이즈 전환!', idle: '관찰 중', move: '이동 중', windup: '공격 준비!', attack: '공격!', recover: '빈틈', hurt: '경직', guard: '방어 태세', dead: '쓰러짐', stagger: '크게 휘청!' };

export class Battle extends ThrowScene {
  constructor(G, cfg) {
    super(G, cfg.region);
    this.cfg = cfg; const isBoss = !!cfg.boss; this.isBoss = isBoss;
    const def = this.def = isBoss ? { ...BOSSES[cfg.boss], id: cfg.boss } : { ...MONSTERS[cfg.monster], id: cfg.monster };
    this.rare = !!cfg.rare && !isBoss; if (this.rare) { def.hp = Math.round(def.hp * 1.5); def.atk = { ...def.atk, dmg: Math.round(def.atk.dmg * 1.12) }; def.speed = (def.speed || 1.5) * 1.15; }
    this.phaseAt = def.phaseAt || PHASE_AT; this.finalPh = this.phaseAt.length + 1; this.pose = 'swing'; this.tookHit = false;
    this.rig = buildRig(def); this.S = .05 * (def.scale || 1);
    this.tex = canvasTex(this.rig.canvas);
    const W = this.rig.W * this.S, H = this.rig.H * this.S;
    const geo = new THREE.PlaneGeometry(this.rig.cw * this.S, this.rig.ch * this.S); geo.translate((this.rig.pl - this.rig.pr) / 2 * this.S, (this.rig.pt - this.rig.pb) / 2 * this.S, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    this.emTex = canvasTex(this.rig.gcanvas);
    this.mmat = spriteMat(this.tex, this.emTex, this.rig.cw, this.rig.ch, cfg.boss ? this.arena.theme : this.light);
    { let y0 = 1e9, x0 = 1e9; for (let t = 0; t < 2.4; t += .15) { updateRig(this.rig, { t, state: 'idle', k: 0 }); const b = rigBounds(this.rig); y0 = Math.min(y0, b.y0); x0 = Math.min(x0, b.x0); } updateRig(this.rig, { t: 0, state: 'idle', k: 0 });
      this.ext = { top: (this.rig.foot - y0) * this.S + (def.fly || this.rig.fly ? 1.1 : .5), right: (this.rig.W / 2 - x0) * this.S + .4 }; } /* drawn extent over the idle loop (wing flaps included), for camera framing */
    this.mesh = new THREE.Mesh(geo, this.mmat); this.mesh.castShadow = true; this.keepGeo.add(geo); this.keepMat.add(this.mmat); /* decoys share them */ this.mesh.customDepthMaterial = sunDepth(this.tex, .4);
    this.root.add(this.mesh);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ map: glowTex('rgba(0,0,0,0.5)', 64), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .03; this.root.add(blob); this.blob = blob;
    if (isBoss) { /* boss ground aura: an additive pool of the boss's accent colour under its feet */
      this.accent = def.pal[2];
      const aura = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: glowTex(def.pal[2], 128), transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending }));
      aura.rotation.x = -Math.PI / 2; aura.position.y = .05; this.root.add(aura); this.aura = aura;
    }
    const fly = def.fly || this.rig.fly;
    const startD = isBoss ? 13 + W * .25 : 9 + W * .3;
    this.mon = { x: startD, home: startD, y: fly ? (isBoss ? 3.2 : 2.4) : 0, baseY: fly ? (isBoss ? 3.2 : 2.4) : 0, hp: def.hp, max: def.hp, state: 'idle', st: 0, cd: 1.8, atk: null, phase: 1, enr: false, fly, flash: 0, look: 1 };
    this.wind = cfg.wind ?? this.pickWind(); this.projs = []; this.marks = []; this.shield = 0; this.elapsed = 0;
    this.player.hp = Math.min(G.save.hp, G.maxHp());
    this.stats = { throws: 0, hits: 0, perfect: 0, best: null };
    this.assist = isBoss && !cfg.challenge ? bossAssist((G.save.bossLoss || {})[def.id]) : 0; // retry assist after losses
    this.atk = G.knifeAttack(); this.abil = G.abilityCtx(); this.ab = { cd: { chain: 0, blaze: 0, chill: 0 }, burn: null, chill: 0, reap: 0, revived: false };
    if (isBoss) this.brain = new BossBrain(this); // PART 39: patterned boss AI
    if (def.best) this.mai = new MonBrain(this, ATK);
    if (this.rare) this.addCrown();
    this.updateMonsterMesh(); this.setupHud();
    if (def.awakened) {
      this.stage = new Arena(this, def.id); const short = cfg.challenge || (G.save.bossSeen || []).includes(def.id); this.short = short; if (!cfg.challenge && !(G.save.bossSeen || []).includes(def.id)) (G.save.bossSeen = G.save.bossSeen || []).push(def.id);
      this.cine = new Cine(this, 'intro', short); this.mon.state = 'intro'; this.lock = true; this.cine.onEnd = () => { this.cine = null; this.lock = false; if (this.mon.state === 'intro') { this.mon.state = 'idle'; this.mon.st = 0; } this.mmat.color.setScalar(1); this.startMusic(); };
    } else if (!this.mai) audio.play('roar', isBoss ? .7 : 1.3);
  }
  musicKey() { return this.def.awakened ? (this.short ? 'boss_' + this.def.id : null) : this.isBoss ? 'boss' : 'battle'; }
  startMusic() { if (this.def.awakened) audio.setMusic('boss_' + this.def.id); }
  update(dt, input) { super.update(dt, input); if (this.stage) this.stage.update(Math.min(.05, dt)); }
  // phase change of an awakened boss: the act's name, the arena's next mood, faster and fuller music
  phaseCine(ph) { if (this.G.story) this.G.story.onPhase(this.def.id, ph); const a = this.brain.st.acts[ph - 1]; this.G.ui.banner(a[0], `${['INTRODUCTION', 'EVOLUTION', 'FINAL AWAKENING'][ph - 1]} · ${a[1]}`); this.stage.setPhase(ph); audio.musicPhase(ph); audio.voice(this.def.voice, 'phase', 1 + ph * .1); }
  // a rare individual wears a crown of light with orbiting shards; it follows the head through every pose
  addCrown() {
    const r = this.rig, h = r.head || [r.W * .6, 10]; const c = document.createElement('canvas'); c.width = 24; c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#7a4a10'; x.beginPath(); x.moveTo(1, 15); x.lineTo(1, 4); x.lineTo(7, 9); x.lineTo(12, 0); x.lineTo(17, 9); x.lineTo(23, 4); x.lineTo(23, 15); x.fill(); x.fillStyle = '#ffd858'; x.beginPath(); x.moveTo(2, 14); x.lineTo(2, 6); x.lineTo(7, 11); x.lineTo(12, 2); x.lineTo(17, 11); x.lineTo(22, 6); x.lineTo(22, 14); x.fill(); x.fillStyle = '#fff6c0'; x.fillRect(3, 12, 18, 1); x.fillStyle = '#7ae0ff'; x.fillRect(11, 8, 3, 3); x.fillStyle = '#ff7ab8'; x.fillRect(5, 12, 2, 2); x.fillRect(18, 12, 2, 2);
    const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .8), new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, alphaTest: .3, toneMapped: false, side: THREE.DoubleSide })); g.add(m); const sh = [0, 1, 2].map(() => { const q = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), new THREE.MeshBasicMaterial({ color: '#ffe890', toneMapped: false })); g.add(q); return q; }); this.root.add(g);
    const P = r.parts.filter(p => p.M && p.w), near = P.map(p => { const [a, b] = apply(p.M, p.w / 2, p.h / 2); return [Math.hypot(a - h[0], b - h[1]), p]; }).sort((a, b) => a[0] - b[0])[0]; if (!near) return; const p = near[1]; const l = apply(invM(p.M), h[0], h[1]);
    this.crown = () => { const [wx, wy] = this.r2w(...apply(p.M, l[0], l[1])); g.position.set(wx, wy + .3 + Math.sin(this.t * 3) * .05, .12); g.visible = this.mesh.visible && this.mon.state !== 'dead'; sh.forEach((q, i) => { const a = this.t * 2 + i * 2.09; q.position.set(Math.cos(a) * 1.05, -.2 + Math.sin(a * 2) * .12, Math.sin(a) * .6); q.rotation.y = a; }); if (Math.random() < .25) this.fx.emit(wx + (Math.random() - .5) * 2, wy - Math.random() * 1.5, .2, 0, .6, 0, .9, .16, '#ffe890'); };
  }
  pickWind() { const base = { cliff: 4, bridge: 2, western: 2, snow: 1.5, dragon: 1.5, abyss: 1 }[this.regionId] ?? .6; const v = (Math.random() * 2 - 1) * base; return Math.round(v * 10) / 10; }
  moveBounds() { return [-5, this.mon.x - this.rig.W * this.S * .25 - 1.6]; }
  frame() { const f = this.frame0(), c = this.cine, m = this.mon; if (!c) return f; const top = this.ext.top; if (c.kind === 'intro') { if (!c.cam) return f; const k = c.cam.back, L = (a, b) => a + (b - a) * k; return { x0: L(m.x - 3.2, f.x0), x1: L(m.x + 3.2, f.x1), y1: L(2.6 + (top - 1) * c.cam.full, f.y1), top: k > .6 ? f.top : undefined, cy: L(.9 + top * .5 * c.cam.u + (top * .06 - .5) * c.cam.full, f.cy || 2.2) }; } return { x0: m.x - 6.5, x1: m.x + 4, y1: top * .8, cy: Math.max(1.8, top * .42) }; }
  frame0() { const w = this.rig.W * this.S, h = this.rig.H * this.S; const m = this.mon; const top = Math.max(m.y, m.baseY || 0) + this.ext.top;
    return { x0: this.player.x - 2, x1: Math.max(m.x + w * .45, m.x + this.ext.right), y1: Math.max(4, m.y + h * .85), top, cy: this.isBoss ? Math.max(2.2, top * .44) : undefined }; }
  handPos() { return [this.player.x + .32, 1.18]; }
  // ----- monster geometry helpers -----
  w2r(x, y) { const m = this.mon; return [this.rig.W / 2 - (x - m.x) / this.S, this.rig.foot - (y - m.y) / this.S]; }
  r2w(u, v) { const m = this.mon; return [m.x + (this.rig.W / 2 - u) * this.S, m.y + (this.rig.foot - v) * this.S]; }
  updateMonsterMesh() {
    const m = this.mon; const H = this.rig.H * this.S;
    this.mesh.position.set(m.x, m.y + (this.rig.foot - this.rig.H / 2) * this.S, -.02);
    this.blob.position.x = m.x; const bw = this.rig.W * this.S * .35; this.blob.scale.set(bw, bw * .35 * (m.fly ? .6 : 1), 1); this.blob.material.opacity = m.fly ? .5 : 1;
    if (this.aura) { const aw = this.rig.W * this.S * .55; this.aura.position.x = m.x; this.aura.scale.set(aw, aw * .3, 1); }
  }
  setupHud() {
    $('be-name').textContent = this.isBoss ? `${this.def.name} · ${this.def.ko}` : this.def.name;
    $('be-weak').textContent = '약점: ' + (this.isBoss ? this.def.weak : ({ head: '머리', core: '빛나는 핵', body: '몸통', eye: '눈' }[this.def.weak] || this.def.weak));
    const E = $('b-enemy'); E.classList.toggle('awake', !!this.def.awakened); E.style.setProperty('--ac', this.def.awakened ? this.def.pal[2] : 'transparent'); $('be-pips').innerHTML = this.isBoss ? this.phaseAt.map(f => `<i style="left:${f * 100}%"></i>`).join('') : '';
    if (this.def.grade) { const G = GRADES[this.def.grade]; $('be-name').innerHTML = `<em style="color:${G.color}">${G.ko}</em> ${this.rare ? '<em style="color:#ffe98a">★희귀 개체</em> ' : ''}${this.def.name}`; }
    this.refreshParts();
  }
  refreshParts() {
    const arm = this.rig.parts.filter(p => p.armor); $('be-parts').innerHTML = arm.map(p => `<span class="${p.broken ? 'broken' : ''}">${p.label}${p.broken ? '' : ' ' + '■'.repeat(p.armor.hp)}</span>`).join('');
  }
  // ----- collision against monster + ground -----
  collide(s, live) {
    const tip = tipOf(s), pom = pommelOf(s);
    if (live && this.shield > 0) { const dx = s.x - this.mon.x, dy = s.y - (this.mon.y + this.rig.H * this.S * .4); if (Math.hypot(dx, dy) < this.rig.W * this.S * .5 + 1.2) return { type: 'deflect', n: [-1, .3] }; }
    if (live && this.brain) { const n = this.brain.minionAt(tip[0], tip[1]); if (n) return { type: 'minion', n, n2: [-1, .3] }; }
    if (live && this.mai) for (const q of this.mai.decoys) { const [a, b] = this.w2r(tip[0] - (q.g.position.x - this.mon.x), tip[1]); if (hitTest(this.rig, a, b)) return { type: 'decoy', q }; }
    if (this.mon.state !== 'dead' && !(this.mai && this.mai.hidden)) {
      const [tu, tv] = this.w2r(...tip); const ht = hitTest(this.rig, tu, tv);
      if (ht && ht.zone !== 'weak' && this.weakOpen()) { const w = this.weakAhead(s, tu, tv); if (w) return { type: 'mon', viaTip: true, h: w, n: [-w.nx, -w.ny], rim: w.rim }; }
      if (ht) return { type: 'mon', viaTip: true, h: ht, n: [-ht.nx, -ht.ny], rim: ht.rim };
      const [pu, pv] = this.w2r(...pom); const hp = hitTest(this.rig, pu, pv);
      if (hp) return { type: 'mon', viaTip: false, h: hp, n: [-hp.nx, -hp.ny], rim: hp.rim };
      if (live) { const [cu, cv] = this.w2r(s.x, s.y); const d = nearDist(this.rig, cu, cv) * this.S; s.near = Math.min(s.near ?? 99, d); }
    }
    return this.groundHit(s);
  }
  // An open weak point: a boss in its exposed window, or a creature in the moment its notebook tip names. Then an arm, cloak or
  // jaw drawn in front of it does not catch a knife that is already flying into it (QA: these cores could not be reached at all).
  weakOpen() { const m = this.mon; if (this.brain) return this.brain.exposed > 0 && m.state === 'exposed'; const w = WEAK_OPEN[this.def.id]; return !!w && (w.includes(m.state) || (w.includes('run') && m.state === 'move' && m.run)); }
  weakAhead(s, u, v) {
    const W = this.rig.parts.filter(p => !p.hidden && p.alpha > .12 && p.hits.some(h => h.zone === 'weak')); if (!W.length) return null;
    const r2 = { parts: W, chains: [] }; const l = Math.hypot(s.vx, s.vy) || 1, du = -s.vx / l, dv = -s.vy / l, L = 2.4 / this.S;
    for (let d = 2; d <= L; d += 2) { const h = hitTest(r2, u + du * d, v + dv * d); if (h && h.zone === 'weak') return h; }
    return null;
  }
  onImpact(k, res) {
    const s = k.s; const P = this.G.save.stats; const m = this.mon;
    if (res.type === 'decoy') { k.state = 'bounce'; bounce(s, [-1, .4], .4); this.mai.popDecoy(res.q, true); this.showGrade('MISS', '분신을 맞혔다 · 그림자를 보라'); this.registerMiss(); this.onKnifeResult(k, { type: 'deflect' }); return; }
    if (this.mai && this.mai.guarding && res.type === 'mon' && res.h.zone !== 'armor') { k.state = 'bounce'; bounce(s, [-1, .4], .6); audio.play('metal'); this.impactFx(s.x, s.y, '#8ab0ff', 12); this.mai.blocked(); this.showGrade('MISS', '방어 태세에 막힘 · 끝날 때까지 기다려라'); this.registerMiss(); this.onKnifeResult(k, { type: 'deflect' }); return; }
    if (res.type === 'minion') { k.state = 'bounce'; bounce(s, [-1, .4], .3); this.brain.killMinion(res.n, true); this.impactFx(s.x, s.y, '#ffe8a0', 14); this.floatText(s.x, s.y + .5, res.n.label || '소환수 처치', '#ffe8a0'); this.registerHit('GOOD'); this.stats.hits++; P.hits++; this.onKnifeResult(k, { type: 'hit', g: 'GOOD' }); return; }
    if (res.type === 'deflect') { k.state = 'bounce'; bounce(s, [-1, .4], .6); audio.play('metal'); this.impactFx(s.x, s.y, '#ffffff', 10); this.showGrade('MISS', '공격에 튕겨 나감'); this.registerMiss(); this.onKnifeResult(k, { type: 'deflect' }); return; }
    if (this.brain && this.brain.counterOn && s.t < this.brain.cur.t - .2) { /* only knives thrown after the stance became visible; those already in the air hit normally */ k.state = 'bounce'; bounce(s, [-1, .5], .7); audio.play('metal'); this.impactFx(s.x, s.y, '#8ab0ff', 18); this.showGrade('MISS', '반격 태세에 막힘'); this.registerMiss(); this.brain.counterHit(); this.onKnifeResult(k, { type: 'deflect' }); return; }
    const h = res.h; const zone = h.zone;
    const gr = grade(s, res.n, res.rim, res.viaTip);
    const dist = Math.max(0, s.x - s.x0);
    if (zone === 'armor' && !(h.part && h.part.broken)) {
      k.state = 'bounce'; bounce(s, res.n, .45); audio.play('metal'); this.impactFx(s.x, s.y, '#ffffff', 14);
      const p = h.part; if (p && p.armor && gr.g && gr.g !== 'EDGE') { p.armor.hp = Math.max(0, p.armor.hp - (this.abil.knife === 'sunder' ? 2 : 1)); p.flash = 1; this.refreshParts(); if (p.armor.hp <= 0) { p.broken = true; p.hidden = true; audio.play('break'); this.G.engine.shake = .5; this.impactFx(s.x, s.y, '#d8c8a0', 40, true); this.floatText(s.x, s.y + .6, `${p.label} 파괴! 약점 노출`, '#ffe08a', true); this.stagger(); } else this.floatText(s.x, s.y + .4, '장갑 균열', '#e0e0e0'); }
      else this.floatText(s.x, s.y + .4, '튕겨남', '#c8c8c8');
      this.showGrade('MISS', gr.g ? '단단한 부위에 막힘' : gr.why); this.registerMiss(); this.onKnifeResult(k, { type: 'armor' }); return;
    }
    if (!gr.g) { k.state = 'bounce'; bounce(s, res.n, .35); audio.play('bounce'); this.impactFx(s.x, s.y, '#ffffff', 8); this.showGrade('MISS', gr.why); this.registerMiss(); this.onKnifeResult(k, { type: 'bounce' }); return; }
    // stuck!
    k.state = 'stuck'; const part = h.part; const [u, v] = this.w2r(s.x, s.y);
    if (part.M) { const IM = invM(part.M); const [lx, ly] = apply(IM, u, v); const [tx, ty] = apply(IM, u + Math.cos(Math.PI - s.th) * 10, v - Math.sin(Math.PI - s.th) * 10);
      k.follow = () => { if (part.hidden || this.mon.state === 'dead' && this.rig.alpha < .3) return null; const [ru, rv] = apply(part.M, lx, ly); const [r2u, r2v] = apply(part.M, tx, ty); const [wx, wy] = this.r2w(ru, rv); const [wx2, wy2] = this.r2w(r2u, r2v); return [wx, wy, Math.atan2(wy2 - wy, wx2 - wx)]; }; }
    else if (part.pts) { k.follow = null; }
    k.keep = 4;
    const weak = zone === 'weak'; const mult = (weak ? h.mult : zone === 'wing' || zone === 'leaf' ? h.mult : h.mult || 1) * GRADE_MULT[gr.g] * (.7 + .3 * Math.min(1, gr.speed / 20));
    // abilities: only modify damage after a real, already-judged hit
    this.registerHit(gr.g); const A = this.abil; let mul = 1; const notes = [];
    if (A.knife === 'dragonbane' && (this.isBoss || this.def.arch === 'dragon')) { mul *= 1.25; notes.push('용 사냥 +25%'); }
    if (A.acc === 'precision' && gr.g === 'PERFECT') { mul *= 1.15; notes.push('정밀 +15%'); }
    if (A.knife === 'chain' && this.combo >= 3 && this.combo % 3 === 0 && this.ab.cd.chain <= 0) { mul *= 1.4; this.ab.cd.chain = 6; notes.push('연쇄 번개 +40%'); audio.play('zap', 1.2); this.G.engine.flash(.18, '#fff6a0'); }
    const open = !!this.brain && this.brain.exposed > 0;
    if (A.knife === 'rage' && m.hp < m.max * .4) { mul *= 1.3; notes.push('용의 분노 +30%'); }
    if (A.knife === 'starlight' && open) { mul *= 1.35; notes.push('별의 인도 +35%'); }
    if (open && weak) { mul *= 1.6; notes.push('노출된 약점 ×1.6'); }
    else if (this.isBoss && m.phase >= 3 && !open) { mul *= .6; if (!this.hardT || this.elapsed - this.hardT > 5) { this.hardT = this.elapsed; notes.push('단단하다! 약점 노출을 기다려라'); } } // late phases reward waiting for the opening
    let dmg = Math.max(1, Math.round(this.atk * mult * mul)); if (this.G.dev && this.G.dev.oneHit) dmg = Math.max(dmg, m.hp); /* developer mode */
    if (A.knife === 'blaze' && this.isBoss && (gr.g === 'GREAT' || gr.g === 'PERFECT') && this.ab.cd.blaze <= 0) { this.ab.burn = { t: 4, tick: 1, per: Math.max(1, Math.round(this.atk * .15)) }; this.ab.cd.blaze = 8; notes.push('화상 4초'); }
    if (A.knife === 'chill' && gr.g === 'PERFECT' && this.ab.cd.chill <= 0) { this.ab.chill = 3; this.ab.cd.chill = 10; notes.push('서리: 둔화 3초'); audio.play('frost'); }
    if (A.knife === 'reap' && gr.g === 'PERFECT' && this.ab.reap < 60) { this.ab.reap = Math.min(60, this.ab.reap + 6); notes.push('영혼 수확 +6'); }
    if (notes.length) this.floatText(s.x, s.y + 1.0, notes.join(' · '), '#ffd8a0');
    m.hp = Math.max(0, m.hp - dmg); if (part.flash !== undefined) part.flash = 1; m.flash = .3;
    if (this.def.voice) audio.voice(this.def.voice, 'hit');
    audio.play(this.def.arch === 'golem' ? 'metal' : this.def.arch === 'treant' ? 'wood' : 'flesh', .9); if (gr.g === 'PERFECT') audio.play('perfect');
    this.bladeHit(s.x, s.y, gr.g === 'PERFECT' || weak); if (weak) this.impactFx(s.x, s.y, '#ffe080', 12, false);
    if (gr.g === 'PERFECT' && weak) this.G.engine.shake = .2; if (gr.g === 'PERFECT' || weak) this.slowT = .18; // shake reserved for strong/important impacts
    this.floatText(s.x, s.y + .3, (weak ? '약점! ' : '') + dmg, weak ? '#ffe080' : '#ffffff', weak);
    this.showGrade(gr.g, `${weak ? '약점 명중 · ' : ''}진입 ${gr.entry}° · ${dist.toFixed(1)}m`);
    P.hits++; P.grades[gr.g] = (P.grades[gr.g] || 0) + 1; if (gr.g === 'PERFECT') { P.perfects++; this.G.questEvent('perfect'); }
    if (dist > P.bestDist) P.bestDist = Math.round(dist * 10) / 10; this.G.questEvent('distHit', { dist });
    this.stats.hits++; if (gr.g === 'PERFECT') this.stats.perfect++;
    // reactions
    if (this.mai && this.mai.onHit(weak)) { /* healing or rebirth interrupted */ }
    else if (m.state === 'exposed') { /* stays open */ }
    else if (weak && (m.state === 'windup' || gr.g === 'PERFECT') && this.stagger()) { /* interrupted */ }
    else if (!this.isBoss && (m.state === 'idle' || m.state === 'move' || m.state === 'recover')) { m.state = 'hurt'; m.st = 0; } // bosses only flinch through stagger(), or quick throws would freeze them
    if (m.hp <= 0 && m.state !== 'dead' && m.state !== 'rebirth' && !(this.mai && this.mai.tryRebirth())) this.kill();
    this.onKnifeResult(k, { type: 'hit', g: gr.g });
  }
  onKnifeResult(k, res) {
    if (res.type === 'ground' || res.type === 'lost') { this.registerMiss();
      const near = (k.s.near ?? 99) < .45; this.showGrade(near ? 'NEAR MISS' : 'MISS', near ? '아슬아슬하게 빗나감' : (res.why || '표적을 지나침'));
    }
  }
  onThrow() { this.stats.throws++; if (this.brain) this.brain.onThrow(); }
  // Bosses recover their footing: after one stagger the next needs 8 s, so a boss cannot be locked down by weak-point hits alone.
  stagger() { const m = this.mon; if (m.state === 'dead' || m.state === 'phase' || m.state === 'exposed') return false; if (this.isBoss) { if (this.elapsed < (this.poiseT || 0)) return false; this.poiseT = this.elapsed + 8; } if (this.brain) this.brain.cancel(); if (this.mai) { if (m.state === 'rebirth') return false; this.mai.stop(); } m.state = 'stagger'; m.st = 0; m.atk = null; this.marks.forEach(mk => this.root.remove(mk.mesh)); this.marks = []; /* the interrupted attack's warning rings go too */ this.shield = 0; audio.play('roar', 1.6); return true; }
  canThrow() { return !this.lock && this.mon.state !== 'dead' && super.canThrow(); }
  kill() { const m = this.mon; if (m.state === 'dead') return; m.hp = 0; if (this.mai) this.mai.clear(); if (this.def.voice) audio.voice(this.def.voice, 'defeat'); if (this.stage) { audio.stopMusic(); this.cine = new Cine(this, 'victory', this.cfg.challenge || this.G.save.bosses.includes(this.def.id)); this.cine.onEnd = () => { this.cine = null; this.cineOver = true; }; this.stage.win(); }
    if (this.brain) this.brain.clear(); m.state = 'dead'; m.st = 0; this.shield = 0; this.projs.forEach(p => this.root.remove(p.mesh)); this.projs = []; this.marks.forEach(mk => this.root.remove(mk.mesh)); this.marks = []; audio.play('roar', .6); this.G.engine.flash(.4); this.slowT = .6; }
  // ----- monster AI -----
  updateWorld(dt) {
    if (this.cine) { this.cine.update(dt / this.timeScale); if (this.mon.state === 'intro') this.mmat.color.setScalar(1 - .97 * (this.cine && this.cine.dark || 0)); }
    if (!this.lock) this.elapsed += dt; for (const c in this.ab.cd) this.ab.cd[c] = Math.max(0, this.ab.cd[c] - dt);
    if (this.ab.burn && this.mon.state !== 'dead') { const B = this.ab.burn; B.t -= dt; B.tick -= dt; if (Math.random() < .5) this.fx.emit(this.mon.x + (Math.random() - .5) * 1.5, this.mon.y + .5 + Math.random() * 1.5, .3, 0, 1.5, 0, .5, .35, '#ff8a3a', { g: 2 }); if (B.tick <= 0) { B.tick += 1; this.mon.hp = Math.max(0, this.mon.hp - B.per); this.floatText(this.mon.x, this.mon.y + 2, '화상 ' + B.per, '#ff9a5a'); if (this.mon.hp <= 0 && this.mon.state !== 'rebirth' && !(this.mai && this.mai.tryRebirth())) this.kill(); } if (B.t <= 0) this.ab.burn = null; }
    if (this.ab.chill > 0) { this.ab.chill -= dt; dt *= .7; if (Math.random() < .3) this.fx.emit(this.mon.x + (Math.random() - .5) * 2, this.mon.y + Math.random() * 2, .3, 0, -.3, 0, .8, .25, '#d8f6ff'); }
    const m = this.mon, P = this.player; m.st += dt;
    const def = this.def; const enr = m.hp < m.max * .4; if (enr && !m.enr && m.state !== 'dead') { m.enr = true; this.floatText(m.x, m.y + this.rig.H * this.S * .9, '분노!', '#ff6a5a', true); audio.play('roar', .8); }
    const phase = this.isBoss ? Math.min(m.phase + 1, 1 + this.phaseAt.filter(f => m.hp <= m.max * f).length) : 1; // one at a time, even after a huge hit
    if (phase > m.phase && m.state !== 'dead' && m.state !== 'phase') { m.phase = phase; if (this.brain) this.brain.phaseShift(phase); else { this.floatText(m.x, m.y + this.rig.H * this.S, `PHASE ${phase}`, '#ffb0a0', true); this.G.engine.shake = .6; } }
    const spd = (enr ? 1.25 : 1) * (1 + (phase - 1) * .12);
    const atkDef = def.atk || null; let moving = false;
    const dist = m.x - P.x;
    if (this.shield > 0) this.shield -= dt;
    if (this.brain) { this.brain.updateFx(dt); if (BRAIN_STATES.includes(m.state)) { moving = this.brain.update(dt, spd); m.state = m.state; } }
    if (this.mai) { this.mai.updateFx(dt); if (m.state === 'rebirth') this.mai.runRebirth(); }
    const auto = this.mai && !['hurt', 'stagger', 'dead', 'rebirth'].includes(m.state); if (auto) moving = this.mai.update(dt, spd);
    if (!auto && (!this.brain || !BRAIN_STATES.includes(m.state))) switch (m.state) {
      case 'intro': break;
      case 'idle': case 'move': {
        m.cd -= dt * spd;
        const pref = m.home; if (Math.abs(m.x - pref) > .3) { m.x += Math.sign(pref - m.x) * (def.speed || 1.5) * dt; moving = true; m.state = 'move'; } else m.state = 'idle';
        if (m.fly) m.y = m.baseY + Math.sin(this.t * 1.7) * .5;
        if (m.cd <= 0 && P.state !== 'dead') this.chooseAttack();
        break;
      }
      case 'windup': if (m.st >= m.windup) { m.state = 'attack'; m.st = 0; this.startAttack(); } break;
      case 'attack': moving = this.runAttack(dt); break;
      case 'recover': if (m.st > (this.isBoss ? 1.1 : .9)) { m.state = 'move'; m.st = 0; } if (Math.abs(m.x - m.home) > .3) { m.x += Math.sign(m.home - m.x) * Math.min(6, Math.abs(m.home - m.x) * 3) * dt; moving = true; } if (m.fly) m.y += (m.baseY - m.y) * dt * 3; break;
      case 'hurt': if (m.st > .3) { m.state = 'move'; m.st = 0; } break;
      case 'stagger': if (m.st > 1.6) { m.state = 'recover'; m.st = .6; m.cd = 1.2; } break;
      case 'guard': if (m.st > 1.6) { m.state = 'idle'; m.st = 0; } break;
      case 'dead': { const v2 = this.rig.v2, [t0, t1, t2] = !v2 ? [0, 1.6, 1.9] : this.stage ? [2.7, 1.6, 4.2] : [.8, 1.2, 2.2]; this.rig.alpha = Math.max(0, Math.min(1, 1 - (m.st - t0) / t1)); if (m.st > t0 && Math.random() < .5) { const b = rigBounds(this.rig); const [wx, wy] = this.r2w(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0)); this.fx.emit(wx, wy, .3, 0, 1.5, 0, .9, .35, '#fff0d0', { g: 1 }); } if (m.st > t2 && !this.ended && !this.cine) this.finish(true); break; }
    }
    // projectiles & marks
    this.updateProjs(dt);
    // rig pose
    const st = { t: this.t, state: m.state === 'stagger' ? 'hurt' : m.state === 'exposed' ? (def.id === 'abyssal' ? 'windup' : 'hurt') : m.state === 'move' ? 'idle' : m.state === 'phase' ? 'windup' : m.state, k: m.state === 'exposed' ? 1 : m.state === 'windup' ? Math.min(1, m.st / (m.windup || 1.2)) : m.state === 'phase' ? 1 : 0, moving, atk: m.atk, lookX: 1, lookY: Math.max(-1, Math.min(1, (1 - m.y) / 3)) };
    if (this.rig.v2) { st.raw = m.state === 'rebirth' ? 'guard' : m.state; st.phase = m.phase; st.pose = this.pose; st.dead = m.state === 'dead' ? m.st : 0; st.run = !!m.run; st.k = m.state === 'exposed' || m.state === 'phase' ? 1 : m.state === 'windup' ? Math.min(1, m.st / (m.windup || 1.2)) : 0; }
    updateRig(this.rig, st); if (this.crown) this.crown();
    for (const p of this.rig.parts) if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 5);
    this.rig.tint = m.state === 'windup' || m.state === 'phase' ? .18 + .12 * Math.sin(this.t * 30) : m.enr ? .1 : 0; if (this.rig.v2) this.rig.tint *= m.state === 'windup' ? .45 : .25; /* these have their own wind-up poses: the red cue stays, their colours too */
    { const U = this.mmat.userData.U; const dead = m.state === 'dead'; const fade = this.rig.alpha;
      if (dead) { U.uDis.value = Math.min(1.01, 1 - fade); this.rig.alpha = 1; this.mesh.castShadow = fade > .6; U.uEdge.value.set(this.accent || '#ffb060'); }
      drawRig(this.rig); drawGlow(this.rig, m.flash); this.rig.alpha = fade; }
    this.tex.needsUpdate = true; this.emTex.needsUpdate = true; this.updateMonsterMesh();
    { const warn = m.state === 'windup' || m.state === 'phase'; const base = this.isBoss ? 1.25 : .9;
      this.mmat.emissiveIntensity = base * (1 + .22 * Math.sin(this.t * 3.1)) + (warn ? .9 + .5 * Math.sin(this.t * 24) : 0) + (m.enr ? .3 : 0); }
    if (this.cine && this.cine.dark) this.mmat.emissiveIntensity *= 1 - .7 * this.cine.dark;
    m.flash = Math.max(0, m.flash - dt * 2);
    if (this.aura) { const a = this.aura.material; a.opacity = m.state === 'dead' ? Math.max(0, a.opacity - dt * .6) : .3 + .12 * Math.sin(this.t * 2.2) + (m.enr ? .15 : 0) + (m.state === 'windup' ? .2 : 0);
      if (m.state !== 'dead' && Math.random() < (m.enr ? .7 : .4)) { const b = rigBounds(this.rig); const [wx, wy] = this.r2w(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + (b.y1 - b.y0) * (.35 + Math.random() * .65)); this.fx.emit(wx, wy, (Math.random() - .5) * 1.2 + .4, (Math.random() - .5) * .3, .8 + Math.random() * .9, 0, 1.4 + Math.random(), .16 + Math.random() * .14, this.accent, { g: .4, alpha: .8 }); } }
    this.updateHud();
  }
  chooseAttack() {
    const m = this.mon, def = this.def; let name;
    if (this.isBoss) { const set = def.atkSet.slice(0, Math.min(def.atkSet.length, m.phase + 1)); name = set[Math.floor(Math.random() * set.length)]; }
    else name = def.atk.type;
    if (!this.isBoss && this.def.arch === 'golem' && Math.random() < .3 && this.rig.p.shield) { m.state = 'guard'; m.st = 0; m.cd = 1.5; return; }
    if (!this.isBoss && this.def.arch === 'horror' && Math.random() < .25) { m.state = 'guard'; m.st = 0; m.cd = 1.2; return; }
    const A = ATK[name] || ATK.lunge; m.A = null; m.atk = name; m.state = 'windup'; m.st = 0;
    const base = this.isBoss ? 1.35 : def.atk.windup; m.windup = base / (m.enr ? 1.2 : 1) / (1 + (m.phase - 1) * .1);
    m.cd = (this.isBoss ? 2.6 - m.phase * .3 : def.atk.cd) * (.85 + Math.random() * .3);
    m.dmg = this.isBoss ? Math.round(bossHitBase(def.hp) * (def.pow || 1) * (1 - this.assist)) : def.atk.dmg;
    if (A.fam === 'mark' || A.fam === 'sky') this.placeMarks(A);
    audio.play('warn'); this.floatText(m.x, m.y + this.rig.H * this.S * .95, '! ' + A.label, '#ffb0a0');
  }
  placeMarks(A) {
    const P = this.player; const xs = A.fam === 'mark' ? [P.x] : Array.from({ length: A.n }, (_, i) => P.x + (i - (A.n - 1) / 2) * 1.9);
    for (const x of xs) { const mesh = new THREE.Mesh(new THREE.RingGeometry(.2, A.radius || .9, 24), new THREE.MeshBasicMaterial({ color: '#ff5040', transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, .05, 0); this.root.add(mesh); this.marks.push({ x, mesh, r: A.radius || .9, t: 0, delay: (A.delay || 1.1) + this.mon.windup, fam: A.fam, color: A.color }); }
  }
  startAttack() {
    const m = this.mon, P = this.player, A = m.A || ATK[m.atk] || ATK.lunge;
    m.ax0 = m.x; m.ay0 = m.y; m.tx = P.x + 1.4 + this.rig.W * this.S * .2; m.hitDone = false;
    if (A.fam === 'proj') { const n = A.n; for (let i = 0; i < n; i++) this.spawnProj(A, i, n); audio.play(m.atk === 'breath' ? 'breath' : 'swoosh'); }
    if (A.fam === 'wave') { this.wave = { x: m.x - this.rig.W * this.S * .3, speed: A.speed, hit: false }; audio.play('slam'); this.G.engine.shake = .5; }
    if (A.fam === 'shield') { this.shield = A.dur; audio.play('roar', .8); this.G.engine.shake = .4; if (A.dmgR && Math.abs(m.x - P.x) < A.dmgR + this.rig.W * this.S * .3) this.damagePlayer(m.dmg * .6); }
    if (A.fam === 'area') { audio.play('swoosh'); if (Math.abs(m.x - P.x) < A.range + this.rig.W * this.S * .2) this.damagePlayer(m.dmg); }
    if (A.fam === 'push') { audio.play('swoosh'); this.G.engine.shake = .3; if (P.inv <= 0) { P.x -= 3; this.damagePlayer(m.dmg * .5); } this.fxN.burst(P.x, 1, 0, 20, { speed: 6, color: '#e0f0ff', size: .3, g: 0, life: .6 }); }
    if (A.fam === 'beam') { this.beam = { t: 0, y: 1.0 }; audio.play('magic'); }
    if (A.fam === 'melee') audio.play('swoosh');
  }
  runAttack(dt) {
    const m = this.mon, P = this.player, A = m.A || ATK[m.atk] || ATK.lunge; let moving = false;
    if (A.fam === 'melee') {
      const T = Math.abs(m.ax0 - m.tx) / A.speed + .05; const u = Math.min(1, m.st / T);
      m.x = m.ax0 + (m.tx - m.ax0) * u; moving = true;
      if (A.arc) m.y = (m.fly ? m.ay0 + (A.arc < 0 ? (-m.ay0 + .8) * Math.sin(u * Math.PI / 2) : 0) : 0) + (A.arc > 0 ? Math.sin(u * Math.PI) * A.arc : 0);
      if (u >= 1 && !m.hitDone) { m.hitDone = true; if (Math.abs(P.x - (m.x - this.rig.W * this.S * .2)) < A.reach + 1.2) this.damagePlayer(m.dmg); else this.floatText(P.x, 2, '회피', '#c0f0ff'); this.G.engine.shake = .3; }
      if (m.st > T + .25) { m.state = 'recover'; m.st = 0; }
    } else if (A.fam === 'wave') {
      if (this.wave) { this.wave.x -= this.wave.speed * dt; if (Math.random() < .9) this.fxN.emit(this.wave.x, .2, 0, 0, 2 + Math.random() * 2, (Math.random() - .5) * 2, .5, .5, A.color || '#b8a080', { g: -6 }); if (!this.wave.hit && Math.abs(this.wave.x - P.x) < .5) { this.wave.hit = true; this.damagePlayer(m.dmg); } if (this.wave.x < P.x - 8) { this.wave = null; m.state = 'recover'; m.st = 0; } }
      else { m.state = 'recover'; m.st = 0; }
    } else if (A.fam === 'beam') {
      this.beam.t += dt; const bx0 = m.x - this.rig.W * this.S * .2; for (let i = 0; i < 6; i++) { const x = bx0 - Math.random() * (bx0 - P.x + 6); this.fx.emit(x, this.beam.y + (Math.random() - .5) * .3, .1, 0, 0, 0, .15, .5, A.color || '#a0ffe0'); }
      if (this.beam.t > .2 && this.beam.t < .9 && P.inv <= 0 && P.state !== 'dodge') this.damagePlayer(m.dmg);
      if (this.beam.t > 1) { this.beam = null; m.state = 'recover'; m.st = 0; }
    } else { if (m.st > (A.stream ? 1.0 : .6)) { m.state = 'recover'; m.st = 0; } }
    return moving;
  }
  spawnProj(A, i, n) {
    const m = this.mon, P = this.player; const [sx, sy] = this.r2w(this.rig.W * .82, this.rig.foot - this.rig.H * .6);
    const tx = P.x + (i - (n - 1) / 2) * (A.stream ? .25 : 1.1); const ty = .9;
    const sp = A.speed; const dx = tx - sx; const T = Math.max(.5, Math.abs(dx) / sp); const vx = dx / T; const vy = (ty - sy + .5 * 9.81 * T * T * .35) / T;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(A.big ? .55 : .22, 10), new THREE.MeshBasicMaterial({ map: glowTex(A.color, 64, .3), transparent: true, depthWrite: false, toneMapped: false, color: '#ffffff', blending: THREE.AdditiveBlending }));
    mesh.position.set(sx, sy, .2); this.root.add(mesh);
    this.projs.push({ x: sx, y: sy, vx, vy, g: 9.81 * .35, mesh, delay: A.stream ? i * .12 : i * .14, dmg: this.mon.dmg / (A.stream ? 2 : 1), r: A.big ? .8 : .45, color: A.color });
  }
  updateProjs(dt) {
    const P = this.player;
    for (const p of this.projs) {
      if (p.delay > 0) { p.delay -= dt; p.mesh.visible = false; continue; } p.mesh.visible = true;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.mesh.position.set(p.x, p.y, .2); p.mesh.scale.setScalar(1 + Math.sin(this.t * 20) * .1);
      if (Math.random() < .6) this.fx.emit(p.x, p.y, .1, 0, 0, 0, .3, .3, p.color);
      if (Math.abs(p.x - P.x) < p.r && p.y < 1.9 && p.y > 0) { if (P.inv <= 0 && P.state !== 'dodge') this.damagePlayer(p.dmg); p.dead = true; this.impactFx(p.x, p.y, p.color, 10); }
      if (p.y < 0 || p.x < P.x - 12) { p.dead = true; this.impactFx(p.x, Math.max(0, p.y), p.color, 8); }
      if (p.dead) this.root.remove(p.mesh);
    }
    this.projs = this.projs.filter(p => !p.dead);
    for (const mk of this.marks) {
      mk.t += dt; mk.mesh.material.opacity = .35 + .35 * Math.sin(mk.t * 14);
      if (mk.t >= mk.delay && !mk.done) { mk.done = true; this.G.engine.shake = .35; audio.play('slam'); for (let i = 0; i < 16; i++) this.fx.emit(mk.x + (Math.random() - .5) * mk.r, 0, 0, (Math.random() - .5) * 2, 4 + Math.random() * 4, 0, .6, .4, mk.color || (mk.fam === 'sky' ? '#cfefff' : '#8fd060'), { g: -12 }); if (Math.abs(P.x - mk.x) < mk.r + .3 && P.inv <= 0 && P.state !== 'dodge') this.damagePlayer(this.mon.dmg); }
      if (mk.t > mk.delay + .3) { this.root.remove(mk.mesh); mk.dead = true; }
    }
    this.marks = this.marks.filter(m => !m.dead);
  }
  damagePlayer(d) {
    const P = this.player; if (P.inv > 0 || P.state === 'dodge' || this.ended) return;
    if (this.G.dev && this.G.dev.god) { this.floatText(P.x, 2.2, '무적', '#a0e0ff'); return; } /* developer mode */
    if (this.isBoss && this.abil.acc === 'emblem') d *= .85;
    if (this.G.gearBonus) d *= 1 - this.G.gearBonus().def; /* outfit / cape defence */
    d = Math.round(d); this.tookHit = true;
    if (P.hp - d <= 0 && this.abil.acc === 'amulet' && !this.ab.revived) { this.ab.revived = true; P.hp = 1; P.inv = 1.2; this.floatText(P.x, 2.4, '재탄생!', '#ffcf5a', true); this.fx.burst(P.x, 1, .3, 40, { speed: 4, color: '#ffb03a', size: .4, g: 3, life: 1 }); audio.play('fire'); return; }
    P.hp = Math.max(0, P.hp - d); P.state = 'hurt'; P.hurtT = .4; P.inv = .9; audio.play('hurt'); this.G.engine.shake = .4; this.G.engine.flash(.25, '#ff2020');
    this.floatText(P.x, 2, '-' + d, '#ff8a7a', true);
    if (P.hp <= 0) { P.state = 'dead'; this.finish(false); }
  }
  updateHud() {
    const m = this.mon; $('be-hp').style.width = (m.hp / m.max * 100) + '%'; $('be-hp-t').textContent = `${m.hp}/${m.max}`;
    const st = $('be-state'); st.textContent = (m.state === 'phase' ? `${m.phase === this.finalPh ? 'FINAL PHASE' : 'PHASE ' + m.phase} · 무적` : this.brain && this.brain.counterOn ? '반격 태세! 던지지 마라' : this.mai && this.mai.guarding ? '방어 중 · 던지지 마라' : this.shield > 0 ? '칼 튕겨냄!' : this.brain && m.state === 'windup' && this.brain.label() ? `${this.brain.label()} 준비!` : STATE_KO[m.state] || m.state) + (this.brain && m.state !== 'dead' && m.state !== 'phase' ? ` · ${m.phase === this.finalPh ? 'FINAL' : 'P' + m.phase}` : '') + (m.enr && m.state !== 'dead' && m.state !== 'phase' ? ' · 분노' : ''); st.className = 'tag' + (m.state === 'exposed' ? ' open' : this.brain && this.brain.counterOn ? ' counter' : m.state === 'windup' || this.shield > 0 ? ' warn' : m.enr ? ' rage' : '');
    const P = this.player; $('bp-hp').style.width = (P.hp / this.G.maxHp() * 100) + '%'; $('bp-hp-t').textContent = `${P.hp}/${this.G.maxHp()}`;
    $('bp-info').textContent = `공격력 ${this.atk} · 투척 ${this.stats.throws} · 명중 ${this.stats.hits} · PERFECT ${this.stats.perfect}` + (this.maxCombo > 1 ? ` · 최대 콤보 ${this.maxCombo}` : '');
    this.G.ui.aimReadout(this);
  }
  finish(win) {
    if (this.ended) return; this.ended = true; const P = this.player;
    this.G.save.hp = Math.max(1, P.hp);
    if (win) { P.state = 'win'; audio.play('victory'); }
    else { audio.play('defeat'); }
    setTimeout(() => this.cfg.onEnd({ win, battle: this, time: this.elapsed, stats: this.stats }), win ? 900 : 1400);
  }
  dispose() { if (this.cine) this.cine.dispose(); if (this.mai) this.mai.clear(); if (this.brain) this.brain.clear(); super.dispose(); this.projs = []; }
}
function invM(m) { const det = m[0] * m[3] - m[1] * m[2]; return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]; }
