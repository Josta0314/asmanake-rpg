// MONSTER CODEX, BOSS INDEX, COLLECTION, stage creature information, and everything a victory writes into them.
import { MONSTERS, BOSSES, MATERIALS, REGIONS, KNIVES } from './data.js';
import { CREATURES, CREATURE, AWAKENED, AWAKE, AWAKENED_IDS, STAGES10, GRADES, PERSONALITY, RELICS, SKINS, UNLOCK_AT, BOSS_NEED, skinCost, stageOfRegion, stageCreatures, stageProgress, altarLock, killedSpecies, awakenedDown, rareTotal, skinKnife } from './bestiary.js';
import { buildRig, updateRig, drawRig } from './monsters.js';
import { makeKnife } from './sprites.js';
import { audio } from './audio.js';
import { NOTES, BOSS_NOTES, SKIN_TEXT, MAT_TEXT } from './storydata.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const defOf = id => MONSTERS[id] || BOSSES[id];

// ---------- records ----------
export function codexOf(s, id) { s.codex = s.codex || {}; return s.codex[id] || (s.codex[id] = { seen: 0, rare: 0, rareSeen: 0, t: 0 }); }
// called when a battle starts; true if this species has never been met
export function meet(s, id, rare) { const e = codexOf(s, id), first = !e.seen; e.seen++; if (rare) e.rareSeen++; if (!e.t) e.t = Date.now(); return first; }
const MILE = [[10, 400, 1], [25, 1200, 2], [50, 4000, 5]]; // codex species → coins, protection stones
export const milestones = s => MILE.map(([n, coins, prot]) => ({ id: 'cx' + n, n, coins, prot, ok: killedSpecies(s) >= n, done: (s.claims || []).includes('cx' + n) }));
export const stageReward = n => ({ id: 'st' + n, coins: 120 * n + 80, stones: 2 + Math.floor(n / 2) });

// Everything the bestiary adds to a won battle. Runs once per victory, before the save is written.
export function afterWin(G, cfg, B, rows) {
  const s = G.save, id = B.def.id, e = codexOf(s, id); if (!e.seen) e.seen = 1; if (!e.t) e.t = Date.now(); const c = CREATURE[id], b = AWAKE[id];
  if (cfg.challenge) return; const reg = G.explore.id; s.spawnN = s.spawnN || {}; s.spawnN[reg] = (s.spawnN[reg] || 0) + 1; s.cleanStreak = B.tookHit ? 0 : Math.min(99, (s.cleanStreak || 0) + 1);
  if (c) {
    const S = STAGES10[c.stage - 1], g = GRADES[c.grade], first = s.kills[id] === 1; const now = stageProgress(s, c.stage);
    if (g.stone && Math.random() < g.stone) { G.addMat('forge_stone', Math.ceil(g.stone)); rows.push(['등급 보너스', `강화석 ×${Math.ceil(g.stone)}`]); }
    let rel = 0; if (B.rare) { e.rare++; rel++; const bonus = 30 + c.stage * 20; G.addCoins(bonus); rows.push(['희귀 개체 보너스', `+${bonus} 코인`]); } if (['ELITE', 'LEGENDARY', 'MYTHIC'].includes(c.grade) && Math.random() < .4) rel++;
    if (rel) { G.addMat(S.relic, rel); rows.push(['희귀 수집품', `<span style="color:${RELICS[S.relic][1]}">${RELICS[S.relic][0]} ×${rel}</span>`]); }
    if (first) { const coins = 15 + c.stage * 12; G.addCoins(coins); rows.push(['도감 등록', `${esc(c.ko)} · 첫 처치 +${coins} 코인`]); if (now.species === 5) rows.push(['생태 완성', `${esc(S.ko)} 5종 · 도감에서 보상 수령`]); const k = killedSpecies(s); if (MILE.some(m => m[0] === k)) rows.push(['도감 달성', `${k}종 · 도감에서 보상 수령`]); }
    const was = now.total - 1; stageCreatures(c.stage).forEach((x, i) => { if (UNLOCK_AT[i] === now.total && was < UNLOCK_AT[i]) rows.push(['새로운 기척', s.codex[x.id] && s.codex[x.id].seen ? esc(x.ko) : `<span style="color:${GRADES[x.grade].color}">${GRADES[x.grade].ko} 등급</span> 몬스터가 나타나기 시작했다`]); });
    const lock = altarLock(s, c.stage); if (!lock && !s.bosses.includes(S.boss) && !s.flags['altar_' + c.stage]) { s.flags['altar_' + c.stage] = true; rows.push(['제단이 깨어났다', `${esc(S.ko)} 어딘가의 제단이 빛난다`]); G.altarNews = true; }
  }
  if (b) { // s.bosses already contains it when this runs; cfg.firstWin says whether it was new
    if (cfg.firstWin) {
      const S = STAGES10[b.stage - 1]; G.addMat(S.relic, 3); rows.push(['보스 트로피', `<span style="color:${b.accent}">${esc(b.ko)}의 흔적</span>`], ['희귀 수집품', `${RELICS[S.relic][0]} ×3`], ['도감 갱신', 'BOSS INDEX에 기록'], ['해금', `칼 외형 「${SKINS[b.stage].name}」 제작 가능`]);
      if (b.stage < 10 && AWAKENED.filter(x => x.stage < 10).every(x => s.bosses.includes(x.id))) rows.push(['최후의 제단', '아홉 제단이 모두 열렸다. 전설의 투기장으로']);
    }
  }
}

