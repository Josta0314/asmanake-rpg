// DOM UI: HUD, dialog, menus, results, aim panel.
import { KNIVES, OUTFITS, HATS, CAPES, MATERIALS, QUESTS, REGIONS, MODES, TITLES, ACHIEVEMENTS, BALANCE, NPCS, challengeLevel, TIER_NAMES, xpForLevel, regionById, regionTier, gateOpen, BOSSES, ACCESSORIES, ABILITIES, FORGE_SHOP, STAGES, ENH_ATK, statsOf } from './data.js';
import { forgePreview, attackOf } from './forge.js';
import { KNIFE_FX } from './blades.js';
import { status as saveStatus, backupInfo } from './save.js';
import { makeKnife, makeCharSheet, makeAccessory, makeMatIcon, makeGearIcon, FW, FH } from './sprites.js';
import { GEAR_BONUS, bonusText } from './data.js';
import { audio } from './audio.js';
import { GRADES, stageOfRegion, stageProgress, awakenedDown } from './bestiary.js';
import { codexPage, wireCodex, stageInfo } from './codex.js';
import { input } from './input.js';
import { ACTIONS, keyName } from './keys.js';
import { KNIFE_LORE, MAT_TEXT, REGION_TEXT } from './storydata.js';
import { faceCanvas } from './story.js';

const $ = id => document.getElementById(id);
const RAR_COL = { COMMON: '#b8b8b8', RARE: '#5aa0ff', EPIC: '#b070ff', LEGENDARY: '#f0b040', MYTHIC: '#ff5a5a' };
const rarityOf = it => it.rarity || (it.how && it.how.craft ? (Object.keys(it.how.craft).some(m => MATERIALS[m] && MATERIALS[m].boss) ? 'LEGENDARY' : 'EPIC') : (it.how && it.how.shop >= 500 ? 'EPIC' : it.how && it.how.shop >= 200 ? 'RARE' : 'COMMON'));
/* item display stand: rarity-tinted glow, floor shadow and a slow bob, the item alone (never worn) */
const itemStage = (kind, it) => `<div class="istage" style="--rc:${RAR_COL[rarityOf(it)]}">${kind === 'knife' ? `<canvas data-knife="${it.id}"></canvas>` : kind === 'acc' ? `<canvas class="acc-ic" data-acc="${it.id}"></canvas>` : `<canvas class="gear-ic" data-gear="${kind}:${it.id}"></canvas>`}<i class="spark"></i></div>`;
const gearHtml = (kind, it) => { const t = bonusText(GEAR_BONUS[kind + ':' + it.id]); return t ? `<div class="abil gear"><b>장비 효과</b> — ${t}<br><span class="muted">장착 중에만 적용 · 효과는 다른 장비와 합산</span></div>` : '<div class="ds muted">특별한 효과 없음</div>'; };
// The eight public stats, straight from the numbers the simulation uses. With cmp, each one shows the difference to the equipped knife.
const STAT_ROWS = [['atk', '공격력', 35, ''], ['mass', '무게', .4, 'kg'], ['speed', '투척 속도', 1.2, '×'], ['spin', '회전 속도', 3.6, 'rps'], ['stab', '비행 안정성', 100, ''], ['prec', '정밀도', 100, ''], ['hand', '조작성', 135, '%']];
const knifeStat = (s, k, cmp = true) => {
  const val = id => ({ ...statsOf(id), atk: attackOf(s.knives.includes(id) ? s : { ...s, enh: {} }, id) }); const A = val(k.id), E = val(s.equipped.knife); const same = !cmp || k.id === s.equipped.knife; const B = BALANCE[k.bal];
  const f = (key, v) => (key === 'speed' || key === 'mass' ? v.toFixed(2) : key === 'spin' ? v.toFixed(1) : String(v));
  return `<div class="kstat"><span><b>${B.label}</b> <span class="muted">${B.desc}</span></span>${STAT_ROWS.map(([key, label, max, unit]) => { const d = A[key] - E[key]; const neutral = key === 'mass' || key === 'spin';
    return `<span class="ks"><em>${label}</em><i><u style="width:${Math.min(100, A[key] / max * 100)}%"></u></i><b>${unit === '×' ? '×' : ''}${f(key, A[key])}${unit === '×' ? '' : unit}</b><small class="${same || Math.abs(d) < 1e-6 ? '' : neutral ? 'neu' : d > 0 ? 'up' : 'dn'}">${same ? '' : Math.abs(d) < 1e-6 ? '=' : (d > 0 ? '▲' : '▼') + f(key, Math.abs(d))}</small></span>`; }).join('')}${A.grav ? `<span class="muted">고유 물리: 칼에 걸리는 중력 ${Math.round(A.grav * 100)}%</span>` : ''}${k.ability ? '' : '<span class="muted">특수 능력 없음</span>'}</div>`; };
