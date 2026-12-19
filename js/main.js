// Game controller: boot, input, game state, quests, rewards, transitions, main loop.
import './rigpads.js';
import './art_a.js';
import './art_b.js';
import './art_boss.js';
import { AWAKE, AWAKENED, STAGES10, stageOfRegion, stageProgress, altarLock, checkBestiary } from './bestiary.js';
import { ATK } from './battle.js';
import { STYLES } from './bossai.js';
import { ARENAS } from './arenas.js';
import { afterWin, meet, codexAction, finale } from './codex.js';
import { Engine } from './engine.js';
import { THEMES } from './world.js';
import { Explore } from './explore.js';
import { Battle } from './battle.js';
import { Range } from './range.js';
import { UI } from './ui.js';
import { audio } from './audio.js';
import { input, installInput } from './input.js';
import { makeCharSheet } from './sprites.js';
import { writeSave, defaultSave, status as saveStatus, watchOtherTabs, restoreBackup, backupInfo, migrateLegacy, loadSettings, saveSettings, loadSlot, selectSlot, createSlot, onSaveState, storageWorks, slotSummary } from './save.js';
import { cloud, initCloud, push as cloudPush, pushDelete, pull as cloudPull, cloudLabel } from './cloud.js';
import { MenuScene } from './menu.js';
import { Intro } from './intro.js';
import { forgeLogo } from './logo.js';
import { SlotScreen } from './slots.js';
import { forgeAttempt, playForge, attackOf, ForgeFlow } from './forge.js';
import { TrainingFlow } from './training.js';
import { DEFAULT_KEYS, cleanKeys, rebind, keyName, actionName } from './keys.js';
import { Tutorial } from './tutorial.js';
import { DevMode } from './devmode.js';
import { Story } from './story.js';
import { gearBonusOf } from './data.js';
import { ACCESSORIES, FORGE_SHOP, KNIVES, OUTFITS, HATS, CAPES, MATERIALS, MONSTERS, BOSSES, REGIONS, NPCS, QUESTS, TITLES, ACHIEVEMENTS, MODES, DISTANCES, challengeLevel, regionById, regionIndex, gateOpen, regionTier, xpForLevel, maxHpFor, FIELD_XP_MUL, levelAtkMul, bossAssist } from './data.js';

const $ = id => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);
const wait = ms => new Promise(r => setTimeout(r, ms));
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

// ---------------- input ----------------
// All keyboard/joystick state lives in input.js (single listener set, per-key state, safe resets).
installInput(() => audio.init());
input.onJoyRelease = () => { const k = document.getElementById('joy-knob'); if (k) k.style.transform = ''; };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.scene && !G.scene.ended && !G.dialogOpen && !G.busy) G.pause(); });
// Buttons must not keep focus, otherwise Space/Enter re-click them during play.
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && b.id !== 'forge-ok' && b.id !== 'res-ok') b.blur(); }, true);

