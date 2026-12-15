// Interactive tutorial: each step is completed by actually doing the thing (moving, talking, aiming, throwing, dodging…),
// shown in a small coach panel that never blocks play. Progress lives in the save slot (save.tut), so every slot has its own.
import { input } from './input.js';
import { audio } from './audio.js';
import { keyName } from './keys.js';

const $ = id => document.getElementById(id);
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ctx: where the step can appear. need: steps that must be finished first. glow: element to highlight.
// start(G) captures a baseline; done(G, b, T) returns true once the player has done it. ok: shows a "확인" button (info step).
const STEPS = [
  { id: 'move', ctx: ['explore'], title: '걷기', pc: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 또는 방향키로 마을을 걸어 보세요.', touch: '왼쪽 아래 <b>조이스틱</b>을 끌어서 걸어 보세요.', glow: 'joy',
    start: G => ({ d: 0, x: G.explore.p.x, z: G.explore.p.z }), done: (G, b) => { const p = G.explore.p; b.d += Math.hypot(p.x - b.x, p.z - b.z); b.x = p.x; b.z = p.z; return b.d > 3; }, prog: b => Math.min(1, b.d / 3) },
  { id: 'run', ctx: ['explore'], need: ['move'], title: '달리기', pc: '<kbd>Shift</kbd>를 누른 채 이동하면 달립니다. 달려 보세요.', touch: '조이스틱을 <b>끝까지</b> 밀면 달립니다.', glow: 'joy',
    start: G => ({ d: 0, x: G.explore.p.x, z: G.explore.p.z }), done: (G, b) => { const p = G.explore.p, dd = Math.hypot(p.x - b.x, p.z - b.z); if (input.axes().run) b.d += dd; b.x = p.x; b.z = p.z; return b.d > 3; }, prog: b => Math.min(1, b.d / 3) },
  { id: 'talk', ctx: ['explore'], need: ['run'], title: '대화와 조사', pc: '사람이나 물건 가까이 가면 <kbd>E</kbd> 안내가 뜹니다. <kbd>E</kbd>를 눌러 말을 걸어 보세요. 머리 위 <b style="color:#ffd860">!</b>는 퀘스트입니다.', touch: '사람 가까이 가서 오른쪽 아래 <b>E 버튼</b>을 눌러 말을 걸어 보세요. 머리 위 <b style="color:#ffd860">!</b>는 퀘스트입니다.', glow: 't-act',
    start: () => ({ seen: false }), done: (G, b) => { if (G.dialogOpen) b.seen = true; return b.seen && !G.dialogOpen; }, hideInDialog: false },
  { id: 'menu', ctx: ['explore'], need: ['talk'], title: '메뉴', pc: '<kbd>Esc</kbd> 또는 <kbd>M</kbd>으로 메뉴를 열어 보세요. 장비·대장간·퀘스트·지도·설정·저장 슬롯이 모두 여기 있습니다. 다시 누르면 닫힙니다.', touch: '왼쪽 아래 <b>☰ 버튼</b>으로 메뉴를 열어 보세요. 장비·퀘스트·지도·설정·저장 슬롯이 여기 있습니다.', glow: 'btn-menu',
    start: () => ({ seen: false }), done: (G, b) => { if (G.menuOpen) b.seen = true; return b.seen && !G.menuOpen; }, showInMenu: true },
  { id: 'goal', ctx: ['explore'], need: ['menu'], title: '훈련장으로', pc: '이제 던지는 법을 배울 차례입니다. 마을의 <b>훈련 교관 카즈</b>에게 말을 걸어 훈련장에 들어가 보세요. 오른쪽 위 퀘스트 창과 미니맵이 길을 알려 줍니다.', touch: null, glow: 'hud-quest',
    start: () => ({}), done: G => G.mode === 'range' || G.mode === 'battle', ok: '나중에' },
  // ---- throwing basics: first time in the range or a battle ----
  { id: 'aim', ctx: ['range', 'battle'], title: '조준', pc: '화면을 <b>누른 채 뒤로 당기면</b> 각도와 세기가 정해집니다 (멀리 당길수록 세게). 키보드로는 {angUp}/{angDown} 각도, {powDown}/{powUp} 세기.', touch: '화면을 <b>누른 채 뒤로 당겨</b> 조준하세요. 멀리 당길수록 세게, 아래로 당길수록 높이 던집니다.', glow: 'b-aim',
    start: G => ({ a: G.scene.angle, p: G.scene.power }), done: (G, b) => input.aiming || Math.abs(G.scene.angle - b.a) > 3 || Math.abs(G.scene.power - b.p) > .05 },
  { id: 'throw', ctx: ['range', 'battle'], need: ['aim'], title: '투척', pc: '손을 떼거나 {throw} 키를 누르면 던집니다. 점선이 예상 궤적이고, 칼은 바람의 영향을 받습니다.', touch: '손가락을 떼거나 <b>투척 버튼</b>을 누르면 던집니다. 점선이 예상 궤적입니다.', glow: 'bb-throw',
    start: G => ({ n: G.save.stats.throws }), done: (G, b) => G.save.stats.throws > b.n },
  { id: 'hit', ctx: ['range', 'battle'], need: ['throw'], title: '명중시키기', pc: '<b>칼끝이 먼저</b> 꽂혀야 명중입니다. 각도가 잘 맞을수록 <b style="color:#ffe9a3">PERFECT</b> › GREAT › GOOD 순으로 강해집니다. 한 번 맞혀 보세요.', touch: null,
    start: G => ({ n: hitCount(G) }), done: (G, b) => hitCount(G) > b.n, ok: '건너뛰기' },
  // ---- combat: first battle ----
  { id: 'dodge', ctx: ['battle'], need: ['throw'], title: '회피', pc: '적이 <b style="color:#ff9a8a">빨갛게 깜빡이며 「!」</b>를 띄우면 공격 신호입니다. 그때 {dodge} 키로 회피하세요 (약 0.5초 무적). {right} 이동 중이면 앞으로 구르고, {left} 이동 중이거나 서 있으면 뒤로 물러납니다.', touch: '적이 <b style="color:#ff9a8a">빨갛게 깜빡이며 「!」</b>를 띄우면 <b>회피 버튼</b>을 누르세요 (약 0.5초 무적). ▶를 누른 채 회피하면 앞으로 구릅니다.', glow: 'bb-dodge',
    start: () => ({}), done: G => G.scene.player.state === 'dodge' },
  { id: 'weak', ctx: ['battle'], need: ['dodge'], title: '약점과 갑옷', pc: '위쪽 적 정보에 <b>약점</b>이 적혀 있습니다. 약점에 맞히면 피해가 1.8~2.4배, 갑옷 부위는 칼이 튕겨 나갑니다. 레벨이 오르고 대장간에서 강화할수록 공격력이 오릅니다.', touch: null, glow: 'b-enemy',
    start: () => ({}), done: () => false, ok: '알겠어요', auto: 14 },
  // ---- bosses ----
  { id: 'tele', ctx: ['boss'], title: '보스의 공격 예고', pc: '보스 공격은 먼저 <b style="color:#ff7a6a">바닥의 빨간 띠</b>로 예고됩니다. 띠의 범위가 실제로 맞는 범위이고, 띠가 다 차오르면 공격이 들어옵니다. 띠 밖으로 나가거나 그 순간 회피하세요. 가짜 공격(페인트)도 있으니 끝까지 보세요.', touch: null,
    start: () => ({}), done: () => false, ok: '알겠어요', auto: 16 },
  { id: 'phase', ctx: ['boss'], need: ['tele'], title: '페이즈와 재도전', pc: '보스는 HP 75%, 50%, 25%에서 <b>페이즈가 바뀌며</b> 새 공격을 씁니다. 전환하는 2초 동안은 칼이 튕깁니다. PHASE 3부터는 몸이 단단해지니 큰 공격 뒤의 <b style="color:#7af0ff">약점 노출</b>을 노리세요. 져도 괜찮아요. 같은 보스에게 질 때마다 다음 도전에서 보스의 피해가 10%씩(최대 30%) 줄어듭니다.', touch: null,
    start: () => ({}), done: () => false, ok: '알겠어요', auto: 16 },
  // ---- back in the world ----
  { id: 'save', ctx: ['explore'], need: ['throw'], title: '저장', pc: '게임은 레벨업·보상·보스 처치·지역 이동 같은 중요한 순간마다 <b>자동 저장</b>되고, 성공하면 화면 위에 <b style="color:#bff0c8">SAVED</b>가 잠깐 뜹니다. 메뉴 › 설정 › <b>슬롯 관리</b>에서 5개 슬롯과 파일 내보내기·가져오기를 쓸 수 있습니다.', touch: null,
    start: () => ({}), done: () => false, ok: '튜토리얼 끝!', auto: 20 },
];
const hitCount = G => (G.scene && G.scene.stats ? G.scene.stats.hits : 0) + (G.scene && G.scene.hits || 0);

