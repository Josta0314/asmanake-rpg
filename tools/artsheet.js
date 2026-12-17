// Dev-only art QA: renders every bestiary creature and awakened boss in each state to PNG sheets (saved by tools/shotsrv.py).
// In the 127.0.0.1 tab console:  const A = await import('/tools/artsheet.js?v=1'); await A.all('before');
import { buildRig, updateRig, drawRig, drawGlow, PADS } from '/js/monsters.js';
import { BOSSES, MONSTERS } from '/js/data.js';
import { CREATURES, AWAKENED } from '/js/bestiary.js';

const post = (dir, name, cv) => fetch('http://127.0.0.1:8767/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dir, name, png: cv.toDataURL('image/png') }) });
export const ids = () => ({ mons: CREATURES.map(c => c.id), bosses: AWAKENED.map(b => b.id) });
const defOf = id => (BOSSES[id] && BOSSES[id].awakened ? BOSSES[id] : MONSTERS[id]);
const nameOf = id => { const c = CREATURES.find(x => x.id === id) || AWAKENED.find(x => x.id === id); return (c && (c.ko || c.name)) || id; };

// one rendered frame of a fresh rig whose state weights have settled (rig weights blend over ~1 s, so a single update shows a mix
// of the previous cell); death cells run the living pose first and then count the time since death. Glow layer added like the battle sprite.
function frame(def, st) {
  const r = buildRig(def), N = 90, T0 = 50 + st.t;
  for (let i = 0; i <= N; i++) { const tt = T0 - (N - i) * .05; const dd = st.dead > 0 ? Math.max(0, st.dead - (N - i) * .05) : 0; const s = dd > 0 || (st.dead > 0 && i === N) ? { ...st, t: tt, dead: Math.max(dd, .001) } : st.dead > 0 ? { ...st, t: tt, state: 'idle', raw: 'idle', dead: 0 } : { ...st, t: tt }; updateRig(r, s); }
  r.alpha = 1; drawRig(r); drawGlow(r);
  const c = document.createElement('canvas'); c.width = r.cw; c.height = r.ch; const x = c.getContext('2d');
  x.drawImage(r.canvas, 0, 0); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .6; x.drawImage(r.gcanvas, 0, 0);
  return [c, r];
}
const ST = (raw, o = {}) => ({ t: o.t ?? .6, state: o.state || raw, raw, k: o.k ?? 0, moving: !!o.moving, run: !!o.run, atk: 'lunge', lookX: 1, lookY: 0, phase: o.phase || 1, pose: o.pose || 'swing', dead: o.dead || 0 });
const CELLS = [
  ['idle t0', ST('idle', { t: 0 })], ['idle t.7', ST('idle', { t: .7 })], ['idle t1.4', ST('idle', { t: 1.4 })],
  ['walk', ST('move', { state: 'idle', moving: true, t: .3 })], ['walk 2', ST('move', { state: 'idle', moving: true, t: .65 })], ['run', ST('move', { state: 'idle', moving: true, run: true, t: .4 })],
  ['windup swing', ST('windup', { k: 1, pose: 'swing' })], ['attack swing', ST('attack', { pose: 'swing', t: .15 })], ['windup slam', ST('windup', { k: 1, pose: 'slam' })], ['attack slam', ST('attack', { pose: 'slam', t: .15 })],
  ['windup cast', ST('windup', { k: 1, pose: 'cast' })], ['attack cast', ST('attack', { pose: 'cast', t: .15 })], ['attack rush', ST('attack', { pose: 'rush', t: .15 })], ['recover', ST('recover', { t: .3 })],
  ['hurt', ST('hurt', { t: .1 })], ['guard', ST('guard', { t: .5 })], ['special', ST('special', { t: .5, k: 1 })], ['exposed/stun', ST('exposed', { state: 'hurt', k: 1, t: .8 })],
  ['phase 2', ST('idle', { phase: 2, t: .9 })], ['phase 3', ST('idle', { phase: 3, t: .9 })], ['death .3s', ST('dead', { dead: .3 })], ['death 1s', ST('dead', { dead: 1 })], ['death 2.5s', ST('dead', { dead: 2.5 })],
];

export function sheet(id) {
  const def = defOf(id); let r = null; const fr = CELLS.map(([lab, st]) => { try { const [c, rr] = frame(def, { ...st }); r = rr; return [lab, c]; } catch (e) { return [lab + ' ERR ' + e.message, null]; } });
  const cw = r.cw, ch = r.ch, sc = Math.max(1, Math.min(4, Math.floor(300 / Math.max(cw, ch)))); const W = cw * sc + 8, Hh = ch * sc + 22, cols = 6;
  const extra = 2; const n = fr.length + extra; const rows = Math.ceil(n / cols);
  const cv = document.createElement('canvas'); cv.width = cols * W; cv.height = rows * Hh + 26; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = '#26282e'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.fillText(`${nameOf(id)} (${id}) rig ${r.W}x${r.H} canvas ${cw}x${ch} x${sc}`, 6, 18);
  const bgs = { def: '#7a7f8a', dark: '#0e1016', light: '#e8e2d0' };
  const cellsAll = [...fr.map(([l, c]) => [l, c, 'def']), ['idle on dark', fr[0][1], 'dark'], ['idle on light', fr[0][1], 'light']];
  cellsAll.forEach(([lab, c, bg], i) => {
    const X = (i % cols) * W, Y = 26 + Math.floor(i / cols) * Hh; x.fillStyle = bgs[bg]; x.fillRect(X + 4, Y + 18, cw * sc, ch * sc);
    x.strokeStyle = '#ff3c8c'; x.lineWidth = 1; x.strokeRect(X + 3.5, Y + 17.5, cw * sc + 1, ch * sc + 1);
    if (c) x.drawImage(c, X + 4, Y + 18, cw * sc, ch * sc); x.fillStyle = '#e8e8e8'; x.font = '12px sans-serif'; x.fillText(lab, X + 5, Y + 13);
  });
  return cv;
}

// every creature (or boss) side by side at one scale, in colour and as a black silhouette
export function lineup(list, sc, sil) {
  const fr = list.map(id => [id, frame(defOf(id), ST('idle', { t: .5 }))[0]]);
  const cols = list.length > 12 ? 10 : 5; const cellW = Math.max(...fr.map(([, c]) => c.width)) * sc + 10, cellH = Math.max(...fr.map(([, c]) => c.height)) * sc + 22;
  const cv = document.createElement('canvas'); cv.width = cols * cellW; cv.height = Math.ceil(fr.length / cols) * cellH; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  x.fillStyle = sil ? '#f2efe6' : '#7a7f8a'; x.fillRect(0, 0, cv.width, cv.height);
  fr.forEach(([id, c], i) => {
    let img = c; if (sil) { img = document.createElement('canvas'); img.width = c.width; img.height = c.height; const q = img.getContext('2d'); q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#111'; q.fillRect(0, 0, c.width, c.height); }
    const X = (i % cols) * cellW, Y = Math.floor(i / cols) * cellH; x.drawImage(img, X + 5 + (cellW - 10 - c.width * sc) / 2, Y + cellH - 4 - c.height * sc, c.width * sc, c.height * sc);
    x.fillStyle = sil ? '#333' : '#fff'; x.font = '12px sans-serif'; x.fillText(nameOf(id), X + 5, Y + 13);
  });
  return cv;
}

export async function all(dir) {
  const { mons, bosses } = ids(); const out = [];
  for (const id of [...mons, ...bosses]) { await post(dir, id, sheet(id)); out.push(id); await new Promise(r => setTimeout(r, 0)); }
  for (let i = 0; i < 5; i++) { const g = mons.slice(i * 10, i * 10 + 10); await post(dir, `lineup_mons_${i + 1}`, lineup(g, 2, false)); await post(dir, `silhouette_mons_${i + 1}`, lineup(g, 2, true)); }
  await post(dir, 'lineup_mons_all', lineup(mons, 1, false)); await post(dir, 'silhouette_mons_all', lineup(mons, 1, true));
  await post(dir, 'lineup_bosses', lineup(bosses, 1, false)); await post(dir, 'silhouette_bosses', lineup(bosses, 1, true));
  return out.length;
}
export { post };

// ---------- in-game battle shots: the real arena, lighting, post-processing and effects ----------
export async function battleShots(dir, list) {
  const G = window.__G; const { Battle } = await import('/js/battle.js'); const { REGIONS } = await import('/js/data.js');
  const inp = { held: () => false, pressed: () => false, touchMove: 0, aiming: false, consume() {} };
  const shoot = async (name) => { G.engine.flash(0); G.engine.shake = 0; G.engine.render(1 / 60); await post(dir, name, G.engine.renderer.domElement); };
  const regOf = id => { if (BOSSES[id] && BOSSES[id].awakened) return BOSSES[id].region; const c = CREATURES.find(x => x.id === id); return (c && (c.region || (c.regions && c.regions[0]))) || 'forest'; };
  for (const id of list) {
    const boss = !!(BOSSES[id] && BOSSES[id].awakened); let B;
    try { B = new Battle(G, { region: regOf(id), ...(boss ? { boss: id, challenge: true } : { monster: id }), onEnd: () => {} }); } catch (e) { console.warn(id, e); continue; }
    G.mode = 'mt'; G.engine.use(B.scene, B.cam); B.player.hp = 1e6;
    const step = n => { for (let i = 0; i < n; i++) B.update(1 / 60, inp); };
    for (let i = 0; i < 900 && B.lock; i++) step(1); step(60); await shoot(id + '_1idle');
    let got = false; for (let i = 0; i < 900 && !got; i++) { step(1); if (B.mon.state === 'windup' && B.mon.st > .35) got = true; } if (got) await shoot(id + '_2windup');
    got = false; for (let i = 0; i < 300 && !got; i++) { step(1); if (B.mon.state === 'attack') got = true; } if (got) { step(4); await shoot(id + '_3attack'); }
    if (boss) { B.mon.hp = Math.ceil(B.mon.max * .2); for (let i = 0; i < 600 && B.mon.phase < 3; i++) step(1); step(200); await shoot(id + '_4phase3'); if (B.brain) { B.brain.expose(4); step(30); await shoot(id + '_5exposed'); } }
    B.mon.hp = 1; B.kill(); for (let i = 0; i < 400 && B.mon.state !== 'dead'; i++) step(1); step(45); await shoot(id + '_6death');
    B.ended = true; B.dispose(); G.engine.use(G.menu.scene, G.menu.cam);
    await new Promise(r => setTimeout(r, 0));
  }
}

// how many px each side the canvas would need so no sheet cell is cut: [left, top, right, bottom] beyond the current pads
export function needPads(list) {
  const out = {}, E = 140;
  for (const id of list) {
    const def = defOf(id), key = def.rig, old = (PADS[key] || [0, 0, 0, 0]).slice(); PADS[key] = old.map(v => v + E); const need = [0, 0, 0, 0];
    try {
      for (const [lab, st] of CELLS) { const [c, r] = frame(def, { ...st }); const d = r.ctx.getImageData(0, 0, r.cw, r.ch).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let y = 0; y < r.ch; y++) for (let x = 0; x < r.cw; x++) if (d[(y * r.cw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) continue; const m = [r.pl - x0, r.pt - y0, x1 - (r.cw - r.pr - 1), y1 - (r.ch - r.pb - 1)]; m.forEach((v, i) => { need[i] = Math.max(need[i], v); }); }
    } finally { PADS[key] = old; }
    const lack = need.map((v, i) => v - old[i]); if (lack.some(v => v > 1)) out[id] = { old, need: need.map(v => Math.max(0, v)) };
  }
  return out;
}