// ---------- portraits ----------
const cache = {};
export function portrait(cv, id, sil) {
  const d = defOf(id); if (!d) return; const key = id + (sil ? '#' : ''); let img = cache[key];
  if (!img) { const r = buildRig(d); for (let t = 0; t < .5; t += .05) updateRig(r, { t, state: 'idle', raw: 'idle', k: 0, phase: 1, pose: 'swing' }); drawRig(r); img = document.createElement('canvas'); img.width = r.cw; img.height = r.ch; const x = img.getContext('2d'); x.drawImage(r.canvas, 0, 0); if (sil) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#10131f'; x.fillRect(0, 0, r.cw, r.ch); } trim(img); cache[key] = img = trim(img); }
  cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0);
}
function trim(c) { const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h).data; let a = w, b = h, e = 0, f = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) { if (i < a) a = i; if (i > e) e = i; if (j < b) b = j; if (j > f) f = j; } if (e < a) return c; const o = document.createElement('canvas'); o.width = e - a + 5; o.height = f - b + 5; o.getContext('2d').drawImage(c, a - 2, b - 2, o.width, o.height, 0, 0, o.width, o.height); return o; }
const pic = (id, sil, cls = '') => `<div class="cx-pic ${cls}"><canvas data-mon="${id}" ${sil ? 'data-sil="1"' : ''}></canvas></div>`;

