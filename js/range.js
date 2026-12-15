// Training range: the game modes (boss challenge is routed to Battle) and the 30 hand-designed challenge stages.
import * as THREE from 'three';
import { ThrowScene } from './throwscene.js';
import { DISTANCES, challengeLevel, MODES } from './data.js';
import { grade, bounce, tipOf, pommelOf } from './physics.js';
import { tex, glowTex } from './textures.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
const RING_COLS = ['#f4d03f', '#c0392b', '#e9dcc0', '#c0392b', '#e9dcc0'];
function faceTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#3a2410'; x.beginPath(); x.arc(64, 64, 63, 0, 7); x.fill(); for (let i = 4; i >= 0; i--) { x.fillStyle = RING_COLS[i]; x.beginPath(); x.arc(64, 64, 8 + i * 11, 0, 7); x.fill(); } x.strokeStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.arc(64, 64, 61, 0, 7); x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 64, 3, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function markerTex() { const c = document.createElement('canvas'); c.width = 32; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#ffe070'; x.strokeStyle = '#2a1a08'; x.lineWidth = 3; x.beginPath(); x.moveTo(16, 38); x.lineTo(4, 16); x.lineTo(28, 16); x.closePath(); x.stroke(); x.fill(); x.beginPath(); x.arc(16, 9, 7, 0, 7); x.stroke(); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// where on the board the tip landed (location), shown next to the entry-angle grade
// Contact location (the grade above it is the entry-angle quality; both come from the same real contact point)
const zoneOf = rim => '위치: ' + (rim < .15 ? 'CENTER' : rim < .5 ? '안쪽 링' : rim < .85 ? '바깥 링' : 'EDGE (가장자리)');
const RULE_KO = { center: '중앙(8점 이상)만 인정', great: 'GREAT 이상만 인정', perfect: 'PERFECT만 인정', streak: '연속 명중 필요', noPreview: '예상 궤적 없음' };

