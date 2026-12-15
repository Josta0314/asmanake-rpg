// Developer mode: a floating panel that can change anything in the running game.
// Open with F2 (or Settings → 개발자 모드). Flags live on G.dev and are read by battle / explore / throwscene.
import { KNIVES, OUTFITS, HATS, CAPES, ACCESSORIES, MATERIALS, REGIONS, MONSTERS, BOSSES, QUESTS, TITLES, ENH_ATK } from './data.js';

const TABS = [['player', '플레이어'], ['items', '아이템'], ['world', '월드'], ['battle', '전투'], ['quest', '퀘스트'], ['system', '시스템']];

export class DevMode {
  constructor(G) {
    this.G = G; this.tab = 'player'; this.open = false;
    G.dev = { god: false, oneHit: false, noclip: false, noEnc: false, speed: 1, fps: false };
    const el = this.el = document.createElement('div'); el.id = 'dev'; el.className = 'hidden';
    document.getElementById('app').appendChild(el);
    this.fpsEl = document.createElement('div'); this.fpsEl.id = 'dev-fps'; this.fpsEl.className = 'hidden'; document.getElementById('app').appendChild(this.fpsEl);
    el.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; e.stopPropagation(); this.act(b.dataset.d, b); });
    el.addEventListener('change', e => { const b = e.target.closest('[data-dc]'); if (b) this.act(b.dataset.dc, b); });
    for (const t of ['keydown', 'keyup']) el.addEventListener(t, e => { if (e.target.matches('input,select')) e.stopPropagation(); }); /* typing a number must not move the hero */
    addEventListener('keydown', e => { if (e.code === 'F2' || (e.code === 'Backquote' && e.ctrlKey)) { e.preventDefault(); this.toggle(); } });
    this.frames = 0; this.fpsT = performance.now();
  }
  toggle(on = !this.open) { this.open = on; this.el.classList.toggle('hidden', !on); if (on) this.render(); }
  get s() { return this.G.save; }
  hasSlot() { return !!this.G.slot; }
  msg(t) { this.G.ui.toast('[DEV] ' + t); }
  mark() { const s = this.s; if (s && s.flags) s.flags.devUsed = true; }
  save() { if (this.hasSlot()) this.G.persist('dev'); this.G.ui.hud && this.G.ui.hud(); if (this.G.menuOpen) this.G.ui.render(); this.render(); }
  // per-frame hook (FPS readout + live info)
  tick() {
    this.frames++; const now = performance.now();
    if (now - this.fpsT > 500) { const fps = this.frames * 1000 / (now - this.fpsT); this.frames = 0; this.fpsT = now;
      if (this.G.dev.fps) { const i = this.G.engine.renderer.info.render; this.fpsEl.textContent = `${fps.toFixed(0)} FPS · ${i.calls} calls`; }
      if (this.open && this.tab === 'system') { const n = this.el.querySelector('#dev-live'); if (n) n.innerHTML = this.liveInfo(fps); } }
  }
  liveInfo(fps) { const G = this.G, E = G.explore; return `FPS ${fps ? fps.toFixed(0) : '-'} · 모드 ${G.mode}${E && G.mode === 'explore' ? ` · ${E.id} (${E.p.x.toFixed(1)}, ${E.p.z.toFixed(1)}, h ${E.p.y.toFixed(1)})` : ''}${G.scene && G.scene.mon ? ` · 적 HP ${G.scene.mon.hp}/${G.scene.mon.max}` : ''}`; }

  render() {
    if (!this.open) return; const G = this.G, s = this.s, d = G.dev;
    const tog = (k, label) => `<button class="dv-t ${d[k] ? 'on' : ''}" data-d="tog:${k}">${label}<i>${d[k] ? 'ON' : 'OFF'}</i></button>`;
    const btn = (a, label, cls = '') => `<button class="${cls}" data-d="${a}">${label}</button>`;
    const noSlot = this.hasSlot() ? '' : '<p class="dv-warn">세이브 슬롯을 불러온 뒤에 쓸 수 있는 기능이 많습니다. (PLAY → 슬롯 선택)</p>';
    let body = '';
    switch (this.tab) {
      case 'player': body = `${noSlot}
        <div class="dv-row"><span>레벨</span><input id="dv-lv" type="number" min="1" max="99" value="${s.level}">${btn('lv', '적용')}${btn('lvmax', 'Lv 30')}</div>
        <div class="dv-row"><span>코인</span><input id="dv-coin" type="number" min="0" value="${s.coins}">${btn('coin', '적용')}${btn('coin+', '+10,000')}</div>
        <div class="dv-row"><span>경험치</span>${btn('xp:500', '+500')}${btn('xp:5000', '+5,000')}</div>
        <div class="dv-row"><span>체력 ${s.hp}/${G.maxHp()}</span>${btn('heal', '완전 회복')}</div>
        <div class="dv-grid">${tog('god', '무적')}${tog('oneHit', '한 방 처치')}${tog('noclip', '벽 통과')}${tog('noEnc', '몬스터 조우 끄기')}</div>
        <div class="dv-row"><span>이동 속도</span>${[1, 1.5, 2, 3].map(v => `<button class="${d.speed === v ? 'on' : ''}" data-d="speed:${v}">×${v}</button>`).join('')}</div>`; break;
      case 'items': { const k = KNIVES.find(x => x.id === s.equipped.knife);
        body = `${noSlot}
        <div class="dv-grid">${btn('all:knives', '모든 칼 획득')}${btn('all:outfits', '모든 의상')}${btn('all:hats', '모든 모자')}${btn('all:capes', '모든 망토')}${btn('all:accs', '모든 액세서리')}${btn('all:titles', '모든 칭호')}${btn('all:everything', '전부 획득', 'gold')}</div>
        <div class="dv-row"><span>재료</span>${btn('mats:10', '모든 재료 +10')}${btn('mats:99', '모든 재료 99개')}${btn('mats:0', '재료 비우기')}</div>
        <div class="dv-row"><span>${k ? k.name : '칼'} 강화</span><select data-dc="enh">${ENH_ATK.map((_, i) => `<option value="${i}" ${(s.enh[s.equipped.knife] || 0) === i ? 'selected' : ''}>+${i}</option>`).join('')}</select></div>
        <div class="dv-row"><span>장착 칼</span><select data-dc="eqknife">${KNIVES.map(x => `<option value="${x.id}" ${x.id === s.equipped.knife ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>`; break; }
      case 'world': body = `${noSlot}<p class="dv-note">잠금과 레벨 제한을 무시하고 바로 이동합니다.</p>
        <div class="dv-grid">${REGIONS.map(r => `<button data-d="go:${r.id}" ${G.explore && G.explore.id === r.id ? 'class="on"' : ''}>${r.ko}<i>Lv ${r.req}</i></button>`).join('')}</div>
        <div class="dv-row">${btn('unlockall', '모든 지역 해금 (보스 처치 처리)')}${btn('chests', '현재 지역 상자 모두 열기')}</div>`; break;
      case 'battle': { const inB = G.mode === 'battle' && G.scene && G.scene.mon;
        body = `${noSlot}
        <div class="dv-row"><span>몬스터</span><select id="dv-mon">${Object.entries(MONSTERS).filter(([, m]) => m.best).map(([id, m]) => `<option value="${id}">${m.name}</option>`).join('')}</select>${btn('fight:mon', '전투 시작')}</div>
        <div class="dv-row"><span>보스</span><select id="dv-boss">${Object.entries(BOSSES).filter(([, b]) => b.awakened).map(([id, b]) => `<option value="${id}">${b.ko}</option>`).join('')}</select>${btn('fight:boss', '보스전 시작')}</div>
        <p class="dv-note">전투는 탐험 중일 때 시작할 수 있습니다. 보스전은 그 보스의 지역 전장에서 열립니다.</p>
        <div class="dv-grid">${btn('b:kill', '적 즉시 처치')}${btn('b:hp1', '적 체력 1')}${btn('b:heal', '내 체력 회복')}${btn('b:phase', '보스 다음 페이즈')}</div>
        ${inB ? '' : '<p class="dv-note">위 4개 버튼은 전투 중에만 동작합니다.</p>'}`; break; }
      case 'quest': { const act = QUESTS.filter(q => s.quests[q.id] && s.quests[q.id].state !== 'done');
        body = `${noSlot}
        <div class="dv-row"><span>진행 중 ${act.length}개</span>${btn('q:ready', '진행 중 퀘스트 완료 가능 상태로')}</div>
        <div class="dv-row">${btn('q:main', '모든 메인 퀘스트 완료 처리')}${btn('q:reset', '퀘스트 진행 초기화')}</div>
        <div class="dv-row"><span>튜토리얼</span>${btn('tut:restart', '처음부터')}${btn('tut:off', '끄기')}</div>`; break; }
      case 'system': body = `
        <div class="dv-row"><span>게임 속도</span>${[.25, .5, 1, 2, 3].map(v => `<button class="${(G.timeScale || 1) === v ? 'on' : ''}" data-d="ts:${v}">×${v}</button>`).join('')}</div>
        <div class="dv-grid">${tog('fps', 'FPS 표시')}<button class="dv-t ${this.hudOff ? 'on' : ''}" data-d="hud">HUD 숨기기<i>${this.hudOff ? 'ON' : 'OFF'}</i></button></div>
        <div class="dv-row"><span>그래픽</span>${['low', 'medium', 'high'].map(q => `<button class="${G.engine.quality === q ? 'on' : ''}" data-d="gq:${q}">${{ low: '낮음', medium: '중간', high: '높음' }[q]}</button>`).join('')}</div>
        <div class="dv-row">${btn('save', '지금 저장')}${btn('dump', '세이브 JSON 콘솔 출력')}</div>
        <div id="dev-live" class="dv-live">${this.liveInfo()}</div>`; break;
    }
    this.el.innerHTML = `<div class="dv-h"><b>DEVELOPER MODE</b><span>F2로 열고 닫기</span><button data-d="close">✕</button></div>
      <div class="dv-tabs">${TABS.map(([id, n]) => `<button class="${id === this.tab ? 'on' : ''}" data-d="tab:${id}">${n}</button>`).join('')}</div>
      <div class="dv-b">${body}</div>`;
  }

  act(a, el) {
    const G = this.G, s = this.s, d = G.dev; const [k, v] = a.split(':'); const need = () => { if (!this.hasSlot()) { this.msg('먼저 세이브 슬롯을 불러오세요.'); return false; } this.mark(); return true; };
    const inBattle = () => G.mode === 'battle' && G.scene && G.scene.mon && !G.scene.ended;
    switch (k) {
      case 'close': return this.toggle(false);
      case 'tab': this.tab = v; return this.render();
      case 'tog': d[v] = !d[v]; if (v === 'fps') this.fpsEl.classList.toggle('hidden', !d.fps); this.msg(`${el.textContent.replace(/ON|OFF/, '')} ${d[v] ? '켜짐' : '꺼짐'}`); return this.render();
      case 'speed': d.speed = +v; return this.render();
      case 'lv': case 'lvmax': if (!need()) return; s.level = Math.max(1, Math.min(99, k === 'lvmax' ? 30 : +this.el.querySelector('#dv-lv').value || 1)); s.xp = 0; s.hp = G.maxHp(); this.msg(`레벨 ${s.level}`); return this.save();
      case 'coin': if (!need()) return; s.coins = Math.max(0, +this.el.querySelector('#dv-coin').value || 0); return this.save();
      case 'coin+': if (!need()) return; s.coins += 10000; return this.save();
      case 'xp': if (!need()) return; G.addXP(+v); return this.save();
      case 'heal': if (!need()) return; s.hp = G.maxHp(); if (G.scene && G.scene.player) G.scene.player.hp = s.hp; return this.save();
      case 'all': { if (!need()) return; const add = (arr, list) => { for (const x of list) if (!arr.includes(x.id)) arr.push(x.id); };
        if (v === 'knives' || v === 'everything') add(s.knives, KNIVES); if (v === 'outfits' || v === 'everything') add(s.owned.outfits, OUTFITS); if (v === 'hats' || v === 'everything') add(s.owned.hats, HATS);
        if (v === 'capes' || v === 'everything') add(s.owned.capes, CAPES); if (v === 'accs' || v === 'everything') add(s.owned.accs, ACCESSORIES); if (v === 'titles' || v === 'everything') for (const t in TITLES) if (!s.owned.titles.includes(t)) s.owned.titles.push(t);
        this.msg('획득 완료'); return this.save(); }
      case 'mats': if (!need()) return; for (const m in MATERIALS) { if (+v === 0) delete s.materials[m]; else s.materials[m] = +v === 10 ? (s.materials[m] || 0) + 10 : 99; if (+v && !s.codexSeen.includes(m)) s.codexSeen.push(m); } return this.save();
      case 'enh': if (!need()) return; s.enh[s.equipped.knife] = +el.value; return this.save();
      case 'eqknife': if (!need()) return; if (!s.knives.includes(el.value)) s.knives.push(el.value); s.equipped.knife = el.value; G.refreshPlayer && G.refreshPlayer(); return this.save();
      case 'go': if (!need()) return; if (G.mode !== 'explore' || G.busy) return this.msg('탐험 중에만 이동할 수 있습니다.'); if (!s.discovered.includes(v)) s.discovered.push(v); if (G.menuOpen) G.ui.closeMenu(); G.enterRegion(v, 'west').then(() => this.render()); return;
      case 'unlockall': if (!need()) return; for (const r of REGIONS) { if (r.boss && !s.bosses.includes(r.boss)) s.bosses.push(r.boss); if (!s.discovered.includes(r.id)) s.discovered.push(r.id); } s.level = Math.max(s.level, Math.max(...REGIONS.map(r => r.req))); s.hp = G.maxHp(); this.msg('모든 지역 해금'); return this.save();
      case 'chests': { if (!need()) return; const E = G.explore; if (!E || G.mode !== 'explore') return this.msg('탐험 중에만 가능합니다.'); let n = 0; for (const c of E.chests) if (!s.chests.includes(c.id)) { G.openChest(c); n++; } this.msg(`상자 ${n}개 열림`); return this.save(); }
      case 'fight': { if (!need()) return; if (G.mode !== 'explore' || G.busy) return this.msg('탐험 중에만 전투를 시작할 수 있습니다.'); if (G.menuOpen) G.ui.closeMenu();
        if (v === 'mon') G.startBattle({ monster: this.el.querySelector('#dv-mon').value });
        else { const id = this.el.querySelector('#dv-boss').value; const r = REGIONS.find(x => x.boss === id); G.startBattle({ boss: id, region: BOSSES[id].region || r.id }); }
        return this.toggle(false); }
      case 'b': { if (!inBattle()) return this.msg('전투 중이 아닙니다.'); const B = G.scene, m = B.mon; if (m.state === 'dead') return; this.mark();
        if (v === 'kill') { m.hp = 0; B.kill(); } else if (v === 'hp1') m.hp = 1; else if (v === 'heal') { B.player.hp = G.maxHp(); s.hp = B.player.hp; }
        else if (v === 'phase' && B.isBoss) { m.hp = Math.min(m.hp, Math.floor(m.max * [.74, .49, .24, .24][m.phase - 1])); }
        B.updateHud && B.updateHud(); return this.render(); }
      case 'q': if (!need()) return;
        if (v === 'ready') { for (const q of QUESTS) { const st = s.quests[q.id]; if (st && st.state === 'active') st.state = 'ready'; } }
        else if (v === 'main') { for (const q of QUESTS.filter(q => q.main)) { s.quests[q.id] = { state: 'done', prog: 0 }; if (q.obj.type === 'boss' && !s.bosses.includes(q.obj.id)) s.bosses.push(q.obj.id); } }
        else if (v === 'reset') s.quests = {};
        G.afterQuestChange && G.afterQuestChange(); this.msg('퀘스트 변경됨'); return this.save();
      case 'tut': if (!G.tut || !G.tut.state) return this.msg('세이브 슬롯을 먼저 불러오세요.'); if (v === 'restart') G.tut.restart(); else G.tut.setOff(true); return this.render();
      case 'ts': G.timeScale = +v; return this.render();
      case 'hud': this.hudOff = !this.hudOff; document.getElementById('app').classList.toggle('dev-nohud', this.hudOff); return this.render();
      case 'gq': G.engine.setQuality(v); if (s && s.settings) s.settings.quality = v; return this.render();
      case 'save': if (!this.hasSlot()) return this.msg('불러온 슬롯이 없습니다.'); G.persist('dev'); return this.msg('저장했습니다.');
      case 'dump': console.log('[DEV] save', JSON.parse(JSON.stringify(s))); return this.msg('개발자 도구 콘솔에 출력했습니다.');
    }
  }
}
