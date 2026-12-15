// Developer helper (never loaded by the game): fights every monster and boss with the game's own Battle code and reports problems.
// Only in the console of http://127.0.0.1:8766 (a separate origin from the player's localhost saves):
//   await import('/tools/montest.js?v=1')   then   await MT.one('thornrabbit')  /  await MT.monsters()  /  await MT.bosses()  /  MT.report()
// Nothing is saved: the harness never calls persist, and the battle runs outside the explore/save flow.
import * as THREE from 'three';
import { Battle, ATK } from '/js/battle.js';
import { MONSTERS, BOSSES } from '/js/data.js';
import { CREATURES, AWAKENED } from '/js/bestiary.js';
import { launch, predict } from '/js/physics.js';
import { buildRig, updateRig, drawRig, rigBounds, PADS } from '/js/monsters.js';
import { DODGE } from '/js/throwscene.js';

const G = window.__G; const DT = 1 / 60;
const MT = window.MT = { results: {}, errs: [], log: [] };
// ---- error capture ----
const ce = console.error; console.error = (...a) => { MT.errs.push(a.map(x => (x && x.stack) || String(x)).join(' ').slice(0, 400)); ce(...a); };
addEventListener('error', e => MT.errs.push('error ' + e.message)); addEventListener('unhandledrejection', e => MT.errs.push('rejection ' + ((e.reason && e.reason.stack) || e.reason)));
// ---- listener bookkeeping (leaks of keydown handlers from cinematics) ----
let liveKeys = 0; { const add = window.addEventListener, rem = window.removeEventListener; window.addEventListener = function (t, f, o) { if (t === 'keydown') liveKeys++; return add.call(this, t, f, o); }; window.removeEventListener = function (t, f, o) { if (t === 'keydown') liveKeys--; return rem.call(this, t, f, o); }; }
const mc = new MessageChannel(); let mq = []; mc.port1.onmessage = () => { const q = mq; mq = []; q.forEach(f => f()); };
const raf = () => new Promise(r => { if (document.hidden) { mq.push(r); mc.port2.postMessage(0); } else { let done = false; requestAnimationFrame(() => { if (!done) { done = true; r(); } }); setTimeout(() => { if (!done) { done = true; r(); } }, 100); } }); const sleep = ms => new Promise(r => setTimeout(r, ms));
const fin = v => typeof v === 'number' && Number.isFinite(v);

// fake input: the harness holds / presses the player's own bound keys, so throws and dodges go through the real control path
function fakeInput() { const held = new Set(), pr = new Set(); return { held: c => held.has(c), pressed: c => pr.has(c), touchMove: 0, aiming: false, H: held, P: pr, endFrame() { pr.clear(); } }; }
const KEY = a => G.keys()[a];

// pick an aim that the game's own predictor says will strike the creature (prefer weak points); null if none found
function aim(B, wantMiss) {
  const [hx, hy] = B.handPos(); let best = null;
  for (let i = 0; i < 36; i++) {
    const ang = -8 + Math.random() * 62, pw = .15 + Math.random() * .85; const s = launch(B.knifeDef, ang, pw, hx, hy);
    const pr = predict(s, B.wind, st => B.collide(st, false), 3); const h = pr.hit;
    if (wantMiss) { if (!h || h.type === 'ground') return [ang, pw]; continue; }
    if (h && h.type === 'mon') { const sc = (h.h.zone === 'weak' ? 3 : h.h.zone === 'armor' ? 1 : 2) + (h.viaTip ? 1 : 0); if (!best || sc > best[2]) best = [ang, pw, sc]; if (sc >= 4) break; }
  }
  return best;
}
// a strike is coming at the player within `lead` seconds?
function threat(B, lead = .28) {
  const P = B.player, m = B.mon;
  if (B.brain) { for (const z of B.brain.zones) if (z.dmg > 0 && !z.fakeOut && z.kind !== 'hazard' && z.t < z.tele && z.tele - z.t < lead && P.x + .35 > z.x0 && P.x - .35 < z.x1) return true; for (const o of B.brain.orbs) if (Math.abs(o.x - P.x) < 1.2) return true; for (const o of B.brain.rolls || []) if (o.x - P.x < 1.4 && o.x > P.x) return true; }
  for (const mk of B.marks) if (mk.delay - mk.t < lead && mk.delay > mk.t && Math.abs(P.x - mk.x) < mk.r + .4) return true;
  for (const p of B.projs) if (p.delay <= 0 && p.x - P.x < 1.4 && p.x > P.x - .3) return true;
  if (m.state === 'windup' && m.windup - m.st < lead) return true;
  if (B.wave && B.wave.x - P.x < 1.5 && !B.wave.hit) return true;
  return false;
}
const memInfo = () => { const r = G.engine.renderer.info; return { geo: r.memory.geometries, tex: r.memory.textures, prog: (r.programs || []).length }; };

