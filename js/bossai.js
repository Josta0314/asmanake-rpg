// PART 39 — boss combat AI.
// Every boss draws from a shared library of 20 attack patterns, combined per boss and per phase into its own style.
// Fairness contract: every damaging attack is shown first as a ground zone [x0,x1] whose fill bar runs out exactly when it
// strikes (with a warning sound, a wind-up pose and a label). Damage is resolved against that same zone, and the boss then
// stays open in a recovery pose. The side-view arena is 1-D on x (player on the left, boss on the right).
import * as THREE from 'three';
import { buildRig, drawRig, updateRig, apply } from './monsters.js';
import { canvasTex, glowTex } from './textures.js';
import { MONSTERS, bossHitBase } from './data.js';
import { audio } from './audio.js';

export const PATTERNS = {
  quick: { ko: '빠른 공격', fam: 'melee' }, heavy: { ko: '강타', fam: 'melee' }, charge: { ko: '돌진', fam: 'gap' }, sweep: { ko: '휩쓸기', fam: 'melee' },
  ranged: { ko: '원거리 투사체', fam: 'range' }, multi: { ko: '다중 투사체', fam: 'range' }, target: { ko: '지점 공격', fam: 'range' }, delayed: { ko: '시간차 공격', fam: 'melee' },
  combo: { ko: '연속 공격', fam: 'any' }, arena: { ko: '위험 구역', fam: 'control' }, summon: { ko: '소환', fam: 'control' }, feint: { ko: '페인트', fam: 'any' },
  charged: { ko: '충전 공격', fam: 'any' }, chain: { ko: '다단 추격', fam: 'gap' }, homing: { ko: '추적 투사체', fam: 'range' }, wave: { ko: '방향 휩쓸기', fam: 'range' },
  counter: { ko: '반격 태세', fam: 'any' }, erupt: { ko: '지형 붕괴', fam: 'control' }, gale: { ko: '강풍', fam: 'control' }, slick: { ko: '결빙', fam: 'control' }, ult: { ko: '필살기', fam: 'any' },
};
// Per-boss style. phases[i] = patterns unlocked in phase i+1 (4 phases); expose = attacks after which this boss leaves its weak point open;
// special = phase 3+ sequence; ult = final-phase signature attack (ULT below). No two bosses share a kit.
export const STYLES = {
  guardian: { style: '뿌리의 수호자', color: '#9fff6a', tip: '내려친 팔이 땅에 박히면 심장이 열린다', names: { heavy: '대지 강타', target: '뿌리 추적', quick: '가지 채찍', multi: '잎사귀 폭풍', erupt: '가시뿌리 융기', summon: '새싹 정령', charged: '숲의 숨결', chain: '덩굴 삼연격' }, phases: [['heavy', 'target', 'quick'], ['erupt', 'multi', 'summon'], ['charged', 'combo'], ['chain']], expose: ['heavy', 'charged'], combos: [['quick', 'heavy'], ['target', 'target']], special: { name: '숲의 분노', seq: ['target', 'multi', 'heavy'] }, ult: '세계수의 심판', minion: 'mossling' },
  rex: { style: '포식자의 돌격', color: '#ff7a6a', tip: '돌진을 흘려보내면 머리가 빈다', names: { quick: '물어뜯기', charge: '돌격', sweep: '꼬리 휩쓸기', heavy: '짓밟기', chain: '사냥 추격', counter: '도발의 포효' }, phases: [['charge', 'quick', 'sweep'], ['chain', 'feint', 'heavy'], ['counter', 'combo'], ['delayed']], expose: ['charge', 'heavy', 'chain', 'counter'], combos: [['quick', 'sweep'], ['feint', 'charge']], special: { name: '광폭 돌진', seq: ['charge', 'sweep', 'charge'] }, ult: '폭군의 사냥' },
  colossus: { keep: true, style: '고철 포병', color: '#ffb040', tip: '압축한 증기를 뿜고 나면 동력 핵이 식는다', names: { ranged: '포격', heavy: '내려찍기', delayed: '증기 압축', multi: '산탄 포격', erupt: '포탄 낙하', charged: '주포 충전', homing: '유도탄' }, phases: [['ranged', 'delayed', 'heavy'], ['multi', 'erupt'], ['charged', 'combo'], ['homing']], expose: ['delayed', 'charged'], combos: [['ranged', 'ranged', 'delayed'], ['multi', 'heavy']], special: { name: '과열 폭주', seq: ['erupt', 'multi', 'delayed'] }, ult: '전탄 발사' },
  roc: { style: '폭풍의 사냥꾼', color: '#d0e8ff', tip: '급강하를 피하면 날개 관절이 드러난다', names: { charge: '급강하', multi: '깃털 난사', quick: '발톱', target: '번개 추적', feint: '선회 페인트', gale: '폭풍의 벽', wave: '칼바람', homing: '회오리' }, phases: [['charge', 'multi', 'quick'], ['gale', 'target'], ['wave', 'feint', 'combo'], ['homing']], expose: ['charge', 'wave'], combos: [['multi', 'charge'], ['target', 'charge']], special: { name: '폭풍 사냥', seq: ['charge', 'multi', 'charge'] }, ult: '폭풍의 눈' },
  frostdragon: { style: '얼음의 군주', color: '#9fe6ff', tip: '꼬리를 휘두르거나 숨을 모두 뱉으면 얼음 심장이 빛난다', names: { ranged: '얼음 숨결', sweep: '꼬리 휩쓸기', target: '빙하 추적', slick: '빙판과 고드름', delayed: '서리 응축', wave: '서리 파도', charged: '혹한의 숨결', multi: '얼음 파편' }, phases: [['sweep', 'ranged', 'target'], ['slick', 'delayed'], ['wave', 'charged', 'combo'], ['multi']], expose: ['sweep', 'charged'], combos: [['target', 'sweep'], ['ranged', 'delayed']], special: { name: '만년설', seq: ['slick', 'wave', 'sweep'] }, ult: '절대영도' },
  stonebeast: { style: '고대의 문지기', color: '#5affc8', tip: '반격 태세에는 던지지 말고 기다려라', names: { heavy: '석주 강타', delayed: '지진', ranged: '문양 광선', counter: '석화 방벽', summon: '파수꾼 소환', erupt: '유적 붕괴', charged: '문양 각성', chain: '문지기의 삼보' }, phases: [['heavy', 'delayed', 'ranged'], ['counter', 'erupt'], ['charged', 'summon', 'combo'], ['chain']], expose: ['heavy', 'counter', 'charged'], combos: [['heavy', 'heavy'], ['ranged', 'delayed']], special: { name: '고대의 각성', seq: ['erupt', 'delayed', 'heavy'] }, ult: '닫히는 문', minion: 'runebeetle' },
  mothqueen: { keep: true, style: '환영의 여왕', color: '#ff8ad0', tip: '가루를 다 뿌리면 가슴 핵이 빛난다', names: { ranged: '정령탄', multi: '인분 살포', feint: '환영 페인트', homing: '추적하는 정령', arena: '정령 가루 구름', counter: '거울 날개', target: '달빛 추적', wave: '날갯짓 파동' }, phases: [['multi', 'ranged', 'feint'], ['homing', 'arena'], ['counter', 'target', 'combo'], ['wave']], expose: ['multi', 'homing', 'counter'], combos: [['feint', 'multi'], ['ranged', 'homing']], special: { name: '환영의 춤', seq: ['feint', 'homing', 'multi'] }, ult: '천 개의 환영' },
  legenddragon: { style: '화룡의 위엄', color: '#ff8a3a', tip: '돌진이나 큰 화염 뒤에 역린이 드러난다', names: { charge: '용의 돌진', sweep: '꼬리 휩쓸기', ranged: '화염탄', wave: '불길 파도', erupt: '용암 분출', feint: '위협 페인트', charged: '겁화 충전', heavy: '용족 강타', homing: '추적 화구', chain: '연속 물어뜯기' }, phases: [['charge', 'sweep', 'ranged'], ['wave', 'erupt', 'feint'], ['charged', 'heavy', 'combo'], ['homing', 'chain']], expose: ['charge', 'charged', 'heavy'], combos: [['ranged', 'charge'], ['sweep', 'wave']], special: { name: '용왕의 격노', seq: ['erupt', 'wave', 'charge'] }, ult: '용왕의 겁화' },
  abyssal: { style: '심연의 눈', color: '#ff3a8a', tip: '응시할 때 던지면 되돌아온다. 크게 뜬 눈을 노려라', names: { target: '촉수 추적', homing: '공허의 구체', quick: '촉수 찌르기', counter: '응시', erupt: '심연 붕괴', delayed: '공허 수축', charged: '파멸의 시선', wave: '촉수 해일', chain: '촉수 연격', multi: '공허의 비', summon: '심연의 눈 소환' }, phases: [['target', 'homing', 'quick'], ['counter', 'erupt', 'delayed'], ['charged', 'wave', 'chain', 'combo'], ['multi', 'feint', 'summon']], expose: ['homing', 'counter', 'charged', 'delayed'], combos: [['target', 'wave'], ['homing', 'target', 'delayed']], special: { name: '심연의 개안', seq: ['wave', 'target', 'charged'] }, ult: '세계의 종언', minion: 'voidling' },
};
// Final-phase signature attacks: timelines of telegraphed strikes over the arena [lo, hi]. at = when the warning appears, t = warning length
// (it strikes at at + t), d = damage ×, fake = the warning dissolves, track = follows the player first, orb = homing shot. Each one has its own answer.
export const segs = (lo, hi, n) => Array.from({ length: n }, (_, i) => [lo + (hi - lo) * i / n, lo + (hi - lo) * (i + 1) / n]);
export const ULT = {
  // roots run left → right, then one half of the ground at a time
  guardian: (lo, hi) => { const mid = (lo + hi) / 2; return [...segs(lo, hi, 6).map((x, i) => ({ at: i * .24, t: 1.1, x, d: .9 })), { at: 2.6, t: 1.3, x: [mid, hi], d: 1.2 }, { at: 3.7, t: 1.3, x: [lo, mid], d: 1.2 }]; },
  // three lunges through the whole arena: pure dodge timing
  rex: (lo, hi) => [[0, 1.3], [1.7, 1.0], [3.4, .9]].map(([at, t]) => ({ at, t, x: [lo, hi], d: 1.1 })),
  // alternating firing lanes
  colossus: (lo, hi) => { const S = segs(lo, hi, 6); return [0, 1, 2].flatMap(k => S.filter((_, i) => i % 2 === k % 2).map(x => ({ at: k * 1.15, t: 1.3, x, d: 1 }))); },
  // only the eye of the storm is safe, and it moves
  roc: (lo, hi) => [.3, .72, .25].flatMap((c, k) => { const m = lo + (hi - lo) * c; return [[lo, m - 1.3], [m + 1.3, hi]].map(x => ({ at: k * 1.9, t: 1.8, x, d: 1.1 })); }),
  // one long freeze over everything, then two rounds of shards
  frostdragon: (lo, hi) => { const S = segs(lo, hi, 6); return [{ at: 0, t: 2.4, x: [lo, hi], d: 1.5 }, ...[0, 1].flatMap(k => S.filter((_, i) => i % 2 === k).map(x => ({ at: 2.8 + k * 1.1, t: 1.2, x, d: .8 })))]; },
  // the gate closes inwards, then its centre falls
  stonebeast: (lo, hi) => { const S = segs(lo, hi, 5); return [{ at: 0, t: 1.2, x: S[0], d: 1 }, { at: 0, t: 1.2, x: S[4], d: 1 }, { at: .8, t: 1.2, x: S[1], d: 1 }, { at: .8, t: 1.2, x: S[3], d: 1 }, { at: 2, t: 1.4, x: [S[1][0], S[3][1]], d: 1.4 }]; },
  // half of the warnings are illusions that dissolve before they strike
  mothqueen: (lo, hi) => { const S = segs(lo, hi, 4); return [0, 1, 2].flatMap(k => { const a = Math.floor(Math.random() * 4), b = (a + 1 + Math.floor(Math.random() * 3)) % 4; return S.map((x, i) => ({ at: k * 1.8, t: 1.7, x, d: 1, fake: i === a || i === b })); }); },
  // fire from the right, fire from the left, two meteors
  legenddragon: (lo, hi) => { const S = segs(lo, hi, 6); return [...S.map((_, i) => ({ at: i * .15, t: 1.2, x: S[5 - i], d: 1 })), ...S.map((x, i) => ({ at: 2.2 + i * .15, t: 1.2, x, d: 1 })), { at: 4.5, t: 1.4, track: 1.6, d: 1.1 }, { at: 5.6, t: 1.4, track: 1.6, d: 1.1 }]; },
  // into the centre, out of it, through a pulse, and through another one while pursued
  abyssal: (lo, hi) => { const m = (lo + hi) / 2; return [{ at: 0, t: 1.6, x: [lo, m - 1.6], d: 1 }, { at: 0, t: 1.6, x: [m + 1.6, hi], d: 1 }, { at: 1.4, t: 1.4, x: [m - 2, m + 2], d: 1.2 }, { at: 3, t: 1.4, x: [lo, hi], d: 1.2 }, { at: 4.4, orb: true }, { at: 5.6, t: 1.8, x: [lo, hi], d: 1.4 }]; },
};
export const COOL = { quick: 0, heavy: 4, charge: 4, sweep: 4, ranged: 2, multi: 5, target: 3, delayed: 6, combo: 7, arena: 12, summon: 26, feint: 8, charged: 10, chain: 8, homing: 7, wave: 7, counter: 10, erupt: 11, gale: 14, slick: 13, special: 18, ult: 24 };
const POSE = { quick: 'swing', sweep: 'swing', chain: 'swing', wave: 'swing', delayed: 'slam', heavy: 'slam', erupt: 'slam', target: 'slam', boulder: 'slam', charge: 'rush', flyover: 'rush', feint: 'swing', decree: 'swing' }; // which body motion a pattern uses; everything else casts
const PW = .35; // player half-width used for every zone test

