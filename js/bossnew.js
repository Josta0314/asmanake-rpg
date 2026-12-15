// The ten awakened bosses: their styles, one signature action each, and their final-phase attacks.
// They run on BossBrain (bossai.js) and keep its fairness contract: what is drawn on the ground is exactly what strikes, when the bar fills.
import * as THREE from 'three';
import { BossBrain, STYLES, ULT, COOL, PATTERNS, segs } from './bossai.js';
import { glowTex } from './textures.js';
import { audio } from './audio.js';
import { AWAKE } from './bestiary.js';

// signature actions (fam 'sig' = usable at any distance)
const SIG = { bloom: '생명의 봉오리', decree: '시장의 명령', boulder: '굴러오는 산', prison: '얼음 감옥', glyph: '별의 순서', sunray: '태양의 행진', mirrors: '거울 수정', flyover: '하늘을 태우는 비행', gravity: '바닥의 부름', verdict: '마지막 빛기둥' };
for (const k in SIG) PATTERNS[k] = { ko: SIG[k], fam: 'sig' };
Object.assign(COOL, { bloom: 15, decree: 10, boulder: 9, prison: 11, glyph: 12, sunray: 11, mirrors: 16, flyover: 13, gravity: 12, verdict: 12 });

// acts = the three phases: [name shown, what changed]. tempo < 1 = shorter pauses between actions; stride = how close it wants to stand.
const S = (id, o) => { STYLES[id] = { color: AWAKE[id].accent, tip: AWAKE[id].tip, sig: true, ...o }; };
S('ancienttreant', { style: '느린 거목', tempo: 1.12, minion: 'mossling', ult: '세계수의 그림자',
  acts: [['잠에서 깬 나무', '고목이 천천히 걷는다'], ['꽃피는 분노', '가지마다 꽃이 피고 봉오리가 회복을 나눈다'], ['세계수의 그림자', '껍질이 벌어지고 심장이 타오른다']],
  names: { heavy: '고목 쓰러뜨리기', target: '뿌리 손아귀', quick: '가지 후려치기', bloom: '생명의 봉오리', erupt: '나이테 파문', summon: '모슬링 부르기', multi: '낙엽 비', charged: '천 년의 숨' },
  phases: [['heavy', 'target', 'quick'], ['bloom', 'erupt', 'summon'], ['charged', 'multi', 'combo']], expose: ['heavy', 'charged', 'bloom'], combos: [['target', 'heavy'], ['erupt', 'quick']], special: { name: '만개', seq: ['bloom', 'multi', 'heavy'] } });
S('abandonedmayor', { style: '망가진 연설가', tempo: .95, minion: 'marionette', ult: '마지막 연설',
  acts: [['환영 연설', '웃는 얼굴로 인사한다'], ['거짓 공약', '얼굴이 바뀌고 말과 행동이 달라진다'], ['무대 붕괴', '실이 끊어지고 몸이 제멋대로 움직인다']],
  names: { quick: '지팡이 찌르기', sweep: '긴 팔 인사', decree: '시장의 명령', feint: '정중한 사양', summon: '박수 부대', multi: '공약집 살포', delayed: '늘어지는 연설', chain: '줄 끊긴 발버둥' },
  phases: [['sweep', 'decree', 'quick'], ['feint', 'multi', 'summon'], ['chain', 'delayed', 'combo']], expose: ['sweep', 'decree', 'chain'], combos: [['feint', 'sweep'], ['quick', 'decree']], special: { name: '기립 박수', seq: ['decree', 'multi', 'sweep'] } });
S('peaktitan', { keep: true, style: '움직이는 산', tempo: 1.2, ult: '산사태',
  acts: [['산이 눈을 뜨다', '어깨의 눈이 무너져 내린다'], ['갈라지는 암반', '암반 틈으로 수정이 자란다'], ['하늘을 받치던 팔', '봉우리를 뽑아 휘두른다']],
  names: { heavy: '봉우리 내려치기', delayed: '지각 변동', boulder: '굴러오는 산', erupt: '수정 융기', wave: '산울림', charged: '거신의 기지개', target: '낙석' },
  phases: [['heavy', 'boulder', 'target'], ['delayed', 'erupt'], ['wave', 'charged', 'combo']], expose: ['heavy', 'delayed', 'charged'], combos: [['boulder', 'heavy'], ['erupt', 'delayed']], special: { name: '연쇄 낙석', seq: ['boulder', 'erupt', 'heavy'] } });
