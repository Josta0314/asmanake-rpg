// Blacksmith enhancement: disclosed odds, protection items, one atomic transaction committed to the save BEFORE the animation plays.
import { KNIVES, MATERIALS, ENH_RATE, ENH_ATK, enhCost, enhFail, statsOf } from './data.js';
import { makeKnife } from './sprites.js';
import { writeSave } from './save.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
export const attackOf = (save, id) => Math.round(statsOf(id).atk * (1 + ENH_ATK[save.enh[id] || 0] / 100));

// Blacksmith flow: the only way an attempt can start is READY → PROCESSING, so a second click or key press while one is running,
// or while its result is on screen, has nothing to act on.
const NEXT = { CLOSED: ['IDLE'], IDLE: ['READY', 'CLOSED'], READY: ['PROCESSING', 'IDLE', 'CLOSED'], PROCESSING: ['SUCCESS', 'FAILURE', 'IDLE'], SUCCESS: ['RESULT'], FAILURE: ['RESULT'], RESULT: ['IDLE', 'CLOSED'] };
export class ForgeFlow {
  constructor() { this.state = 'CLOSED'; this.trace = []; }
  to(s) { if (!NEXT[this.state].includes(s)) return false; this.trace.push(this.state + '>' + s); if (this.trace.length > 60) this.trace.shift(); this.state = s; return true; }
  // Called whenever the forge page is drawn: READY only when the next attempt is really possible.
  prepare(ok) { if (['PROCESSING', 'SUCCESS', 'FAILURE', 'RESULT'].includes(this.state)) return; if (this.state === 'CLOSED') this.to('IDLE'); if (ok) this.to('READY'); else if (this.state === 'READY') this.to('IDLE'); }
  close() { if (this.state === 'IDLE' || this.state === 'READY') this.to('CLOSED'); }
}

// Everything the player must see before pressing the button. opts: { lucky, safe, prot, guard } booleans.
export function forgePreview(save, id, opts = {}) {
  const L = save.enh[id] || 0; const k = KNIVES.find(x => x.id === id);
  if (L >= 10) return { L, max: true, k };
  const cost = enhCost(L); const base = enhFail(L);
  const use = { lucky: !!opts.lucky && (save.materials.lucky_stone || 0) > 0, safe: !!opts.safe && (save.materials.safe_scroll || 0) > 0 && base.down > 0, prot: !!opts.prot && (save.materials.prot_stone || 0) > 0 && base.destroy > 0, guard: !!opts.guard && (save.materials.guard_scroll || 0) > 0 && (base.down > 0 || base.destroy > 0) };
  const rate = Math.min(100, ENH_RATE[L] + (use.lucky ? 10 : 0)); const pf = (100 - rate) / 100;
  let keep = base.keep, down = base.down, destroy = base.destroy;
  if (use.guard) { keep = 1; down = 0; destroy = 0; }
  else { if (use.prot) { down += destroy; destroy = 0; } if (use.safe) { keep += down; down = 0; } }
  const basic = id === 'dagger';
  return {
    L, next: L + 1, k, rate, cost, use, base,
    out: { success: rate, keep: Math.round(pf * keep * 1000) / 10, down: Math.round(pf * down * 1000) / 10, destroy: Math.round(pf * destroy * 1000) / 10 },
    atkNow: attackOf(save, id), atkNext: Math.round(statsOf(id).atk * (1 + ENH_ATK[L + 1] / 100)),
    have: { coins: save.coins, stones: save.materials.forge_stone || 0 },
    ok: save.coins >= cost.coins && (save.materials.forge_stone || 0) >= cost.stones && save.knives.includes(id),
    destroyText: basic ? '기본 단검은 파괴되지 않고 +0으로 초기화' : '무기가 사라짐 (복구 불가)',
  };
}
// Two numbers in [0,1) that depend only on the save, the knife and how many times it has been tried (see data.js).
function roll(save, id, n) {
  const str = `${save.created}|${id}|${n}`; let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  const next = () => { h = (h + 0x9e3779b9) | 0; let z = h; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return ((z ^ (z >>> 16)) >>> 0) / 4294967296; };
  next(); return [next(), next()];
}
const txid = () => { const a = new Uint32Array(2); crypto.getRandomValues(a); return 'F' + Date.now().toString(36) + a[0].toString(36); };