// ---------- pages ----------
const NAV = [['codex', 'MONSTER CODEX', '몬스터 도감'], ['boss', 'BOSS INDEX', '보스 기록'], ['collect', 'COLLECTION', '수집품 · 칼 외형']];
export function codexPage(ui) {
  const s = ui.G.save; const cx = ui.cx || (ui.cx = { view: 'codex', stage: (stageOfRegion(ui.G.explore && ui.G.explore.id) || STAGES10[0]).n, sel: null }); const need = milestones(s).filter(m => m.ok && !m.done).length + STAGES10.filter(S => stageProgress(s, S.n).species === 5 && !(s.claims || []).includes('st' + S.n)).length;
  return `<div class="cx-nav">${NAV.map(([id, en, ko]) => `<button data-act="cx:view:${id}" class="${cx.view === id ? 'on' : ''}"><b>${en}</b><small>${ko}${id === 'collect' && need ? ` · 보상 ${need}` : ''}</small></button>`).join('')}</div>${{ codex: pageCodex, boss: pageBoss, collect: pageCollect }[cx.view](s, cx)}`;
}
function pageCodex(s, cx) {
  const S = STAGES10[cx.stage - 1], P = stageProgress(s, S.n), L = stageCreatures(S.n); const reg = REGIONS.find(r => r.id === S.region); const open = s.discovered.includes(S.region);
  const sel = cx.sel && CREATURE[cx.sel] && CREATURE[cx.sel].stage === S.n ? CREATURE[cx.sel] : null; const old = reg.mons.filter(id => !CREATURE[id]);
  return `<p class="small muted">발견 ${CREATURES.filter(c => (s.codex[c.id] || {}).seen).length}/50 · 처치 ${killedSpecies(s)}/50 · 희귀 개체 ${rareTotal(s)}</p>
  <div class="cx-stages">${STAGES10.map(x => { const n = stageProgress(s, x.n).species; return `<button data-act="cx:stage:${x.n}" class="${x.n === S.n ? 'on' : ''}">${x.n}<small>${n}/5</small></button>`; }).join('')}</div>
  <h3 class="mh">STAGE ${S.n} · ${S.name} <span class="small muted">${esc(S.ko)}</span></h3><div class="small muted">${open ? `이 지역 고유종 처치 ${P.total} · ${esc(altarLock(s, S.n) || (s.bosses.includes(S.boss) ? '제단의 보스를 쓰러뜨렸다' : '제단이 깨어 있다'))}` : '아직 발견하지 못한 지역'}</div>
  <div class="grid cx-grid">${L.map((c, i) => { const e = s.codex[c.id] || {}, seen = !!e.seen, k = s.kills[c.id] || 0, G = GRADES[c.grade]; return `<button class="card cx-card ${sel === c ? 'eq' : ''}" style="--gc:${seen ? G.color : '#3a3f4e'}" data-act="cx:sel:${c.id}">${pic(c.id, !seen)}<span class="cx-g">${seen ? G.ko : '???'}</span><span class="nm">${seen ? esc(c.ko) : '미발견'}</span><span class="small muted">${seen ? `처치 ${k}${e.rare ? ` · ★${e.rare}` : ''}` : P.total >= UNLOCK_AT[i] ? '이 지역에 나타난다' : `지역 처치 ${UNLOCK_AT[i]}회 후 출현`}</span></button>`; }).join('')}</div>
  ${sel ? detail(s, sel) : '<p class="small muted">몬스터를 선택하면 생태 기록이 열린다.</p>'}
  ${old.length ? `<h4 class="mh2">함께 사는 토착종</h4><div class="small">${old.map(id => `<span class="mat">${(s.codex[id] || {}).seen ? esc(MONSTERS[id].name) : '???'} × ${s.kills[id] || 0}</span>`).join('')}</div>` : ''}`;
}
function detail(s, c) {
  const e = s.codex[c.id] || {}, G = GRADES[c.grade], k = s.kills[c.id] || 0, reg = REGIONS.find(r => r.id === c.region); if (!e.seen) return `<div class="card cx-detail">${pic(c.id, true, 'big')}<div><div class="nm">미발견</div><div class="ds">${esc(reg.ko)}에 산다는 소문만 있다.</div></div></div>`;
  const row = (a, b) => `<div class="cx-row"><span>${a}</span><b>${b}</b></div>`; const hid = '<span class="muted">처치하면 기록된다</span>';
  return `<div class="card cx-detail" style="--gc:${G.color}">${pic(c.id, false, 'big')}<div><div class="small" style="color:${G.color}">${c.grade} · ${G.ko}</div><div class="nm">${esc(c.ko)} <span class="small muted">${c.en}</span></div>
  ${row('서식 지역', esc(reg.ko))}${row('외형', esc(c.look))}${row('생태', k ? esc(c.eco) : hid)}${row('성격', esc(PERSONALITY[c.ai]))}${row('능력', k ? `${esc(c.ability)} <span class="muted">(${c.moves.map(m => esc(m[1])).join(' · ')})</span>` : hid)}${row('약점', k ? `${esc(c.weak)} — ${esc(c.tip)}` : esc(c.weak))}${row('등장', G.entry || '풀숲에서 걸어 나온다')}
  ${row('보상', k ? c.drops.map(([m, p]) => `${esc(MATERIALS[m].name)}${p >= 1 ? '' : ` ${Math.round(p * 100)}%`}`).join(', ') + ` · XP ${MONSTERS[c.id].xp}` : hid)}${row('처치 / 조우', `${k} / ${e.seen}`)}${row('희귀 개체', e.rareSeen ? `목격 ${e.rareSeen} · 처치 ${e.rare}` : '목격 기록 없음')}${k ? noteHtml(s, c.id) : ''}</div></div>`;
}
// what the player wrote in the back pages of the storybook, and what others scribbled beside it
function noteHtml(s, id) {
  const n = NOTES[id]; if (!n) return ''; const st = s.story || {}, f = st.f || {}; let m = n[1] || ''; if (m.includes('하슬') && !f.met) m = ''; if (m.includes('미루') && !f.miru_met) m = ''; if (id === Object.keys(NOTES).pop() && st.end) m = '하슬: 여백이 이렇게 많이 남았네. 천천히 채우자.';
  return `<div class="note"><small>이야기책 뒤쪽, 빈 장에 적은 기록</small><p>${esc(n[0])}</p>${m ? `<p class="margin">${esc(m).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
}
const bossNote = (s, id) => { let t = BOSS_NOTES[id] || ''; if (t.includes('나중에 고쳐 쓴 글:')) { const [a, b] = t.replace(/\*/g, '').split('나중에 고쳐 쓴 글:'); t = s.story && s.story.f && s.story.f.c6_lamp ? b.trim() : a.replace('처음 쓴 글:', '').replace(/\/\s*$/, '').trim(); } return t ? `<div class="note"><small>이야기책 뒤쪽</small><p>${esc(t)}</p></div>` : ''; };
function pageBoss(s) {
  return `<p class="small muted">각성 보스 ${awakenedDown(s)}/10. 쓰러뜨린 보스에게는 언제든 다시 도전할 수 있다.</p><div class="cx-bosses">${AWAKENED.map(b => {
    const S = STAGES10[b.stage - 1], met = (s.bossSeen || []).includes(b.id), won = s.bosses.includes(b.id), lock = altarLock(s, b.stage); const known = met || won;
    return `<div class="card cx-boss ${won ? 'eq' : ''}" style="--gc:${known ? b.accent : '#3a3f4e'}">${pic(b.id, !known, 'big')}<div><div class="small" style="color:${known ? b.accent : '#888'}">STAGE ${b.stage} · ${esc(S.ko)}</div><div class="nm">${known ? `${b.name}` : '???'}</div><div class="small">${known ? `${esc(b.ko)} — ${esc(b.title)}` : '이름 없는 제단'}</div>
    <div class="ds">${won ? esc(b.story) : known ? esc(b.body) : esc(lock || '제단이 깨어 있다. 그곳으로 가라.')}</div>${known ? `<div class="small"><b>약점</b> ${esc(b.weak)}<br><b>공략</b> ${esc(b.tip)}</div>` : ''}
    <div class="small muted">${won ? `처치 ${s.kills[b.id] || 1}회 · 최단 ${s.bossTimes[b.id] ? s.bossTimes[b.id].toFixed(1) + '초' : '—'} · 트로피 획득` : known ? '아직 쓰러뜨리지 못했다' : ''}</div>${won ? bossNote(s, b.id) : ''}${won ? `<div class="row"><button class="btn" data-act="mode:boss:${b.id}">다시 도전</button></div>` : ''}</div></div>`; }).join('')}</div>`;
}
function pageCollect(s) {
  const cl = s.claims || []; const rw = (id, ok, name, what) => `<div class="card ${cl.includes(id) ? 'eq' : ok ? '' : 'locked'}"><div class="nm">${name}</div><div class="ds">${what}</div><button class="btn" data-act="cx:claim:${id}" ${ok && !cl.includes(id) ? '' : 'disabled'}>${cl.includes(id) ? '수령 완료' : '보상 받기'}</button></div>`;
  return `<h4 class="mh2">보스 트로피 (${awakenedDown(s)}/10)</h4><div class="cx-tro">${AWAKENED.map(b => { const w = s.bosses.includes(b.id); return `<div style="--gc:${w ? b.accent : '#333846'}" title="${w ? esc(b.ko) : '미획득'}">${pic(b.id, !w)}<small>${w ? esc(b.ko) : '???'}</small></div>`; }).join('')}</div>
  <h4 class="mh2">희귀 수집품</h4><div class="small">${STAGES10.map(S => { const n = s.materials[S.relic] || 0, [nm, col] = RELICS[S.relic]; return `<span class="mat"><i style="color:${col}">✦</i>${s.codexSeen.includes(S.relic) ? esc(nm) : '???'} × ${n}</span>${s.codexSeen.includes(S.relic) && MAT_TEXT[S.relic] ? `<span class="lore-in">${esc(MAT_TEXT[S.relic])}</span><br>` : ''}`; }).join('')}<div class="muted">희귀 개체는 반드시, 정예 이상은 40% 확률로 남긴다. 칼 외형 제작에 쓰인다.</div></div>
  <h4 class="mh2">칼 외형 <span class="small muted">모양만 바뀌고 능력치는 그대로다</span></h4><div class="grid">${SKINS.map(k => { const own = s.skins.includes(k.id), on = s.equipped.skin === k.id; if (!k.stage) return `<div class="card ${on ? 'eq' : ''}"><canvas data-skin="${k.id}"></canvas><div class="nm">${k.name}</div><button class="btn" data-act="cx:wear:${k.id}" ${on ? 'disabled' : ''}>${on ? '사용 중' : '사용'}</button></div>`;
    const S = STAGES10[k.stage - 1], w = s.bosses.includes(S.boss), c = skinCost(k.stage), have = s.materials[S.relic] || 0; return `<div class="card ${on ? 'eq' : own ? '' : 'locked'}"><canvas data-skin="${k.id}"></canvas><div class="nm">${esc(k.name)}</div>${own && SKIN_TEXT[k.id] ? `<div class="lore">${esc(SKIN_TEXT[k.id])}</div>` : ''}<div class="ds">${own ? '제작 완료' : w ? `${RELICS[S.relic][0]} ${have}/${c.relic} · ${c.coins} 코인` : `「${esc(AWAKE[S.boss].ko)}」 처치 시 제작 가능`}</div>${own ? `<button class="btn" data-act="cx:wear:${k.id}" ${on ? 'disabled' : ''}>${on ? '사용 중' : '사용'}</button>` : `<button class="btn" data-act="cx:make:${k.id}" ${w && have >= c.relic && s.coins >= c.coins ? '' : 'disabled'}>제작</button>`}</div>`; }).join('')}</div>
  <h4 class="mh2">도감 완성 보상</h4><div class="grid">${milestones(s).map(m => rw(m.id, m.ok, `${m.n}종 처치`, `${killedSpecies(s)}/${m.n} · ${m.coins} 코인 · 파괴 방지석 ×${m.prot}`)).join('')}${STAGES10.map(S => { const r = stageReward(S.n), n = stageProgress(s, S.n).species; return rw(r.id, n === 5, esc(S.ko), `${n}/5종 · ${r.coins} 코인 · 강화석 ×${r.stones} · ${RELICS[S.relic][0]} ×1`); }).join('')}</div>`;
}
export function wireCodex(root, G) {
  root.querySelectorAll('canvas[data-mon]').forEach(cv => { try { portrait(cv, cv.dataset.mon, !!cv.dataset.sil); } catch (e) { console.error('[codex] portrait', cv.dataset.mon, e); } });
  root.querySelectorAll('canvas[data-skin]').forEach(cv => { const k = KNIVES.find(x => x.id === G.save.equipped.knife) || KNIVES[0]; const img = makeKnife(skinKnife(k, cv.dataset.skin), 4); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); });
}
// menu actions. Every reward checks its own receipt, so a double click or a reload can never pay twice.
export function codexAction(G, a, b) {
  const s = G.save, ui = G.ui, cx = ui.cx; const no = () => { audio.play('deny'); };
  if (a === 'view') { cx.view = b; audio.play('ui'); ui.render(); $('menu-body').scrollTop = 0; return; } if (a === 'stage') { cx.stage = Math.max(1, Math.min(10, +b || 1)); cx.sel = null; audio.play('ui'); return ui.render(); }
  if (a === 'sel') { cx.sel = cx.sel === b ? null : b; audio.play('ui'); const c = CREATURE[b]; if (cx.sel && c && (s.codex[b] || {}).seen) audio.voice(c.voice, 'spawn'); ui.render(); if (cx.sel) { const d = document.querySelector('.cx-detail'); if (d) d.scrollIntoView({ block: 'nearest' }); } return; }
  if (a === 'wear') { if (!s.skins.includes(b)) return no(); s.equipped.skin = b; audio.play('equip'); G.autosave('equip'); return ui.render(); }
  if (a === 'make') { const k = SKINS.find(x => x.id === b); if (!k || !k.stage || s.skins.includes(b)) return no(); const S = STAGES10[k.stage - 1], c = skinCost(k.stage); if (!s.bosses.includes(S.boss) || (s.materials[S.relic] || 0) < c.relic || s.coins < c.coins) return no(); s.materials[S.relic] -= c.relic; s.coins -= c.coins; s.skins.push(b); s.equipped.skin = b; audio.play('magic'); ui.toast(`칼 외형 제작: ${k.name}`); G.secLog('skin', { id: b }); G.persist('skin'); return ui.render(); }
  if (a === 'claim') {
    s.claims = s.claims || []; if (s.claims.includes(b)) return no(); const m = milestones(s).find(x => x.id === b); if (m) { if (!m.ok) return no(); s.claims.push(b); G.addCoins(m.coins); G.addMat('prot_stone', m.prot); }
    else { const S = STAGES10.find(x => 'st' + x.n === b); if (!S || stageProgress(s, S.n).species < 5) return no(); const r = stageReward(S.n); s.claims.push(b); G.addCoins(r.coins); G.addMat('forge_stone', r.stones); G.addMat(S.relic, 1); }
    audio.play('chest'); ui.toast('보상을 받았다'); G.secLog('codex_claim', { id: b }); G.persist('claim'); return ui.render();
  }
}
// one line of creature information for the world map and the region banner
export function stageInfo(s, region) {
  const S = stageOfRegion(region); if (!S) return ''; const L = stageCreatures(S.n), P = stageProgress(s, S.n); const won = s.bosses.includes(S.boss);
  return `<div class="cx-mini">${L.map(c => { const seen = (s.codex[c.id] || {}).seen; return `<span style="--gc:${seen ? GRADES[c.grade].color : '#3a3f4e'}" title="${seen ? esc(c.ko) : '미발견'}">${pic(c.id, !seen)}</span>`; }).join('')}</div><div class="small muted">고유종 ${P.species}/5 · 제단 ${won ? '정복' : altarLock(s, S.n) ? `${Math.min(P.total, BOSS_NEED.kills)}/${BOSS_NEED.kills}` : '<span style="color:var(--gold)">각성!</span>'}</div>`;
}