S('frostemperor', { keep: true, style: '겨울의 칙령', tempo: 1, minion: 'icewraith', ult: '봄을 금지한다',
  acts: [['얼음 궁정', '왕좌에서 내려다본다'], ['혹한의 칙령', '망토가 눈보라로 바뀐다'], ['녹아내리는 왕관', '왕관이 깨지고 맨얼굴이 드러난다']],
  names: { ranged: '얼음 창', prison: '얼음 감옥', slick: '빙판 무도회', wave: '겨울의 행진', counter: '황제의 침묵', multi: '우박', sweep: '홀 휘두르기', homing: '얼어붙은 숨' },
  phases: [['ranged', 'prison', 'sweep'], ['slick', 'counter', 'multi'], ['wave', 'homing', 'combo']], expose: ['prison', 'counter', 'sweep'], combos: [['prison', 'ranged'], ['wave', 'sweep']], special: { name: '칙령 제1호', seq: ['slick', 'prison', 'wave'] } });
S('eternalsentinel', { keep: true, style: '관측과 기록', tempo: .9, minion: 'runebeetle', ult: '마지막 별자리',
  acts: [['관측 시작', '렌즈가 대상을 기록한다'], ['궤도 이탈', '고리가 벌어지고 궤도가 빨라진다'], ['종말 관측', '천문대가 열리고 별이 쏟아진다']],
  names: { ranged: '관측탄', glyph: '별의 순서', target: '좌표 지정', homing: '추적 위성', delayed: '기록 압축', counter: '관측 방해 금지', wave: '궤도 스침', erupt: '별자리 투영' },
  phases: [['ranged', 'glyph', 'target'], ['homing', 'delayed'], ['counter', 'wave', 'combo']], expose: ['glyph', 'delayed', 'counter'], combos: [['target', 'ranged'], ['glyph', 'target']], special: { name: '전천 관측', seq: ['glyph', 'homing', 'delayed'] } });
S('solarcolossus', { style: '해의 무게', tempo: 1.08, minion: 'amberjackal', ult: '두 번째 정오',
  acts: [['아침', '해시계가 돌기 시작한다'], ['정오', '석상이 달아오르고 빛이 걷는다'], ['일몰', '금이 녹아내리고 흑점이 열린다']],
  names: { heavy: '사자의 앞발', sunray: '태양의 행진', quick: '불의 손바닥', arena: '달군 모래', charged: '정오의 포효', wave: '지평선 베기', erupt: '흑점 분출', charge: '해돋이 돌진' },
  phases: [['heavy', 'sunray', 'quick'], ['arena', 'charge'], ['charged', 'wave', 'combo']], expose: ['heavy', 'charged', 'charge'], combos: [['quick', 'heavy'], ['sunray', 'quick']], special: { name: '긴 그림자', seq: ['sunray', 'arena', 'heavy'] } });
S('crystalqueen', { keep: true, style: '빛의 수집가', tempo: .92, minion: 'prismbutterfly', ult: '천 개의 창',
  acts: [['스테인드글라스', '성당 드레스가 빛을 모은다'], ['거울의 방', '빛이 꺾이고 거울이 늘어난다'], ['깨어진 성당', '드레스를 깨고 맨몸으로 걸어 나온다']],
  names: { ranged: '빛의 파편', mirrors: '거울 수정', multi: '무지개 비', feint: '거울상', homing: '갇힌 빛', target: '초점', chain: '수정 구두', wave: '굴절파' },
  phases: [['ranged', 'mirrors', 'target'], ['feint', 'multi', 'homing'], ['chain', 'wave', 'combo']], expose: ['multi', 'homing', 'chain'], combos: [['feint', 'multi'], ['target', 'wave']], special: { name: '빛의 수집', seq: ['mirrors', 'homing', 'multi'] } });
S('vorath', { style: '첫 번째 불', tempo: .88, minion: 'emberdrake', ult: '불이 태어난 날',
  acts: [['잠에서 깬 불', '늙은 용이 몸을 푼다'], ['찢어진 하늘', '날개를 펴고 협곡을 태운다'], ['벗겨지는 비늘', '비늘이 떨어지고 용암이 드러난다']],
  names: { charge: '고룡의 돌진', sweep: '산맥 꼬리', quick: '부러진 뿔', flyover: '하늘을 태우는 비행', wave: '불의 해일', erupt: '용암 맥', charged: '첫 번째 숨결', chain: '물어 찢기' },
  phases: [['charge', 'sweep', 'quick'], ['flyover', 'erupt'], ['charged', 'wave', 'chain', 'combo']], expose: ['charge', 'flyover', 'charged'], combos: [['sweep', 'charge'], ['wave', 'sweep']], special: { name: '하늘 사냥', seq: ['flyover', 'sweep', 'charge'] } });