export class Range extends ThrowScene {
  constructor(G, cfg) {
    const ch = cfg.mode === 'challenge' ? challengeLevel(cfg.level || 1) : null;
    super(G, ch ? ch.region : (cfg.region || 'village'));
    this.cfg = cfg; this.mode = cfg.mode; this.ch = ch; this.score = 0; this.hits = 0; this.perfects = 0; this.goal = 0; this.streak = 0; this.thrown = 0; this.lives = 3; this.timeLeft = 60; this.level = cfg.level || 1;
    this.faceMat = new THREE.MeshLambertMaterial({ map: faceTex() }); this.target = null; this.obstacles = [];
    this.showPreview = G.save.settings.preview && this.mode !== 'precision' && !(ch && ch.rule === 'noPreview');
    this.setup(); this.newTarget();
    $('b-mode').classList.remove('hidden'); this.updateHud();
  }
  setup() {
    const M = this.mode; this.maxThrows = Infinity; this.knivesLeft = Infinity;
    if (M === 'classic') { this.maxThrows = 10; }
    if (M === 'accuracy' || M === 'moving' || M === 'precision') this.maxThrows = 10;
    if (M === 'challenge') this.maxThrows = this.ch.throws;
    if (M === 'endless') this.knivesLeft = 10;
    this.distIdx = 0;
  }
  throwsLeft() { if (this.knivesLeft !== Infinity) return this.knivesLeft; if (this.maxThrows !== Infinity) return Math.max(0, this.maxThrows - this.thrown); return -1; }
  moveBounds() { return [0, 0]; }
  frame() { const t = this.target; const oy = Math.max(0, ...this.obstacles.map(o => o.y1)); return { x0: Math.min(-2, this.player.x - 2), x1: Math.max((t ? t.x : 8) + 2.5, this.player.x + 4), y1: Math.max(4, (t ? t.y + t.R : 3) + 1.5, oy + 1) }; }
  rnd(a, b) { return a + Math.random() * (b - a); }
  newTarget() {
    const M = this.mode; let dist = 8, R = .55, wind = 0, mov = 0, h = 0, tilt = 0, obs = [];
    const n = this.hits;
    if (M === 'classic') { dist = DISTANCES[Math.min(9, this.thrown)]; R = .6; wind = this.thrown > 3 ? this.rnd(-2, 2) : 0; }
    if (M === 'distance') { dist = DISTANCES[this.distIdx]; R = .55; wind = this.distIdx > 2 ? this.rnd(-1.5, 1.5) : 0; }
    if (M === 'accuracy') { dist = 8; R = .55; }
    if (M === 'challenge') { const c = this.ch; dist = c.dist; R = c.R; h = c.h || 0; mov = c.mov || 0; tilt = c.tilt || 0; obs = c.obs || []; const ws = c.windSeq; wind = Array.isArray(ws) ? ws[this.thrown % ws.length] : (ws || 0); }
    if (M === 'timeattack') { dist = [5, 8, 12, 16, 20][Math.floor(Math.random() * 5)]; R = .55; wind = this.rnd(-1, 1); }
    if (M === 'moving') { dist = [8, 12, 16][Math.min(2, Math.floor(this.thrown / 4))]; R = .55; mov = .7 + this.thrown * .08; }
    if (M === 'survival') { dist = DISTANCES[Math.min(9, 1 + Math.floor(n / 2))]; R = Math.max(.25, .6 - n * .025); wind = n > 3 ? this.rnd(-1, 1) * Math.min(5, n * .3) : 0; mov = n > 8 ? .6 : 0; }
    if (M === 'precision') { dist = this.rnd(10, 20); R = .32; wind = this.rnd(-4, 4); }
    if (M === 'endless') { dist = Math.min(75, 5 + n * 1.6); R = Math.max(.22, .6 - n * .015); wind = n > 4 ? this.rnd(-1, 1) * Math.min(6, n * .25) : 0; mov = n > 10 ? Math.min(1.5, (n - 10) * .08) : 0; if (n > 15 && Math.random() < .4) { const oh = this.rnd(1.6, 2.6); obs = [{ x: this.rnd(.45, .6), y0: 0, y1: oh }]; } }
    this.wind = Math.round(wind * 10) / 10; // fixed for the coming throw; a thrown knife keeps the wind it left with
    const y = 1.5 + h; const t = tilt * Math.PI / 180;
    if (!this.target) this.buildTarget();
    const T = this.target; Object.assign(T, { x: dist, y, y0: y, R, mov, ph: Math.random() * 6, tilt: t, u: [Math.sin(t), Math.cos(t)], n: [-Math.cos(t), Math.sin(t)] });
    T.grp.position.set(dist, 0, 0); T.tiltG.rotation.z = -t; T.face.scale.setScalar(R / .55);
    if (T.hitMark) T.hitMark.visible = false;
    if (this.obsKey !== JSON.stringify([dist, obs])) { this.obsKey = JSON.stringify([dist, obs]); this.obstacles.forEach(o => this.root.remove(o.mesh)); this.obstacles = obs.map(o => this.makeObstacle(dist * o.x, o.y0, o.y1)); }
  }
  makeObstacle(x, y0, y1) {
    const hgt = y1 - y0; const mesh = new THREE.Mesh(new THREE.BoxGeometry(.9, hgt, 1.2), new THREE.MeshLambertMaterial({ map: tex(y0 > 0 ? 'plank' : 'brick', y0 > 0 ? '#7a5a3a' : '#8a7a68') }));
    mesh.position.set(x, y0 + hgt / 2, 0); mesh.castShadow = true; this.root.add(mesh); return { x, y0, y1, mesh };
  }
  buildTarget() {
    const grp = new THREE.Group(); const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1, 6), new THREE.MeshLambertMaterial({ map: tex('bark', '#6a4a2a') })); post.castShadow = true; grp.add(post);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .16, 24), [new THREE.MeshLambertMaterial({ color: '#3a2410' }), this.faceMat, this.faceMat]); face.rotation.z = Math.PI / 2; face.castShadow = true;
    const holder = new THREE.Group(); holder.add(face); holder.rotation.y = .9; const tiltG = new THREE.Group(); tiltG.add(holder); grp.add(tiltG);
    const glow = new THREE.Mesh(new THREE.RingGeometry(.62, .7, 32), new THREE.MeshBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: .5, depthWrite: false, toneMapped: false })); grp.add(glow);
    const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex(), depthTest: false, depthWrite: false, toneMapped: false })); grp.add(marker);
    const hitMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ff3030', 32, .2), depthTest: false, depthWrite: false, toneMapped: false })); hitMark.visible = false; this.root.add(hitMark);
    this.root.add(grp); this.target = { grp, face: holder, tiltG, post, glow, marker, hitMark };
  }
  // board = thin slab along direction u (tilted), normal n faces the thrower
  onBoard(p) { const T = this.target; const dx = p[0] - T.x, dy = p[1] - T.y; const depth = -(dx * T.n[0] + dy * T.n[1]); const along = dx * T.u[0] + dy * T.u[1]; return depth >= -.08 && depth <= .12 && Math.abs(along) <= T.R ? Math.abs(along) / T.R : -1; }
  collide(s, live) {
    const T = this.target; const tip = tipOf(s), pom = pommelOf(s);
    const rt = this.onBoard(tip); if (rt >= 0) return { type: 'face', viaTip: true, n: T.n, rim: rt };
    if (this.onBoard(pom) >= 0) return { type: 'face', viaTip: false, n: T.n, rim: 1 };
    const postTop = T.y - T.R * Math.cos(T.tilt || 0);
    if (tip[0] >= T.x - .1 && tip[0] <= T.x + .1 && tip[1] < postTop && tip[1] > 0) return { type: 'post', viaTip: true, n: [-1, 0] };
    for (const O of this.obstacles) for (const p of [tip, pom]) if (Math.abs(p[0] - O.x) < .45 && p[1] > O.y0 && p[1] < O.y1) { const n = p[1] > O.y1 - .15 ? [0, 1] : (O.y0 > 0 && p[1] < O.y0 + .15) ? [0, -1] : [-1, 0]; return { type: 'obstacle', viaTip: p === tip, n }; }
    if (live) s.near = Math.min(s.near ?? 99, Math.hypot(s.x - T.x, s.y - T.y) - T.R);
    return this.groundHit(s);
  }
  onThrow() { this.thrown++; if (this.knivesLeft !== Infinity) this.knivesLeft--; }
  ruleOk(g, rim) { const r = this.ch && this.ch.rule; if (r === 'center') return rim <= .3; if (r === 'great') return g === 'GREAT' || g === 'PERFECT'; if (r === 'perfect') return g === 'PERFECT'; return true; }
  onImpact(k, res) {
    const s = k.s; const T = this.target;
    if (res.type === 'face') {
      const gr = grade(s, res.n, res.rim * .7, res.viaTip);
      if (gr.g) {
        k.state = 'stuck'; k.keep = 1.6;
        const ring = Math.max(1, 10 - Math.floor(res.rim * 10)); const bonus = { PERFECT: 5, GREAT: 3, GOOD: 1, EDGE: 0 }[gr.g];
        this.registerHit(gr.g);
        const comboBonus = this.mode === 'accuracy' ? 0 : Math.round(Math.min(10, this.combo - 1) * (this.G.abilityCtx().acc === 'combo' ? 1.5 : 1));
        const pts = this.mode === 'accuracy' ? ring : ring + bonus + comboBonus; this.score += pts; this.hits++; if (gr.g === 'PERFECT') this.perfects++;
        const counts = this.ruleOk(gr.g, res.rim); if (counts) { this.goal++; this.streak++; } else this.streak = 0;
        audio.play('wood'); if (gr.g === 'PERFECT') audio.play('perfect'); this.bladeHit(s.x, s.y, gr.g === 'PERFECT'); this.slowT = gr.g === 'PERFECT' ? .15 : 0;
        T.hitMark.visible = true; T.hitMark.position.set(s.x - .05, s.y, .5); T.hitMark.scale.setScalar(Math.max(.25, this.camZ * .012));
        this.floatText(T.x, T.y + T.R + .3, `+${pts}  (${ring}점${comboBonus ? ` · 콤보 +${comboBonus}` : ''})`, ring >= 9 ? '#ffe08a' : '#ffffff', ring >= 9);
        this.showGrade(gr.g, `${zoneOf(res.rim)} · 진입 ${gr.entry}° · ${T.x.toFixed(1)}m${counts ? '' : ' · 규칙 미달'}`);
        const S = this.G.save.stats; S.hits++; S.grades[gr.g]++; if (gr.g === 'PERFECT') { S.perfects++; this.G.questEvent('perfect'); } if (T.x > S.bestDist) S.bestDist = Math.round(T.x * 10) / 10; this.G.questEvent('distHit', { dist: T.x });
        this.afterThrow(true, gr.g); return;
      }
      k.state = 'bounce'; bounce(s, res.n, .4); audio.play('bounce'); this.showGrade('MISS', gr.why); this.registerMiss(); this.streak = 0; this.afterThrow(false); return;
    }
    if (res.type === 'post' || res.type === 'obstacle') { const gr = grade(s, res.n, 0, res.viaTip); if (gr.g) { k.state = 'stuck'; k.keep = 1.6; audio.play('wood'); } else { k.state = 'bounce'; bounce(s, res.n, .35); audio.play('bounce'); } this.showGrade('NEAR MISS', res.type === 'post' ? '기둥에 맞음' : '장애물에 막힘'); this.registerMiss(); this.streak = 0; this.afterThrow(false); }
  }
  onKnifeResult(k, res) {
    if (res.type === 'ground' || res.type === 'lost') { const near = (k.s.near ?? 99) < .4; this.showGrade(near ? 'NEAR MISS' : 'MISS', near ? '아슬아슬하게 빗나감' : (res.why || '표적을 지나침')); this.registerMiss(); this.streak = 0; this.afterThrow(false); }
  }
  afterThrow(hit, g) {
    const M = this.mode;
    if (M === 'distance') { if (hit) { this.distIdx++; if (this.distIdx >= DISTANCES.length) return this.end(true); } else return this.end(false); }
    if (M === 'survival' && !hit) { this.lives--; if (this.lives <= 0) return this.end(false); }
    if (M === 'endless') { if (hit) this.knivesLeft += g === 'PERFECT' ? 2 : 1; if (this.knivesLeft <= 0 && !this.knives.some(k => k.state === 'fly')) return this.end(false); }
    if (M === 'challenge') { const got = this.ch.rule === 'streak' ? this.streak : this.goal; if (got >= this.ch.need) return this.end(true); if (this.thrown >= this.maxThrows) return this.end(false); }
    if (this.maxThrows !== Infinity && this.thrown >= this.maxThrows && M !== 'challenge') return this.end(true);
    setTimeout(() => { if (!this.ended) this.newTarget(); }, 650);
  }
  updateWorld(dt) {
    const T = this.target; if (T.mov) { T.y = T.y0 + Math.sin(this.t * T.mov * 1.6 + T.ph) * 1.0; }
    T.tiltG.position.y = T.y; T.post.scale.y = Math.max(.1, T.y - T.R); T.post.position.y = (T.y - T.R) / 2; T.glow.position.set(0, T.y, .3); T.glow.scale.setScalar(T.R / .55); T.glow.material.opacity = .45 + .25 * Math.sin(this.t * 4);
    // marker keeps a readable on-screen size at any distance (visual only; the board itself is real size)
    const ms = Math.max(.35, this.camZ * .022); T.marker.scale.set(ms * .8, ms, 1); T.marker.position.set(0, T.y + T.R + ms * .7 + Math.sin(this.t * 3) * ms * .1, .3);
    if (this.mode === 'timeattack' && !this.ended) { this.timeLeft -= dt; if (this.timeLeft <= 0) { this.timeLeft = 0; this.end(true); } }
    this.updateHud();
  }
  updateHud() {
    const M = MODES.find(m => m.id === this.mode); const L = [];
    if (this.mode === 'challenge') {
      const c = this.ch; L.push(`<div class="mh" style="font-size:13px;margin:0 0 2px">STAGE ${this.level} · ${c.name} <span class="muted">${c.tier}</span></div><div class="small muted" style="margin-bottom:4px">${c.skill}${c.rule ? ` · <span style="color:#ffd27a">${RULE_KO[c.rule]}</span>` : ''}</div>`);
      L.push(`목표 <b>${c.rule === 'streak' ? this.streak : this.goal}/${c.need}</b> · 남은 투척 <b>${Math.max(0, this.maxThrows - this.thrown)}</b> · 점수 <b>${this.score}</b>`);
      const r = this.G.save.stageRec[this.level]; if (r) L.push(`<br><span class="muted">이 단계 최고 ${r.score}점 · 최고 콤보 ${r.combo}</span>`);
    } else {
      L.push(`<div class="mh" style="font-size:13px;margin:0 0 4px">${M.name}</div>`);
      L.push(`점수 <b>${this.score}</b> · 명중 <b>${this.hits}</b>`);
      if (this.maxThrows !== Infinity) L.push(`<br>남은 투척 <b>${Math.max(0, this.maxThrows - this.thrown)}</b>`);
      if (this.mode === 'survival') L.push(`<br>목숨 <b>${'◆'.repeat(this.lives)}</b>`);
      if (this.mode === 'endless') L.push(`<br>남은 칼 <b>${this.knivesLeft}</b>`);
      if (this.mode === 'timeattack') L.push(`<br>남은 시간 <b>${this.timeLeft.toFixed(1)}s</b>`);
      if (this.mode === 'distance') L.push(`<br>현재 거리 <b>${DISTANCES[Math.min(9, this.distIdx)]}m</b>`);
      const rec = this.G.save.records[this.mode]; if (rec) L.push(`<br><span class="muted">최고 기록 ${rec.label}</span>`);
    }
    const html = L.join(''); if (html !== this._hud) { this._hud = html; $('b-mode').innerHTML = html; }
    this.G.ui.aimReadout(this);
  }
  end(ok) {
    if (this.ended) return; this.ended = true; audio.play(ok ? 'victory' : 'defeat');
    setTimeout(() => this.cfg.onEnd({ ok, range: this }), 900);
  }
  dodge() { } // there is nothing to dodge and nowhere to go on the throwing line
  dispose() { super.dispose(); $('b-mode').classList.add('hidden'); }
}