// ---------- the end of everything: only after THE ETERNAL SOVEREIGN ----------
export async function finale(G) {
  const s = G.save; const box = $('ending-box'), el = $('ending'); s.finale = { t: Date.now(), level: s.level, playTime: s.playTime }; G.persist('ending'); audio.setMusic('finale'); G.dialogOpen = true; el.classList.remove('hidden'); el.classList.add('finale');
  const page = (html, btn) => new Promise(r => { box.innerHTML = `${html}<div class="res-btns"><button class="tbtn" id="end-ok">${btn}</button></div>`; $('end-ok').onclick = () => { audio.play('confirm'); r(); }; wireCodex(box, G); });
  await page(`<p class="fin-line">투기장의 시계가 멈췄다.</p><p class="fin-line d1">관중석의 별들이 하나씩 일어나 박수를 친다.</p><p class="fin-line d2">첫 우승자가 검을 내려놓고, 자리를 비켜 준다.</p>`, '왕좌를 바라본다');
  await page(`<h2 class="fin-h">열 개의 제단</h2><div class="fin-row">${AWAKENED.map((b, i) => `<div style="animation-delay:${i * .28}s;--gc:${b.accent}">${pic(b.id, false)}<small>${esc(b.ko)}</small></div>`).join('')}</div>`, '이름을 남긴다');
  const h = Math.floor(s.playTime / 3600), m = Math.floor(s.playTime / 60) % 60;
  await page(`<h2><span class="fl-silver">THE ETERNAL</span> <span class="fl-gold">CHALLENGER</span></h2><p>${esc(s.name)}은(는) 왕좌에 앉지 않았다.<br>칼 한 자루를 그 위에 꽂아 두고, 다시 길을 나섰다.<br>다음 도전자가 오래 기다리지 않도록.</p><div class="stat"><div><span>플레이 시간</span><b>${h}시간 ${m}분</b></div><div><span>레벨</span><b>${s.level}</b></div><div><span>투척 / PERFECT</span><b>${s.stats.throws} / ${s.stats.perfects}</b></div><div><span>도감</span><b>${killedSpecies(s)}/50</b></div><div><span>각성 보스</span><b>${awakenedDown(s)}/10</b></div><div><span>희귀 개체</span><b>${rareTotal(s)}</b></div></div><p class="small muted">칭호 「영원을 끝낸 자」 · 칼 외형 「시작과 끝」 제작 가능</p>`, '계속 여행한다');
  el.classList.add('hidden'); el.classList.remove('finale'); G.dialogOpen = false;
}
export { AWAKENED_IDS };