const abilHtml = id => { const a = ABILITIES[id]; if (!a) return ''; return `<div class="abil"><b>${a.name}</b> — ${a.effect}<br>발동: ${a.trigger} · 지속 ${a.duration} · 재사용 ${a.cooldown} · 범위 ${a.scope} · 확률 ${a.chance}<br><span class="muted">제한: ${a.limit}</span></div>`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TABS = [['status', '상태'], ['book', '이야기책'], ['codex', '몬스터 도감'], ['knives', '칼 도감'], ['shop', '상점'], ['craft', '제작'], ['forge', '대장간'], ['inv', '인벤토리'], ['quests', '퀘스트'], ['world', '월드맵'], ['modes', '게임 모드'], ['records', '기록'], ['settings', '설정']];

export class UI {
  constructor(G) { this.G = G; this.tab = 'status'; this.fo = { knife: null, lucky: false, safe: false, prot: false, guard: false }; this.bind(); }
  bind() {
    $('menu-close').onclick = () => this.closeMenu();
    $('btn-menu').onclick = () => this.openMenu();
    $('dialog').addEventListener('click', e => { if (e.target.tagName !== 'BUTTON' && this.dlgNext) this.dlgNext(); });
    const ang = $('s-ang'), pow = $('s-pow');
    ang.oninput = () => { const S = this.G.scene; if (S && S.setAngle) S.setAngle(+ang.value); };
    pow.oninput = () => { const S = this.G.scene; if (S && S.setPower) S.setPower(+pow.value / 100); };
    $('bb-throw').onclick = () => { const S = this.G.scene; if (S && S.throwKnife) S.throwKnife(); };
    $('bb-dodge').onclick = () => { const S = this.G.scene; if (S && S.dodge) S.dodge(); };
    $('bb-flee').onclick = () => this.G.flee();
    for (const [id, d] of [['bb-back', -1], ['bb-fwd', 1]]) { const b = $(id); const off = () => { if (input.touchMove === d) input.touchMove = 0; }; // hold to walk; hold + 회피 = dodge that way
      b.addEventListener('pointerdown', e => { e.preventDefault(); input.touchMove = d; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off); b.addEventListener('contextmenu', e => e.preventDefault()); }
  }
  battleButtons(on) { for (const id of ['bb-back', 'bb-fwd']) $(id).classList.toggle('hidden', !on); input.touchMove = 0; }
  keyHints() { const K = this.G.keys(), n = a => keyName(K[a]); $('k-throw').textContent = n('throw'); $('k-dodge').textContent = n('dodge');
    $('b-help').textContent = `드래그: 뒤로 당겨 조준 · ${n('angUp')}/${n('angDown')} 각도 · ${n('powDown')}/${n('powUp')} 세기 · ${n('left')}/${n('right')} 이동 · ${n('throw')} 투척 · ${n('dodge')} 회피 (이동 방향으로)`; }
  // ---------- HUD ----------
  hud() {
    const s = this.G.save; const mx = this.G.maxHp(); const need = xpForLevel(s.level);
    $('hs-name').textContent = s.name; $('hs-lv').textContent = s.level; $('hs-hp').style.width = (s.hp / mx * 100) + '%'; $('hs-hp-t').textContent = `${s.hp}/${mx}`;
    $('hs-xp').style.width = Math.min(100, s.xp / need * 100) + '%'; $('hs-xp-t').textContent = `${s.xp}/${need}`; $('hs-coins').textContent = s.coins; $('hs-title').textContent = TITLES[s.equipped.title] || '';
    $('bp-name').textContent = s.name; $('bp-lv').textContent = s.level;
    const E = this.G.explore; if (E) { const reg = E.reg; $('hr-name').textContent = reg.name; $('hr-sub').textContent = `${reg.ko} · 탐험도 ${this.G.regionProgress(reg.id)}%${stageOfRegion(reg.id) ? ` · 고유종 ${stageProgress(s, stageOfRegion(reg.id).n).species}/5` : ''}`; }
    const tale = this.G.slot && s.story ? this.G.story.objective() : ''; const q = this.G.trackedQuest(); $('hud-quest').innerHTML = (tale ? `<div class="qh tale">이야기</div><div class="qd" style="margin-bottom:6px">${esc(tale)}</div>` : '') + (q ? `<div class="qh">${q.main ? 'MAIN QUEST' : 'SUB QUEST'}</div><div class="qt">${esc(q.title)}</div><div class="qd">${esc(this.G.questProgressText(q))}</div>` : '');
  }
  prompt(text) { const p = $('prompt'); if (text) { $('prompt-t').textContent = text; p.classList.remove('hidden'); } else p.classList.add('hidden'); }
  // new species or rare individual: a short card beside the lane, never over the aim
  encounter(def, first, rare) {
    const el = $('encounter'); if (!first && !rare) return; const G = def.grade ? GRADES[def.grade] : null; const c = rare ? '#ffe98a' : G ? G.color : '#e8dcc0';
    el.style.setProperty('--gc', c); el.innerHTML = `<small>${rare ? 'RARE ENCOUNTER' : 'MONSTER DISCOVERED'}</small><b>${esc(def.name)}</b><span>${rare ? '희귀 개체 · 체력과 공격 상승, 희귀 수집품 확정' : `${G ? G.ko + ' 등급 · ' : ''}약점: ${esc(def.weak && def.grade ? def.weak : '빛나는 부위')}`}</span>`;
    el.className = ''; void el.offsetWidth; el.className = 'in'; audio.play('discover'); clearTimeout(this._enc); this._enc = setTimeout(() => el.className = 'hidden', 3800);
  }
  toast(text) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; $('toasts').appendChild(el); setTimeout(() => el.remove(), 3300); }
  banner(t, s = '') { const b = $('banner'); b.classList.add('hidden'); $('banner-t').textContent = t; $('banner-s').textContent = s; void b.offsetWidth; b.classList.remove('hidden'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.add('hidden'), 3100); }
  aimReadout(S) {
    $('a-ang').textContent = S.angle.toFixed(1) + '°'; $('a-pow').textContent = Math.round(S.power * 100) + '%';
    if (document.activeElement !== $('s-ang')) $('s-ang').value = S.angle; if (document.activeElement !== $('s-pow')) $('s-pow').value = S.power * 100;
    $('a-est').textContent = S.showPreview && S.estDist != null ? S.estDist.toFixed(1) + 'm' : '—';
    const tgt = S.target ? S.target.x - S.player.x : S.mon ? S.mon.x - S.player.x : 0; $('a-dist').textContent = tgt.toFixed(1) + 'm';
    const w = S.wind; $('a-wind').textContent = w === 0 ? '무풍' : `${w > 0 ? '→' : '←'} ${Math.abs(w).toFixed(1)}m/s`;
    $('a-knife').textContent = S.knifeDef.name + ' · ' + BALANCE[S.knifeDef.bal].label;
    $('bb-throw').disabled = !S.canThrow();
  }
  // ---------- dialog ----------
  dialog(name, lines, choices, o = {}) {
    return new Promise(res => {
      const box = $('dialog'); box.classList.remove('hidden'); $('dlg-name').textContent = name; $('dlg-name').style.display = name ? '' : 'none'; box.classList.toggle('nar', !!o.nar); box.classList.toggle('me', !!o.me); { const f = $('dlg-face'), cv = o.face ? faceCanvas(this.G, o.face) : null; f.innerHTML = ''; if (cv) f.appendChild(cv); box.classList.toggle('face', !!cv); } let i = 0; const ch = $('dlg-choices'); ch.innerHTML = '';
      this.G.dialogOpen = true;
      const show = () => {
        { const T = $('dlg-text'); T.textContent = lines[i]; T.classList.remove('in'); void T.offsetWidth; T.classList.add('in'); } audio.play('ui');
        if (i === lines.length - 1 && choices && choices.length) { ch.innerHTML = ''; choices.forEach((c, k) => { const b = document.createElement('button'); b.textContent = c; b.onclick = () => { audio.play('confirm'); close(k); }; ch.appendChild(b); }); this.dlgNext = null; }
        else this.dlgNext = () => { if (i < lines.length - 1) { i++; show(); } else close(-1); };
      };
      const close = k => { box.classList.add('hidden'); ch.innerHTML = ''; this.dlgNext = null; this.dlgAbort = null; this.G.dialogOpen = false; res(k); };
      this.dlgAbort = () => { if (choices && choices.length) { i = lines.length - 1; show(); } else close(-1); };
      show();
    });
  }
  // btn: one label or a list. Resolves once, with the index of the button that was pressed.
  result(title, rows, btn = '계속') {
    const L = Array.isArray(btn) ? btn : [btn];
    return new Promise(res => {
      $('result-box').innerHTML = `<h2>${esc(title)}</h2>${rows.map(r => `<div class="rl"><span>${esc(r[0])}</span><b>${r[1]}</b></div>`).join('')}<div class="res-btns">${L.map((b, i) => `<button class="tbtn" data-res="${i}" ${i ? '' : 'id="res-ok"'}>${esc(b)}</button>`).join('')}</div>`;
      $('result').classList.remove('hidden'); this.G.dialogOpen = true;
      let answered = false; const t0 = performance.now(); // the first click wins; clicks from the moment the box popped up are ignored
      $('result-box').querySelectorAll('[data-res]').forEach(b => b.onclick = () => { if (answered || performance.now() - t0 < 300) return; answered = true; audio.play('confirm'); $('result').classList.add('hidden'); this.G.dialogOpen = false; res(+b.dataset.res); }); $('res-ok').focus();
    });
  }
  // ---------- menu ----------
  openMenu(tab, ctx = {}) {
    const title = this.G.mode === 'title'; if (title) tab = 'settings'; // title screen: the existing settings page only
    if ((this.G.mode !== 'explore' && !title) || this.G.dialogOpen) return; this.ctx = ctx; input.capture = null; this.keyWait = null; this.keyMsg = ''; if (tab) this.tab = tab; this.G.menuOpen = true; audio.play('ui');
    $('menu').classList.remove('hidden'); $('menu-tabs').innerHTML = (title ? TABS.filter(t => t[0] === 'settings') : TABS).map(([id, n]) => `<button data-t="${id}" class="${id === this.tab ? 'on' : ''}">${n}</button>`).join('');
    $('menu-tabs').querySelectorAll('button').forEach(b => b.onclick = () => { this.tab = b.dataset.t; audio.play('ui'); this.openMenu(this.tab, this.ctx); });
    this.render();
  }
  closeMenu() { input.capture = null; this.keyWait = null; this.G.forge.close(); $('menu').classList.add('hidden'); this.G.menuOpen = false; this.ctx = {}; audio.play('ui'); if (this.G.mode === 'title') { this.G.showTitle(true); return; } this.hud(); }
  render() { const f = this['tab_' + this.tab], el = $('menu-body'), top = this._drawn === this.tab ? el.scrollTop : 0; el.innerHTML = f.call(this); this.wire(); el.scrollTop = top; this._drawn = this.tab; } // redrawing the same page keeps the reader's place
  wire() {
    const B = $('menu-body'); const G = this.G;
    B.querySelectorAll('[data-act]').forEach(el => el.onclick = () => { const [a, b, c] = el.dataset.act.split(':'); G.menuAction(a, b, c); });
    B.querySelectorAll('canvas[data-knife]').forEach(cv => { const k = KNIVES.find(x => x.id === cv.dataset.knife); const img = makeKnife(k, 4); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); });
    B.querySelectorAll('canvas[data-acc]').forEach(cv => { const img = makeAccessory(cv.dataset.acc, 3); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); });
    B.querySelectorAll('canvas[data-gear]').forEach(cv => { const [kind, id] = cv.dataset.gear.split(':'); const it = ({ outfit: OUTFITS, hat: HATS, cape: CAPES })[kind].find(x => x.id === id); const img = makeGearIcon(kind, it, 3); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); });
    B.querySelectorAll('canvas[data-mat]').forEach(cv => { const m = MATERIALS[cv.dataset.mat]; const img = makeMatIcon(cv.dataset.mat, m && m.color, +(cv.dataset.sc || 2)); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0); });
    B.querySelectorAll('canvas[data-hero]').forEach(cv => { const sh = makeCharSheet(G.playerLook()); cv.width = FW * 4; cv.height = FH * 4; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sh, 0, 0, FW, FH, 0, 0, FW * 4, FH * 4); });
    B.querySelectorAll('select[data-eq]').forEach(s => s.onchange = () => G.menuAction('equip', s.dataset.eq, s.value));
    B.querySelectorAll('input[data-set]').forEach(i => i.oninput = i.onchange = () => G.menuAction('set', i.dataset.set, i.type === 'checkbox' ? i.checked : i.value));
    B.querySelectorAll('select[data-set]').forEach(i => i.onchange = () => G.menuAction('set', i.dataset.set, i.value));
    B.querySelectorAll('[data-fo]').forEach(i => i.onchange = () => { const k = i.dataset.fo; this.fo[k] = i.type === 'checkbox' ? i.checked : i.value; audio.play('ui'); this.render(); });
    wireCodex(B, G);
    if (this.equipFx) { const el = B.querySelector(`canvas[data-knife="${this.equipFx}"]`); if (el) el.classList.add('knife-eq'); this.equipFx = null; }
  }
  howText(how) {
    if (!how) return ''; if (how.start) return '기본 지급'; const p = [];
    if (how.shop) p.push(`상점 ${how.shop} 코인`); if (how.level) p.push(`Lv ${how.level} 이상`);
    if (how.craft) p.push('제작: ' + Object.entries(how.craft).map(([m, n]) => `${MATERIALS[m].name}×${n}`).join(', ') + (how.coins ? ` + ${how.coins}코인` : ''));
    return p.join(' · ');
  }
  tab_status() {
    const s = this.G.save; const opt = (list, owned, cur) => list.filter(i => owned.includes(i.id)).map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}</option>`).join('');
    const knOpt = KNIVES.filter(k => s.knives.includes(k.id)).map(k => `<option value="${k.id}" ${k.id === s.equipped.knife ? 'selected' : ''}>${esc(k.name)}</option>`).join('');
    const tOpt = s.owned.titles.map(t => `<option value="${t}" ${t === s.equipped.title ? 'selected' : ''}>${esc(TITLES[t])}</option>`).join('');
    const need = xpForLevel(s.level);
    return `<div style="display:grid;grid-template-columns:minmax(0,140px) minmax(0,1fr);gap:18px;align-items:start">
      <div class="card" style="text-align:center"><canvas data-hero></canvas><div class="nm">${esc(s.name)}</div><div class="ds">${esc(TITLES[s.equipped.title])}</div></div>
      <div><h3 class="mh">LEVEL ${s.level}</h3>
      <div class="stat"><div><span>공격력</span><b>${this.G.knifeAttack()}</b></div><div><span>경험치</span><b>${s.xp} / ${need}</b></div><div><span>체력</span><b>${s.hp} / ${this.G.maxHp()}</b></div><div><span>코인</span><b>${s.coins}</b></div><div><span>플레이 시간</span><b>${fmtTime(s.playTime)}</b></div><div><span>현재 지역</span><b>${esc(regionById(s.region).ko)}</b></div><div><span>처치한 보스</span><b>${s.bosses.length} / 9</b></div></div>
      <p class="small muted">공격력 = 칼의 공격력(강화 포함) × 레벨 보너스(레벨당 +2.5%). 투척 물리는 레벨과 무관하며 칼의 능력치로만 달라집니다.</p>
      <h4 class="mh2">장비</h4>
      <div class="set-row"><span>투척 칼</span><select data-eq="knife">${knOpt}</select></div>
      <div class="set-row"><span>의상</span><select data-eq="outfit">${opt(OUTFITS, s.owned.outfits, s.equipped.outfit)}</select></div>
      <div class="set-row"><span>모자</span><select data-eq="hat">${opt(HATS, s.owned.hats, s.equipped.hat)}</select></div>
      <div class="set-row"><span>망토</span><select data-eq="cape">${opt(CAPES, s.owned.capes, s.equipped.cape)}</select></div>
      <div class="set-row"><span>액세서리</span><select data-eq="acc">${opt(ACCESSORIES, s.owned.accs, s.equipped.acc)}</select></div>
      <div class="set-row"><span>칭호</span><select data-eq="title">${tOpt}</select></div>
      ${(() => { const k = KNIVES.find(x => x.id === s.equipped.knife); const a = ACCESSORIES.find(x => x.id === s.equipped.acc); const gb = bonusText(this.G.gearBonus()); return `<div class="small" style="margin-top:6px">공격력 <b>${attackOf(s, k.id)}</b> (${k.name} +${s.enh[k.id] || 0})</div>${gb ? `<div class="abil gear"><b>의상·모자·망토 효과</b> — ${gb}</div>` : ''}${knifeStat(s, k, false)}${k.ability ? abilHtml(k.ability) : ''}${a && a.ability ? abilHtml(a.ability) : ''}`; })()}
      <p class="small muted">칼마다 공격력·무게·속도·회전·안정성·정밀도·조작성이 다릅니다. 정밀도가 높은 칼은 좋은 판정을 받는 진입 각도 범위가 넓습니다.</p></div></div>`;
  }
  tab_book() { return this.G.story.page(); }
  tab_knives() {
    const s = this.G.save;
    return `<h3 class="mh">칼 도감 <span class="muted small">${s.knives.length} / ${KNIVES.length}</span></h3>
    <p class="small muted">칼마다 능력치가 다르고, 표시된 숫자가 그대로 전투와 궤적에 쓰입니다. ▲▼는 지금 장착한 칼과의 차이입니다. 강화는 각 칼의 공격력을 최대 2배까지 올립니다.</p>
    <div class="grid">${KNIVES.map(k => { const own = s.knives.includes(k.id), eq = s.equipped.knife === k.id; 
      return `<div class="card ${eq ? 'eq' : ''} ${own ? '' : 'locked'}"><canvas data-knife="${k.id}"></canvas><div class="nm">${esc(k.name)}</div><div class="small r-${k.rarity}">${k.rarity}</div>
      <div class="ds">${esc(k.desc)}</div>${own && (s.knifeUse[k.id] || 0) >= 50 && KNIFE_LORE[k.id] ? `<div class="lore">${esc(KNIFE_LORE[k.id])}</div>` : own ? `<div class="small muted">내력 · ${s.knifeUse[k.id] || 0}/50번 던지면 떠오른다</div>` : ''}${knifeStat(s, k)}<div class="small">${own ? `+${s.enh[k.id] || 0} · 공격력 ${attackOf(s, k.id)} · 사용 ${s.knifeUse[k.id] || 0}회` : ''}</div><div class="small muted">연출: ${esc((KNIFE_FX[k.id] || {}).desc || '')}</div>${k.ability ? abilHtml(k.ability) : ''}
      <div class="row">${own ? (eq ? '<span class="small" style="color:var(--gold)">장착 중</span>' : `<button class="btn" data-act="equip:knife:${k.id}">장착</button>`) : `<span class="small muted">${esc(this.howText(k.how))}</span>`}</div></div>`; }).join('')}</div>`;
  }
  tab_shop() {
    const s = this.G.save; const can = this.G.inTown();
    const items = [...KNIVES.filter(k => k.how.shop).map(k => ({ kind: 'knife', it: k, owned: s.knives.includes(k.id) })), ...OUTFITS.filter(i => i.how.shop).map(i => ({ kind: 'outfit', it: i, owned: s.owned.outfits.includes(i.id) })), ...HATS.filter(i => i.how.shop).map(i => ({ kind: 'hat', it: i, owned: s.owned.hats.includes(i.id) })), ...CAPES.filter(i => i.how.shop).map(i => ({ kind: 'cape', it: i, owned: s.owned.capes.includes(i.id) })), ...ACCESSORIES.filter(i => i.how.shop).map(i => ({ kind: 'acc', it: i, owned: s.owned.accs.includes(i.id) }))];
    return `<h3 class="mh">상점 <span class="small muted">보유 코인 ◆ ${s.coins}</span></h3>${can ? '' : '<p class="small" style="color:#e8a090">상점 구매는 마을(숲속 마을 · 서부 마을)에서만 가능합니다.</p>'}
    <div class="grid">${items.map(({ kind, it, owned }) => { const lv = it.how.level || 1; const lock = s.level < lv; return `<div class="card ${owned ? 'eq' : ''}">${itemStage(kind, it)}<div class="nm">${esc(it.name)}</div><div class="small muted">${{ knife: '투척 칼', outfit: '의상', hat: '모자', cape: '망토', acc: '액세서리' }[kind]} · <span class="r-${rarityOf(it)}">${rarityOf(it)}</span></div>${kind === 'knife' ? `<div class="ds">${esc(it.desc)}</div>${knifeStat(s, it)}${it.ability ? abilHtml(it.ability) : ''}` : kind === 'acc' ? `<div class="ds">${esc(it.desc || '')}</div>${it.ability ? abilHtml(it.ability) : ''}` : gearHtml(kind, it)}
      <div class="row"><span class="coin">◆ ${it.how.shop}</span>${owned ? '<span class="small" style="color:var(--gold)">보유</span>' : `<button class="btn" data-act="buy:${kind}:${it.id}" ${!can || lock || s.coins < it.how.shop ? 'disabled' : ''}>${lock ? `Lv ${lv} 필요` : '구매'}</button>`}</div></div>`; }).join('')}</div>
    <h4 class="mh2">강화 재료 · 보호 아이템</h4><div class="grid">${FORGE_SHOP.map(([m, price]) => `<div class="card"><canvas class="mat-ic" data-mat="${m}" data-sc="3"></canvas><div class="nm">${esc(MATERIALS[m].name)}</div><div class="ds">${esc(MATERIALS[m].desc || '무기 강화에 쓰이는 단단한 광석')}</div><div class="small muted">보유 ${s.materials[m] || 0}</div><div class="row"><span class="coin">◆ ${price}</span><button class="btn" data-act="buyitem:${m}:1" ${!can || s.coins < price ? 'disabled' : ''}>1개</button><button class="btn" data-act="buyitem:${m}:5" ${!can || s.coins < price * 5 ? 'disabled' : ''}>5개</button></div></div>`).join('')}</div>`;
  }
  tab_craft() {
    const s = this.G.save; const can = this.G.inTown();
    const list = [...KNIVES.filter(k => k.how.craft).map(k => ({ kind: 'knife', it: k, owned: s.knives.includes(k.id) })), ...OUTFITS.filter(i => i.how.craft).map(i => ({ kind: 'outfit', it: i, owned: s.owned.outfits.includes(i.id) })), ...HATS.filter(i => i.how.craft).map(i => ({ kind: 'hat', it: i, owned: s.owned.hats.includes(i.id) })), ...CAPES.filter(i => i.how.craft).map(i => ({ kind: 'cape', it: i, owned: s.owned.capes.includes(i.id) })), ...ACCESSORIES.filter(i => i.how.craft).map(i => ({ kind: 'acc', it: i, owned: s.owned.accs.includes(i.id) }))];
    return `<h3 class="mh">대장간 제작</h3><p class="small muted">지역 재료와 보스 전용 재료(★)를 모아 새로운 칼과 장식을 만듭니다.${can ? '' : ' 제작은 마을의 대장장이가 있는 곳에서만 가능합니다.'}</p>
    <div class="grid">${list.map(({ kind, it, owned }) => { const ok = this.G.canCraft(it.how); return `<div class="card ${owned ? 'eq' : ''}">${itemStage(kind, it)}<div class="nm">${esc(it.name)}</div><div class="small muted">${{ knife: '투척 칼', outfit: '의상', hat: '모자', cape: '망토', acc: '액세서리' }[kind]} · <span class="r-${rarityOf(it)}">${rarityOf(it)}</span></div>${kind === 'knife' ? `<div class="ds">${esc(it.desc || '')}</div>${knifeStat(s, it)}` : ''}${it.ability ? abilHtml(it.ability) : ''}${kind === 'outfit' || kind === 'hat' || kind === 'cape' ? gearHtml(kind, it) : kind === 'acc' && !it.ability ? '<div class="ds muted">특별한 효과 없음</div>' : ''}
      <div style="margin:6px 0">${Object.entries(it.how.craft).map(([m, n]) => { const have = s.materials[m] || 0; return `<span class="mat ${have < n ? 'lack' : ''}"><canvas class="mat-mini" data-mat="${m}" data-sc="2"></canvas>${esc(MATERIALS[m].name)}${MATERIALS[m].boss ? '★' : ''} ${have}/${n}</span>`; }).join('')}<span class="mat ${s.coins < (it.how.coins || 0) ? 'lack' : ''}">◆ ${it.how.coins || 0} 코인</span></div>
      <div class="row">${owned ? '<span class="small" style="color:var(--gold)">보유</span>' : `<button class="btn" data-act="craft:${kind}:${it.id}" ${!can || !ok ? 'disabled' : ''}>제작</button>`}</div></div>`; }).join('')}</div>`;
  }
  tab_forge() {
    const s = this.G.save; const here = this.G.atForge(); const fo = this.fo; if (!fo.knife || !s.knives.includes(fo.knife)) fo.knife = s.equipped.knife;
    const pv = forgePreview(s, fo.knife, fo); const k = KNIVES.find(x => x.id === fo.knife); const L = s.enh[k.id] || 0;
    const kOpt = KNIVES.filter(x => s.knives.includes(x.id)).map(x => `<option value="${x.id}" ${x.id === fo.knife ? 'selected' : ''}>${esc(x.name)} +${s.enh[x.id] || 0}</option>`).join('');
    const bar = `<div class="enhbar">${Array.from({ length: 10 }, (_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('')}</div>`;
    const cb = (key, mat, active, note) => `<label class="prot-row"><input type="checkbox" data-fo="${key}" ${fo[key] ? 'checked' : ''} ${(s.materials[mat] || 0) < 1 || !active ? 'disabled' : ''}><span><b>${MATERIALS[mat].name}</b> (보유 ${s.materials[mat] || 0}) — ${note}${active ? '' : ' <span class="muted">· 이 단계에선 효과 없음</span>'} · 사용 시 1개 소모</span></label>`;
    let body;
    if (pv.max) body = `<p>이 칼은 이미 <b>+10</b> 최대 강화입니다. 공격력 ${attackOf(s, k.id)}.</p>`;
    else body = `<table class="enh-table"><tr><td>현재 강화 단계</td><td>+${pv.L}</td></tr><tr><td>강화 후 단계</td><td>+${pv.next}</td></tr><tr><td>공격력</td><td>${pv.atkNow} → ${pv.atkNext}</td></tr>
      <tr><td>성공 확률</td><td class="safe">${pv.out.success}%</td></tr><tr><td>실패 확률</td><td>${(100 - pv.out.success).toFixed(1)}%</td></tr>
      <tr><td>　실패 시 단계 유지</td><td>${pv.out.keep}%</td></tr><tr><td>　실패 시 단계 하락 (+${Math.max(0, pv.L - 1)})</td><td class="${pv.out.down ? 'risk' : ''}">${pv.out.down}%</td></tr>
      <tr><td>　실패 시 파괴 (${pv.destroyText})</td><td class="${pv.out.destroy ? 'risk' : ''}">${pv.out.destroy}%</td></tr>
      <tr><td>필요 골드</td><td class="${s.coins < pv.cost.coins ? 'risk' : ''}">${pv.cost.coins} (보유 ${s.coins})</td></tr><tr><td>필요 강화석</td><td class="${pv.have.stones < pv.cost.stones ? 'risk' : ''}">${pv.cost.stones} (보유 ${pv.have.stones})</td></tr></table>
      ${cb('lucky', 'lucky_stone', true, '성공 확률 +10%p')}${cb('safe', 'safe_scroll', pv.base.down > 0, '단계 하락 방지')}${cb('prot', 'prot_stone', pv.base.destroy > 0, '파괴 방지 (하락으로 대체)')}${cb('guard', 'guard_scroll', pv.base.down > 0 || pv.base.destroy > 0, '하락·파괴 모두 방지')}
      <div class="row" style="margin-top:10px"><button class="btn" data-act="enhance:${k.id}" ${!here || !pv.ok ? 'disabled' : ''}>강화하기</button><button class="btn" data-act="enhance:${k.id}:skip" ${!here || !pv.ok ? 'disabled' : ''}>강화 스킵 ▶▶</button></div>
      <p class="small muted">스킵은 망치질 연출만 건너뜁니다. 확률과 비용은 같고, 결과는 화면에 나오기 전에 확정·저장됩니다.</p>`;
    if (here) this.G.forge.prepare(!pv.max && pv.ok);
    const log = s.forge.log.slice(-6).reverse().map(l => `<div class="logline">${new Date(l.t).toLocaleTimeString()} · ${esc(KNIVES.find(x => x.id === l.knife)?.name || l.knife)} +${l.from}→+${l.to} · ${{ success: '성공', keep: '실패(유지)', down: '실패(하락)', destroy: '파괴', reset: '초기화' }[l.result]} · ${l.rate}%</div>`).join('');
    return `<h3 class="mh">대장간 · 무기 강화</h3>${here ? '' : '<p class="small" style="color:#e8a090">강화는 숲속 마을 대장간의 대장장이 하르가에게서만 할 수 있습니다. (정보는 어디서나 확인 가능)</p>'}
    <div class="forge-grid"><div class="card"><canvas data-knife="${k.id}"></canvas><div class="nm">${esc(k.name)} <span style="color:var(--gold)">+${L}</span></div>${bar}<div class="set-row"><span>강화할 칼</span><select data-fo="knife">${kOpt}</select></div><div class="small muted">공격력 = 칼 기본 ${statsOf(k.id).atk} × (1 + 강화 보너스) × 레벨 보너스(레벨당 +2.5%). 강화 보너스: ${ENH_ATK.map((v, i) => `+${i}:${v}%`).join(' ')}</div>${k.ability ? abilHtml(k.ability) : ''}</div><div>${body}</div></div>
    <h4 class="mh2">최근 강화 기록</h4>${log || '<div class="muted small">없음</div>'}`;
  }
  tab_inv() {
    const s = this.G.save; const mats = Object.entries(MATERIALS).filter(([, m]) => !m.item && !m.forge);
    return `<h3 class="mh">인벤토리</h3><h4 class="mh2">재료</h4><div>${mats.filter(([k]) => s.materials[k]).map(([k, m]) => `<span class="mat"><i style="color:${m.color}">◆</i>${esc(m.name)}${m.boss ? '★' : ''} × ${s.materials[k]}</span>`).join('') || '<span class="muted small">아직 재료가 없습니다. 몬스터를 처치하고 상자를 열어보세요.</span>'}</div>
    <h4 class="mh2">아이템 도감 (재료 ${mats.filter(([k]) => s.codexSeen.includes(k)).length}/${mats.length})</h4><div>${mats.map(([k, m]) => s.codexSeen.includes(k) ? `<div class="mat-note"><span class="mat"><i style="color:${m.color}">◆</i>${esc(m.name)}</span><span>${esc(MAT_TEXT[k] || '')}</span></div>` : '<span class="mat muted">???</span>').join('')}</div>${this.G.story.bluntHtml()}
    <h4 class="mh2">강화 · 보호 아이템</h4><div>${['forge_stone', 'lucky_stone', 'safe_scroll', 'prot_stone', 'guard_scroll'].map(m => `<div class="small" style="margin:3px 0"><span class="mat"><i style="color:${MATERIALS[m].color}">◆</i>${esc(MATERIALS[m].name)} × ${s.materials[m] || 0}</span> <span class="muted">${esc(MATERIALS[m].desc || '강화에 필요한 재료')}</span>${MAT_TEXT[m] ? `<div class="lore">${esc(MAT_TEXT[m])}</div>` : ''}</div>`).join('')}</div>
    <h4 class="mh2">보유 액세서리</h4><div class="small">${s.owned.accs.filter(i => i !== 'none').map(i => `<span class="mat"><canvas class="acc-mini" data-acc="${i}"></canvas>${esc(ACCESSORIES.find(a => a.id === i).name)}</span>`).join('') || '<span class="muted">없음</span>'}</div>
    <h4 class="mh2">보유 외형</h4><div class="small">${[...s.owned.outfits.map(i => OUTFITS.find(o => o.id === i)?.name), ...s.owned.hats.filter(i => i !== 'none').map(i => HATS.find(o => o.id === i)?.name), ...s.owned.capes.filter(i => i !== 'none').map(i => CAPES.find(o => o.id === i)?.name)].map(n => `<span class="mat">${esc(n)}</span>`).join('')}</div>
    ${s.flags.ruins_key && !s.flags.secret_ruins ? '<h4 class="mh2">중요 아이템</h4><span class="mat">고대의 열쇠</span>' : ''}`;
  }
  tab_quests() {
    const s = this.G.save; const row = q => { const st = s.quests[q.id]; const giver = NPCS[q.giver]?.name || ''; return `<div class="ql ${q.main ? 'main' : ''} ${st?.state === 'done' ? 'done' : ''}"><div class="qn">${q.main ? '[메인] ' : '[서브] '}${esc(q.title)} ${st?.state === 'ready' ? '<span class="tag" style="color:#8f8;border-color:#5a5">보고 가능</span>' : ''}</div><div class="qx">${esc(q.desc)} · 의뢰인: ${esc(giver)}</div><div class="qx">${esc(this.G.questProgressText(q))} · 보상: ${esc(this.G.rewardText(q.rw))}</div></div>`; };
    const act = QUESTS.filter(q => s.quests[q.id] && s.quests[q.id].state !== 'done'); const done = QUESTS.filter(q => s.quests[q.id]?.state === 'done');
    return `<h3 class="mh">퀘스트</h3><h4 class="mh2">진행 중</h4>${act.map(row).join('') || '<p class="muted small">진행 중인 퀘스트가 없습니다. 머리 위에 ! 표시가 있는 주민에게 말을 걸어보세요.</p>'}<h4 class="mh2">완료 (${done.length})</h4>${done.map(row).join('')}`;
  }
  tab_codex() { return codexPage(this); }
  tab_world() {
    const s = this.G.save;
    return `<h3 class="mh">월드맵 · 스테이지</h3><p class="small muted">발견한 지역으로 빠르게 이동할 수 있습니다. 다음 지역은 이전 지역의 보스를 쓰러뜨리고 필요 레벨을 달성하면 열립니다.</p><div class="wm">${REGIONS.map((r, i) => { const disc = s.discovered.includes(r.id); const open = this.G.regionUnlocked(r.id); const boss = r.boss ? (s.bosses.includes(r.boss) ? '보스 처치' : gateOpen(s, r) ? '길 열림 · 새 보스 미처치' : `보스 「${BOSSES[r.boss].ko}」 미처치`) : '안전 지역';
      return `<div class="card ${s.region === r.id ? 'eq' : ''} ${disc ? '' : 'locked'}"><div class="small muted">${stageOfRegion(r.id) ? `STAGE ${stageOfRegion(r.id).n}` : '길목'} · ${TIER_NAMES[Math.min(5, Math.floor(regionTier(r.id) * .6))]}</div><div class="nm">${r.name}</div><div class="small">${esc(r.ko)} · 권장 Lv ${r.req}</div><div class="ds">${disc ? esc(r.desc) : '아직 발견하지 못한 지역'}</div>${disc && REGION_TEXT[r.id] ? `<div class="lore">${esc(this.G.story.regionLine(r.id))}</div>` : ''}<div class="small muted">${disc ? `탐험도 ${this.G.regionProgress(r.id)}% ${r.boss || !stageOfRegion(r.id) ? ` · ${boss}` : ''}` : open ? r.side ? `이동 가능 (${esc(regionById(r.side).ko)}의 문)` : '이동 가능 (인접 지역에서 진입)' : '잠김'}</div>${disc ? stageInfo(s, r.id) : ''}
      <div class="row">${disc && s.region !== r.id ? `<button class="btn" data-act="travel:${r.id}">이동</button>` : ''}</div></div>`; }).join('')}</div>`;
  }
  tab_modes() {
    const s = this.G.save; const rec = id => s.records[id] ? s.records[id].label : '기록 없음';
    const bossList = s.bosses.filter(b => BOSSES[b].awakened).map(b => `<button class="btn" data-act="mode:boss:${b}">${esc(BOSSES[b].ko)}${s.bossTimes[b] ? ` · ${s.bossTimes[b].toFixed(1)}s` : ''}</button>`).join(' ');
    return `<h3 class="mh">게임 모드</h3><p class="small muted">스토리와 별개로 자유롭게 도전하는 투척 콘텐츠입니다. 각 모드는 독립된 규칙과 최고 기록을 가집니다.</p>
    <div class="grid">${MODES.filter(m => m.id !== 'challenge' && m.id !== 'boss').map(m => `<div class="card"><div class="nm" style="font-family:Cinzel,serif">${m.name}</div><div class="small muted">${esc(m.ko)}</div><div class="ds">${esc(m.desc)}</div><div class="row"><span class="small">최고: <b>${esc(rec(m.id))}</b></span><button class="btn" data-act="mode:${m.id}">도전</button></div></div>`).join('')}</div>
    <h4 class="mh2">CHALLENGE · LEVEL 1–30 <span class="small muted">(클리어 ${s.challenge}/30)</span></h4>
    ${TIER_NAMES.map((t, ti) => `<div class="small muted" style="margin:8px 0 4px">LEVEL ${ti * 5 + 1}–${ti * 5 + 5} · ${t}</div><div class="tier">${[1, 2, 3, 4, 5].map(k => { const n = ti * 5 + k; const c = challengeLevel(n); const r = s.stageRec[n]; return `<button class="${n <= s.challenge ? 'clear' : ''}" ${n > s.challenge + 1 ? 'disabled' : ''} data-act="mode:challenge:${n}" title="${esc(c.ko)} — ${esc(c.skill)} · ${c.dist}m · 표적 ${Math.round(c.R * 200)}cm · 목표 ${c.need}/${c.throws}${r ? ` · 최고 ${r.score}점 / 콤보 ${r.combo}` : ''}">${n}<span class="stage-name">${esc(c.ko)}</span></button>`; }).join('')}</div>`).join('')}
    <h4 class="mh2">BOSS CHALLENGE</h4><div>${bossList || '<span class="small muted">스토리에서 처치한 보스에게 재도전할 수 있습니다.</span>'}</div>`;
  }
  tab_records() {
    const s = this.G.save; const S = s.stats; const rate = S.hits ? (S.perfects / S.hits * 100).toFixed(1) : '0.0'; const acc = S.throws ? (S.hits / S.throws * 100).toFixed(1) : '0.0';
    const kills = Object.values(s.kills).reduce((a, b) => a + b, 0);
    return `<h3 class="mh">기록</h3><div class="stat"><div><span>총 투척</span><b>${S.throws}</b></div><div><span>총 명중</span><b>${S.hits}</b></div><div><span>명중률</span><b>${acc}%</b></div><div><span>PERFECT</span><b>${S.perfects}</b></div><div><span>PERFECT 비율</span><b>${rate}%</b></div><div><span>최고 명중 거리</span><b>${S.bestDist}m</b></div><div><span>최고 점수</span><b>${S.bestScore}</b></div><div><span>몬스터 처치</span><b>${kills}</b></div><div><span>보스 처치</span><b>${s.bosses.length}</b></div><div><span>각성 보스</span><b>${awakenedDown(s)}/10</b></div><div><span>발견한 보물</span><b>${s.chests.length}</b></div><div><span>발견한 지역</span><b>${s.discovered.length}/${REGIONS.length}</b></div><div><span>GREAT / GOOD / EDGE</span><b>${S.grades.GREAT}/${S.grades.GOOD}/${S.grades.EDGE}</b></div><div><span>최고 콤보</span><b>${S.bestCombo || 0}</b></div><div><span>최고 PERFECT 콤보</span><b>${S.bestPerfectCombo || 0}</b></div><div><span>강화 성공 / 실패</span><b>${s.forge.ok} / ${s.forge.fail}</b></div><div><span>최고 강화</span><b>+${s.forge.best}</b></div><div><span>파괴된 무기</span><b>${s.forge.destroyed}</b></div><div><span>챌린지 단계</span><b>${s.challenge}/30</b></div></div>
    <h4 class="mh2">모드별 최고 콤보</h4><div class="stat">${MODES.map(m => `<div><span>${m.name}</span><b>${(S.modeCombo || {})[m.id] || 0}</b></div>`).join('')}</div>
    <h4 class="mh2">모드 최고 기록</h4><div class="stat">${MODES.map(m => `<div><span>${m.name}</span><b>${s.records[m.id] ? esc(s.records[m.id].label) : '—'}</b></div>`).join('')}</div>
    <h4 class="mh2">몬스터 처치 기록</h4><div class="small">${Object.entries(s.kills).map(([k, n]) => `<span class="mat">${esc(this.G.monName(k))} × ${n}</span>`).join('') || '<span class="muted">없음</span>'}</div>
    <h4 class="mh2">업적 (${s.achievements.length}/${ACHIEVEMENTS.length})</h4><div class="grid">${ACHIEVEMENTS.map(a => `<div class="card ${s.achievements.includes(a.id) ? 'eq' : 'locked'}"><div class="nm">${esc(a.name)}</div><div class="ds">${esc(a.desc)}${a.title ? ` · 칭호 「${esc(TITLES[a.title])}」` : ''}</div></div>`).join('')}</div>`;
  }
  tab_settings() {
    const st = this.G.save.settings;
    return `<h3 class="mh">설정</h3>
    <div class="set-row"><span>그래픽 품질</span><select data-set="quality"><option value="high" ${st.quality === 'high' ? 'selected' : ''}>높음</option><option value="medium" ${st.quality === 'medium' ? 'selected' : ''}>중간</option><option value="low" ${st.quality === 'low' ? 'selected' : ''}>낮음 (모바일)</option></select></div>
    <div class="set-row"><span>자동 해상도 (느려지면 그림 크기를 조금씩 낮춤)</span><input type="checkbox" data-set="auto" ${st.auto !== false ? 'checked' : ''}></div>
    <div class="set-row"><span>메뉴·결과 화면 배경 흐림 (플레이 중에는 항상 선명)</span><input type="checkbox" data-set="dof" ${st.dof ? 'checked' : ''}></div>
    <div class="set-row"><span>예상 궤적 표시 (정밀 마스터 모드 제외)</span><input type="checkbox" data-set="preview" ${st.preview ? 'checked' : ''}></div>
    <div class="set-row"><span>배경 음악</span><input type="range" min="0" max="1" step=".05" value="${st.music}" data-set="music"></div>
    <div class="set-row"><span>효과음</span><input type="range" min="0" max="1" step=".05" value="${st.sfx}" data-set="sfx"></div>
    <div class="set-row"><span>화면 흔들림 (강한 공격·중요 충돌에만)</span><input type="checkbox" data-set="shake" ${st.shake !== false ? 'checked' : ''}></div>
    ${this.keysHtml()}<h4 class="mh2">저장 · 기타</h4>
    ${this.G.mode === 'title' ? '<p class="small muted">그래픽·사운드 설정은 이 기기에 저장되고, 슬롯을 불러올 때 그 슬롯에도 함께 저장됩니다.</p>' + this.controlsHtml() : `
    <div class="set-row"><span>게임 저장 (SLOT ${this.G.slot})</span><button class="btn" data-act="save">지금 저장</button></div>
    <div class="set-row"><span>저장 슬롯 (불러오기 · 내보내기 · 새 게임)</span><button class="btn" data-act="slots">슬롯 관리</button></div>
    <div class="set-row"><span>메인 메뉴로</span><button class="btn" data-act="title">타이틀 화면</button></div>
    <div class="set-row"><span>개발자 모드 <span class="muted small">(단축키 F2)</span></span><button class="btn" data-act="dev-open">열기</button></div>
    ${(() => { const T = this.G.tut, st = T && T.state; if (!st) return ''; const c = T.count(); return `<div class="set-row"><span>튜토리얼 (${c.n}/${c.total} 완료${st.off ? ' · 꺼짐' : ''})</span><span><button class="btn" data-act="tut-toggle">${st.off ? '켜기' : '끄기'}</button> <button class="btn" data-act="tut-restart">처음부터 다시</button></span></div>`; })()}
    <h4 class="mh2">저장 데이터 보호</h4>${(() => { const b = backupInfo(); const st = saveStatus; const from = { main: '정상 저장', legacy: '이전 버전에서 변환', backup: '백업에서 복구됨', repaired: '손상 데이터 복구', new: '새 데이터' }[st.loadedFrom]; return `<div class="small">불러온 상태: <b>${from}</b>${st.issues.length ? ` · 자동 수정 ${st.issues.length}건` : ''}<br>마지막 저장: ${st.lastWrite ? new Date(st.lastWrite).toLocaleTimeString() : '—'}${st.lastError ? ` · <span class="risk">저장 오류 (${st.lastError})</span>` : ''}${st.conflict ? '<br><span class="risk">다른 탭에서 게임이 실행 중이라 이 탭은 저장을 멈췄습니다.</span>' : ''}<br>백업: ${b ? `${new Date(b.t).toLocaleString()} (Lv ${b.level})` : '없음'}</div>${b ? '<div class="set-row"><span>마지막 백업으로 되돌리기</span><button class="btn" data-act="restore">백업 복원</button></div>' : ''}<details class="small"><summary>최근 기록 (강화·재화·저장)</summary>${this.G.save.log.slice(-15).reverse().map(l => `<div class="logline">${new Date(l.t).toLocaleTimeString()} · ${esc(l.type)} ${l.ok ? '' : '<span class="risk">거부</span>'} ${esc(JSON.stringify(l.d || {}))}</div>`).join('') || '<div class="muted">없음</div>'}</details><p class="small muted">게임 로직은 브라우저에서 실행됩니다. 체크섬·검증·백업으로 손상과 단순 변조는 감지하지만, 서버 검증 수준의 치트 방지는 아닙니다.</p>`; })()}
    ${this.controlsHtml()}`}`;
  }
  keysHtml() { const K = this.G.keys(); return `<h4 class="mh2">조작 키 (전투 · 훈련장)</h4>${ACTIONS.map(([a, label]) => `<div class="set-row"><span>${label}</span><button class="btn keyb ${this.keyWait === a ? 'wait' : ''}" data-act="key:${a}">${this.keyWait === a ? '새 키를 누르세요… (Esc 취소)' : esc(keyName(K[a]))}</button></div>`).join('')}
    <div class="set-row"><span class="small" role="status" style="color:var(--gold)">${esc(this.keyMsg || '')}</span><button class="btn" data-act="keys-reset">기본값 복원</button></div><p class="small muted">방향키도 이동·각도에 함께 쓸 수 있습니다 (다른 기능에 지정하지 않았을 때). 키 설정은 이 기기에 저장됩니다.</p>`; }
  controlsHtml() { const K = this.G.keys(), n = a => esc(keyName(K[a])); return `<h4 class="mh2">조작법</h4><div class="small muted">탐험: WASD/방향키 이동 · Shift 달리기 · E 상호작용 · Esc/M 메뉴<br>투척: 화면을 누른 채 뒤로 당겨 조준(각도·세기) 후 놓으면 투척 · ${n('angUp')}/${n('angDown')} 각도 · ${n('powDown')}/${n('powUp')} 세기 · ${n('throw')} 투척 · ${n('left')}/${n('right')} 이동 · ${n('dodge')} 회피 (앞으로 이동 중이면 전방, 아니면 후방) · Esc 일시정지<br>모바일: 왼쪽 조이스틱 이동 · E 버튼 상호작용 · 전투 중 드래그 조준/버튼 투척 · ◀▶ 이동, 누른 채 회피하면 그 방향으로 회피</div>`; }
}
export function fmtTime(s) { s = Math.floor(s); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