S('abyssalking', { keep: true, style: '가라앉는 왕좌', tempo: .95, minion: 'voidling', ult: '모든 것의 바닥',
  acts: [['떠오른 왕관', '어둠이 왕의 형태를 갖춘다'], ['바닥의 부름', '손이 늘어나고 모든 것을 끌어당긴다'], ['왕이 없는 왕좌', '왕관이 쪼개지고 심장이 홀로 뛴다']],
  names: { target: '밑에서 온 손', gravity: '바닥의 부름', homing: '가라앉는 별', sweep: '왕의 손짓', counter: '왕의 침묵', erupt: '무너지는 옥좌', delayed: '깊어지는 어둠', multi: '검은 비' },
  phases: [['target', 'homing', 'gravity'], ['sweep', 'counter', 'erupt'], ['delayed', 'multi', 'combo']], expose: ['gravity', 'counter', 'sweep', 'delayed'], combos: [['target', 'homing'], ['gravity', 'sweep']], special: { name: '알현', seq: ['gravity', 'erupt', 'sweep'] } });
S('eternalsovereign', { style: '영원의 결투', tempo: .85, minion: 'astralknight', ult: '시작과 끝',
  acts: [['도전자를 맞이하다', '한 자루의 검만 든다'], ['여섯 자루의 검', '백금과 칠흑이 자리를 바꾼다'], ['영원의 끝', '왕좌가 부서지고 시계가 거꾸로 돈다']],
  names: { quick: '첫 번째 검', chain: '세 자루의 검', charge: '왕의 걸음', verdict: '마지막 빛기둥', counter: '결투의 예법', wave: '시간 베기', homing: '떠도는 별', erupt: '부서지는 시계', charged: '영원의 무게', feint: '되감기' },
  phases: [['quick', 'charge', 'verdict'], ['chain', 'counter', 'wave', 'feint'], ['homing', 'erupt', 'charged', 'combo']], expose: ['charge', 'verdict', 'counter', 'charged'], combos: [['quick', 'charge'], ['chain', 'wave'], ['feint', 'verdict']], special: { name: '여섯 자루의 검', seq: ['chain', 'verdict', 'charge'] } });

