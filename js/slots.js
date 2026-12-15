// CHARACTER & SAVE SLOTS screen (PART 36/37). Five cards (A–E), sort/search bar, per-slot actions with inline confirmations,
// JSON export/import. All storage calls go through save.js; every action touches exactly one slot.
import { SLOT_IDS, listSlots, slotSummary, deleteSlot, exportSlot, parseImport, importInto, status as saveStatus } from './save.js';
import { cloud, cloudLabel } from './cloud.js';
import { regionById, REGIONS } from './data.js';
import { stageOfRegion } from './bestiary.js';
import { makeCharSheet, FW, FH } from './sprites.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtT = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}시간 ${m}분` : `${m}분 ${s % 60}초`; };
const fmtDate = t => t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export class SlotScreen {
  constructor(G) {
    this.G = G; this.sort = 'recent'; this.q = ''; this.sel = null; this.mode = 'title'; this.pending = null;
    $('slots-back').onclick = () => this.close();
    document.querySelectorAll('#slots .slots-bar [data-sort]').forEach(b => b.onclick = () => { this.sort = b.dataset.sort; document.querySelectorAll('#slots .slots-bar [data-sort]').forEach(x => x.classList.toggle('on', x === b)); audio.play('ui'); this.render(); });
    $('slots-search').oninput = () => { this.q = $('slots-search').value.trim().toLowerCase(); this.render(); };
    $('import-file').onchange = () => this.onImportFile();
    cloud.listeners.push(() => { if (this.isOpen()) this.renderHead(); });
  }
  isOpen() { return !$('slots').classList.contains('hidden'); }
  open(mode) { this.mode = mode; this.sel = null; this.pending = null; $('slots').classList.remove('hidden'); this.G.slotsOpen = true; audio.play('ui'); this.render(); }
  close() { if (this.G.busy) return; $('slots').classList.add('hidden'); $('slot-actions').classList.add('hidden'); this.G.slotsOpen = false; audio.play('ui'); if (this.mode === 'title') this.G.showTitle(true); }
  renderHead() {
    const c = $('slots-cloud'); c.textContent = '☁ 클라우드 ' + cloudLabel(); c.title = cloud.detail; c.className = 'tag' + (cloud.state === 'online' ? '' : cloud.state === 'error' ? ' warn' : '');
    $('slots-foot').textContent = `기본 저장 슬롯은 5개이며 모두 무료입니다. 각 슬롯은 따로 저장됩니다. 브라우저 저장소에 저장되고${cloud.state === 'online' ? ', 클라우드 저장소에도 복사됩니다.' : cloud.state === 'unavailable' ? '. 이 실행 환경에는 클라우드 저장소가 없으니, 중요한 진행은 EXPORT로 파일 백업을 권장합니다.' : '. ' + cloud.detail} 저장 상태는 화면 오른쪽 아래에 표시됩니다.`;
  }
  render() {
    this.renderHead();
    let list = listSlots();
    if (this.sort === 'recent') list.sort((a, b) => (b.empty ? -1 : b.t) - (a.empty ? -1 : a.t));
    else if (this.sort === 'time') list.sort((a, b) => (b.empty ? -1 : b.playTime) - (a.empty ? -1 : a.playTime));
    const playing = this.G.slot;
    $('slots-list').innerHTML = list.map(s => {
      const cls = ['slot', s.empty ? 'empty' : '', this.sel === s.id ? 'sel' : '', playing === s.id ? 'playing' : '', this.q && (s.empty || !s.name.toLowerCase().includes(this.q)) ? 'dim' : ''].join(' ');
      if (s.empty) return `<div class="${cls}" tabindex="0" data-slot="${s.id}"><div class="sid">SLOT ${s.id}</div><div class="big">EMPTY SLOT</div><div class="plus">+ NEW GAME</div><div class="meta">빈 슬롯입니다. 눌러서 새 캐릭터를 만드세요.${s.corrupt ? '<br><span class="warn">읽을 수 없는 데이터가 있었습니다.</span>' : ''}</div></div>`;
      const reg = regionById(s.region) || REGIONS[0]; const st = stageOfRegion(reg.id);
      return `<div class="${cls}" tabindex="0" data-slot="${s.id}"><div class="sid">SLOT ${s.id}</div><canvas data-look="${s.id}"></canvas><div class="nm">${esc(s.name)}</div>
        <div class="meta">Lv <b>${s.level}</b> · ◆ <b>${s.coins.toLocaleString()}</b><br>월드 <b>${esc(reg.ko)}</b><br>스테이지 <b>${st ? `STAGE ${st.n}/10` : '마을 · 길목'}</b> · 챌린지 <b>${s.stage}/30</b><br>보스 <b>${s.bosses}/10</b>${s.ending ? ' · <b style="color:var(--gold)">엔딩 달성</b>' : ''}<br>플레이 <b>${fmtT(s.playTime)}</b><br>저장 <b>${fmtDate(s.t)}</b>${s.fromBackup || s.damaged ? '<br><span class="warn">본 데이터 손상 · 백업 사용</span>' : ''}</div></div>`;
    }).join('');
    $('slots-list').querySelectorAll('[data-slot]').forEach(el => { el.onclick = () => this.select(el.dataset.slot); el.onkeydown = e => { if (e.key === 'Enter') this.select(el.dataset.slot); }; });
    $('slots-list').querySelectorAll('canvas[data-look]').forEach(cv => { const s = list.find(x => x.id === cv.dataset.look); const sh = makeCharSheet(this.G.lookOf(s.equipped)); cv.width = FW * 4; cv.height = FH * 4; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sh, 0, 0, FW, FH, 0, 0, FW * 4, FH * 4); });
    this.renderActions();
  }
  select(id) { this.sel = id; this.pending = null; audio.play('ui'); this.render(); $('slot-actions').scrollIntoView({ block: 'nearest' }); }
  renderActions() {
    const box = $('slot-actions'); const id = this.sel; if (!id) { box.classList.add('hidden'); return; } box.classList.remove('hidden');
    const s = slotSummary(id); const playing = this.G.slot === id; const inGame = this.mode === 'game';
    const P = this.pending; let html = '';
    const B = (act, label, dis, cls = '', tip = '') => `<button class="btn ${cls}" data-a="${act}" ${dis ? 'disabled' : ''} title="${esc(tip)}">${label}</button>`;
    if (P && P.kind === 'new') html = `<span class="lbl">${P.replace ? '기존 저장 데이터를 새 게임으로 교체하시겠습니까?<br><span class="small muted">SLOT ' + id + '만 초기화되며 다른 슬롯은 바뀌지 않습니다.</span>' : 'SLOT ' + id + ' — 새 캐릭터의 이름을 정하세요.'}</span><input type="text" id="new-name" maxlength="12" value="${esc(P.name || '여행자')}" placeholder="캐릭터 이름">${B('cancel', 'CANCEL')}${B('confirm-new', 'CONFIRM', false, P.replace ? 'danger' : '')}`;
    else if (P && P.kind === 'delete') html = `<span class="lbl">SLOT ${id}「${esc(s.name)}」의 저장 데이터(본 데이터와 백업)를 삭제할까요? 되돌릴 수 없습니다.${cloud.state === 'online' ? ' 클라우드 사본도 삭제됩니다.' : ''}<br><span class="small muted">다른 슬롯은 바뀌지 않습니다.</span></span>${B('cancel', 'CANCEL')}${B('confirm-delete', 'DELETE', false, 'danger')}`;
    else if (P && P.kind === 'import') html = `<span class="lbl">파일「${esc(P.file)}」(SLOT ${esc(P.res.from)}에서 내보냄, Lv ${P.res.save.level} · ${esc(P.res.save.name)})을 SLOT ${id}에 불러옵니다.${s.empty ? '' : ' <b>기존 데이터를 덮어씁니다</b> (기존 데이터는 이 슬롯의 백업으로 남습니다).'}</span>${B('cancel', 'CANCEL')}${B('confirm-import', 'CONFIRM', false, s.empty ? '' : 'danger')}`;
    else if (P && P.kind === 'load') html = `<span class="lbl">LOAD — SLOT ${id}에서 불러올 데이터를 고르세요.</span>${B('load-main', `최신 저장 (${fmtDate(s.t)} · Lv ${s.level})`)}${B('load-backup', s.hasBackup ? `이전 백업 (${fmtDate(s.backupT)} · Lv ${s.backupLevel})` : '이전 백업 없음', !s.hasBackup)}${B('cancel', 'CANCEL')}`;
    else if (s.empty) html = `<span class="lbl">SLOT ${id} · 빈 슬롯</span>${B('new', 'NEW GAME')}${B('import', 'IMPORT SAVE', playing)}`;
    else {
      const busyOther = inGame && !playing;
      html = `<span class="lbl">SLOT ${id} · ${esc(s.name)} · Lv ${s.level}${playing ? ' · <span style="color:var(--gold)">현재 플레이 중</span>' : ''}</span>`
        + B('continue', 'CONTINUE', false, '', '마지막 저장 지점에서 이어하기')
        + B('load', 'LOAD', false, '', '최신 저장 또는 이전 백업 중 골라서 불러오기')
        + B('save', 'SAVE', !playing || !inGame, '', playing && inGame ? '현재 진행 상황을 이 슬롯에 저장' : '이 슬롯으로 게임을 플레이 중일 때만 저장할 수 있습니다')
        + B('new', 'NEW GAME') + B('delete', 'DELETE', playing, 'danger', playing ? '플레이 중인 슬롯은 타이틀 화면에서 삭제할 수 있습니다' : '')
        + B('export', 'EXPORT SAVE') + B('import', 'IMPORT SAVE', playing, '', playing ? '플레이 중인 슬롯에는 불러올 수 없습니다' : '')
        + (busyOther ? '<span class="small muted" style="flex:1 1 100%">다른 슬롯을 불러오면 지금 슬롯을 먼저 저장합니다.</span>' : '');
    }
    box.innerHTML = html;
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => this.act(b.dataset.a));
    const ni = $('new-name'); if (ni) { ni.focus(); ni.select(); ni.onkeydown = e => { if (e.key === 'Enter') this.act('confirm-new'); if (e.key === 'Escape') this.act('cancel'); }; }
  }
  async act(a) {
    const id = this.sel; const G = this.G; const s = slotSummary(id); if (G.busy) return; audio.play(a === 'cancel' ? 'ui' : 'confirm');
    switch (a) {
      case 'cancel': this.pending = null; break;
      case 'continue': if (G.slot === id && this.mode === 'game') { this.close(); return; } return this.launch(id, { source: 'main' });
      case 'load': this.pending = { kind: 'load' }; break;
      case 'load-main': return this.launch(id, { source: 'main' });
      case 'load-backup': return this.launch(id, { source: 'backup' });
      case 'save': { const ok = G.persist('manual'); G.ui.toast(ok ? `SLOT ${id}에 저장했습니다.` : '저장에 실패했습니다.'); break; }
      case 'new': this.pending = { kind: 'new', replace: !s.empty, name: s.empty ? '여행자' : s.name }; break;
      case 'confirm-new': { const name = ($('new-name')?.value || '').replace(/[<>]/g, '').trim().slice(0, 12) || '여행자'; return this.launch(id, { fresh: true, name }); }
      case 'delete': if (G.slot === id) return; this.pending = { kind: 'delete' }; break;
      case 'confirm-delete': { const ok = deleteSlot(id); G.ui.toast(ok ? `SLOT ${id}를 삭제했습니다.` : '삭제하지 못했습니다.'); this.pending = null; break; }
      case 'export': await this.exportFile(id); break;
      case 'import': if (G.slot === id) return; $('import-file').value = ''; $('import-file').click(); return;
      case 'confirm-import': { const P = this.pending; const ok = importInto(id, P.res.save); G.ui.toast(ok ? `SLOT ${id}에 불러왔습니다. (검증 통과${P.res.fixed.length ? `, 자동 수정 ${P.res.fixed.length}건` : ''})` : '불러오기에 실패했습니다.'); this.pending = null; break; }
    }
    this.render();
  }
  async launch(id, opt) {
    const G = this.G; if (G.slot && G.slot !== id) G.persist('switch');
    $('slots').classList.add('hidden'); $('slot-actions').classList.add('hidden'); this.G.slotsOpen = false;
    const ok = await G.startFromSlot(id, opt);
    if (!ok) { $('slots').classList.remove('hidden'); this.G.slotsOpen = true; this.render(); }
  }
  async exportFile(id) {
    const json = exportSlot(id); const G = this.G; if (!json) { G.ui.toast('내보낼 수 있는 정상 데이터가 없습니다.'); return; }
    const name = `fallen_lineage_slot${id}_${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const d = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (d) { await d.save({ filename: name, data: json }); G.ui.toast('EXPORT 완료: ' + name); return; }
    } catch (e) { G.ui.toast('파일 저장이 취소되었거나 실패했습니다.'); return; }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    G.ui.toast('EXPORT: ' + name);
  }
  async onImportFile() {
    const f = $('import-file').files && $('import-file').files[0]; if (!f || !this.sel) return;
    if (f.size > 2e6) { this.G.ui.toast('파일이 너무 큽니다.'); return; }
    const res = parseImport(await f.text(), this.sel);
    if (res.error) { audio.play('deny'); this.G.ui.toast('IMPORT 실패: ' + res.error); return; }
    this.pending = { kind: 'import', res, file: f.name }; this.render();
  }
}
export { SLOT_IDS, saveStatus };