// ---------------- game object ----------------
const G = {
  engine: null, save: null, ui: null, mode: 'boot', scene: null, explore: null, playerSheet: null,
  dialogOpen: false, menuOpen: false, busy: false, hudT: 0, saveT: 0, regenT: 0, exitT: 0,
  slot: null, slotsOpen: false, forge: new ForgeFlow(), training: new TrainingFlow(),
  keys() { const st = this.save.settings; if (this._kSrc !== st.keys) { st.keys = this._kSrc = cleanKeys(st.keys); } return st.keys; },
  inScene: false, stage: null, oldFinale() { return finale(this); },
  blocked() { return this.inScene || this.dialogOpen || this.menuOpen || this.busy || this.slotsOpen || this.mode !== 'explore'; },
  maxHp() { return maxHpFor(this.save.level) + this.gearBonus().hp; },
  gearBonus() { return gearBonusOf(this.save && this.save.equipped); },
  knifeAttack() { return Math.round(attackOf(this.save, this.save.equipped.knife) * levelAtkMul(this.save.level)); },
  abilityCtx() { const k = KNIVES.find(x => x.id === this.save.equipped.knife); const a = ACCESSORIES.find(x => x.id === this.save.equipped.acc); return { knife: (k && k.ability) || null, acc: (a && a.ability) || null }; },
  secLog(type, d, ok = true) { const L = this.save.log; L.push({ t: Date.now(), type, d, ok }); if (L.length > 120) L.splice(0, L.length - 120); },
  atForge() { return this.mode === 'explore' && this.menuOpen && !!(this.ui.ctx && this.ui.ctx.smith) && this.explore && this.explore.id === 'village'; },
  // skip = show the result at once. Both ways run the same single attempt (forgeAttempt), already saved when its result appears.
  async enhance(id, skip = false) {
    if (this.forging || this.forge.state !== 'READY') return;
    if (!this.atForge()) { audio.play('deny'); this.ui.toast('대장장이 하르가에게 말을 걸어야 강화할 수 있습니다.'); return; }
    if (saveStatus.readOnly) { audio.play('deny'); this.ui.toast('다른 탭에서 게임이 실행 중이라 강화할 수 없습니다.'); return; }
    const t = Date.now(); if (t - (this._lastForge || 0) < 700) { this.secLog('rate_limit', { what: 'forge' }, false); return; }
    if (!this.forge.to('PROCESSING')) return; this._lastForge = t; this.forging = true;
    const k = KNIVES.find(x => x.id === id); const res = forgeAttempt(this, id, this.ui.fo);
    if (res.error) { audio.play('deny'); this.ui.toast(res.error); this.forge.to('IDLE'); this.forging = false; this.ui.render(); return; }
    this.forge.to(res.result === 'success' ? 'SUCCESS' : 'FAILURE');
    const need = { lucky: 'lucky_stone', safe: 'safe_scroll', prot: 'prot_stone', guard: 'guard_scroll' };
    for (const key in need) if ((this.save.materials[need[key]] || 0) < 1) this.ui.fo[key] = false;
    input.reset('forge'); const next = await playForge(res, k, { skip, onResult: () => this.forge.to('RESULT') }); input.reset('forge-done');
    if (res.result === 'destroy') { this.ui.fo.knife = this.save.equipped.knife; this.ui.toast(`${k.name}이(가) 파괴되었습니다.`); }
    // CONTINUE only redraws the page at the confirmed level (a new attempt needs a new click); EXIT leaves the smith.
    this.forge.to(next === 'exit' ? 'CLOSED' : 'IDLE'); this.forging = false; this.checkAch(); this.persist('forge');
    if (next === 'exit') this.ui.closeMenu(); else this.ui.render(); this.ui.hud();
  },
  pause() {
    if (!this.scene || this.scene.ended || this.dialogOpen || this.busy) return; input.reset('pause');
    if (this.scene.isStory) { this.ui.dialog('일시정지', ['게임이 멈췄습니다.'], ['계속하기']).then(() => input.reset('resume')); return; }
    this.ui.dialog('일시정지', ['게임이 멈췄습니다.'], ['계속하기', this.mode === 'battle' ? (this.scene.cfgMain?.challenge ? '포기하기' : '도망치기') : '그만두기']).then(k => { input.reset('resume'); if (k === 1) this.flee(); });
  },
  playerLook() { return this.lookOf(this.save.equipped); },
  lookOf(e) {
    e = { outfit: 'traveler', hat: 'none', cape: 'none', ...(e || {}) }; const o = OUTFITS.find(x => x.id === e.outfit) || OUTFITS[0]; const h = HATS.find(x => x.id === e.hat); const c = CAPES.find(x => x.id === e.cape);
    return { skin: '#f2c9a2', hair: '#5a3620', hairStyle: 'short', main: o.main, sec: o.sec, pants: o.pants, boots: '#3a2818', cape: c && c.id !== 'none' ? c.color : null, hat: h && h.id !== 'none' ? h.id : 'none', hatColor: h && h.color, knife: true };
  },
  refreshPlayer() { this.playerSheet = makeCharSheet(this.playerLook()); if (this.explore) this.explore.actor.setSheet(this.playerSheet); if (this.menu) this.menu.setHero(this.playerSheet); },
  inTown() { return this.explore && (this.explore.id === 'village' || this.explore.id === 'western'); },
  monName(id) { return MONSTERS[id]?.name || BOSSES[id]?.ko || id; },
  // ---------- progression ----------
  addXP(n) {
    const s = this.save; s.xp += Math.round(n); let up = false;
    while (s.xp >= xpForLevel(s.level)) { s.xp -= xpForLevel(s.level); s.level++; up = true; }
    if (up) {
      s.hp = this.maxHp(); audio.play('levelup'); this.ui.banner('LEVEL UP', `레벨 ${s.level} 달성 · 최대 체력 ${this.maxHp()}`);
      for (const k of KNIVES) if (k.how.level && !k.how.shop && !k.how.craft && s.level >= k.how.level && !s.knives.includes(k.id)) { s.knives.push(k.id); this.ui.toast(`새로운 칼 획득: ${k.name}`); }
      const nextR = REGIONS.find(r => r.req === s.level); if (nextR) this.ui.toast(`${nextR.ko} 권장 레벨 도달`);
      this.autosave('levelup');
    }
    this.checkAch();
  },
  addCoins(n) { this.save.coins += Math.round(n); },
  addMat(id, n = 1) { const s = this.save; s.materials[id] = (s.materials[id] || 0) + n; if (!s.codexSeen.includes(id)) s.codexSeen.push(id); this.questEvent('collect'); this.autosave('item'); },
  checkAch() {
    const s = this.save;
    for (const a of ACHIEVEMENTS) if (!s.achievements.includes(a.id) && a.check(s)) {
      s.achievements.push(a.id); audio.play('confirm'); this.ui.toast(`업적 달성: ${a.name}`);
      if (a.title && !s.owned.titles.includes(a.title)) { s.owned.titles.push(a.title); this.ui.toast(`칭호 획득: 「${TITLES[a.title]}」`); }
    }
  },
  // Saves only the slot being played; never runs on the title screen. Returns true only after a verified write.
  persist(reason = 'auto') {
    if (!this.slot || !this.save || this.mode === 'title' || this.mode === 'boot') return false;
    clearTimeout(this._asT); this._asT = null;
    this.save.pos = this.explore && this.mode === 'explore' ? [this.explore.p.x, this.explore.p.z] : this.save.pos; return writeSave(this.save, reason);
  },
  // Coalesces bursts (several items + level up in one frame) into a single write.
  autosave(reason) { if (!this.slot) return; clearTimeout(this._asT); this._asT = setTimeout(() => { this._asT = null; this.persist(reason); }, 350); },
  // ---------- quests ----------
  qstate(id) { return this.save.quests[id]; },
  questAvailable(q) { return !this.save.quests[q.id] && (!q.req || this.save.quests[q.req]?.state === 'done'); },
  npcQuestState(npc) {
    if (QUESTS.some(q => q.giver === npc && this.qstate(q.id)?.state === 'ready')) return 'ready';
    if (QUESTS.some(q => q.giver === npc && this.questAvailable(q))) return 'new';
    return null;
  },
  acceptQuest(q) {
    const s = this.save; s.quests[q.id] = { state: 'active', prog: 0 }; const o = q.obj;
    if (o.type === 'boss' && gateOpen(s, REGIONS.find(r => r.boss === o.id))) s.quests[q.id].state = 'ready';
    if (o.type === 'flag' && s.flags[o.flag]) s.quests[q.id].state = 'ready';
    if (o.type === 'challenge' && s.challenge >= o.level) s.quests[q.id].state = 'ready';
    if (o.type === 'collect' && (s.materials[o.mat] || 0) >= o.count) s.quests[q.id].state = 'ready';
    audio.play('confirm'); this.ui.toast(`퀘스트 수락: ${q.title}`); this.afterQuestChange();
  },
  questEvent(type, d = {}) {
    const s = this.save;
    for (const q of QUESTS) {
      const st = s.quests[q.id]; if (!st || st.state !== 'active') continue; const o = q.obj; let done = false;
      if (o.type !== type && !(type === 'kill' && o.type === 'killAny')) continue;
      switch (o.type) {
        case 'mode': done = d.mode === o.mode; break;
        case 'boss': done = d.id === o.id; break;
        case 'kill': if (d.mon === o.mon) { st.prog++; done = st.prog >= o.count; } break;
        case 'killAny': if (d.region === o.region) { st.prog++; done = st.prog >= o.count; } break;
        case 'perfect': st.prog++; done = st.prog >= o.count; break;
        case 'collect': done = (s.materials[o.mat] || 0) >= o.count; break;
        case 'distHit': done = d.dist >= o.dist; break;
        case 'chest': st.prog++; done = st.prog >= o.count; break;
        case 'flag': done = d.flag === o.flag; break;
        case 'challenge': done = d.level >= o.level; break;
      }
      if (done) { st.state = 'ready'; audio.play('confirm'); this.ui.toast(`퀘스트 목표 달성: ${q.title} — ${NPCS[q.giver].name}에게 보고하자`); this.afterQuestChange(); }
    }
  },
  afterQuestChange() { if (this.explore) this.explore.updateMarks(); this.ui.hud(); },
  completeQuest(q) {
    const s = this.save; const st = s.quests[q.id]; if (!st || st.state !== 'ready') return;
    if (q.obj.type === 'collect') s.materials[q.obj.mat] = Math.max(0, (s.materials[q.obj.mat] || 0) - q.obj.count);
    st.state = 'done'; const r = q.rw; this.secLog('reward', { quest: q.id });
    if (r.coins) this.addCoins(r.coins); if (r.mat) this.addMat(r.mat[0], r.mat[1]);
    if (r.title && !s.owned.titles.includes(r.title)) s.owned.titles.push(r.title);
    if (r.hat && !s.owned.hats.includes(r.hat)) s.owned.hats.push(r.hat);
    audio.play('victory'); this.ui.banner(q.main ? 'MAIN QUEST COMPLETE' : 'QUEST COMPLETE', `${q.title} · ${this.rewardText(r)}`);
    if (r.xp) this.addXP(r.xp);
    this.afterQuestChange(); this.persist('reward');
  },
  rewardText(r) { const p = []; if (r.xp) p.push(`${r.xp} XP`); if (r.coins) p.push(`${r.coins} 코인`); if (r.mat) p.push(`${MATERIALS[r.mat[0]].name}×${r.mat[1]}`); if (r.title) p.push(`칭호 「${TITLES[r.title]}」`); if (r.hat) p.push(HATS.find(h => h.id === r.hat).name); return p.join(', '); },
  questProgressText(q) {
    const st = this.save.quests[q.id]; if (!st) return `${NPCS[q.giver].name}에게 말을 걸자 (${regionById(this.npcRegion(q.giver))?.ko || ''})`;
    if (st.state === 'done') return '완료'; if (st.state === 'ready') return `${NPCS[q.giver].name}에게 보고하기`;
    const o = q.obj; const s = this.save;
    switch (o.type) {
      case 'mode': return `훈련장에서 ${MODES.find(m => m.id === o.mode).name} 모드 완료`;
      case 'boss': return `${BOSSES[o.id].ko} 처치`;
      case 'kill': return `${this.monName(o.mon)} ${st.prog}/${o.count}`;
      case 'killAny': return `${regionById(o.region).ko} 몬스터 ${st.prog}/${o.count}`;
      case 'perfect': return `PERFECT ${st.prog}/${o.count}`;
      case 'collect': return `${MATERIALS[o.mat].name} ${Math.min(o.count, s.materials[o.mat] || 0)}/${o.count}`;
      case 'distHit': return `${o.dist}m 이상 거리 명중`;
      case 'chest': return `보물 상자 ${st.prog}/${o.count}`;
      case 'flag': return '숨겨진 방 찾기';
      case 'challenge': return `챌린지 LEVEL ${o.level} 클리어 (현재 ${s.challenge})`;
    }
    return '';
  },
  npcRegion(npc) { return { elder: 'village', merchant: 'village', smith: 'village', innkeeper: 'village', trainer: 'village', villager1: 'village', villager2: 'village', hunter: 'forest', guide_bridge: 'bridge', sheriff: 'western', saloon: 'western', climber: 'cliff', snowsage: 'snow', scholar: 'ruins', fairy: 'magic', dragonknight: 'dragon', wanderer: 'abyss' }[npc]; },
  trackedQuest() {
    const s = this.save; const act = QUESTS.filter(q => s.quests[q.id] && s.quests[q.id].state !== 'done');
    return act.find(q => q.main) || act[0] || QUESTS.find(q => q.main && this.questAvailable(q)) || null;
  },
  // ---------- regions ----------
  regionUnlocked(id) {
    const i = regionIndex(id); if (i <= 0) return true; if (REGIONS[i].side) return this.save.discovered.includes(REGIONS[i].side) && this.save.level >= REGIONS[i].req; const prev = REGIONS[i - 1];
    return gateOpen(this.save, prev) && this.save.level >= REGIONS[i].req;
  },
  lockReason(id) {
    const i = regionIndex(id); const prev = REGIONS[i - 1]; const r = REGIONS[i];
    if (!r.side && !gateOpen(this.save, prev)) { const b = BOSSES[prev.boss]; return `${regionById(b.region).ko}의 제단에서 보스 「${b.ko}」를 쓰러뜨려야 길이 열린다. (그곳의 몬스터를 8마리, 4종 이상 처치하면 제단이 깨어난다)`; }
    return `${r.ko}에 들어가려면 Lv ${r.req} 이상이 필요하다. (현재 Lv ${this.save.level})`;
  },
  regionProgress(id) {
    const m = this.save.regionMeta && this.save.regionMeta[id]; if (!m) return this.save.discovered.includes(id) ? 10 : 0; const s = this.save;
    const tot = m.c.length + m.l.length + (m.b ? 1 : 0) + 1; const done = 1 + m.c.filter(c => s.chests.includes(c)).length + m.l.filter(l => s.landmarks.includes(l)).length + (m.b && s.bosses.includes(m.b) ? 1 : 0);
    return Math.round(done / tot * 100);
  },
  async tryExit(side) {
    if (this.busy || this.exitT > 0) return; const E = this.explore; if (E.reg.side) { if (side === 'west') await this.enterRegion(E.reg.side, 'portal'); return; } const i = regionIndex(E.id) + (side === 'east' ? 1 : -1);
    const pushBack = () => { E.p.x = side === 'east' ? E.map.W - 1.4 : 1.4; };
    if (i < 0 || i >= REGIONS.length || REGIONS[i].side) { pushBack(); return; }
    const to = REGIONS[i]; if (await this.story.hold(to.id)) { pushBack(); this.exitT = 1.5; return; }
    if (!this.regionUnlocked(to.id)) { pushBack(); this.exitT = 1.5; audio.play('deny'); await this.ui.dialog('???', [this.lockReason(to.id)]); return; }
    await this.enterRegion(to.id, side === 'east' ? 'west' : 'east');
  },
  async enterRegion(id, from, keepPos) {
    this.busy = true; await this.fade(true);
    const pos = keepPos && this.explore ? [this.explore.p.x, this.explore.p.z] : null;
    if (this.explore) this.explore.dispose();
    this.save.region = id; if (!keepPos) this.save.pos = null; else this.save.pos = pos;
    this.explore = new Explore(this, id, keepPos ? undefined : from);
    const E = this.explore; this.save.regionMeta = this.save.regionMeta || {};
    this.save.regionMeta[id] = { c: E.map.chests.map(c => c.id), l: E.map.landmarks.map(l => l.id), b: E.reg.boss };
    this.useExplore();
    let first = false; if (!this.save.discovered.includes(id)) { this.save.discovered.push(id); first = true; }
    void 0; this.persist(first ? 'world' : 'checkpoint'); await wait(80); await this.fade(false); this.busy = false; this.exitT = 1;
    if (!keepPos) this.ui.banner(E.reg.name, E.reg.ko + (first ? ' · 새로운 지역 발견' : ''));
    if (first && id !== 'village') { this.addXP(Math.round(30 + regionTier(id) * 15)); this.checkAch(); }
    if (!keepPos && from !== 'force') await this.story.lock(() => this.story.onEnter(id));
  },
  useExplore() {
    const E = this.explore; this.mode = 'explore'; this.scene = null; this.engine.use(E.scene, E.cam); this.engine.look(THEMES[E.id].grade);
    audio.setMusic(E.reg.music); audio.setAmbient(THEMES[E.id].amb || {});
    show('hud', true); show('bhud', false); show('touch', isTouch); this.ui.hud(); this.story.sync();
  },
  discoverLandmark(l) { this.save.landmarks.push(l.id); audio.play('magic'); this.ui.toast(`명소 발견: ${l.name}`); this.addXP(20); this.ui.hud(); },
  // ---------- interaction ----------
  async interact(n) {
    if (!n || this.blocked()) return; const E = this.explore;
    if (n.kind === 'npc') return this.talk(n.n.id);
    if (n.kind === 'story') return this.story.usePoint(n.o);
    if (n.kind === 'chest') return this.openChest(n.c);
    if (n.kind === 'range' && this.story.dark) { await this.story.say('* 손에 칼이 없다.'); return; }
    if (n.kind === 'range') { const k = await this.ui.dialog('훈련장', ['표적이 줄지어 서 있다. 어떤 연습을 할까?'], ['게임 모드 선택', '그만두기']); if (k === 0) this.ui.openMenu('modes'); return; }
    if (n.kind === 'secret') {
      const s = n.s; if (this.save.flags[s.need]) { this.save.flags[s.id] = true; audio.play('break'); await this.ui.dialog('고대 유적', ['고대의 열쇠를 홈에 끼우자, 갈라진 벽이 무너져 내렸다!', '숨겨진 방으로 가는 길이 열렸다.']); this.questEvent('flag', { flag: s.id }); this.addXP(60); await this.enterRegion(E.id, null, true); }
      else await this.ui.dialog('갈라진 벽', ['벽에 열쇠 구멍 같은 홈이 파여 있다…', '이 유적 어딘가에 맞는 열쇠가 있을지도 모른다.']);
      return;
    }
    if (n.kind === 'portal') { if (await this.story.hold(n.to)) return; const r = regionById(n.to); if (!this.regionUnlocked(n.to)) { audio.play('deny'); await this.ui.dialog('닫힌 문', [this.lockReason(n.to)]); return; } const k = await this.ui.dialog(r.ko, [r.desc, `권장 Lv ${r.req}`], ['들어간다', '그만두기']); if (k === 0) await this.enterRegion(n.to, 'west'); return; }
    if (n.kind === 'altar') {
      E.refreshAltar(); const a = n.a, b = AWAKE[a.S.boss]; if (await this.story.lock(() => this.story.onAltar(a, b))) { await this.story.settle(); return; } if (a.lock) { audio.play('magic', .5); await this.ui.dialog('침묵하는 제단', ['차가운 돌 위에 빈자리가 하나 있다. 아직 아무도 대답하지 않는다.', a.lock]); return; }
      if (a.won) { const k = await this.ui.dialog('잠든 제단', [`「${b.ko}」의 흔적이 희미하게 남아 있다. 기억 속의 싸움을 다시 치를 수 있다. (보상 25%)`], ['다시 도전', '물러선다']); if (k === 0) this.startBattle({ boss: b.id, challenge: true }); return; }
      audio.play('magic', .7); E.fx.burst(a.x, E.heightAt(a.x, a.z) + 1.2, a.z, 40, { speed: 3, color: b.accent, size: .3, g: 0, life: 1.2 }); const seen = (this.save.bossSeen || []).includes(b.id);
      const k = await this.ui.dialog('깨어난 제단', [...(seen ? ['제단이 당신을 기억한다.'] : b.event), `STAGE ${b.stage} 보스 · ${seen ? `「${b.ko}」 · 약점: ${b.weak}` : '정체를 알 수 없는 기운'}`, `현재 체력 ${this.save.hp}/${this.maxHp()} · 제단에 손을 얹겠습니까?`], ['손을 얹는다', '물러선다']);
      if (k === 0) this.startBattle({ boss: b.id }); return;
    }
    if (n.kind === 'boss') {
      const b = BOSSES[n.m.id]; const k = await this.ui.dialog(b.ko, [`${b.name} — 강력한 기운이 느껴진다.`, `약점: ${b.weak}`, `현재 체력 ${this.save.hp}/${this.maxHp()} · 도전하겠습니까?`], ['도전한다', '물러선다']);
      if (k === 0) this.startBattle({ boss: n.m.id, field: n.m });
    }
  },
  async talk(id) {
    const s = this.save; audio.play('ui'); if (await this.story.lock(() => this.story.onTalk(id))) return;
    const amb = this.story.ambient(id), old = NPCS[id], npc = { ...old, name: this.story.npcName(id), lines: amb ? [amb] : old.lines }, told = this.story.told; // after a land has changed, its people say something new
    const ready = QUESTS.find(q => q.giver === id && s.quests[q.id]?.state === 'ready');
    if (ready) { await this.ui.dialog(npc.name, ['훌륭해! 정말 해냈구나.', `「${ready.title}」 완료!`]); this.completeQuest(ready); return; }
    const avail = QUESTS.find(q => q.giver === id && this.questAvailable(q));
    if (avail) {
      const k = await this.ui.dialog(npc.name, [...(told ? [] : npc.lines.slice(0, 1)), avail.desc, `보상: ${this.rewardText(avail.rw)}`], ['수락한다', '나중에']);
      if (k === 0) this.acceptQuest(avail); return;
    }
    const act = QUESTS.find(q => q.giver === id && s.quests[q.id]?.state === 'active');
    if (npc.role === 'shop') { const k = await this.ui.dialog(npc.name, npc.lines, ['상점 둘러보기', '괜찮아요']); if (k === 0) this.ui.openMenu('shop'); return; }
    if (npc.role === 'craft') { const k = await this.ui.dialog(npc.name, [...npc.lines, '강화는 확률이 공개돼 있다네. 결과는 망치를 내려치기 전에 정해지니, 다시 와도 바뀌지 않아.'], ['무기 강화', '제작 의뢰', '인벤토리 보기', '괜찮아요']); if (k === 0) this.ui.openMenu('forge', { smith: true }); if (k === 1) this.ui.openMenu('craft', { smith: true }); if (k === 2) this.ui.openMenu('inv'); return; }
    if (npc.role === 'inn') {
      const k = await this.ui.dialog(npc.name, npc.lines, ['쉬어간다 (체력 회복 · 저장)', '괜찮아요']);
      if (k === 0) { this.busy = true; await this.fade(true); s.hp = this.maxHp(); this.persist(); audio.play('magic'); await wait(500); await this.fade(false); this.busy = false; this.ui.toast('체력이 모두 회복되었다. 게임이 저장되었다.'); this.ui.hud(); }
      return;
    }
    if (npc.role === 'range') { const k = await this.ui.dialog(npc.name, npc.lines, ['게임 모드 선택', '괜찮아요']); if (k === 0) this.ui.openMenu('modes'); return; }
    if (told) return; // the story has just spoken: no small talk on top of it
    const lines = [npc.lines[Math.floor(Math.random() * npc.lines.length)]]; if (act) lines.push(`(진행 중: ${act.title} — ${this.questProgressText(act)})`);
    await this.ui.dialog(npc.name, lines);
  },
  openChest(c) {
    const s = this.save; const E = this.explore; if (s.chests.includes(c.id)) return; E.openChest(c); s.chests.push(c.id);
    const ri = regionTier(E.id); const got = [];
    if (c.key) { s.flags[c.key] = true; got.push('고대의 열쇠'); }
    const coins = Math.round(c.gold ? 250 + ri * 40 : 30 + ri * 22); this.addCoins(coins); got.push(`${coins} 코인`);
    const pool = [...new Set([...E.reg.mons, ...(stageOfRegion(E.id) ? stageProgress(s, stageOfRegion(E.id).n).unlocked.map(c => c.id) : [])].flatMap(m => MONSTERS[m].drops.map(d => d[0])))];
    if (pool.length) { const m = pool[Math.floor(Math.random() * pool.length)]; const n = c.gold ? 3 : 1 + (Math.random() < .5 ? 1 : 0); this.addMat(m, n); got.push(`${MATERIALS[m].name}×${n}`); }
    { const n = c.gold ? 3 : 1 + Math.floor(Math.random() * 2); this.addMat('forge_stone', n); got.push(`강화석×${n}`); }
    this.ui.toast('보물 상자: ' + got.join(', ')); this.addXP(15); this.questEvent('chest'); this.checkAch(); this.ui.hud(); this.persist();
  },
  // ---------- battles ----------
  async startBattle(cfg) {
    if (this.busy || this.story.dark) return; this.busy = true; audio.play(cfg.boss ? 'roar' : 'warn');
    const E = this.explore; const region = cfg.region || (cfg.challenge ? (BOSSES[cfg.boss].region || (REGIONS.find(r => r.boss === cfg.boss) || E.reg).id) : E.id); const awake = cfg.boss && BOSSES[cfg.boss].awakened;
    if (cfg.boss && !cfg.challenge && !awake) this.ui.banner(BOSSES[cfg.boss].name, BOSSES[cfg.boss].ko);
    await this.fade(true);
    if (cfg.challenge) this.save.hp = this.maxHp();
    let B; try { B = this.scene = new Battle(this, { region, monster: cfg.monster, boss: cfg.boss, rare: cfg.rare, challenge: cfg.challenge, onEnd: r => this.endBattle(cfg, r) }); }
    catch (e) { console.error('battle setup failed', e); this.scene = null; this.busy = false; await this.fade(false); this.ui.toast && this.ui.toast('전투를 시작하지 못했습니다'); return; } /* never leave the game locked behind a black fade */
    B.cfgMain = cfg; this.mode = 'battle'; this.engine.use(B.scene, B.cam); this.engine.look(THEMES[region].grade);
    { const k = B.musicKey(); if (k) audio.setMusic(k); else audio.stopMusic(); } const firstMeet = meet(this.save, B.def.id, B.rare);
    show('hud', false); show('touch', false); show('bhud', true); show('b-enemy', true); show('bb-dodge', true); this.ui.battleButtons(isTouch); $('bb-flee').textContent = cfg.challenge ? '포기' : '도망'; this.ui.prompt(null);
    await wait(60); await this.fade(false); this.busy = false;
    if (!cfg.boss && this.scene === B) this.ui.encounter(B.def, firstMeet, B.rare);
  },
  async endBattle(cfg, r) {
    const s = this.save; const B = r.battle; const def = B.def; const rows = [];
    if (r.win) {
      const kid = def.id; s.kills[kid] = (s.kills[kid] || 0) + 1; const reg = this.explore.id; s.regionKills[reg] = (s.regionKills[reg] || 0) + 1;
      let xp = cfg.boss ? def.xp : Math.round(def.xp * FIELD_XP_MUL), coins = def.coins; if (cfg.challenge) { xp = Math.round(xp * .25); coins = Math.round(coins * .25); }
      { const gb = this.gearBonus(); xp = Math.round(xp * (1 + gb.xp)); coins = Math.round(coins * (1 + gb.coin)); } /* outfit / hat / cape effects */
      const perfBonus = r.stats.perfect * 3; const cmb = B.maxCombo || 0; const comboBonus = cmb < 2 ? 0 : Math.round(cmb * 3 * (B.abil.acc === 'combo' ? 1.5 : 1)); const reap = B.ab.reap || 0;
      rows.push(['처치', cfg.boss ? def.ko : def.name], ['전투 시간', r.time.toFixed(1) + '초'], ['투척 / 명중 / PERFECT', `${r.stats.throws} / ${r.stats.hits} / ${r.stats.perfect}`], ['최대 콤보 / PERFECT 콤보', `${cmb} / ${B.maxPCombo || 0}`]);
      rows.push(['경험치', `+${xp + perfBonus + comboBonus}` + (comboBonus ? ` (콤보 +${comboBonus})` : '')], ['코인', `+${coins + reap}` + (reap ? ` (영혼 수확 +${reap})` : '')]);
      this.addCoins(coins + reap); xp += comboBonus;
      if (!cfg.challenge) { const n = cfg.boss ? 2 : Math.random() < .25 ? 1 : 0; if (n) { this.addMat('forge_stone', n); rows.push(['획득', `강화석 ×${n}`]); } if (cfg.boss && !s.bosses.includes(cfg.boss)) { this.addMat('prot_stone', 1); rows.push(['획득', '파괴 방지석 ×1']); } }
      if (!cfg.challenge) for (const [m, p] of def.drops) { const n = p >= 1 ? p : (Math.random() < p ? 1 : 0); if (n) { this.addMat(m, n); rows.push(['획득', `${MATERIALS[m].name}${MATERIALS[m].boss ? '★' : ''} ×${n}`]); } }
      if (cfg.boss) {
        const first = !s.bosses.includes(cfg.boss); cfg.firstWin = first; if (first) s.bosses.push(cfg.boss); if (!cfg.challenge && s.bossLoss) delete s.bossLoss[cfg.boss];
        const prev = s.bossTimes[cfg.boss]; if (!prev || r.time < prev) { s.bossTimes[cfg.boss] = r.time; if (prev) rows.push(['신기록', '최단 처치 시간 갱신!']); }
        if (cfg.challenge) { const best = Object.values(s.bossTimes).length; s.records.boss = { value: best, label: `${Object.keys(s.bossTimes).length}체 · 최단 ${Math.min(...Object.values(s.bossTimes)).toFixed(1)}s` }; }
        this.questEvent('boss', { id: cfg.boss });
        if (first) { const gi = REGIONS.findIndex(x => x.boss === cfg.boss), nx = gi < 0 ? null : REGIONS[gi + 1]; if (nx && !nx.side) rows.push(['길이 열림', `${nx.ko} (권장 Lv ${nx.req})`]); }
      }
      this.questEvent('kill', { mon: kid, region: reg });
      { const mc = s.stats.modeCombo; const key = cfg.challenge ? 'boss' : 'field'; mc[key] = Math.max(mc[key] || 0, B.maxCombo || 0); }
      afterWin(this, cfg, B, rows);
      this.checkAch(); this.addXP(xp + perfBonus); this.persist(cfg.boss ? 'boss' : 'battle');
      await this.ui.result(cfg.boss ? 'BOSS DEFEATED' : 'VICTORY', rows);
      if (cfg.boss && !cfg.challenge) { await this.story.lock(() => this.story.onBossWin(cfg.boss)); if (this.story.goHome) { if (this.scene) this.scene.dispose(); this.scene = null; $('grade').classList.add('hidden'); $('encounter').className = 'hidden'; await this.story.settle(); return; } }
      if (cfg.field) { const E = this.explore; E.mons = E.mons.filter(m => m !== cfg.field); E.scene.remove(cfg.field.grp); E.refill(); }
      this.explore.refreshAltar(); if (this.altarNews) { this.altarNews = false; this.ui.banner('ALTAR AWAKENED', '제단이 깨어났다 · 미니맵의 빛나는 점'); }
    } else {
      const lost = Math.floor(s.coins * .1); s.coins -= lost; const rowsL = [['패배', cfg.boss ? def.ko : def.name], ['잃은 코인', `-${lost}`]];
      if (cfg.boss && !cfg.challenge) { s.bossLoss = s.bossLoss || {}; s.bossLoss[cfg.boss] = Math.min(3, (s.bossLoss[cfg.boss] || 0) + 1); rowsL.push(['재도전 보정', `다음 도전에서 ${def.ko}의 공격 피해 -${Math.round(bossAssist(s.bossLoss[cfg.boss]) * 100)}%`]); }
      rowsL.push(['', `<i class="fall-line">${esc(this.story.nextFall())}</i>`]); rowsL.push(['', '정신을 잃고 지역 입구에서 깨어났다…']); this.persist('defeat');
      await this.ui.result('DEFEAT', rowsL, '일어서기');
      s.hp = Math.ceil(this.maxHp() * .5);
      if (cfg.field) cfg.field.stun = 3;
      if (!cfg.challenge) { const E = this.explore; const e = E.map.entry.west || E.map.entry.east; E.p.x = e[0] + 1.2; E.p.z = e[1]; }
    }
    if (cfg.challenge) s.hp = Math.max(s.hp, Math.ceil(this.maxHp() * .5));
    await this.leaveThrowScene();
  },
  async startRange(mode, level = 1) {
    if (this.busy) return; level = Math.max(1, Math.min(30, +level || 1, this.save.challenge + 1)); /* only unlocked stages */ this.busy = true; await this.fade(true); const region = this.explore.id;
    if (this.scene) { this.scene.dispose(); this.scene = null; $('grade').classList.add('hidden'); } /* coming straight from the previous level */ input.reset('range');
    if (mode === 'challenge') this.training.begin(level); else this.training.reset();
    const R = this.scene = new Range(this, { region, mode, level, onEnd: r => this.endRange(r) });
    this.mode = 'range'; this.engine.use(R.scene, R.cam); this.engine.look(THEMES[region].grade); audio.setMusic('range');
    show('hud', false); show('touch', false); show('bhud', true); show('b-enemy', false); show('bb-dodge', false); this.ui.battleButtons(false); $('bb-flee').textContent = '그만두기'; this.ui.prompt(null);
    $('bp-hp').style.width = '100%'; $('bp-hp-t').textContent = `${this.save.hp}/${this.maxHp()}`; $('bp-info').textContent = MODES.find(m => m.id === mode).ko;
    await wait(60); await this.fade(false); this.busy = false;
    this.ui.banner(MODES.find(m => m.id === mode).name, mode === 'challenge' ? `LEVEL ${level} · ${R.ch.dist}m · 목표 ${R.ch.need}/${R.ch.throws}` : MODES.find(m => m.id === mode).desc);
  },
  async endRange({ ok, range: R }) {
    if (this.scene !== R || (R.mode === 'challenge' && !this.training.finish())) return; // one result per finished level
    const s = this.save; const M = R.mode; const rows = []; let value = R.score, label = `${R.score}점`;
    if (M === 'distance') { value = R.distIdx > 0 ? DISTANCES[Math.min(9, R.distIdx - 1)] : 0; label = `${value}m`; }
    if (M === 'timeattack') label = `${R.hits}회 · ${R.score}점`;
    if (M === 'challenge') { value = ok ? R.level : 0; label = `LEVEL ${Math.max(s.challenge, value)}`; }
    rows.push(M === 'challenge' ? [ok ? '완료 레벨' : '도전 레벨', `LEVEL ${R.level} · ${esc(R.ch.ko)}`] : ['모드', MODES.find(m => m.id === M).name], ['명중 횟수', `${R.hits} / ${R.thrown}회`], ['정확도', `${R.thrown ? Math.round(R.hits / R.thrown * 100) : 0}%`], ['PERFECT', `${R.perfects}회`], ['획득 점수', `${R.score}점`]);
    if (M === 'distance') rows.push(['도달 거리', label]);
    const rec = s.records[M]; if (M !== 'challenge' && (!rec || value > rec.value)) { s.records[M] = { value, label }; if (value > 0) rows.push(['', '<span style="color:var(--gold)">NEW RECORD!</span>']); }
    s.stats.bestScore = Math.max(s.stats.bestScore, R.score);
    { const mc = s.stats.modeCombo; mc[M] = Math.max(mc[M] || 0, R.maxCombo || 0); if (R.maxCombo > 1) rows.push(['최대 콤보 / PERFECT 콤보', `${R.maxCombo} / ${R.maxPCombo || 0}`]); }
    if (M === 'challenge') { const o = s.stageRec[R.level] || { score: 0, combo: 0, clear: false }; const nb = R.score > o.score; s.stageRec[R.level] = { score: Math.max(o.score, R.score), combo: Math.max(o.combo, R.maxCombo || 0), clear: o.clear || !!ok }; if (nb && o.score) rows.push(['', '<span style="color:var(--gold)">스테이지 최고 점수!</span>']); }
    let xp = Math.min(120, Math.round(R.score / 5) + R.hits * 2), coins = Math.min(100, Math.round(R.score / 10));
    if (M === 'challenge') {
      if (ok) { rows.push(['결과', '<span style="color:#9f9">CLEAR</span>']); if (R.level > s.challenge) { s.challenge = R.level; xp += 20 + R.level * 10; coins += 15 + R.level * 8; if (R.level % 5 === 0) { this.addMat('forge_stone', 2); rows.push(['스테이지 보상', '강화석 ×2']); } if (R.level < 30) rows.push(['', `LEVEL ${R.level + 1} 해금`]); else rows.push(['', '<span style="color:var(--gold)">전 스테이지 클리어!</span>']); s.records.challenge = { value: s.challenge, label: `LEVEL ${s.challenge}` }; } this.questEvent('challenge', { level: R.level }); }
      else rows.push(['결과', '<span style="color:#f99">FAILED</span> · 다시 도전해보자']);
    }
    rows.push(['경험치', `+${xp}`], ['코인', `+${coins}`]);
    this.addCoins(coins); this.questEvent('mode', { mode: M }); this.checkAch(); this.addXP(xp); this.persist(M === 'challenge' && ok ? 'stage' : 'range');
    if (M !== 'challenge') { await this.ui.result('RESULT', rows); await this.leaveThrowScene(); await this.story.lock(() => this.story.afterRange()); return; }
    const last = R.level >= 30; if (ok && !last) { const n = challengeLevel(R.level + 1); rows.push(['다음 레벨', `LEVEL ${n.n} · ${esc(n.ko)} · ${n.dist}m · 목표 ${n.need}/${n.throws}`]); }
    const pick = await this.ui.result(ok ? `LEVEL ${R.level} CLEAR` : 'CHALLENGE FAILED', rows, ok && last ? ['나가기'] : [ok ? '계속하기' : '다시 도전', '나가기']);
    const next = pick === 0 && !(ok && last) ? this.training.advance(!!ok) : null;
    if (next) { await this.startRange('challenge', next); return; }
    this.training.exit(); await this.leaveThrowScene(); this.training.reset(); await this.story.lock(() => this.story.afterRange());
  },
  async flee() {
    const S = this.scene; if (!S || S.ended || this.busy || S.isStory) return;
    if (this.mode === 'battle') { const cfg = S.cfgMain; S.ended = true; this.save.hp = Math.max(1, S.player.hp); audio.play('dodge'); if (cfg.field) cfg.field.stun = 3.5; this.ui.toast(cfg.challenge ? '도전을 포기했다.' : '무사히 도망쳤다.'); }
    else { S.ended = true; this.training.exit(); this.ui.toast('연습을 마쳤다.'); }
    await this.leaveThrowScene(); this.training.reset();
  },
  async leaveThrowScene() {
    this.busy = true; await this.fade(true); if (this.scene) this.scene.dispose(); this.scene = null; $('grade').classList.add('hidden'); $('encounter').className = 'hidden';
    this.useExplore(); this.explore.encounterCd = 2; this.explore.updateMarks(); this.persist('return');
    await wait(60); await this.fade(false); this.busy = false;
  },
  // ---------- menu actions ----------
  menuAction(a, b, c) {
    const s = this.save; const ui = this.ui;
    const lists = { knife: KNIVES, outfit: OUTFITS, hat: HATS, cape: CAPES, acc: ACCESSORIES }; const ownedArr = k => k === 'knife' ? s.knives : s.owned[k + 's'];
    switch (a) {
      case 'equip': { const own = b === 'title' ? s.owned.titles : ownedArr(b); if (!own || !own.includes(c)) { audio.play('deny'); this.secLog('equip_reject', { slot: b, id: c }, false); return; } s.equipped[b] = c; audio.play(b === 'knife' || b === 'acc' ? 'equip' : 'confirm'); if (b === 'knife') ui.equipFx = c; if (b !== 'knife' && b !== 'title' && b !== 'acc') this.refreshPlayer(); this.autosave('equip'); ui.render(); if (this.mode === 'explore') ui.hud(); break; }
      case 'buy': {
        const it = lists[b].find(x => x.id === c); if (!it || ownedArr(b).includes(c) || !this.inTown()) return;
        if (s.coins < it.how.shop || s.level < (it.how.level || 1)) { audio.play('deny'); return; }
        s.coins -= it.how.shop; ownedArr(b).push(c); audio.play('coin'); ui.toast(`구매 완료: ${it.name}`); this.secLog('buy', { kind: b, id: c, cost: it.how.shop }); this.checkAch(); this.persist(); ui.render(); break;
      }
      case 'buyitem': {
        const row = FORGE_SHOP.find(r => r[0] === b); const n = Math.max(1, Math.min(10, Math.floor(+c) || 1)); if (!row || !this.inTown()) return;
        const cost = row[1] * n; if (s.coins < cost) { audio.play('deny'); return; }
        s.coins -= cost; this.addMat(b, n); audio.play('coin'); ui.toast(`구매 완료: ${MATERIALS[b].name} ×${n}`); this.secLog('buy', { item: b, n, cost }); this.persist(); ui.render(); break;
      }
      case 'craft': {
        const it = lists[b].find(x => x.id === c); if (!it || ownedArr(b).includes(c) || !this.inTown() || !this.canCraft(it.how)) { audio.play('deny'); return; }
        for (const [m, n] of Object.entries(it.how.craft)) s.materials[m] -= n; s.coins -= it.how.coins || 0; ownedArr(b).push(c);
        audio.play('magic'); ui.banner('CRAFTED', it.name); this.secLog('craft', { kind: b, id: c }); this.checkAch(); this.persist(); ui.render(); break;
      }
      case 'cx': codexAction(this, b, c); break;
      case 'bk': this.story.action(b, c); break;
      case 'travel': if (!regionById(b)) return; if (!s.discovered.includes(b)) return; ui.closeMenu(); this.story.hold(b).then(h => { if (!h) this.enterRegion(b, 'west'); }); break;
      case 'mode': ui.closeMenu(); if (this.story.dark || (b === 'boss' && this.story.st.p < 3)) { audio.play('deny'); break; } if (b === 'boss') this.startBattle({ boss: c, challenge: true }); else this.startRange(b, +c || 1); break;
      case 'set': {
        const st = s.settings; if (b === 'music' || b === 'sfx') { st[b] = +c; audio.setVol(st.music, st.sfx); }
        else if (b === 'quality') { st.quality = c; this.engine.setQuality(c); }
        else if (b === 'dof') { st.dof = !!c; }
        else if (b === 'auto') { st.auto = !!c; this.engine.setAuto(st.auto); }
        else if (b === 'preview') st.preview = !!c;
        else if (b === 'shake') { st.shake = !!c; this.engine.shakeOn = st.shake; }
        saveSettings(st); this.autosave('settings'); break;
      }
      case 'save': { const ok = this.persist('manual'); ui.toast(saveStatus.readOnly ? '다른 탭에서 실행 중이라 이 탭은 저장하지 않습니다.' : ok ? `SLOT ${this.slot}에 저장되었습니다.` : '저장에 실패했습니다.'); audio.play(ok ? 'confirm' : 'deny'); break; }
      case 'slots': ui.closeMenu(); this.slotsUI.open('game'); break;
      case 'enhance': this.enhance(b, c === 'skip'); break;
      case 'key': { // the next key press becomes the new binding for action b
        if (input.capture) { input.capture = null; ui.render(); return; }
        ui.keyWait = b; ui.keyMsg = ''; ui.render();
        input.capture = code => { input.capture = null; ui.keyWait = null;
          if (code !== 'Escape') { const r = rebind(this.keys(), b, code); if (r.error) { ui.keyMsg = r.error; audio.play('deny'); } else { this.setKeys(r.keys); ui.keyMsg = `「${actionName(b)}」 → ${keyName(r.keys[b])}`; audio.play('confirm'); } }
          if (this.menuOpen) ui.render(); };
        break;
      }
      case 'keys-reset': input.capture = null; ui.keyWait = null; this.setKeys({ ...DEFAULT_KEYS }); ui.keyMsg = '기본 키로 되돌렸습니다.'; audio.play('confirm'); ui.render(); break;
      case 'restore': {
        const bk = backupInfo(); if (!bk) return;
        if (s.forge.log.some(l => l.t > bk.t)) { audio.play('deny'); ui.toast('백업 이후 강화 기록이 있어 복원할 수 없습니다. (강화 결과 되돌리기 방지)'); this.secLog('restore_reject', { why: 'forge_after_backup' }, false); return; }
        ui.closeMenu(); ui.dialog('백업 복원', [`${new Date(bk.t).toLocaleString()} 백업 (Lv ${bk.level})으로 되돌릴까요? 그 이후의 진행은 사라집니다.`], ['복원', '취소']).then(k => { if (k === 0 && restoreBackup()) this.startFromSlot(this.slot, { source: 'main', reloadSame: true }); }); break;
      }
      case 'title': ui.closeMenu(); this.toTitle(); break;
      case 'tut-toggle': { const st = this.tut.state; this.tut.setOff(!st.off); if (!st.off) this.ui.toast('튜토리얼을 켰습니다.'); ui.openMenu('settings'); break; }
      case 'tut-restart': this.tut.restart(); ui.closeMenu(); break;
      case 'dev-open': ui.closeMenu(); if (this.devm) this.devm.toggle(true); break;
    }
  },
  setKeys(k) { const st = this.save.settings; st.keys = cleanKeys(k); saveSettings(st); this.autosave('settings'); this.ui.keyHints(); },
  canCraft(how) { const s = this.save; return Object.entries(how.craft).every(([m, n]) => (s.materials[m] || 0) >= n) && s.coins >= (how.coins || 0); },
  // ---------- misc ----------
  fade(on) { $('fade').classList.toggle('on', on); return wait(on ? 380 : 300); },
  // ---------- PART 35/36: title, slots, loading ----------
  showTitle(on) { show('title', on); },
  async startFromSlot(id, { fresh = false, name = '여행자', source = 'main', reloadSame = false } = {}) {
    if (this.busy && !reloadSame) return false; this.busy = true; chip('loading'); audio.init();
    let s;
    if (fresh) {
      s = defaultSave(); s.name = name; s.settings = { ...s.settings, ...loadSettings() }; s.hp = maxHpFor(1); this.story.init(s, true);
      if (!createSlot(id, s)) { this.busy = false; chip('loadfail'); this.ui.toast('새 게임을 저장할 수 없습니다. 브라우저 저장소를 확인하세요.'); return false; }
    } else {
      s = loadSlot(id, source);
      if (!s) { this.busy = false; chip('loadfail'); this.ui.toast(`SLOT ${id}을(를) 불러오지 못했습니다.`); return false; }
      s.settings = { ...s.settings, ...loadSettings() }; this.story.init(s, false);
    }
    await this.fade(true);
    show('title', false); show('slots', false); this.slotsOpen = false;
    if (this.scene) { this.scene.dispose(); this.scene = null; } if (this.stage) { this.stage.dispose(); this.stage = this.story.stage = null; } this.inScene = false;
    if (this.explore) { this.explore.dispose(); this.explore = null; }
    selectSlot(id); this.slot = id; this.save = s; this.wiping = false; if (this.tut) this.tut.initFor(s, fresh);
    audio.setVol(s.settings.music, s.settings.sfx); this.engine.setQuality(isTouch && s.settings.quality === 'high' ? 'medium' : s.settings.quality); this.engine.setAuto(s.settings.auto !== false); this.engine.shakeOn = s.settings.shake !== false;
    this.refreshPlayer(); this.ui.keyHints(); this.training.reset(); this.forge.close();
    this.explore = new Explore(this, s.region || 'village', fresh ? 'west' : undefined);
    const E = this.explore; s.regionMeta = s.regionMeta || {}; s.regionMeta[E.id] = { c: E.map.chests.map(c => c.id), l: E.map.landmarks.map(l => l.id), b: E.reg.boss };
    this.useExplore(); this.persist(fresh ? 'new' : 'load');
    await wait(60); const opening = s.story.p === 0; if (opening) this.inScene = true; else await this.fade(false); this.busy = false; // a new story opens from black
    const lf = saveStatus.loadedFrom;
    if (lf === 'backup' && source !== 'backup') this.ui.toast('본 저장 데이터가 손상되어 백업에서 복구했습니다.'); else if (lf === 'repaired') this.ui.toast('손상된 저장 데이터를 최대한 복구했습니다.'); else if (saveStatus.issues.length) this.ui.toast(`저장 데이터의 이상한 값 ${saveStatus.issues.length}건을 자동 수정했습니다.`);
    if (!opening) this.ui.banner(E.reg.name, `SLOT ${id} · ${s.name} · ${E.reg.ko}`);
    this.story.start().catch(e => { console.error('story', e); this.inScene = false; this.fade(false); if (this.mode !== 'explore') this.useExplore(); }); return true;
  },
  async toTitle() {
    if (this.busy) return; this.persist('title'); this.busy = true; await this.fade(true);
    if (this.explore) { this.explore.dispose(); this.explore = null; }
    this.slot = null; selectSlot(null); this.mode = 'title'; this.scene = null;
    show('hud', false); show('bhud', false); show('touch', false); this.ui.prompt(null); $('grade').classList.add('hidden'); $('banner').classList.add('hidden');
    this.useMenu(); this.intro.rest(); show('title', true); await wait(60); await this.fade(false); this.busy = false;
  },
  useMenu() { this.mode = 'title'; this.menu.sky(); this.engine.use(this.menu.scene, this.menu.cam); this.engine.look({ tint: '#ffffff', sat: 1.12, contrast: 1.06, vig: .4, lift: '#000206' }); audio.setMusic('title'); audio.setAmbient({ crickets: 1, wind: .35 }); },
  openServer() {
    const rows = [['클라우드 저장 서버', `${cloudLabel()}`], ['상태', cloud.detail], ['브라우저 저장소', storageWorks() ? '사용 가능' : '사용 불가'], ['마지막 동기화', cloud.last ? new Date(cloud.last).toLocaleTimeString() : '—']];
    const slots = ['A', 'B', 'C', 'D', 'E'].map(id => { const c = cloud.slots[id]; const l = slotSummary(id); return `<div class="row"><span>SLOT ${id}</span><b>${l.empty ? '비어 있음' : 'Lv ' + l.level} · ${c ? (c.deleted ? '클라우드: 삭제됨' : '클라우드: ' + new Date(c.t).toLocaleString()) : cloud.state === 'online' ? '클라우드: 없음' : '클라우드: —'}</b></div>`; }).join('');
    $('server-box').innerHTML = `<h2>SERVER</h2><p class="small muted">이 게임에는 멀티플레이나 접속용 게임 서버가 없습니다. 이 메뉴는 실제로 동작하는 <b>클라우드 저장 서버</b>(Claude 아티팩트의 개인 저장소)의 연결 상태를 보여 주고, 직접 동기화하는 기능만 제공합니다.</p>${rows.map(r => `<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}<h4 class="mh2">슬롯별 저장 위치</h4>${slots}<div class="btns"><button class="btn" id="srv-sync" ${cloud.db ? '' : 'disabled'}>지금 동기화</button><button class="btn" id="srv-close">닫기</button></div>`;
    show('server', true); show('title', false);
    $('srv-close').onclick = () => { show('server', false); if (this.mode === 'title' && !this.slotsOpen) show('title', true); };
    $('srv-sync').onclick = async () => { $('srv-sync').disabled = true; await cloudPull(); this.openServer(); };
  },
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// SAVING… / SAVED / SAVE FAILED / LOADING… / LOAD FAILED. SAVED appears only after save.js verified the write.
let chipT = 0;
function chip(state) {
  const el = $('save-chip'); const map = { saving: ['SAVING…', ''], saved: ['SAVED', 'ok'], failed: ['SAVE FAILED', 'bad'], loading: ['LOADING…', ''], loadfail: ['LOAD FAILED', 'bad'] };
  const [t, c] = map[state]; el.textContent = t; el.className = c; clearTimeout(chipT);
  if (state === 'saved' || state === 'failed' || state === 'loadfail') chipT = setTimeout(() => el.className = 'hidden', state === 'saved' ? 1600 : 4500);
}
onSaveState((state, info) => {
  if (state === 'saving') chip('saving');
  else if (state === 'saved') { chip('saved'); if (info.env) cloudPush(info.slot, info.env); }
  else if (state === 'failed') chip('failed');
  else if (state === 'deleted') pushDelete(info.slot);
});

// ---------------- pointer aiming (battle/range) ----------------
let aim = null;
const view = $('view');
view.addEventListener('pointerdown', e => {
  audio.init(); if ((G.mode !== 'battle' && G.mode !== 'range') || !G.scene || G.dialogOpen || G.busy) return;
  aim = { x: e.clientX, y: e.clientY, a0: G.scene.angle, p0: G.scene.power, moved: false }; input.aiming = true; try { view.setPointerCapture(e.pointerId); } catch { }
});
view.addEventListener('pointermove', e => {
  if (!aim || !G.scene) return; const dx = aim.x - e.clientX, dy = e.clientY - aim.y; const len = Math.hypot(dx, dy);
  if (len < 14) return; aim.moved = true; G.scene.drag = true;
  G.scene.setAngle(Math.atan2(dy, Math.max(1, dx)) * 180 / Math.PI); G.scene.setPower(len / (Math.min(innerWidth, innerHeight) * .5));
});
const endAim = () => { if (!aim) return; const S = G.scene; input.aiming = false; if (S) { S.drag = null; if (aim.moved) S.throwKnife(); } aim = null; };
view.addEventListener('pointerup', endAim); view.addEventListener('lostpointercapture', e => { if (aim) { aim = null; input.aiming = false; if (G.scene) G.scene.drag = null; } }); view.addEventListener('pointercancel', () => { aim = null; input.aiming = false; if (G.scene) G.scene.drag = null; });

// ---------------- touch joystick ----------------
(() => {
  const joy = $('joy'), knob = $('joy-knob'); let id = null, cx = 0, cy = 0;
  joy.addEventListener('pointerdown', e => { audio.init(); id = e.pointerId; const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { joy.setPointerCapture(id); } catch { } move(e); });
  const move = e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), R = 46; if (l > R) { dx = dx / l * R; dy = dy / l * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; input.setJoy(dx / R, dy / R); };
  joy.addEventListener('pointermove', move);
  const up = e => { if (e.pointerId !== id) return; id = null; input.releaseJoy(); };
  joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up); joy.addEventListener('lostpointercapture', up);
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); // finger released off the pad
  input.onJoyRelease = () => { knob.style.transform = ''; if (id !== null) { try { joy.releasePointerCapture(id); } catch { } id = null; } };
  $('t-act').addEventListener('click', () => { if (G.story.paperNext) G.story.paperNext(); else if (G.dialogOpen && G.ui.dlgNext) G.ui.dlgNext(); else if (G.explore) G.interact(G.explore.near); });
})();

// ---------------- boot ----------------
async function boot() {
  const setLoad = (p, t) => { $('load-fill').style.width = p + '%'; if (t) $('load-text').textContent = t; };
  try {
    setLoad(10, '저장 데이터 확인 중…');
    const moved = migrateLegacy(); G.save = defaultSave(); G.save.settings = loadSettings(); G.ui = new UI(G); G.slotsUI = new SlotScreen(G); G.tut = new Tutorial(G); G.devm = new DevMode(G); G.story = new Story(G);
    if (moved) setTimeout(() => G.ui.toast(`이전 버전의 저장 데이터를 SLOT ${moved}로 옮겼습니다.`), 1500);
    setLoad(25, '렌더러 준비 중…'); await wait(30);
    G.engine = new Engine(view); G.engine.setQuality(isTouch && G.save.settings.quality === 'high' ? 'medium' : G.save.settings.quality); G.engine.setAuto(G.save.settings.auto !== false); G.engine.shakeOn = G.save.settings.shake !== false;
    setLoad(45, '캐릭터를 그리는 중…'); await wait(30);
    G.refreshPlayer();
    checkBestiary({ ATK, STYLES, ARENAS });
    setLoad(65, '디오라마 세계를 짓는 중…'); await wait(30);
    G.menu = new MenuScene(G); G.useMenu(); G.intro = new Intro(G); forgeLogo($('title'));
    setLoad(100, '준비 완료'); await wait(200);
  } catch (err) { console.error(err); $('load-text').textContent = '오류: ' + err.message; return; }
  { const L = $('loading'); L.classList.add('gone'); setTimeout(() => show('loading', false), 900); } G.intro.open();
  watchOtherTabs(() => { G.ui.toast('다른 탭에서 같은 슬롯이 갱신되었습니다. 덮어쓰기를 막기 위해 이 탭은 저장을 멈춥니다.'); });
  if (!storageWorks()) G.ui.toast('브라우저 저장소를 사용할 수 없습니다. 클라우드 저장 또는 EXPORT 백업을 사용하세요.');
  $('btn-play').onclick = () => { audio.init(); audio.play('confirm'); show('title', false); G.slotsUI.open('title'); };
  $('btn-server').onclick = () => { audio.init(); audio.play('ui'); G.openServer(); };
  $('btn-title-settings').onclick = () => { audio.init(); audio.play('ui'); show('title', false); G.ui.openMenu('settings'); };
  audio.setVol(G.save.settings.music, G.save.settings.sfx); G.ui.keyHints();
  initCloud().then(() => { if (G.slotsUI.isOpen()) G.slotsUI.render(); });
  requestAnimationFrame(loop);
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000) * (G.timeScale || 1); last = now;
  try { frame(dt); } catch (err) { console.error(err); }
  input.endFrame();
}
let lastOverlay = '';
function frame(dt) {
  const E = G.explore; G.exitT -= dt;
  const resOpen = !$('result').classList.contains('hidden');
  const ov = `${G.menuOpen}|${G.dialogOpen}|${G.busy}|${G.mode}|${!!G.forging}`; if (ov !== lastOverlay) { if (lastOverlay) input.reset('state ' + ov); lastOverlay = ov; } // menus, dialogs, pause, scene changes
  { const st = G.save.settings; G.engine.setDof(!st.dof ? null : G.mode === 'title' && !G.menuOpen ? 'vista' : G.menuOpen || resOpen || G.forging ? 'menu' : G.mode === 'story' || G.inScene || (G.mode === 'battle' && G.scene && G.scene.cine) ? 'scene' : G.mode === 'explore' ? 'play' : null); } // a fight and the range stay sharp from front to back
  if (G.story.paperNext) { if (input.pressed('Space') || input.pressed('Enter') || input.pressed('KeyE')) G.story.paperNext(); }
  else if (G.dialogOpen && (input.pressed('Space') || input.pressed('Enter') || input.pressed('KeyE')) && G.ui.dlgNext) G.ui.dlgNext();
  if (G.mode === 'title') {
    G.intro.update(dt); G.menu.update(dt, G.engine);
    if (input.pressed('Escape') && !G.busy) { if (G.menuOpen) G.ui.closeMenu(); else if (G.slotsOpen) G.slotsUI.close(); else if (!$('server').classList.contains('hidden')) $('srv-close').click(); }
  } else if (G.mode === 'explore') {
    if (G.slotsOpen) { if (input.pressed('Escape') && !G.busy) G.slotsUI.close(); }
    else if (!G.busy && !G.inScene && !G.dialogOpen && !G.forging && (input.pressed('Escape') || input.pressed('KeyM') || input.pressed('Tab'))) { if (G.menuOpen) G.ui.closeMenu(); else G.ui.openMenu(); }
    else if (G.menuOpen && !G.forging && input.pressed('Escape')) G.ui.closeMenu();
    E.update(dt, input);
    if (G.mode !== 'explore') return; // a battle started this frame
    if (!G.blocked() && (input.pressed('KeyE') || input.pressed('Enter') || input.pressed('Space')) && E.near) G.interact(E.near);
    G.ui.prompt(!G.blocked() && E.near ? `[E] ${E.near.label}` : null);
    G.regenT += dt; if (G.regenT > 1.5) { G.regenT = 0; if (G.save.hp < G.maxHp()) G.save.hp++; }
    G.hudT -= dt; if (G.hudT <= 0) { G.hudT = .3; G.ui.hud(); E.drawMinimap(mm); }
    if (!G.slotsOpen) G.save.playTime += dt; G.saveT += dt; if (G.saveT > 30) { G.saveT = 0; G.persist('periodic'); }
  } else if (G.mode === 'story') { if (G.stage) G.stage.update(dt, G.engine); G.save.playTime += dt;
  } else if (G.scene) {
    if (!G.dialogOpen && !G.busy && (input.pressed('Escape') || input.pressed('KeyP'))) G.pause();
    if (!G.dialogOpen && !G.busy) G.scene.update(dt, input); else G.scene.update(0, input);
    G.save.playTime += dt;
  }
  G.story.tick(dt);
  G.engine.render(dt);
  if (G.tut) G.tut.update(dt);
  if (G.devm) G.devm.tick();
  if (G.afterRender) G.afterRender(dt);
}
const now = () => performance.now();
const mm = $('minimap').getContext('2d');
addEventListener('resize', () => G.engine && G.engine.resize());
addEventListener('beforeunload', () => { if (G.slot && G.mode !== 'title' && G.mode !== 'boot') G.persist('unload'); });
addEventListener('pagehide', () => { if (G.slot && G.mode !== 'title' && G.mode !== 'boot') G.persist('pagehide'); });
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.__G = G; // local dev tools only
boot();