// One transaction: validate → roll → build the new state → swap in → log → write save. Returns the committed result.
export function forgeAttempt(G, id, opts) {
  const s = G.save; const pv = forgePreview(s, id, opts);
  if (pv.max) return { error: '이미 최대 강화(+10)입니다.' };
  if (!s.knives.includes(id)) { G.secLog('forge_reject', { why: 'not_owned', id }, false); return { error: '보유하지 않은 무기입니다.' }; }
  if (!pv.ok) return { error: '골드 또는 강화석이 부족합니다.' };
  const tx = txid(); const n = (s.forge.tries[id] || 0) + 1; const [r1, r2] = roll(s, id, n);
  const before = JSON.stringify({ coins: s.coins, materials: s.materials, enh: s.enh, knives: s.knives, knife: s.equipped.knife, forge: s.forge, txDone: s.txDone });
  // build next state on copies, then commit in one step
  const mats = { ...s.materials }; let coins = s.coins - pv.cost.coins; mats.forge_stone -= pv.cost.stones;
  const used = []; for (const [key, mat] of [['lucky', 'lucky_stone'], ['safe', 'safe_scroll'], ['prot', 'prot_stone'], ['guard', 'guard_scroll']]) if (pv.use[key]) { mats[mat]--; used.push(MATERIALS[mat].name); }
  let result, L2 = pv.L; const enh = { ...s.enh }; let knives = s.knives.slice(); let equipped = s.equipped.knife;
  if (r1 * 100 < pv.rate) { result = 'success'; L2 = pv.L + 1; }
  else {
    const p = pv.out; const failTotal = (p.keep + p.down + p.destroy) || 1; const x = r2 * failTotal;
    result = x < p.keep ? 'keep' : x < p.keep + p.down ? 'down' : 'destroy';
    if (result === 'down') L2 = Math.max(0, pv.L - 1);
    if (result === 'destroy') { if (id === 'dagger') { L2 = 0; result = 'reset'; } else { knives = knives.filter(k => k !== id); L2 = 0; if (equipped === id) equipped = 'dagger'; } }
  }
  enh[id] = L2; if (result === 'destroy') delete enh[id];
  // commit
  s.coins = coins; s.materials = mats; s.enh = enh; s.knives = knives; s.equipped.knife = equipped;
  const F = s.forge; F.tries[id] = n; if (result === 'success') { F.ok++; F.best = Math.max(F.best, L2); } else F.fail++; if (result === 'destroy') F.destroyed++;
  const rec = { tx, t: Date.now(), knife: id, from: pv.L, to: L2, result, rate: pv.rate, used, coins: pv.cost.coins, stones: pv.cost.stones };
  F.log.push(rec); if (F.log.length > 60) F.log.shift(); s.txDone.push(tx); if (s.txDone.length > 200) s.txDone.shift();
  G.secLog('forge', { tx, knife: id, from: pv.L, to: L2, result }, true);
  // The result is final and verified in storage before anything is shown. If it cannot be stored, nothing happened: no cost, no result.
  if (!writeSave(s, 'forge')) { const o = JSON.parse(before); s.coins = o.coins; s.materials = o.materials; s.enh = o.enh; s.knives = o.knives; s.equipped.knife = o.knife; s.forge = o.forge; s.txDone = o.txDone; return { error: '결과를 저장할 수 없어 강화를 취소했습니다. 재화는 소모되지 않았습니다.' }; }
  return { ...rec, name: pv.k.name };
}