// ---------- final-phase attacks (see ULT in bossai.js for the format) ----------
Object.assign(ULT, {
  // a shadow closes from both ends towards the middle, then the crown falls on the middle itself
  ancienttreant: (lo, hi) => { const Z = segs(lo, hi, 7); return [...[0, 1, 2].flatMap(i => [Z[i], Z[6 - i]].map(x => ({ at: i * .75, t: 1.25, x, d: .9 }))), { at: 2.6, t: 1.6, x: [Z[2][0], Z[4][1]], d: 1.3 }, { at: 4.3, t: 1.3, track: 1.5, d: 1 }]; },
  // left, right, left, left: the last order breaks the rhythm
  abandonedmayor: (lo, hi) => { const m = (lo + hi) / 2; return [0, 1, 0, 0, 1].map((h, i) => ({ at: i * 1.15, t: 1.2, x: h ? [m, hi] : [lo, m], d: 1 })); },
  // a landslide: seven steps from the mountain outwards, three times faster each time
  peaktitan: (lo, hi) => { const Z = segs(lo, hi, 7).reverse(); return [[0, .34], [3.4, .2], [5.6, .12]].flatMap(([at, g], k) => Z.map((x, i) => ({ at: at + i * g, t: 1.3 - k * .12, x, d: .95 }))); },
  // frost squares that leave every second tile, alternating, with a long freeze at the end
  frostemperor: (lo, hi) => { const Z = segs(lo, hi, 8); return [...[0, 1, 2, 3].flatMap(k => Z.filter((_, i) => i % 2 === k % 2).map(x => ({ at: k * .95, t: 1.15, x, d: .85 }))), { at: 4.3, t: 2.2, x: [lo, hi], d: 1.5 }]; },
  // a constellation drawn star by star; the last star is the one under the player
  eternalsentinel: (lo, hi) => { const Z = segs(lo, hi, 5); return [...[2, 0, 4, 1, 3, 2, 4].map((i, k) => ({ at: k * .6, t: 1.15, x: Z[i], d: .95 })), { at: 4.7, t: 1.5, track: 1.7, d: 1.2 }]; },
  // noon: only the shadow of the statue, close to its feet, is cool — then only the far edge
  solarcolossus: (lo, hi) => { const w = hi - lo; return [{ at: 0, t: 2, x: [lo, hi - w * .3], d: 1.2 }, { at: 2.5, t: 2, x: [lo + w * .3, hi], d: 1.2 }, { at: 5, t: 1.5, x: [lo, hi], d: 1.3 }]; },
  // a window pattern: two panes light up, and half of the light is only a reflection
  crystalqueen: (lo, hi) => { const Z = segs(lo, hi, 6); return [0, 1, 2, 3].flatMap(k => { const a = [0, 2, 4][Math.floor(Math.random() * 3)]; return Z.map((x, i) => ({ at: k * 1.5, t: 1.45, x, d: 1, fake: i === a || i === a + 1 })); }); },
  // fire from above walks in, the ground answers, then the first breath covers everything twice
  vorath: (lo, hi) => { const Z = segs(lo, hi, 6); return [...Z.map((_, i) => ({ at: i * .2, t: 1.1, x: Z[5 - i], d: .95 })), { at: 2.1, t: 1.2, track: 1.5, d: 1 }, { at: 3, t: 1.2, track: 1.5, d: 1 }, { at: 4.4, t: 1.5, x: [lo, hi], d: 1.3 }, { at: 6.2, t: .95, x: [lo, hi], d: 1.3 }]; },
  // everything sinks to the centre, twice, with stars falling after the player
  abyssalking: (lo, hi) => { const m = (lo + hi) / 2; return [{ at: 0, orb: true }, { at: .4, t: 1.5, x: [m - 2.2, m + 2.2], d: 1.2 }, { at: 1.9, t: 1.4, x: [lo, m - 1.8], d: 1 }, { at: 1.9, t: 1.4, x: [m + 1.8, hi], d: 1 }, { at: 3.4, orb: true }, { at: 3.8, t: 1.4, x: [m - 2.6, m + 2.6], d: 1.2 }, { at: 5.6, t: 1.7, x: [lo, hi], d: 1.4 }]; },
  // six swords one after another, the same six in reverse, then the beginning and the end at once
  eternalsovereign: (lo, hi) => { const Z = segs(lo, hi, 6), w = hi - lo, m = (lo + hi) / 2; return [...Z.map((x, i) => ({ at: i * .32, t: 1.05, x, d: .9 })), ...Z.map((_, i) => ({ at: 2.7 + i * .22, t: .95, x: Z[5 - i], d: .9 })), { at: 5, t: 1.6, x: [lo, m - w * .1], d: 1.2 }, { at: 5, t: 1.6, x: [m + w * .1, hi], d: 1.2 }, { at: 7, t: 1.1, x: [lo, hi], d: 1.4 }]; },
});