// ---------- one fight ----------
// o: { boss, rare, dodge (0..1 chance), missRate, maxT (sim s), die (let the player die), abortAt (sim s: forced removal), oneHit, steps per frame }
MT.fight = async function (id, o = {}) {
  const boss = !!BOSSES[id] && !!BOSSES[id].awakened; const def = boss ? BOSSES[id] : MONSTERS[id];
  const R = { id, boss, name: boss ? def.ko : def.name, ok: true, issues: [], states: {}, moves: {}, hits: 0, dodges: 0, throws: 0, knifeHits: 0, maxGapErr: 0, t: 0, phases: [], won: null, ends: 0 };
  const bad = (sev, msg) => { if (!R.issues.find(x => x.msg === msg)) R.issues.push({ sev, msg }); if (sev !== 'info') R.ok = false; };
  const e0 = MT.errs.length, k0 = liveKeys, mem0 = memInfo(), fl0 = document.querySelectorAll('#app > div[style*="z-index:19"]').length;
  G.save.hp = G.maxHp(); const inp = fakeInput();
  let B; try { B = new Battle(G, { region: boss ? def.region : (def.region || CREATURES.find(c => c.id === id)?.region || 'forest'), monster: boss ? undefined : id, boss: boss ? id : undefined, rare: !!o.rare, challenge: !!o.challenge, onEnd: r => { R.ends++; R.won = r.win; R.endT = r.time; } }); }
  catch (e) { bad('critical', 'battle setup failed: ' + e.message); MT.results[id + (o.tag || '')] = R; return R; }
  G.scene = null; G.mode = 'mt'; G.engine.use(B.scene, B.cam); const P = B.player; MT.B = B;
  P.hp = o.die ? 40 : 1e6; B.atk = Math.max(1, Math.round(B.mon.max / (o.div || (boss ? 34 : 26)))); if (o.oneHit) B.atk = B.mon.max * 10;
  // instrumentation
  let seq = 0, seqHits = {}; const sa = B.startAttack.bind(B); B.startAttack = () => { seq++; return sa(); };
  const dp = B.damagePlayer.bind(B); B.damagePlayer = d => { const hp0 = P.hp, inv0 = P.inv, st0 = P.state; dp(d); if (P.hp < hp0) { R.hits++; if (inv0 > 0) bad('major', `damage during invulnerability (${B.mon.atk})`); if (st0 === 'dodge') bad('major', `damage during dodge (${B.mon.atk})`); const k = B.brain ? 'b' + (B.brain.cur ? B.brain.cur.p : '?') + B.brain.t.toFixed(1) : 's' + seq; seqHits[k] = (seqHits[k] || 0) + 1; } };
  if (B.brain) { const h = B.brain.hurt.bind(B.brain); B.brain.hurt = (mult, why) => { const zoneWhy = ['quick', 'heavy', 'charge', 'sweep', 'ranged', 'multi', 'target', 'delayed', 'chain', 'wave', 'counter', 'erupt', 'charged', 'slick', 'ult', 'bloom', 'decree', 'glyph', 'sunray', 'mirrors', 'flyover', 'gravity', 'verdict', 'prison', 'strike']; if (zoneWhy.includes(why) && !B.brain.zones.some(z => z.struck && !z.dead)) bad('major', `hit '${why}' without a struck warning zone`); return h(mult, why); }; }
  let lastSt = null, stT = 0, hidT = 0, simT = 0, steps = 0, killedAt = null, aborted = false; const lim = o.maxT || (boss ? 420 : 150);
  const spf = o.spf || 6;
  try {
    while (true) {
      for (let s = 0; s < spf; s++) {
        const m = B.mon; inp.H.clear();
        // ---- player behaviour ----
        if (!B.ended && !B.lock && P.state !== 'dead') {
          if (threat(B) && Math.random() < (o.dodge ?? .6) && P.dodgeCd <= 0) { inp.P.add(KEY('dodge')); R.dodges++; }
          else if (B.canThrow() && m.state !== 'dead' && !(B.brain && B.brain.counterOn) && !(B.mai && B.mai.guarding) && Math.random() < .5) {
            const miss = Math.random() < (o.missRate ?? .15); const a = aim(B, miss); if (a) { B.angle = a[0]; B.power = a[1]; inp.P.add(KEY('throw')); R.throws++; if (!miss) R.aimed = (R.aimed || 0) + 1; }
          }
          const w = Math.sin(simT * .7) ; if (Math.abs(w) > .8) inp.H.add(KEY(w > 0 ? 'right' : 'left'));
        }
        const hb = B.stats.hits; B.update(DT, inp); inp.endFrame(); steps++; simT += DT;
        R.knifeHits += B.stats.hits - hb;
        // ---- checks ----
        if (!fin(m.x) || !fin(m.y) || !fin(m.hp)) bad('critical', `NaN position/hp in state ${m.state}`);
        if (m.hp < 0 || m.hp > m.max) bad('major', `hp out of range ${m.hp}/${m.max}`);
        if (!m.fly && m.state !== 'attack' && m.state !== 'special' && m.state !== 'dead' && !(B.brain && B.brain.cur && B.brain.cur.p === 'flyover') && Math.abs(m.y - m.baseY) > .05) bad('minor', `ground creature off the ground (y=${m.y.toFixed(2)}) in ${m.state}`);
        if (m.y < -.05) bad('major', `below the ground (y=${m.y.toFixed(2)}) in ${m.state}/${m.atk}`);
        const front = m.x - B.rig.W * B.S * .3; if (m.state !== 'dead' && front < P.x - 1.5) R.maxGapErr = Math.max(R.maxGapErr, P.x - front);
        const key = m.state + (m.state === 'windup' || m.state === 'attack' || m.state === 'special' ? ':' + (B.brain && B.brain.cur ? B.brain.cur.p : m.atk) : '');
        R.states[m.state] = (R.states[m.state] || 0) + 1;
        if (key === lastSt) stT += DT; else { lastSt = key; stT = 0; }
        const stuckLim = m.state === 'idle' || m.state === 'move' ? 16 : m.state === 'dead' ? 12 : m.state === 'exposed' ? 6 : m.state === 'intro' ? 9 : 11;
        if (stT > stuckLim && P.state !== 'dead' && !B.ended) bad('major', `stuck in '${key}' for ${stT.toFixed(1)} s`);
        if (!B.mesh.visible && m.state !== 'dead') { hidT += DT; if (hidT > 4) bad('major', `invisible for ${hidT.toFixed(1)} s (${key})`); } else hidT = 0;
        if (o.edges && steps % 7 === 0 && m.state !== 'dead' && B.mesh.visible) { const r = B.rig, d = r.ctx.getImageData(0, 0, r.cw, r.ch).data, c = (x, y) => d[(y * r.cw + x) * 4 + 3] > 40; let L = 0, Rr = 0, T = 0; for (let y = 0; y < r.ch; y++) { if (c(0, y)) L++; if (c(r.cw - 1, y)) Rr++; } for (let x = 0; x < r.cw; x++) if (c(x, 0)) T++; const ek = (L > 2 ? 'L' : '') + (Rr > 2 ? 'R' : '') + (T > 2 ? 'T' : ''); if (ek) { const kk = key + '/' + ek; R.edges = R.edges || {}; R.edges[kk] = Math.max(R.edges[kk] || 0, L, Rr, T); } }
        if (o.gap && steps % 5 === 0 && m.state !== 'dead' && B.mesh.visible) { const r = B.rig, d = r.ctx.getImageData(0, 0, r.cw, r.ch).data; let x0 = r.cw, x1 = -1, y0 = r.ch, y1 = -1; for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) if (d[(y * r.cw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 >= 0) { const g = R.gap = R.gap || [1e9, 1e9, 1e9, 1e9]; g[0] = Math.min(g[0], x0); g[1] = Math.min(g[1], y0); g[2] = Math.min(g[2], r.cw - 1 - x1); g[3] = Math.min(g[3], r.ch - 1 - y1); } }
        if (m.state === 'dead' && killedAt === null) killedAt = simT;
        if (o.abortAt && simT >= o.abortAt) { aborted = true; break; }
        if (B.ended) break;
        if (simT > lim && m.state !== 'dead') { bad('major', `not defeated after ${lim} s (hp ${m.hp}/${m.max}, phase ${m.phase})`); B.kill(); }
      }
      await raf();
      if (B.ended || aborted) break;
    }
  } catch (e) { bad('critical', 'exception during fight: ' + (e.stack || e.message).slice(0, 300)); }
  R.t = +simT.toFixed(1);
  if (B.mai) { R.moves = { ...B.mai.seen }; const unused = B.mai.moves.filter(x => !B.mai.seen[x.label] && x.fam !== 'rebirth').map(x => x.label); if (unused.length && !aborted && !o.die) bad('info', 'moves not seen: ' + unused.join(', ')); }
  if (B.brain) { const L = B.brain.log; R.moves = { ...L.chosen }; R.phases = L.phases.map(p => p.ph); R.ults = L.ults; R.specials = L.specials; R.exposes = L.exposes; R.minions = L.minions;
    const all = [...new Set(B.brain.st.phases.flat())].filter(p => p !== 'combo'); const unused = all.filter(p => !L.chosen[p]); if (unused.length && !aborted && !o.die && !o.oneHit) bad('info', 'patterns not seen: ' + unused.join(', '));
    if (!aborted && !o.die && !o.oneHit) { if (R.phases.length < 2) bad('major', `phases reached ${JSON.stringify(R.phases)}`); if (!L.ults) bad('major', 'final-phase ultimate never used'); if (!L.exposes) bad('major', 'weak point never exposed'); } }
  for (const k in seqHits) if (seqHits[k] > (B.brain ? 3 : 2)) bad('minor', `${seqHits[k]} hits from one action (${k})`);
  if (R.maxGapErr > 0) bad('minor', `creature passed ${R.maxGapErr.toFixed(1)} m beyond the player`);
  // ---- end of fight ----
  if (!aborted) {
    const w0 = performance.now(); while (R.ends === 0 && performance.now() - w0 < 4000) await sleep(50);
    if (R.ends !== 1) bad('critical', `battle end callback fired ${R.ends} times`);
    if (o.die) { if (R.won !== false) bad('critical', 'player death did not end the fight as a loss'); }
    else if (R.won !== true) bad('critical', 'win not reported');
    await sleep(1500); if (R.ends > 1) bad('critical', `battle end callback fired ${R.ends} times`);
    if (!o.die) { const left = { projs: B.projs.length, marks: B.marks.length, zones: B.brain ? B.brain.zones.length : 0, orbs: B.brain ? B.brain.orbs.length : 0, minions: B.brain ? B.brain.minions.filter(n => !n.dead).length : 0, rolls: B.brain ? (B.brain.rolls || []).length : 0, decoys: B.mai ? B.mai.decoys.length : 0, traps: B.mai ? B.mai.traps.length : 0 }; const L = Object.entries(left).filter(([, v]) => v); if (L.length) bad('minor', 'left over after death: ' + L.map(([k, v]) => k + '=' + v).join(' ')); if (P.push || P.slow) bad('major', `player still pushed/slowed after death (${P.push}/${P.slow})`); }
  }
  try { B.dispose(); } catch (e) { bad('critical', 'dispose threw: ' + e.message); }
  if (G.mode === 'mt') { G.engine.use(G.menu.scene, G.menu.cam); }
  await raf(); await raf();
  // frames after dispose must not throw (stale references)
  const e1 = MT.errs.length; await raf(); await raf(); if (MT.errs.length > e1) bad('critical', 'errors after the fight was removed');
  const cine = document.getElementById('app').classList.contains('cine-on'); if (cine) { bad('major', 'cinematic overlay left on after the fight'); document.getElementById('app').classList.remove('cine-on'); }
  if (liveKeys > k0) bad('minor', `${liveKeys - k0} keydown listener(s) left behind`);
  const fl = document.querySelectorAll('#app > div[style*="z-index:19"]').length; if (fl > fl0) bad('minor', `${fl - fl0} floating texts left behind`);
  const mem1 = memInfo(); R.mem = { geo: mem1.geo - mem0.geo, tex: mem1.tex - mem0.tex };
  const errs = MT.errs.slice(e0); if (errs.length) { bad('critical', `${errs.length} console error(s): ` + errs[0].slice(0, 200)); R.errs = errs.slice(0, 3); }
  MT.results[id + (o.tag || '')] = R; MT.B = null; return R;
};

// ---------- sprite / animation sheet check: every state draws something, finite, and nothing is cut at the canvas edge ----------
MT.sprites = function (ids) {
  const out = {}; const states = ['idle', 'move', 'windup', 'attack', 'recover', 'hurt', 'guard', 'special', 'exposed', 'phase', 'dead', 'stagger'];
  for (const id of ids) {
    const def = BOSSES[id] && BOSSES[id].awakened ? BOSSES[id] : MONSTERS[id]; const r = buildRig(def); const iss = []; let empty = 0, clip = {};
    for (const s of states) for (const pose of ['swing', 'cast', 'slam', 'rush']) for (let t = 0; t < 2.4; t += .6) for (const k of [0, 1]) {
      const st = { t, state: s === 'move' ? 'idle' : s === 'stagger' ? 'hurt' : s === 'exposed' ? 'hurt' : s === 'phase' ? 'windup' : s, k, moving: s === 'move', atk: 'lunge', lookX: 1, lookY: 0 };
      if (r.v2) Object.assign(st, { raw: s, phase: 1 + Math.floor(t) % 3, pose, dead: s === 'dead' ? t * 1.5 : 0, run: s === 'move' && t > 1.2, k: s === 'windup' ? k : s === 'exposed' || s === 'phase' ? 1 : 0 });
      try { updateRig(r, st); r.alpha = 1; drawRig(r); } catch (e) { iss.push(`${s}: ${e.message}`); continue; }
      const b = rigBounds(r); if (![b.x0, b.y0, b.x1, b.y1].every(fin)) { iss.push(`${s}: non-finite bounds`); continue; }
      if (s !== 'dead') { const d = r.ctx.getImageData(0, 0, r.cw, r.ch).data; let n = 0, eL = 0, eR = 0, eT = 0, eB = 0; for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) { if (d[(y * r.cw + x) * 4 + 3] > 40) { n++; if (x === 0) eL++; if (x === r.cw - 1) eR++; if (y === 0) eT++; if (y === r.ch - 1) eB++; } }
        if (n < 30) empty++; for (const [k2, v] of [['left', eL], ['right', eR], ['top', eT], ['bottom', eB]]) if (v > 2) clip[`${s}/${k2}`] = Math.max(clip[`${s}/${k2}`] || 0, v); }
      if (!r.v2) break; /* old rigs ignore the pose */
    }
    if (empty) iss.push(`${empty} empty frames`); const ck = Object.keys(clip); if (ck.length) iss.push('cut at canvas edge: ' + ck.slice(0, 6).join(', ') + (ck.length > 6 ? ` (+${ck.length - 6})` : ''));
    out[id] = iss;
  }
  return out;
};
MT.ids = () => ({ mons: CREATURES.map(c => c.id), bosses: AWAKENED.map(b => b.id) });
MT.monsters = async (o = {}) => { for (const id of MT.ids().mons) { const r = await MT.fight(id, o); MT.log.push(`${id}: ${r.ok ? 'OK' : 'FAIL'} t=${r.t}`); } return MT.summary(); };
MT.bosses = async (o = {}) => { for (const id of MT.ids().bosses) { const r = await MT.fight(id, o); MT.log.push(`${id}: ${r.ok ? 'OK' : 'FAIL'} t=${r.t}`); } return MT.summary(); };
MT.summary = () => Object.values(MT.results).map(r => `${r.ok ? 'OK  ' : 'FAIL'} ${r.id}${r.boss ? '(B)' : ''} t=${r.t} hits=${r.hits} kh=${r.knifeHits} ph=${(r.phases || []).join('')} mem=${r.mem ? r.mem.geo + '/' + r.mem.tex : '?'} :: ${r.issues.map(i => i.sev[0] + ':' + i.msg).join(' | ')}`).join('\n');
MT.mem = memInfo;
// ---------- every boss pattern forced once, in the final phase: it must start, strike only through its warning, and end ----------
MT.patterns = async function (id) {
  const def = BOSSES[id]; const out = { id, bad: [], ran: {} }; const e0 = MT.errs.length; const inp = fakeInput();
  const B = new Battle(G, { region: def.region, boss: id, challenge: true, onEnd: () => {} }); G.mode = 'mt'; G.engine.use(B.scene, B.cam); MT.B = B; const P = B.player; P.hp = 1e6;
  if (B.cine) B.cine.skip(); for (let i = 0; i < 400 && B.lock; i++) B.update(DT, inp);
  const br = B.brain; const all = [...new Set(br.st.phases.flat())].filter(p => p !== 'combo'); all.push('special', 'ult');
  for (const p of all) {
    // reach the final phase quietly
    B.mon.hp = Math.round(B.mon.max * .2); for (let i = 0; i < 600 && (B.mon.phase < B.finalPh || !['idle', 'move'].includes(B.mon.state)); i++) { B.update(DT, inp); inp.endFrame(); }
    br.gap = 99; br.cancel(); br.gap = 99; B.mon.state = 'idle'; B.mon.st = 0; let hurts = 0; const h0 = br.hurt; br.hurt = (m, w) => { const r = h0.call(br, m, w); if (r) hurts++; return r; };
    if (p === 'ult') br.queue = ['ult']; else if (p === 'special') br.queue = br.st.special.seq.slice(); else br.queue = [p];
    P.x = Math.max(B.moveBounds()[0] + .5, Math.min(B.moveBounds()[1] - .2, br.front() - 1.6)); br.lastPX = P.x; br.pvx = 0;
    br.ran = []; const e1 = MT.errs.length; let t = 0, began = false;
    try { br.next(); began = true; while (t < 25) { P.inv = 0; if (P.state === 'dodge' || P.state === 'recover') P.state = 'idle'; P.dodgeCd = 9; B.update(DT, inp); inp.endFrame(); t += DT; if (!['windup', 'attack'].includes(B.mon.state)) break; } }
    catch (e) { out.bad.push(`${p}: threw ${e.message}`); }
    for (let i = 0; i < 300; i++) { P.inv = 0; br.gap = 99; B.update(DT, inp); inp.endFrame(); }
    br.hurt = h0; out.ran[p] = { t: +t.toFixed(1), hurts, end: B.mon.state };
    if (t >= 25) out.bad.push(`${p}: never ended`); if (MT.errs.length > e1) out.bad.push(`${p}: console error ${MT.errs[e1].slice(0, 120)}`); if (!began) out.bad.push(`${p}: did not start`);
    if (!hurts && !['summon', 'counter', 'feint', 'bloom', 'mirrors', 'boulder', 'arena', 'gale', 'homing'].includes(p)) out.bad.push(`${p}: never struck a player standing still`);
    br.cancel(); br.minions.forEach(n => br.killMinion(n, false)); br.orbs.forEach(o => br.killOrb(o)); if (br.rolls) { br.rolls.forEach(o => B.root.remove(o.g)); br.rolls = []; }
    await raf();
  }
  B.ended = true; B.dispose(); G.engine.use(G.menu.scene, G.menu.cam); MT.B = null; await raf();
  if (MT.errs.length > e0) out.bad.push('errors: ' + MT.errs.slice(e0, e0 + 2).join(' / ').slice(0, 300));
  return out;
};
MT.allPatterns = async () => { const R = []; for (const id of MT.ids().bosses) { const r = await MT.patterns(id); R.push(`${id}: ${r.bad.length ? 'FAIL ' + r.bad.join(' | ') : 'OK'} :: ${Object.entries(r.ran).map(([k, v]) => k + '=' + v.hurts + '/' + v.t).join(' ')}`); } return R.join('\n'); };
// ---------- weak-point reachability by state: does the game's own predictor find any throw that lands on a weak zone? ----------
MT.reach = async function (id, simT = 60) {
  const boss = !!(BOSSES[id] && BOSSES[id].awakened); const def = boss ? BOSSES[id] : MONSTERS[id]; const inp = fakeInput();
  const B = new Battle(G, { region: boss ? def.region : (CREATURES.find(c => c.id === id) || {}).region, monster: boss ? undefined : id, boss: boss ? id : undefined, challenge: boss, onEnd: () => {} });
  if (B.cine) B.cine.skip(); G.mode = 'mt'; G.engine.use(B.scene, B.cam); MT.B = B; const P = B.player; P.hp = 1e6; const st = {}; let t = 0, nx = 0;
  if (boss) { B.mon.hp = B.mon.max; }
  while (t < simT) {
    for (let i = 0; i < 6; i++) { P.inv = 9; B.update(DT, inp); inp.endFrame(); t += DT; if (boss && t > simT * .45 && B.mon.phase < B.finalPh && B.mon.state !== 'phase') B.mon.hp = Math.min(B.mon.hp, Math.round(B.mon.max * (B.mon.phase === 1 ? .6 : .3))); }
    if (t >= nx) { nx = t + .25; const k = B.mon.state + (B.brain && B.mon.phase ? '' : ''); const e = st[k] = st[k] || [0, 0]; const [hx, hy] = B.handPos(); for (let j = 0; j < 40; j++) { const pr = predict(launch(B.knifeDef, -10 + Math.random() * 80, .1 + Math.random() * .9, hx, hy), 0, q => B.collide(q, false), 4); if (pr.hit && pr.hit.h) { e[1]++; if (pr.hit.h.zone === 'weak') e[0]++; } } }
    if (B.mon.state === 'dead') break; await raf();
  }
  B.ended = true; B.dispose(); G.engine.use(G.menu.scene, G.menu.cam); MT.B = null;
  const tot = Object.values(st).reduce((a, e) => a + e[0], 0); return { id, weak: tot, by: Object.fromEntries(Object.entries(st).map(([k, e]) => [k, e[0] + '/' + e[1]])) };
};
// ---------- leak tracer: every geometry added to any object during one fight must be disposed once the fight is gone ----------
MT.leak = async function (id, o = {}) {
  const seen = new Map(), texs = new Map(); const add0 = THREE.Object3D.prototype.add, d0 = THREE.BufferGeometry.prototype.dispose, t0 = THREE.Texture.prototype.dispose; THREE.Texture.prototype.dispose = function () { this._mtDisp = true; return t0.call(this); };
  THREE.BufferGeometry.prototype.dispose = function () { this._mtDisp = true; return d0.call(this); };
  THREE.Object3D.prototype.add = function (...a) { for (const x of a) if (x && x.traverse) x.traverse(q => { for (const m of [].concat(q.material || [], q.customDepthMaterial || [])) for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k] && !texs.has(m[k])) texs.set(m[k], (q.name || q.type) + '.' + k + ' ' + (new Error().stack || '').split('\n').slice(2, 4).map(l => l.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ')); if (q.geometry && !seen.has(q.geometry)) seen.set(q.geometry, (new Error().stack || '').split('\n').slice(2, 5).map(l => l.trim().replace(/https?:\/\/[^/]+\//, '').replace(/\?v=\w+/, '')).join(' < ')); }); return add0.apply(this, a); };
  let R; try { R = await MT.fight(id, { maxT: o.maxT || 60, spf: 10, ...o, tag: '#leak' }); } finally { THREE.Object3D.prototype.add = add0; THREE.BufferGeometry.prototype.dispose = d0; THREE.Texture.prototype.dispose = t0; }
  const left = {}; for (const [g, where] of seen) if (!g._mtDisp) { const k = g.type + ' @ ' + where; left[k] = (left[k] || 0) + 1; }
  const tleft = {}; for (const [t, where] of texs) if (!t._mtDisp) tleft[where] = (tleft[where] || 0) + 1;
  return { id, mem: R.mem, total: seen.size, left, tleft };
};
// how much drawing margin each side really needs: fight with a generous margin and measure the closest approach to each edge
MT.padNeed = async function (id, o = {}) { const old = (PADS[id] || [0, 0, 0, 0]).slice(), E = 60; PADS[id] = old.map(v => v + E); let R; try { R = await MT.fight(id, { gap: true, tag: '#pad', ...o }); } finally { PADS[id] = old; } const g = R.gap || [E, E, E, E]; return { id, old, need: old.map((v, i) => Math.max(v, v + E - g[i] + 2)), gap: g }; };
export default MT;