// Forge animation: only shows the already-committed result. skip jumps straight to the result screen; it never touches the result.
// Resolves with 'continue' or 'exit', once.
export function playForge(res, knife, { skip = false, onResult = () => { } } = {}) {
  return new Promise(done => {
    const box = $('forge'), cv = $('forge-cv'), x = cv.getContext('2d'), msg = $('forge-msg'), btns = $('forge-btns'), skipB = $('forge-skip');
    box.classList.remove('hidden'); btns.classList.add('hidden'); skipB.classList.toggle('hidden', skip); msg.innerHTML = '<span style="color:#c8c0b0">망치질 중…</span>'; x.imageSmoothingEnabled = false;
    const kimg = makeKnife(knife, 4); const sparks = []; let t = skip ? 2.4 : 0, last = performance.now(), hits = skip ? 3 : 0, raf, shownAt = 0;
    const good = res.result === 'success';
    const frame = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      const W = 320, H = 200; x.fillStyle = '#140e0a'; x.fillRect(0, 0, W, H);
      // furnace glow
      const fl = t < 2.1 ? .6 + .2 * Math.sin(t * 20) : good ? 1 : Math.max(.08, .6 - (t - 2.1) * .8);
      const g = x.createRadialGradient(60, 120, 5, 60, 120, 110); g.addColorStop(0, `rgba(255,${good && t > 2.1 ? 220 : 140},60,${fl})`); g.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#3a2a22'; x.fillRect(20, 110, 80, 70); x.fillStyle = `rgba(255,150,60,${fl})`; x.fillRect(34, 128, 52, 26);
      // anvil
      x.fillStyle = '#4a4a54'; x.fillRect(150, 140, 120, 16); x.fillRect(180, 156, 60, 14); x.fillRect(165, 170, 90, 12); x.fillStyle = '#6a6a74'; x.fillRect(150, 140, 120, 4);
      // knife on anvil
      x.save(); if (res.result === 'destroy' && t > 2.2) { x.globalAlpha = Math.max(0, 1 - (t - 2.2)); x.drawImage(kimg, 0, 0, 44, 28, 166 - (t - 2.2) * 30, 112 + (t - 2.2) * 40, 44, 28); x.drawImage(kimg, 44, 0, 44, 28, 214 + (t - 2.2) * 30, 112 + (t - 2.2) * 40, 44, 28); }
      else { if (good && t > 2.1) { x.shadowColor = '#ffe9a3'; x.shadowBlur = 18 + 8 * Math.sin(t * 8); } x.drawImage(kimg, 166, 112); } x.restore();
      // hammer: 3 strikes in the first 2.1s
      const ph = t < 2.1 ? (t % .7) / .7 : 1; const ang = ph < .6 ? -1.1 + ph / .6 * 1.1 : 0;
      if (t < 2.1 && ph >= .6 && hits < Math.floor(t / .7) + 1) { hits++; audio.play('anvil', .9 + hits * .05); for (let i = 0; i < 18; i++) sparks.push({ x: 210, y: 118, vx: (Math.random() - .5) * 220, vy: -Math.random() * 180, l: .6 }); }
      x.save(); x.translate(270, 70); x.rotate(ang); x.fillStyle = '#6a4a2a'; x.fillRect(-4, 0, 8, 60); x.fillStyle = '#5a5a64'; x.fillRect(-60, 44, 40, 22); x.restore();
      // sparks / result particles
      if (t > 2.1 && !playForge._done) { playForge._done = true; if (good) { audio.play('forgeok'); for (let i = 0; i < 50; i++) sparks.push({ x: 210, y: 120, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 200, l: 1.2, c: '#ffe9a3' }); } else { audio.play(res.result === 'destroy' ? 'break' : 'forgefail'); for (let i = 0; i < 24; i++) sparks.push({ x: 60 + Math.random() * 40, y: 130, vx: (Math.random() - .5) * 30, vy: -20 - Math.random() * 40, l: 1.6, c: '#6a6a6a' }); } }
      for (const p of sparks) { p.l -= dt; p.vy += 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.l > 0) { x.fillStyle = p.c || '#ffc870'; x.globalAlpha = Math.min(1, p.l * 2); x.fillRect(p.x, p.y, 3, 3); x.globalAlpha = 1; } }
      if (t > 2.4 && !shownAt) {
        const txt = { success: `<span style="color:#ffe9a3">강화 성공! +${res.from} → +${res.to}</span>`, keep: `<span style="color:#e0d0c0">강화 실패 · +${res.to} 유지</span>`, down: `<span style="color:#ff9a8a">강화 실패 · +${res.from} → +${res.to} 하락</span>`, destroy: `<span style="color:#ff6a5a">강화 실패 · ${res.name} 파괴</span>`, reset: `<span style="color:#ff9a8a">강화 실패 · +0으로 초기화</span>` }[res.result];
        msg.innerHTML = txt + `<small>성공 확률 ${res.rate}% · 거래 ${res.tx}${res.used.length ? ' · 사용: ' + res.used.join(', ') : ''}</small>`; skipB.classList.add('hidden'); btns.classList.remove('hidden'); shownAt = now; onResult();
      }
      raf = requestAnimationFrame(frame);
    };
    playForge._done = false; raf = requestAnimationFrame(frame);
    skipB.onclick = () => { if (!shownAt) { t = Math.max(t, 2.4); hits = 3; } };
    let answered = false;
    // The buttons appear under a moving hand: presses in the first moments (the second half of a double click) are ignored.
    const answer = a => () => { if (answered || !shownAt || performance.now() - shownAt < 350) return; answered = true; cancelAnimationFrame(raf); box.classList.add('hidden'); audio.play('ui'); done(a); };
    $('forge-continue').onclick = answer('continue'); $('forge-exit').onclick = answer('exit');
  });
}