export class BossBrain {
  constructor(B) {
    this.B = B; this.def = B.def; this.st = STYLES[B.def.id] || STYLES.guardian;
    this.seq = []; this.zones = []; this.hazards = []; this.minions = []; this.shots = []; this.queue = []; this.hist = []; this.cd = {}; this.t = 0;
    this.pvx = 0; this.lastPX = B.player.x; this.still = 0; this.gap = 1.6; this.cur = null; this.phaseT = 0; this.recoverT = 1;
    this.orbs = []; this.env = null; this.exposed = 0; this.counterOn = false; this.throws = []; this.ran = []; this.hidden = []; this.sinceOpen = 0;
    this.base = Math.round(bossHitBase(B.def.hp) * (B.def.pow || 1) * (1 - (B.assist || 0)));
    this.log = { chosen: {}, hits: {}, phases: [], zones: 0, feints: 0, specials: 0, minions: 0, exposes: 0, counters: 0, ults: 0 };
  }
  name(p) { return this.st.names[p] || PATTERNS[p].ko; }
  /* where the boss wants to stand: melee bosses close in on a retreating player; artillery bosses (keep) hold their ground */
  home() { const B = this.B, m = B.mon; if (this.st.keep) return m.home; const off = m.x - this.front(); return Math.max(m.home - 6, Math.min(m.home, B.player.x + off + (m.phase >= 2 ? 4.8 : 6))); }
  front() { const B = this.B; return B.mon.x - B.rig.W * B.S * .3; }
  available() { const ph = this.B.mon.phase; const set = []; for (let i = 0; i < ph; i++) set.push(...this.st.phases[i]); return [...new Set(set)]; }
  // ---------- choice ----------
  choose() {
    const B = this.B, P = B.player, m = B.mon; const d = this.front() - P.x; const ph = m.phase;
    if (ph >= this.B.finalPh && (this.cd.ult || 0) <= 0) { this.cd.ult = COOL.ult; this.log.ults++; return { ult: true, seq: ['ult'] }; }
    if (ph >= this.B.finalPh - 1 && (this.cd.special || 0) <= 0 && Math.random() < .55) { this.cd.special = COOL.special; this.log.specials++; return { special: true, seq: this.st.special.seq.slice() }; }
    const opts = this.available().map(p => {
      let w = 1; const f = PATTERNS[p].fam;
      if ((this.cd[p] || 0) > 0) return [p, 0];
      if (p === 'counter') w = this.throws.length >= 3 ? 3.5 : .5; // answers reckless throwing
      if (p === 'quick') w = d < 4 ? 2.6 : 0;
      else if (f === 'melee') w *= d < 5 ? 2 : d > 8 ? .25 : 1;
      if (p === 'charge' || f === 'range') w *= d > 6 ? 1.8 : .8;
      if (this.pvx < -.8 && (p === 'charge' || p === 'target')) w *= 1.6;   // retreating: chase or lead the target
      if (this.pvx > .8 && (p === 'sweep' || p === 'quick' || p === 'heavy')) w *= 1.6; // closing in: punish
      if (this.still > 2 && (p === 'target' || p === 'delayed' || p === 'arena')) w *= 1.5; // camping: force movement
      if (P.x < -3.5 && (p === 'charge' || p === 'sweep')) w *= 1.4; // cornered
      if (p === 'summon' && this.minions.filter(x => !x.dead).length >= 2) w = 0;
      if (['arena', 'gale', 'slick'].includes(p) && (this.hazards.length || this.env)) w = 0;
      if (this.st.expose.includes(p) && this.sinceOpen > 12) w *= 2.5; // never withhold the weak point for long
      if (f === 'sig') w = 1.7; if (p === 'bloom' && this.minions.some(x => x.prop && !x.dead)) w = 0; if (p === 'mirrors' && this.minions.some(x => x.prop && !x.dead)) w = 0;
      if (p === 'combo') w *= 1 + (ph - 1) * .4;
      if (m.hp < m.max * .5 && (p === 'summon' || p === 'arena')) w *= 1.3;
      const h = this.hist; w *= Math.pow(.55, h.filter(x => x === p).length); if (h[h.length - 1] === p) w *= .15; if (h[h.length - 2] === p) w *= .5; if (h.length >= 2 && h[h.length - 1] === p && h[h.length - 2] === p) w = 0;
      return [p, w];
    }).filter(o => o[1] > 0);
    if (!opts.length) return { seq: [d < 4 ? 'quick' : 'ranged'] };
    let r = Math.random() * opts.reduce((a, o) => a + o[1], 0); let pick = opts[0][0]; for (const [p, w] of opts) { r -= w; if (r <= 0) { pick = p; break; } }
    this.cd[pick] = COOL[pick];
    if (pick === 'combo') { const c = this.st.combos[Math.floor(Math.random() * this.st.combos.length)]; return { combo: true, seq: c.slice() }; }
    return { seq: [pick] };
  }
  // ---------- per-frame ----------
  update(dt, spd) {
    const B = this.B, m = B.mon, P = B.player; this.t += dt;
    for (const k in this.cd) this.cd[k] -= dt; this.sinceOpen += dt; this.throws = this.throws.filter(t => this.t - t < 3);
    const v = (P.x - this.lastPX) / Math.max(dt, 1e-4); this.lastPX = P.x; this.pvx += (v - this.pvx) * Math.min(1, dt * 4); this.still = Math.abs(this.pvx) < .3 ? this.still + dt : 0;
    if (m.state === 'phase') { this.phaseT -= dt; B.shield = Math.max(B.shield, .1); if (this.phaseT <= 0) { m.state = 'recover'; m.st = .4; B.shield = 0; } return false; }
    if (m.state === 'idle' || m.state === 'move') {
      let moving = false; const home = this.home();
      if (Math.abs(m.x - home) > .3) { m.x += Math.sign(home - m.x) * (B.def.speed || 1.5) * dt; moving = true; m.state = 'move'; } else m.state = 'idle';
      if (m.fly) m.y = m.baseY + Math.sin(B.t * 1.7) * .5;
      this.gap -= dt * spd;
      if (this.gap <= 0 && P.state !== 'dead') { const c = this.choose(); this.queue = c.seq; this.ran = []; this.curLabel = c.ult ? '필살기: ' + this.st.ult : c.special ? '특수: ' + this.st.special.name : c.combo ? '연속 공격' : null; if (this.curLabel) B.floatText(m.x, m.y + B.rig.H * B.S * 1.05, this.curLabel, c.special || c.ult ? '#ffd060' : '#ffb0a0', true); if (c.special || c.ult) { audio.play('roar', .7); B.G.engine.flash(.2, this.st.color); } this.next(); }
      return moving;
    }
    if (m.state === 'windup' || m.state === 'attack') return this.runCur(dt);
    if (m.state === 'exposed') { this.exposed = Math.max(0, this.exT - m.st); if (m.fly) m.y += (m.baseY * .45 - m.y) * dt * 3; if (m.st >= this.exT) { this.expose(0); m.state = 'recover'; m.st = .5; this.recoverT = .9; this.gap = 1.1; } return false; }
    if (m.state === 'recover') { const hm = this.home(); if (Math.abs(m.x - hm) > .3 && m.st > .2) { m.x += Math.sign(hm - m.x) * Math.min(6, Math.abs(hm - m.x) * 3) * dt; } if (m.fly) m.y += (m.baseY - m.y) * dt * 3; if (m.st > this.recoverT) { m.state = 'move'; m.st = 0; } return Math.abs(m.x - this.home()) > .3; }
    return false;
  }
  next() {
    const B = this.B, m = B.mon; const p = this.queue.shift();
    if (!p && this.ran.some(x => x === 'ult' || this.st.expose.includes(x))) { this.cur = null; this.expose(this.ran.includes('ult') ? 4 : 2.6); return; }
    if (!p) { m.state = 'recover'; m.st = 0; this.recoverT = (B.def.id === 'colossus' ? 1.3 : 1.0) + (this.cur && this.cur.p === 'heavy' ? .5 : 0); this.gap = (this.st.tempo || 1) * (2.3 - .3 * Math.min(3, m.phase)) * (.85 + Math.random() * .3); this.cur = null; return; }
    this.ran.push(p); this.hist.push(p); if (this.hist.length > 6) this.hist.shift(); this.seq.push(p); this.log.chosen[p] = (this.log.chosen[p] || 0) + 1;
    m.state = 'windup'; m.st = 0; m.atk = p === 'charge' ? 'lunge' : p === 'summon' ? 'roar' : p; this.cur = { p, t: 0, step: 0 };
    const fast = 1 + (m.phase - 1) * .08 + (m.enr ? .08 : 0); this.cur.fast = fast;
    B.floatText(m.x, m.y + B.rig.H * B.S * .95, '! ' + this.name(p), '#ffb0a0'); audio.play('warn');
    B.pose = POSE[p] || 'cast'; this['start_' + p](this.cur);
  }
  runCur(dt) { const c = this.cur; if (!c) { this.next(); return false; } c.t += dt; const f = this['run_' + c.p]; const mv = f ? f.call(this, c, dt) : false; if (!c.done && c.t > 20) { console.error('boss action never ended', this.B.def.id, c.p); c.done = true; } /* safety net: no action may freeze a fight */ if (c.done) { this.B.mon.st = 0; if (this.queue.length) { this.B.mon.state = 'idle'; this.gapCombo = .3; this.next(); } else this.next(); } return mv; }
  // ---------- weak point ----------
  // sec > 0: the boss stays open for that long. Armour folds back and tentacles part, so the weak point can really be hit; 0 = close again.
  expose(sec) {
    const B = this.B, m = B.mon; for (const p of this.hidden) if (!p.broken) p.hidden = false; this.hidden = [];
    if (this.mark) { B.root.remove(this.mark); this.mark.geometry.dispose(); this.mark.material.dispose(); this.mark = null; }
    this.exposed = 0; if (!sec) return;
    this.exposed = this.exT = sec; this.sinceOpen = 0; this.log.exposes++; m.state = 'exposed'; m.st = 0; m.atk = null;
    for (const p of B.rig.parts) if (p.armor && !p.broken && !p.hidden) { p.hidden = true; this.hidden.push(p); }
    B.rig.chains.forEach((c, i) => { if (i % 2 && !c.hidden) { c.hidden = true; this.hidden.push(c); } });
    this.mark = new THREE.Mesh(new THREE.RingGeometry(.42, .52, 28), new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: .9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false })); B.root.add(this.mark);
    B.floatText(m.x, m.y + B.rig.H * B.S * 1.05, '약점 노출!', '#7af0ff', true); audio.play('magic', 1.3);
  }
  weakPos() {
    let best = null, bm = 0; for (const p of this.B.rig.parts) if (!p.hidden && p.M) for (const h of p.hits) if (h.zone === 'weak' && h.mult > bm) { bm = h.mult; best = this.B.r2w(...apply(p.M, h.cx, h.cy)); }
    return best;
  }
  onThrow() { this.throws.push(this.t); }
  moveZone(z, cx) { const w = (z.x1 - z.x0) / 2; z.x0 = cx - w; z.x1 = cx + w; z.g.position.x = cx; }
  // follows the player, then locks (edges turn white) for the last .7 s of the warning
  trackZone(z, dt) {
    if (z.dead || z.lock) return;
    if (z.t < z.tele - .7) { const cx = (z.x0 + z.x1) / 2, tx = this.clampX(this.B.player.x), s = 5 * dt; this.moveZone(z, cx + Math.max(-s, Math.min(s, tx - cx))); }
    else { z.lock = true; z.edges.forEach(e => e.material.color.set('#ffffff')); audio.play('ui', 1.4); }
  }
  // ---------- zones ----------
  zone(x0, x1, tele, active, dmg, o = {}) {
    const B = this.B; if (x0 > x1) [x0, x1] = [x1, x0]; const w = Math.max(.2, x1 - x0); const col = o.color || '#ff4a3a', floor = o.kind === 'hazard' ? '#ff4a3a' : col; // QA: a hazard filled in the boss accent vanished on floors of the same colour (ice, gold, sand, violet rings); the accent stays on its edge bars
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, 0); B.root.add(g);
    const mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const base = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.2), mat(floor)); base.rotation.x = -Math.PI / 2; base.position.y = .04; g.add(base);
    const fg = new THREE.PlaneGeometry(w, 2.2); fg.translate(o.fromLeft ? w / 2 : -w / 2, 0, 0); const fill = new THREE.Mesh(fg, mat(floor)); fill.material.opacity = .45; fill.rotation.x = -Math.PI / 2; fill.position.set(o.fromLeft ? -w / 2 : w / 2, .05, 0); fill.scale.x = .001; g.add(fill);
    const edges = []; for (const ex of [-w / 2, w / 2]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(.07, 2.6), mat(col)); e.material.opacity = .7; e.position.set(ex, 1.3, .12); g.add(e); edges.push(e); }
    const z = { x0, x1, tele: Math.max(.5, tele), active, dmg, t: 0, hit: false, g, base, fill, edges, kind: o.kind || 'strike', tick: o.tick || 0, tickT: 0, check: o.check || null, onStrike: o.onStrike || null, label: o.label, group: o.group || null };
    this.zones.push(z); this.log.zones++; return z;
  }
  playerIn(z) { const P = this.B.player; return P.x + PW > z.x0 && P.x - PW < z.x1; }
  canHurt() { const P = this.B.player; return P.inv <= 0 && P.state !== 'dodge' && P.state !== 'dead' && !this.B.ended; }
  hurt(mult, why) { if (!this.canHurt()) return false; const d = this.base * mult; this.B.damagePlayer(d); this.log.hits[why] = (this.log.hits[why] || 0) + 1; return true; }
  updateZones(dt) {
    for (const z of this.zones) {
      z.t += dt; const k = Math.min(1, z.t / z.tele); if (z.fadeAt && z.t > z.fadeAt) z.dead = true; // an illusion dissolves
      if (z.t < z.tele) { z.fill.scale.x = Math.max(.001, k); const blink = k > .7 ? .5 + .5 * Math.sin(z.t * 40) : 1; z.base.material.opacity = .22 + .12 * blink; if (z.preWarn !== true && z.tele - z.t < .3 && z.kind !== 'hazard') { z.preWarn = true; audio.play('ui', 1.6); } }
      else {
        if (!z.struck) { z.struck = true; z.fill.scale.x = 1; z.base.material.opacity = .6; if (z.onStrike) z.onStrike(z); }
        const a = z.t - z.tele;
        if (z.kind === 'hazard') { z.tickT -= dt; z.base.material.opacity = .35 + .15 * Math.sin(z.t * 6); if (z.tickT <= 0 && this.playerIn(z)) { if (this.hurt(z.dmg, 'arena')) z.tickT = z.tick; } }
        else if (!z.hit && z.dmg > 0 && this.playerIn(z) && !(z.group && z.group.hit) && (!z.check || z.check(z))) { if (this.hurt(z.dmg, z.why || 'strike')) { z.hit = true; if (z.group) z.group.hit = true; } }
        if (a > z.active) z.dead = true;
      }
      if (z.dead) { this.B.root.remove(z.g); z.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    }
    this.zones = this.zones.filter(z => !z.dead);
  }
  // ---------- pattern implementations ----------
  // QUICK: short, close strike right in front of the boss.
  start_quick(c) { const f = this.front(); c.z = this.zone(f - 2.6, f + .2, .6 / c.fast, .15, .7, { why: 'quick' }); c.z.why = 'quick'; }
  run_quick(c) { const m = this.B.mon; if (c.t >= c.z.tele && m.state === 'windup') { m.state = 'attack'; m.st = 0; audio.play('swoosh'); } if (c.t > c.z.tele + .3) c.done = true; return false; }
  // HEAVY SMASH: slow wind-up, wide ground slam, long recovery.
  start_heavy(c) { const f = this.front(); c.z = this.zone(f - 4.6, f + .4, 1.35 / c.fast, .2, 1.6, { onStrike: z => { audio.play('slam'); this.B.G.engine.shake = .5; for (let i = 0; i < 24; i++) this.B.fxN.emit(z.x0 + Math.random() * (z.x1 - z.x0), .1, 0, (Math.random() - .5) * 2, 3 + Math.random() * 3, 0, .6, .4, '#b8a080', { g: -10 }); } }); c.z.why = 'heavy'; }
  run_heavy(c) { const m = this.B.mon; if (c.t >= c.z.tele && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .4) c.done = true; return false; }
  // CHARGE: lane from the boss to just past where the player stood; damage when the body actually passes the player inside it.
  start_charge(c) { const B = this.B, P = B.player; const f = this.front(); c.endF = Math.max(B.moveBounds()[0] - 1, P.x - 1.2); c.x0 = B.mon.x; c.travel = Math.max(.25, (f - c.endF) / 15);
    c.z = this.zone(c.endF - .3, f, 1.1 / c.fast, c.travel + .1, 1.1, { check: () => !c.landed && this.front() - B.player.x < 2.0 /* body contact: the boss shoves the player ahead of it */ }); c.z.why = 'charge'; }
  run_charge(c) {
    const B = this.B, m = B.mon; if (c.t < c.z.tele) return false; if (m.state === 'windup') { m.state = 'attack'; m.st = 0; audio.play('swoosh'); }
    const u = Math.min(1, (c.t - c.z.tele) / c.travel); const off = this.front() - m.x; m.x = c.x0 + (c.endF - off - c.x0) * u;
    if (m.fly) m.y = m.baseY + (1 - m.baseY) * Math.sin(u * Math.PI);
    if (u >= 1 && !c.landed) { c.landed = true; B.G.engine.shake = .3; } if (c.t > c.z.tele + c.travel + .25) c.done = true; return true;
  }
  // SWEEP: very wide, short active window — dodge (i-frames) or be far away.
  start_sweep(c) { const f = this.front(); c.z = this.zone(f - 7.5, f + .3, 1.05 / c.fast, .25, .9, { onStrike: () => audio.play('swoosh', .8) }); c.z.why = 'sweep'; }
  run_sweep(c) { const m = this.B.mon; if (c.t >= c.z.tele && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .45) c.done = true; return false; }
  // RANGED: one lobbed shot aimed where the player will be (lead by current velocity); lands exactly in its marked zone.
  start_ranged(c) { const P = this.B.player; const lead = Math.max(-2.5, Math.min(2.5, this.pvx * .9)); const tx = this.clampX(P.x + lead); c.z = this.shot(tx, .95, 1.1 / c.fast + .5, 1.0); c.z.why = 'ranged'; }
  run_ranged(c) { return this.waitShots(c); }
  // MULTI: a spread of shots with safe gaps (≥1 m) between their landing zones.
  start_multi(c) { const P = this.B.player; const n = 3 + Math.min(2, this.B.mon.phase - 1); const sp = 2.4; const off = (Math.random() - .5) * 1.2; for (let i = 0; i < n; i++) { const tx = this.clampX(P.x + off + (i - (n - 1) / 2) * sp); const z = this.shot(tx, .7, 1.25 / c.fast + .45 + i * .12, .75); z.why = 'multi'; } c.z = this.zones[this.zones.length - 1]; }
  run_multi(c) { return this.waitShots(c); }
  // TARGETED STRIKE: the mark follows the player, then locks for the last part of the warning: walk out or dodge after the lock.
  start_target(c) { const P = this.B.player; const tx = this.clampX(P.x + this.pvx * .4); c.z = this.zone(tx - 1.2, tx + 1.2, 1.6 / c.fast, .2, 1.0, { onStrike: z => { audio.play('slam'); this.B.G.engine.shake = .3; for (let i = 0; i < 20; i++) this.B.fx.emit((z.x0 + z.x1) / 2 + (Math.random() - .5) * 2.4, 0, 0, (Math.random() - .5) * 2, 4 + Math.random() * 4, 0, .6, .4, this.st.color, { g: -12 }); } }); c.z.why = 'target'; }
  run_target(c, dt) { const m = this.B.mon; this.trackZone(c.z, dt); if (c.t > .3 && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .3) c.done = true; return false; }
  // DELAYED: the wind-up is held much longer than usual — the fill bar, not the pose, tells the real timing.
  start_delayed(c) { const f = this.front(); c.z = this.zone(f - 5.5, f + .3, 2.0 / c.fast, .2, 1.3, { onStrike: z => { audio.play('slam'); this.B.G.engine.shake = .45; } }); c.z.why = 'delayed'; }
  run_delayed(c) { const m = this.B.mon; if (c.t >= c.z.tele && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .35) c.done = true; return false; }
  // ARENA CONTROL: lingering hazard strips (ticking damage) that always leave ≥3 m of safe ground.
  start_arena(c) {
    const B = this.B, P = B.player; const [lo, hi] = B.moveBounds(); const w = 3; const a = this.clampX(P.x); let segs = [[a - w / 2, a + w / 2]];
    if (B.mon.phase >= 2 && hi - lo > 9) { const b = a - w / 2 - 3.2 - w > lo ? a - w / 2 - 3.2 - w / 2 : a + w / 2 + 3.2 + w / 2; if (b + w / 2 < hi && b - w / 2 > lo) segs.push([b - w / 2, b + w / 2]); }
    for (const [x0, x1] of segs) { const z = this.zone(x0, x1, 1.1, 5.5, .35, { kind: 'hazard', tick: .75, color: this.st.color }); z.why = 'arena'; this.hazards.push(z); }
    c.z = this.zones[this.zones.length - 1];
  }
  run_arena(c) { const m = this.B.mon; if (c.t > .4 && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > 1.4) c.done = true; this.hazards = this.hazards.filter(z => !z.dead); return false; }
  // SUMMON: minions appear in marked circles, walk slowly at the player; one knife hit kills one.
  start_summon(c) { const f = this.front(); c.spots = [f - 1.2, f - 2.6].slice(0, 1 + (this.B.mon.phase >= 3 ? 1 : 1)); c.marks = c.spots.map(x => this.zone(x - .5, x + .5, .9, .05, 0, { color: '#d0a0ff' })); audio.play('magic'); }
  run_summon(c) { const m = this.B.mon; if (c.t > .3 && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t >= .9 && !c.spawned) { c.spawned = true; c.spots.forEach(x => this.spawnMinion(x)); } if (c.t > 1.3) c.done = true; return false; }
  // FEINT: a fake telegraph is shown and then visibly cancelled; the real follow-up gets its own full telegraph.
  start_feint(c) { const B = this.B, P = B.player; const f = this.front(); c.fake = this.zone(Math.max(B.moveBounds()[0], P.x - 1.2), f, 1.3, .1, 0, { color: '#ff4a3a' }); c.fake.check = () => false; c.fake.fakeOut = true; }
  run_feint(c) {
    const B = this.B, m = B.mon;
    if (c.t > .65 && !c.switched) { c.switched = true; this.log.feints++; c.fake.dead = true; B.root.remove(c.fake.g); this.zones = this.zones.filter(z => z !== c.fake); B.floatText(m.x, m.y + B.rig.H * B.S * 1.1, '페인트!', '#ffffff', true); audio.play('dodge', .7);
      const real = B.player.x < m.x - 7 ? (this.available().includes('target') ? 'target' : 'ranged') : 'quick'; this.queue.unshift(real); c.done = true; }
    return false;
  }
  // CHARGED ATTACK: energy gathers for a long, clearly visible time, then everything in front of the boss is struck.
  // Dodge at the very end, or break the charge with a weak-point hit.
  start_charged(c) {
    const B = this.B, [lo] = B.moveBounds();
    c.z = this.zone(lo - 1, this.front() + .3, 2.3 / c.fast, .2, 1.8, { color: '#ffd040', onStrike: () => { audio.play('breath'); audio.play('slam'); B.G.engine.shake = .6; B.G.engine.flash(.25, this.st.color); } }); c.z.why = 'charged';
  }
  run_charged(c) {
    const B = this.B, m = B.mon;
    if (c.t < c.z.tele) { const a = Math.random() * 6.28, d = 2.4 * (1 - c.t / c.z.tele) + .6; B.fx.emit(m.x + Math.cos(a) * d, m.y + B.rig.H * B.S * .5 + Math.sin(a) * d, .3, -Math.cos(a) * 3, -Math.sin(a) * 3, 0, .35, .35, this.st.color); }
    else if (m.state === 'windup') { m.state = 'attack'; m.st = 0; }
    if (c.t > c.z.tele + .5) c.done = true; return false;
  }
  // MULTI-STAGE: three steps towards the player, each with its own rhythm (medium, fast, held).
  start_chain(c) { c.i = -1; this.chainStep(c); }
  chainStep(c) {
    const B = this.B, P = B.player, m = B.mon; c.i++; c.s0 = c.t; const off = m.x - this.front();
    c.x0 = m.x; c.x1 = Math.max(m.home - 8, Math.min(m.x, P.x + 2.4 + off)); const f = c.x1 - off;
    c.z = this.zone(f - 4.4, f + .2, [.9, .6, 1.3][c.i] / c.fast, .16, [.7, .7, 1.2][c.i], { onStrike: () => { audio.play(c.i === 2 ? 'slam' : 'swoosh'); B.G.engine.shake = c.i === 2 ? .4 : .15; } }); c.z.why = 'chain';
    m.state = 'windup'; m.st = 0; m.windup = c.z.tele; B.floatText(m.x, m.y + B.rig.H * B.S * .95, `${c.i + 1}타`, '#ffb0a0');
  }
  run_chain(c) {
    const m = this.B.mon, k = Math.min(1, (c.t - c.s0) / c.z.tele); m.x = c.x0 + (c.x1 - c.x0) * k * k * (3 - 2 * k);
    if (k >= 1 && m.state === 'windup') { m.state = 'attack'; m.st = 0; }
    if (c.t - c.s0 > c.z.tele + .3) { if (c.i < 2) this.chainStep(c); else c.done = true; } return k < 1;
  }
  // DIRECTIONAL SWEEP: the strike runs across the whole arena, from the boss outwards or from the far edge back. Dodge into it as it arrives.
  start_wave(c) {
    const [lo] = this.B.moveBounds(); const S = segs(lo - .5, this.front() + .2, 6); const ltr = Math.random() < .5; if (!ltr) S.reverse(); const g = { hit: false };
    S.forEach((x, i) => { c.z = this.zone(x[0], x[1], 1.0 / c.fast + i * .15, .15, 1.0, { group: g, fromLeft: ltr, color: this.st.color, onStrike: z => { this.burstAt(z, 8); if (!i) audio.play('swoosh', .7); } }); c.z.why = 'wave'; });
  }
  run_wave(c) { const m = this.B.mon; if (c.t > .9 && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .35) c.done = true; return false; }
  burstAt(z, n) { for (let i = 0; i < n; i++) this.B.fx.emit(z.x0 + Math.random() * (z.x1 - z.x0), .05, 0, Math.random() - .5, 3 + Math.random() * 4, 0, .5, .4, this.st.color, { g: -10 }); }
  // HOMING PROJECTILE: slow orbs that bend towards the player. Dodge through one, or shoot it down.
  start_homing(c) { c.n = this.B.mon.phase >= this.B.finalPh ? 2 : 1; c.k = 0; }
  run_homing(c) {
    const m = this.B.mon; if (c.k < c.n && c.t > .8 + c.k * 1.1) { c.k++; if (m.state === 'windup') { m.state = 'attack'; m.st = 0; } this.launchOrb(); }
    if (c.k >= c.n && c.t > 1 + c.n * 1.1) c.done = true; return false;
  }
  launchOrb() {
    const B = this.B; const [x, y] = B.r2w(B.rig.W * .82, B.rig.foot - B.rig.H * .55);
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(.42, 16), new THREE.MeshBasicMaterial({ map: glowTex(this.st.color, 64, .3), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    mesh.position.set(x, y, .25); B.root.add(mesh); audio.play('magic', .8); this.orbs.push({ x, y, vx: -3, vy: 0, t: 0, mesh, orb: true });
  }
  updateOrbs(dt) {
    const B = this.B, P = B.player;
    for (const o of this.orbs) {
      if (o.dead) continue; o.t += dt; const dx = P.x - o.x, dy = 1 - o.y, l = Math.hypot(dx, dy) || 1; if (dx > -.2) o.pass = true; // once past the player it flies on
      if (!o.pass) { const k = Math.min(1, dt * 2.2); o.vx += (dx / l * 5.2 - o.vx) * k; o.vy += (dy / l * 5.2 - o.vy) * k; }
      o.x += o.vx * dt; o.y = Math.max(.5, o.y + o.vy * dt); o.mesh.position.set(o.x, o.y, .25); o.mesh.scale.setScalar(1 + .12 * Math.sin(o.t * 14));
      if (Math.random() < .6) B.fx.emit(o.x, o.y, .2, 0, .2, 0, .4, .3, this.st.color);
      if (Math.hypot(o.x - P.x, (o.y - 1) * .7) < .6 && this.hurt(.95, 'homing')) this.killOrb(o); else if (o.x < P.x - 7 || o.t > 8) this.killOrb(o);
    }
    this.orbs = this.orbs.filter(o => !o.dead);
  }
  killOrb(o) { if (o.dead) return; o.dead = true; this.B.root.remove(o.mesh); this.B.impactFx(o.x, o.y, this.st.color, 14); }
  // COUNTER ATTACK: the boss braces. Throwing at it now is punished; holding fire makes it drop its guard and open its weak point.
  start_counter() { this.counterOn = true; const B = this.B, m = B.mon; m.windup = 1.9; B.floatText(m.x, m.y + B.rig.H * B.S * 1.15, '던지지 말고 기다려라!', '#8ab0ff'); }
  run_counter(c) {
    const B = this.B, m = B.mon;
    if (!c.trig) {
      if (Math.random() < .7) { const a = Math.random() * 6.28, R = B.rig.W * B.S * .45; B.fx.emit(m.x + Math.cos(a) * R, m.y + B.rig.H * B.S * .45 + Math.sin(a) * R, .3, 0, 0, 0, .3, .35, '#8ab0ff'); }
      if (c.t > 1.9) { this.counterOn = false; c.done = true; }
    } else {
      if (c.t - c.t0 >= c.z.tele && m.state === 'windup') { m.state = 'attack'; m.st = 0; }
      if (c.t - c.t0 > c.z.tele + .4) { c.done = true; this.ran = this.ran.filter(x => x !== 'counter'); } // a punished thrower gets no opening
    }
    return false;
  }
  // A knife struck the boss while it was bracing: it answers at the thrower.
  counterHit() {
    const c = this.cur; if (!c || c.p !== 'counter' || c.trig) return; c.trig = true; c.t0 = c.t; this.counterOn = false; this.log.counters++;
    const B = this.B, P = B.player; B.floatText(B.mon.x, B.mon.y + B.rig.H * B.S, '반격!', '#8ab0ff', true); audio.play('roar', 1.2);
    c.z = this.zone(P.x - 2.2, P.x + 2.2, .7, .2, 1.3, { color: '#8ab0ff', onStrike: () => { audio.play('slam'); B.G.engine.shake = .4; } }); c.z.why = 'counter';
  }
  // ARENA HAZARD: the ground itself gives way in a run of columns that starts under the player and spreads out.
  start_erupt(c) {
    const B = this.B, P = B.player; const n = 3 + Math.min(2, B.mon.phase - 1); const dir = Math.random() < .5 ? 1 : -1; const [lo, hi] = B.moveBounds();
    for (let i = 0; i < n; i++) {
      const x = P.x + Math.ceil(i / 2) * 2.5 * (i % 2 ? dir : -dir); if (x < lo - .8 || x > hi + .8) continue;
      c.z = this.zone(x - .85, x + .85, 1.15 / c.fast + i * .32, .2, .95, { color: this.st.color, onStrike: z => { audio.play('slam', 1 + i * .06); B.G.engine.shake = .25; this.burstAt(z, 18); } }); c.z.why = 'erupt';
    }
  }
  run_erupt(c) { const m = this.B.mon; if (c.t > .5 && m.state === 'windup') { m.state = 'attack'; m.st = 0; } if (c.t > c.z.tele + .3) c.done = true; return false; }
  // GALE: the storm pushes the player towards a danger strip at the edge and bends every knife thrown meanwhile (shown in the wind readout).
  start_gale(c) {
    const B = this.B, [lo] = B.moveBounds(); this.env = { t: 4.2, wind: B.wind }; c.z = this.zone(lo - 1, lo + 2, 1.2, 3, .5, { kind: 'hazard', tick: .8, color: this.st.color }); c.z.why = 'gale'; this.hazards.push(c.z);
    B.wind = -6; B.player.push = -1.5; audio.play('swoosh', .6); B.floatText(B.player.x, 2.6, '강풍! 앞으로 버텨라', '#d0e8ff', true);
  }
  run_gale(c) { return this.run_arena(c); }
  // SLICK: frozen ground slows walking while three icicles fall one after another. Dodging still works.
  start_slick(c) { const B = this.B; this.env = { t: 4.5, wind: B.wind }; B.player.slow = .55; B.floatText(B.player.x, 2.6, '빙판! 걸음이 느려진다', '#9fe6ff', true); c.k = 0; }
  run_slick(c, dt) {
    const m = this.B.mon; if (c.z) this.trackZone(c.z, dt);
    if (c.k < 3 && c.t > c.k * 1.25) { c.k++; const x = this.clampX(this.B.player.x); c.z = this.zone(x - .9, x + .9, 1.3, .2, .85, { color: this.st.color, onStrike: z => { audio.play('frost'); this.burstAt(z, 16); } }); c.z.why = 'slick'; if (m.state === 'windup') { m.state = 'attack'; m.st = 0; } }
    if (c.k >= 3 && c.z.t > c.z.tele + .15) c.done = true; return false;
  }
  updateEnv(dt) { const E = this.env; if (!E) return; const P = this.B.player; E.t -= dt; if (P.push && E.grav === undefined) this.B.fxN.emit(P.x + 4 + Math.random() * 6, Math.random() * 3, .2, -12, 0, 0, .5, .15, '#e0f0ff', { g: 0 }); if (E.t <= 0) this.endEnv(); }
  endEnv() { if (!this.env) return; this.B.wind = this.env.wind; this.B.player.push = 0; this.B.player.slow = 0; this.env = null; }
  // ULTIMATE: plays this boss's ULT timeline, then leaves it wide open for a long moment.
  start_ult(c) { const [lo, hi] = this.B.moveBounds(); c.steps = (ULT[this.B.def.id] || ULT.guardian)(lo - .4, hi + .6).sort((a, b) => a.at - b.at); c.end = Math.max(...c.steps.map(s => s.at + (s.t || 2.5))); c.tr = []; this.B.mon.windup = 1.2; }
  run_ult(c, dt) {
    const B = this.B, m = B.mon; if (c.t > 1.2 && m.state === 'windup') { m.state = 'attack'; m.st = 0; }
    while (c.steps.length && c.t >= c.steps[0].at) {
      const s = c.steps.shift(); if (s.orb) { this.launchOrb(); continue; } let x = s.x; if (s.track) { const p = this.clampX(B.player.x); x = [p - s.track, p + s.track]; }
      const z = this.zone(x[0], x[1], s.t, .18, s.fake ? 0 : s.d, { color: s.fake ? '#ff9ad8' : this.st.color, onStrike: zz => { audio.play('slam'); B.G.engine.shake = .35; this.burstAt(zz, 14); } }); z.why = 'ult'; if (s.fake) z.fadeAt = .8; if (s.track) c.tr.push(z);
    }
    for (const z of c.tr) this.trackZone(z, dt); if (c.t > c.end + .4) c.done = true; return false;
  }
  start_combo(c) { c.done = true; } run_combo(c) { c.done = true; return false; }
  // ---------- shots ----------
  clampX(x) { const [lo, hi] = this.B.moveBounds(); return Math.max(lo + .6, Math.min(hi - .3, x)); }
  shot(tx, r, flight, dmg) {
    const B = this.B; const [sx, sy] = B.r2w(B.rig.W * .82, B.rig.foot - B.rig.H * .6);
    const z = this.zone(tx - r, tx + r, flight, .08, dmg, { onStrike: zz => { B.impactFx(tx, .2, this.st.color, 14); audio.play('bounce', .6); } });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(.24, 10), new THREE.MeshBasicMaterial({ map: glowTex(this.st.color, 64, .3), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    mesh.position.set(sx, sy, .25); B.root.add(mesh); const launch = .45;
    this.shots.push({ sx, sy, tx, T: flight - launch, t: -launch, mesh, z }); return z;
  }
  waitShots(c) { const m = this.B.mon; if (c.t > .45 && m.state === 'windup') { m.state = 'attack'; m.st = 0; audio.play('swoosh'); } if (c.t > c.z.tele + .2) c.done = true; return false; }
  updateShots(dt) {
    for (const s of this.shots) {
      s.t += dt; if (s.t < 0) { s.mesh.visible = false; continue; } s.mesh.visible = true; const u = Math.min(1, s.t / s.T);
      const apex = Math.max(s.sy, 2) + 2.2; const x = s.sx + (s.tx - s.sx) * u; const y = (1 - u) * (1 - u) * s.sy + 2 * (1 - u) * u * apex * 1.15 + u * u * 0;
      s.mesh.position.set(x, Math.max(0, y), .25); if (Math.random() < .5) this.B.fx.emit(x, y, .2, 0, 0, 0, .3, .25, this.st.color);
      if (u >= 1 || s.z.dead) { s.dead = true; this.B.root.remove(s.mesh); }
    }
    this.shots = this.shots.filter(s => !s.dead);
  }
  // ---------- minions ----------
  spawnMinion(x) {
    const B = this.B; const id = this.st.minion && MONSTERS[this.st.minion] ? this.st.minion : null; this.log.minions++;
    let mesh;
    if (id) { const rig = buildRig(MONSTERS[id]); updateRig(rig, { t: 0, state: 'idle', k: 0 }); drawRig(rig); const k = .028; const geo = new THREE.PlaneGeometry(rig.cw * k, rig.ch * k); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); geo.translate((rig.pl - rig.pr) / 2 * k, (rig.ch / 2 - (rig.H + rig.pb - rig.foot)) * k, 0); mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: canvasTex(rig.canvas), transparent: true, alphaTest: .4, side: THREE.DoubleSide })); }
    else { mesh = new THREE.Mesh(new THREE.CircleGeometry(.35, 12), new THREE.MeshBasicMaterial({ map: glowTex(this.st.color, 64, .3), transparent: true, depthWrite: false })); mesh.geometry.translate(0, .45, 0); }
    mesh.position.set(x, 0, .05); B.root.add(mesh); B.fxN.burst(x, .3, 0, 16, { speed: 2, color: '#d0a0ff', size: .3, g: 1, life: .6 });
    this.minions.push({ x, y: 0, mesh, hp: 1, t: 0, fly: id && MONSTERS[id].fly });
  }
  updateMinions(dt) {
    const B = this.B, P = B.player;
    for (const n of this.minions) {
      if (n.dead) continue; n.t += dt; if (n.prop) { if (n.tick) n.tick(n, dt); if (n.t >= n.life) { if (n.onEnd) n.onEnd(); this.killMinion(n, false); } continue; } n.x -= 1.4 * dt; n.y = n.fly ? .9 + Math.sin(n.t * 4) * .15 : Math.abs(Math.sin(n.t * 7)) * .08; n.mesh.position.set(n.x, n.y, .05);
      if (Math.abs(n.x - P.x) < .55) { if (this.hurt(.45, 'summon')) { } this.killMinion(n, false); }
      else if (n.t > 14 || n.x < B.moveBounds()[0] - 3) this.killMinion(n, false);
    }
    this.minions = this.minions.filter(n => !n.dead || n.fade > 0);
  }
  minionAt(x, y) { for (const o of this.orbs) if (!o.dead && Math.hypot(x - o.x, y - o.y) < .5) return o; for (const n of this.minions) if (!n.dead && Math.abs(x - n.x) < (n.w || .42) && y > n.y - .05 && y < n.y + (n.h || .95)) return n; return null; }
  killMinion(n, byKnife) { if (n.orb) return this.killOrb(n); if (n.dead) return; n.dead = true; this.B.root.remove(n.mesh); if (n.onKill && byKnife) n.onKill(true); this.B.fxN.burst(n.x, n.y + .4, 0, 18, { speed: 3, color: byKnife ? '#ffe8a0' : '#d0a0ff', size: .3, g: -4, life: .5 }); if (byKnife) audio.play('flesh'); }
  // ---------- phases ----------
  phaseShift(ph) {
    const B = this.B, m = B.mon; this.cancel(); m.state = 'phase'; m.st = 0; m.atk = 'roar'; this.phaseT = 2.0; B.shield = 2.0; this.log.phases.push({ ph, t: +B.elapsed.toFixed(1) });
    audio.play('roar', .65); B.G.engine.shake = .6; B.G.engine.flash(.45, this.st.color);
    if (this.st.acts) { B.phaseCine(ph); this.phaseT = 2.6; B.shield = 2.6; } else B.floatText(m.x, m.y + B.rig.H * B.S * 1.1, ph === B.finalPh ? 'FINAL PHASE' : `PHASE ${ph}`, '#ffd0a0', true); B.floatText(m.x, m.y + B.rig.H * B.S * .8, ph === B.finalPh ? `필살기: ${this.st.ult}` : ph >= 3 ? `몸이 단단해졌다 · ${this.st.tip}` : `${this.st.style} — 새로운 공격`, this.st.color, false);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1.1, 40), new THREE.MeshBasicMaterial({ color: this.st.color, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.position.set(m.x, m.y + B.rig.H * B.S * .45, .2); B.root.add(ring); this.ring = { mesh: ring, t: 0 };
    for (let i = 0; i < 40; i++) B.fx.emit(m.x + (Math.random() - .5) * 3, m.y + Math.random() * 3, .3, (Math.random() - .5) * 6, Math.random() * 6, 0, .9, .45, this.st.color, { g: -3 });
    if (B.player.x > m.x - 4) B.player.x -= 1.5; // pushed back by the shockwave (no damage)
    this.gap = 1.2;
  }
  updateFx(dt) {
    this.updateZones(dt); this.updateShots(dt); this.updateMinions(dt); this.updateOrbs(dt); if (this.updateRolls) this.updateRolls(dt); this.updateEnv(dt); this.hazards = this.hazards.filter(z => !z.dead);
    if (this.mark) { const p = this.weakPos(); this.mark.visible = !!p; if (p) this.mark.position.set(p[0], p[1], .35); this.mark.scale.setScalar(1.15 + .25 * Math.sin(this.B.t * 9)); }
    if (this.ring) { const r = this.ring; r.t += dt; r.mesh.scale.setScalar(1 + r.t * 9); r.mesh.material.opacity = Math.max(0, .9 - r.t * .6); if (r.t > 1.5) { this.B.root.remove(r.mesh); this.ring = null; } }
  }
  // stagger / death: pending strikes are cancelled (lingering hazards and minions stay)
  cancel() { this.queue = []; this.cur = null; this.ran = []; this.counterOn = false; this.expose(0); for (const z of this.zones) if (z.kind !== 'hazard') { z.dead = true; this.B.root.remove(z.g); } this.zones = this.zones.filter(z => !z.dead); for (const s of this.shots) this.B.root.remove(s.mesh); this.shots = []; this.gap = 1.2; for (const g of this.fxm || []) this.B.root.remove(g); this.fxm = []; if (this.env && this.env.grav !== undefined) this.endEnv(); if (!this.B.mon.fly) this.B.mon.y = this.B.mon.baseY; }
  clear() { this.cancel(); this.endEnv(); this.orbs.forEach(o => this.killOrb(o)); this.orbs = []; for (const z of this.zones) this.B.root.remove(z.g); this.zones = []; this.hazards = []; this.minions.forEach(n => this.killMinion(n, false)); (this.rolls || []).forEach(o => this.B.root.remove(o.g)); this.rolls = []; }
  label() { const c = this.cur; return c ? this.name(c.p) : null; }
}