// ---------- signature actions ----------
const attack = (b) => { const m = b.B.mon; if (m.state === 'windup') { m.state = 'attack'; m.st = 0; } };
const mesh = (geo, color, o = {}) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, ...o }));
Object.assign(BossBrain.prototype, {
  // A thing standing on the ground that a knife can break. onKill(byKnife) / onEnd() when its time runs out.
  prop(x, g, o) { const B = this.B; g.position.set(x, 0, .05); B.root.add(g); const n = { x, y: 0, mesh: g, hp: 1, t: 0, prop: true, w: o.w || .5, h: o.h || 1.4, life: o.life, label: o.label, onKill: o.onKill, onEnd: o.onEnd, tick: o.tick }; this.minions.push(n); return n; },
  // TREANT — buds that feed the heart. Break them with knives or they heal the boss and burst.
  start_bloom(c) {
    const B = this.B, [lo] = B.moveBounds(), f = this.front(); const n = B.mon.phase >= 3 ? 3 : 2; c.n = 0;
    for (let i = 0; i < n; i++) {
      const x = lo + 2 + (f - lo - 3.4) * (i + .5) / n; const g = new THREE.Group(); const stem = mesh(new THREE.PlaneGeometry(.12, .8), '#4a7a2a'); stem.position.y = .4; const bud = mesh(new THREE.CircleGeometry(.36, 6), '#ff9ac0', { map: glowTex('#ffb0d0', 64, .5) }); bud.position.y = .95; bud.scale.set(1.5, 1.9, 1); const core = mesh(new THREE.CircleGeometry(.14, 8), '#f0ffb0'); core.position.set(0, .95, .02); g.add(stem, bud, core);
      let z = null; this.prop(x, g, { life: 5.2, w: .48, h: 1.5, label: '봉오리 파괴', tick: q => { g.scale.setScalar(.5 + .5 * Math.min(1, q.t / 4)); if (Math.random() < .15) B.fx.emit(q.x, .9, .2, (B.mon.x - q.x) * .5, 1.2, 0, 1.4, .2, '#c8ff8a'); if (!z && q.t > 4) { z = this.zone(q.x - 1.2, q.x + 1.2, 1.2, .15, .8, { color: '#ff8ab0', onStrike: zz => this.burstAt(zz, 14) }); z.why = 'bloom'; } },
        onKill: () => { if (z) { z.dead = true; B.root.remove(z.g); } }, onEnd: () => { if (B.mon.state === 'dead') return; const h = Math.round(B.mon.max * .025); B.mon.hp = Math.min(B.mon.max, B.mon.hp + h); B.floatText(B.mon.x, B.mon.y + 3, `심장이 회복한다 +${h}`, '#a8ff6a', true); } });
    }
    B.floatText(B.player.x, 2.6, '봉오리를 먼저 맞혀라!', '#ffb0d0', true); audio.play('magic', .8);
  },
  run_bloom(c) { if (c.t > .6) attack(this); if (c.t > 1.5) c.done = true; return false; },
  // MAYOR — three orders, half the stage each. From phase 2 his voice may lie; the floor never does.
  start_decree(c) { c.k = 0; c.next = .1; c.last = -1; },
  run_decree(c, dt) {
    const B = this.B, [lo, hi] = B.moveBounds(), mid = (lo + hi) / 2 + .3, n = B.mon.phase >= 3 ? 4 : 3;
    if (c.k < n && c.t >= c.next) {
      const side = Math.random() < (c.last < 0 ? .5 : .68) ? 1 - Math.max(0, c.last) : Math.max(0, c.last); c.last = side; const t = Math.max(.95, 1.3 - c.k * .12); c.z = this.zone(side ? mid : lo - 1, side ? this.front() + .4 : mid, t, .18, .95, { onStrike: z => { audio.play('slam', 1.2); this.burstAt(z, 12); } }); c.z.why = 'decree';
      const lie = B.mon.phase >= 2 && Math.random() < .35; const say = (side ? 1 : 0) ^ (lie ? 1 : 0); B.floatText(B.mon.x, B.mon.y + B.rig.H * B.S, say ? '「뒤로 물러나시오!」' : '「앞으로 나오시오!」', lie ? '#ff9a8a' : '#ffe0b0', true); audio.play('warn', say ? 1 : .8); c.k++; c.next = c.t + t + .12; attack(this);
    }
    if (c.k >= n && c.z.dead && (c.after = (c.after || 0) + dt) > .15) c.done = true; /* a finished zone stops its own clock */ return false;
  },
  // TITAN — boulders roll through the whole lane. They pass over anyone who rolls into them.
  start_boulder(c) { const [lo] = this.B.moveBounds(), f = this.front(); c.n = 1 + Math.min(2, this.B.mon.phase); c.k = 0; c.z = this.zone(lo - 1, f, 1.2, .05, 0, { color: '#c8b8a0' }); c.next = 1.1; },
  run_boulder(c) {
    if (c.k < c.n && c.t >= c.next) { attack(this); const B = this.B, r = .62 + (c.k % 2) * .18; const g = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), new THREE.MeshLambertMaterial({ color: '#8a8078', flatShading: true })); g.position.set(this.front(), r, .1); g.castShadow = true; B.root.add(g); this.rolls = this.rolls || []; this.rolls.push({ x: this.front(), r, v: 5.6 + c.k * .9, g, t: 0 }); audio.play('slam', .8); B.G.engine.shake = .25; c.k++; c.next = c.t + .95; }
    if (c.k >= c.n && c.t > c.next + .5) c.done = true; return false;
  },
  updateRolls(dt) {
    if (!this.rolls || !this.rolls.length) return; const B = this.B, P = B.player, lo = B.moveBounds()[0];
    for (const o of this.rolls) { o.t += dt; o.x -= o.v * dt; o.g.position.x = o.x; o.g.position.y = o.r + Math.abs(Math.sin(o.t * 5)) * .12; o.g.rotation.z += o.v / o.r * dt; if (Math.random() < .5) B.fxN.emit(o.x + o.r, .1, 0, 1, 1 + Math.random(), 0, .5, .3, '#a89880', { g: -3 }); if (!o.hit && Math.abs(o.x - P.x) < o.r + .25 && this.hurt(.7, 'boulder')) o.hit = true; if (o.x < lo - 5) { o.dead = true; B.root.remove(o.g); o.g.geometry.dispose(); } }
    this.rolls = this.rolls.filter(o => !o.dead);
  },
  // EMPEROR — two pillars of ice enclose the thrower. Break one in time and its side is safe.
  start_prison(c) {
    const B = this.B, cx = this.clampX(B.player.x); c.z = null;
    for (const s of [-1, 1]) { const x = cx + s * 2.3; const g = new THREE.Group(); for (const [dx, h, w] of [[0, 2.1, .5], [-.3, 1.4, .36], [.32, 1.2, .34]]) { const q = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), new THREE.MeshLambertMaterial({ color: '#a8e8ff', emissive: '#2a6a9a', transparent: true, opacity: .85 })); q.position.set(dx, h / 2, 0); g.add(q); }
      const z = this.zone(x - 2.2, x + 2.2, 2.6, .2, 1, { color: '#8ae8ff', onStrike: zz => { audio.play('shatter'); this.burstAt(zz, 20); } }); z.why = 'prison'; c.z = z; this.prop(x, g, { life: 2.6, w: .6, h: 2.1, label: '얼음 기둥 파괴', onKill: () => { z.dead = true; B.root.remove(z.g); audio.play('shatter'); }, onEnd: () => {} }); }
    B.floatText(B.player.x, 2.9, '기둥 하나를 깨뜨려라!', '#bfefff', true); audio.play('frost');
  },
  run_prison(c) { if (c.t > .5) attack(this); if (c.t > 3) c.done = true; return false; },
  // SENTINEL — four runes light up in an order, then strike in that order.
  start_glyph(c) { const [lo, hi] = this.B.moveBounds(); const Z = segs(lo - .4, hi + .5, 4); const o = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } c.o = o; c.Z = Z; c.k = 0; c.h = 0; },
  run_glyph(c, dt) {
    const B = this.B, gap = .5; if (c.k < 4 && c.t > c.k * gap) { const x = c.Z[c.o[c.k]]; const z = this.zone(x[0] + .1, x[1] - .1, gap, .05, 0, { color: '#ffffff' }); z.why = 'glyph'; B.floatText((x[0] + x[1]) / 2, 1.2, String(c.k + 1), '#b8ffe8', true); audio.play('magic', 1 + c.k * .15); c.k++; }
    const t0 = 4 * gap + .25; if (c.h < 4 && c.t > t0 + c.h * .72) { attack(this); const x = c.Z[c.o[c.h]]; c.z = this.zone(x[0], x[1], .9, .18, 1.05, { color: this.st.color, onStrike: z => { audio.play('zap', .8 + c.h * .1); this.burstAt(z, 16); } }); c.z.why = 'glyph'; c.h++; }
    if (c.h >= 4 && c.z.dead && (c.after = (c.after || 0) + dt) > .15) c.done = true; return false;
  },
  // SOLAR — a pillar of light walks across the arena (and back, from phase 2). Roll towards it to pass.
  start_sunray(c) { const [lo, hi] = this.B.moveBounds(); c.lo = lo; c.hi = hi; c.pass = 0; c.n = this.B.mon.phase >= 2 ? 2 : 1; c.T = 2.5; this.sunPass(c); },
  sunPass(c) { const from = c.pass % 2 ? c.lo - .5 : c.hi + .3; c.from = from; c.to = c.pass % 2 ? c.hi + 1 : c.lo - 1.5; c.z = this.zone(from - .75, from + .75, 1.15, c.T, 1, { color: '#ffd060', fromLeft: !!(c.pass % 2) }); c.z.why = 'sunray'; if (c.beam) this.B.root.remove(c.beam); c.beam = mesh(new THREE.PlaneGeometry(1.5, 9), '#ffd880', { opacity: 0, blending: THREE.AdditiveBlending }); c.beam.position.set(from, 4.5, .1); this.B.root.add(c.beam); (this.fxm = this.fxm || []).push(c.beam); audio.play('magic', .6); },
  run_sunray(c) {
    const z = c.z, k = (z.t - z.tele) / c.T; c.beam.material.opacity = k < 0 ? .12 + .2 * z.t / z.tele : .6; if (k >= 0) { attack(this); const x = c.from + (c.to - c.from) * Math.min(1, k); this.moveZone(z, x); c.beam.position.x = x; if (Math.random() < .7) this.B.fx.emit(x + (Math.random() - .5), .1, .2, 0, 3, 0, .5, .3, '#ffd060'); }
    if (k >= 1) { this.B.root.remove(c.beam); c.beam.geometry.dispose(); c.pass++; if (c.pass < c.n) this.sunPass(c); else c.done = true; } return false;
  },
  // QUEEN — three mirrors, one of them filling with light. Break that one and her dress splits open.
  start_mirrors(c) {
    const B = this.B, [lo] = B.moveBounds(), f = this.front(); const real = Math.floor(Math.random() * 3); c.left = 3; const all = []; c.all = all;
    for (let i = 0; i < 3; i++) {
      const x = lo + 2.2 + (f - lo - 3.6) * (i + .5) / 3; const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.OctahedronGeometry(.42, 0), new THREE.MeshLambertMaterial({ color: i === real ? '#ffe0ff' : '#8a7ab0', emissive: i === real ? '#ff7ae0' : '#2a1a4a', transparent: true, opacity: .92 })); body.scale.set(1, 2, .6); body.position.y = 1.1; const halo = mesh(new THREE.CircleGeometry(.9, 20), '#ffb0f8', { map: glowTex('#ffb0f8', 64), blending: THREE.AdditiveBlending, opacity: i === real ? .3 : 0 }); halo.position.set(0, 1.1, -.1); g.add(halo, body);
      let z = null; all.push(this.prop(x, g, { life: 5, w: .55, h: 2, label: i === real ? '빛이 풀려났다!' : '빈 거울',
        tick: q => { body.rotation.y += .03; if (i === real) halo.material.opacity = .3 + .6 * q.t / 5; if (!z && q.t > 3.7) { z = this.zone(q.x - 1.35, q.x + 1.35, 1.3, .18, i === real ? 1.2 : .8, { color: this.st.color, onStrike: zz => { audio.play('shatter'); this.burstAt(zz, 18); } }); z.why = 'mirrors'; } },
        onKill: by => { audio.play('shatter'); if (z) { z.dead = true; B.root.remove(z.g); } if (i === real && by) { all.forEach(o => { if (!o.dead) this.killMinion(o, false); }); if (['dead', 'phase', 'exposed'].includes(B.mon.state)) return; const it = this.minions; this.cancel(); this.minions = it; this.ran = []; this.expose(3.4); B.G.engine.flash(.3, '#ffb0f8'); } }, onEnd: () => {} }));
    }
    B.floatText(B.player.x, 2.8, '빛이 차오르는 거울을 깨라!', '#ffc8fa', true); audio.play('magic', 1.3);
  },
  run_mirrors(c) { if (c.t > .6) attack(this); if (c.t > 1.6) c.done = true; return false; },
  // VORATH — takes off, burns the valley in bands, then lands heavily and stays open.
  start_flyover(c) { const B = this.B, m = B.mon, [lo, hi] = B.moveBounds(); c.x0 = m.x; const Z = segs(lo - .5, hi + .5, 5); const rev = Math.random() < .5; const L = rev ? Z.slice().reverse() : Z; c.st = L.map((x, i) => ({ at: 1 + i * .28, x })); if (m.phase >= 3) c.st.push(...L.slice().reverse().map((x, i) => ({ at: 3.4 + i * .28, x }))); c.end = c.st[c.st.length - 1].at + 1.3; audio.play('swoosh', .5); B.floatText(m.x, 4, '날아오른다!', '#ffb07a', true); },
  run_flyover(c, dt) {
    const B = this.B, m = B.mon; const up = Math.min(1, c.t / .9), dn = Math.max(0, Math.min(1, (c.t - c.end) / .55)); m.y = m.baseY + 2.6 * (up * up * (3 - 2 * up)) * (1 - dn * dn) + (dn ? 0 : Math.sin(c.t * 4) * .15); if (c.t > .7) attack(this);
    while (c.st.length && c.t >= c.st[0].at) { const s = c.st.shift(); const z = this.zone(s.x[0], s.x[1], 1.15, .2, 1, { color: '#ff7a30', onStrike: zz => { audio.play('fire', .8); this.burstAt(zz, 16); } }); z.why = 'flyover'; }
    if (dn >= 1 && !c.land) { c.land = true; m.y = m.baseY; audio.play('slam', .7); B.G.engine.shake = .6; B.fxN.burst(m.x - 2, .2, 0, 30, { speed: 5, color: '#b89878', size: .5, g: -4, life: .8 }); } if (c.t > c.end + .95) c.done = true; return true;
  },
  // KING — everything is pulled to one point, and that point bursts.
  start_gravity(c) { const B = this.B, [lo, hi] = B.moveBounds(); c.c = Math.max(lo + 2.6, Math.min(hi - 2.6, (lo + hi) / 2 + (Math.random() - .5) * 3)); this.endEnv(); this.env = { t: 2.7, wind: B.wind, grav: c.c }; c.z = this.zone(c.c - 2.3, c.c + 2.3, 2.6, .22, 1.35, { color: this.st.color, onStrike: z => { audio.play('break'); B.G.engine.shake = .5; this.burstAt(z, 30); } }); c.z.why = 'gravity'; c.hole = mesh(new THREE.CircleGeometry(1, 32), '#12081c', { opacity: .85 }); c.hole.position.set(c.c, 1, .08); B.root.add(c.hole); (this.fxm = this.fxm || []).push(c.hole); audio.play('roar', .4); B.floatText(B.player.x, 2.7, '끌려간다! 바깥으로!', '#d8a8ff', true); },
  run_gravity(c) { const B = this.B, P = B.player, k = Math.min(1, c.t / c.z.tele); if (c.t > .5) attack(this); c.hole.scale.setScalar(.2 + k * (1 + .1 * Math.sin(c.t * 14))); P.push = c.t < c.z.tele ? Math.sign(c.c - P.x) * Math.min(1, Math.abs(c.c - P.x)) * (1.5 + B.mon.phase * .25) : 0; const a = Math.random() * 6.28, d = 3.2; B.fx.emit(c.c + Math.cos(a) * d, 1 + Math.sin(a) * d * .5, .2, -Math.cos(a) * 4, -Math.sin(a) * 2, 0, .7, .22, this.st.color); if (c.t > c.z.tele + .3) { B.root.remove(c.hole); c.hole.geometry.dispose(); c.done = true; } return false; },
  // SOVEREIGN — only the pillar of light is safe, and it moves.
  start_verdict(c) { const [lo, hi] = this.B.moveBounds(); c.k = 0; c.next = 0; c.c = this.clampX(this.B.player.x + (Math.random() < .5 ? -2 : 2)); c.lo = lo; c.hi = hi; },
  run_verdict(c) {
    const B = this.B, n = 2 + Math.min(2, B.mon.phase); if (c.k < n && c.t >= c.next) {
      if (c.k) { const s = c.c + 2.6 > c.hi - 1.2 ? -1 : c.c - 2.6 < c.lo + 1.2 ? 1 : Math.random() < .5 ? -1 : 1; c.c += s * 2.6; } const t = Math.max(1.05, 1.7 - c.k * .18), w = 1.35; const g = { hit: false };
      for (const x of [[c.lo - 1.5, c.c - w], [c.c + w, this.front() + .3]]) if (x[1] - x[0] > .3) { c.z = this.zone(x[0], x[1], t, .18, 1.1, { group: g, color: '#3a3048', onStrike: z => { audio.play('metal', .6); this.burstAt(z, 14); } }); c.z.base.material.color.set('#c88aff'); c.z.fill.material.color.set('#8a4ad0'); c.z.why = 'verdict'; }
      const L = mesh(new THREE.PlaneGeometry(w * 2, 8), '#fff0b0', { opacity: .35, blending: THREE.AdditiveBlending }); L.position.set(c.c, 4, .06); B.root.add(L); (this.fxm = this.fxm || []).push(L); if (c.L) B.root.remove(c.L); c.L = L; attack(this); audio.play('magic', 1 + c.k * .1); c.k++; c.next = c.t + t + .15;
    }
    if (c.k >= n && c.t > c.next + .15) { B.root.remove(c.L); c.done = true; } return false;
  },
});