export class Tutorial {
  constructor(G) {
    this.G = G; this.cur = null; this.b = null; this.t = 0; this.doneT = 0;
    const el = this.el = document.createElement('div'); el.id = 'tut'; el.className = 'hidden'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    $('app') ? $('app').appendChild(el) : document.body.appendChild(el);
    el.addEventListener('click', e => { const a = e.target.closest('[data-tut]'); if (!a) return; e.stopPropagation(); const k = a.dataset.tut; if (k === 'ok' || k === 'skip') this.finish(this.cur, k === 'skip'); else if (k === 'off') this.setOff(true); });
    el.addEventListener('pointerdown', e => e.stopPropagation());
  }
  get state() { const s = this.G.save; if (!s) return null; if (!s.tut || typeof s.tut !== 'object') s.tut = { done: {}, off: false }; if (!s.tut.done) s.tut.done = {}; return s.tut; }
  // A slot saved before the tutorial existed and already past the start does not get the tutorial forced on it.
  initFor(save, fresh) { if (!save.tut || typeof save.tut !== 'object') save.tut = { done: {}, off: !fresh && (save.level > 1 || (save.bosses || []).length > 0) }; this.cur = null; }
  setOff(off) { const st = this.state; if (!st) return; st.off = off; this.cur = null; this.hide(); this.G.persist('settings'); if (off) this.G.ui.toast('튜토리얼을 껐습니다. 메뉴 › 설정에서 다시 켤 수 있습니다.'); }
  restart() { const st = this.state; if (!st) return; st.done = {}; st.off = false; this.cur = null; this.G.persist('settings'); this.G.ui.toast('튜토리얼을 처음부터 다시 시작합니다.'); }
  count() { const st = this.state; return { n: st ? STEPS.filter(s => st.done[s.id]).length : 0, total: STEPS.length }; }
  ctxNow() { const G = this.G; if (G.mode === 'explore' && G.explore) return ['explore']; if ((G.mode === 'battle' || G.mode === 'range') && G.scene) { const c = [G.mode]; if (G.mode === 'battle' && G.scene.isBoss) c.push('boss'); return c; } return []; }
  pick() { const st = this.state, ctx = this.ctxNow(); return STEPS.find(s => !st.done[s.id] && s.ctx.some(c => ctx.includes(c)) && (s.need || []).every(n => st.done[n])) || null; }
  finish(step, skipped) {
    if (!step) return; const st = this.state; st.done[step.id] = skipped ? 'skip' : Date.now(); this.doneT = .9; this.flash = skipped ? null : step; this.cur = null;
    if (!skipped) audio.play('confirm');
    if (STEPS.every(s => st.done[s.id])) setTimeout(() => this.G.ui.toast('튜토리얼 완료! 이제 모험을 떠나 보세요.'), 900);
    this.G.autosave ? this.G.autosave('tutorial') : this.G.persist('tutorial');
  }
  hide() { this.el.classList.add('hidden'); this.glow(null); }
  glow(id) { if (this.glowId === id) return; if (this.glowId && $(this.glowId)) $(this.glowId).classList.remove('tut-glow'); this.glowId = id; if (id && $(id)) $(id).classList.add('tut-glow'); }
  update(dt) {
    const G = this.G, st = this.state;
    if (!st || st.off || !G.slot || G.mode === 'title') { this.hide(); return; }
    const resOpen = !$('result').classList.contains('hidden');
    if (this.doneT > 0) { this.doneT -= dt; if (this.flash && !G.busy) this.render(this.flash, true); else this.hide(); if (this.doneT <= 0) this.flash = null; return; }
    // the current step is checked first, even behind a result screen or right after the scene changed (e.g. "go to the range" completes by entering it)
    if (this.cur && !G.busy) { let ok = false; try { ok = this.cur.done(G, this.b, this); } catch { ok = false; } if (ok) { this.finish(this.cur, false); return; } }
    if (G.busy || G.inScene || resOpen || G.slotsOpen || G.forging) { this.hide(); return; }
    if (this.cur && !this.cur.ctx.some(c => this.ctxNow().includes(c))) this.cur = null; // left that place
    if (!this.cur) { this.cur = this.pick(); if (!this.cur) { this.hide(); return; } this.b = this.cur.start(G) || {}; this.t = 0; this.shownT = 0; }
    const s = this.cur; this.t += dt;
    const blockedUi = G.menuOpen || G.dialogOpen;
    if (s.auto && !blockedUi && (this.shownT += dt) > s.auto) { this.finish(s, false); return; }
    if (blockedUi) { this.hide(); return; }
    this.render(s, false);
  }
  render(s, complete) {
    const { n, total } = this.count(); const key = s.id + '|' + complete + '|' + Math.round((s.prog ? s.prog(this.b) : 0) * 20);
    this.el.className = 'tut-' + (this.G.mode === 'explore' ? 'explore' : 'battle') + (complete ? ' done' : '');
    this.glow(complete ? null : s.glow || null);
    if (this.key === key) return; this.key = key;
    const K = this.G.keys(); const text = ((isTouch && s.touch) || s.pc).replace(/\{(\w+)\}/g, (_, a) => `<kbd>${esc(keyName(K[a]))}</kbd>`);
    const p = s.prog ? s.prog(this.b) : null;
    this.el.innerHTML = `<div class="tut-h"><span class="tut-n">튜토리얼 ${Math.min(total, n + (complete ? 0 : 1))}/${total}</span><b>${esc(s.title)}</b>${complete ? '<span class="tut-ok">✓ 완료!</span>' : ''}</div>`
      + (complete ? '' : `<div class="tut-t">${text}</div>${p !== null ? `<div class="tut-bar"><i style="width:${Math.round(p * 100)}%"></i></div>` : ''}<div class="tut-b">${s.ok ? `<button data-tut="ok" class="tut-main">${esc(s.ok)}</button>` : ''}${s.ok ? '' : '<button data-tut="skip">이 단계 건너뛰기</button>'}<button data-tut="off">튜토리얼 끄기</button></div>`);
  }
}
