// 《하늘을 돌린 칼》 — the story itself: scenes, choices, the storybook, and everything the world remembers about the player.
// Texts come from storydata.js (generated from story/*.md). State lives in save.story and is optional, so every older save still loads.
import * as THREE from 'three';
import { EPIC, INSCRIPTION, MEMO, STAR_LINES, NIGHTBOOK, DOCS, HIDDEN, SONG, AMBIENT, FALLS, REGION_TEXT, KNIFE_LORE, MAT_TEXT, SKIN_TEXT, NOTES, BOSS_NOTES } from './storydata.js';
import { LETTER } from './letter.js';
import { HomeStage, SkyStage } from './stages.js';
import { StoryRange } from './storythrow.js';
import { NPCS, REGIONS, regionById } from './data.js';
import { THEMES } from './world.js';
import { Actor } from './engine.js';
import { makeCharSheet, FW, FH } from './sprites.js';
import { glowTex } from './textures.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { RELICS, relicsOf, relicShot } from './relics.js';

export { KNIFE_LORE, MAT_TEXT, SKIN_TEXT, NOTES, BOSS_NOTES };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eul = t => { const c = (t.match(/[가-힣](?=[^가-힣]*$)/) || ['가'])[0].charCodeAt(0); return t + ((c - 0xac00) % 28 ? '을' : '를'); }; // 을/를
const wait = ms => new Promise(r => setTimeout(r, ms));
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

// ---------- people ----------
const WHO = { 할머니: 'grandma', 카즈: 'trainer', 토토: 'villager1', 리아: 'innkeeper', 오르웬: 'elder', 로덴: 'hunter', 마르타: 'villager2', 넬: 'guide_bridge', 그레이: 'sheriff', 하슬: 'hasul', 미루: 'miru', 손녀: 'girl', 딸: 'daughter', 시온: 'climber', 이나: 'snowsage', 테오: 'scholar', 루미: 'fairy', 바르크: 'dragonknight', 방랑자: 'wanderer', 이엘: 'wanderer', 자스타나케스: 'zasta', 베른: 'merchant' };
const FULL = { 이엘: '이엘', 방랑자: '심연의 방랑자', 거상: '태양의 거상', 거신: '봉우리의 거신', 황제: '서리 황제', 감시자: '영원의 감시자', 여왕: '수정 여왕', 보라스: '고룡 보라스', 시장: '버려진 시장', 트렌트: '고대 트렌트' };
const HOME = { x: 36.5, z: 6.6 }, HILL = { x: 40.5, z: 6.4 };

// ---------- the ten lands, as the grandmother's book orders them ----------
const CH = [
  { n: 1, region: 'forest', boss: 'ancienttreant', name: '나이테', land: '에메랄드 숲', lm: 'forest_fall', lore: '첫 칼자국은 지우지 않는다', myth: '아키나케스는 땅에 꽂혀 첫 나무가 되었다', learn: '할머니의 이야기는 진짜였다', t: '칼은 이 숲을 지나갔다', w: '칼이 나무가 되었다', law: '놓은 힘은 자국으로 남는다', held: '기억' },
  { n: 2, region: 'hollow', boss: 'abandonedmayor', name: '빈집의 인사', land: '버려진 나무 마을', lm: 'hollow_stage', lore: '빈집에도 인사를 한다', myth: '칼이 지나간 소리에 사람이 말을 배웠다', learn: '힘에는 되돌아오는 짝이 있다', t: '던질 때 숨소리가 있었다', w: '신의 천둥소리였다', law: '미는 쪽과 밀리는 쪽', held: '떠난 사람들' },
  { n: 3, region: 'cliff', boss: 'peaktitan', name: '손을 떼어 본 적 없는 거인', land: '바람의 절벽', lm: 'cliff_view', lore: '탑을 일부러 비스듬히 쌓는다', myth: '칼이 하늘기둥을 스쳐 하늘이 기울었다', learn: '세계는 기울어 있고, 그래서 다르게 보인다', t: '칼은 아래에서 위로 스쳤다', w: '하늘이 노해서 기울었다', law: '각도가 세기를 이긴다', held: '하늘' },
  { n: 4, region: 'snow', boss: 'frostemperor', name: '슬픔이 없는 왕국', land: '설원의 숲', lm: 'snow_lake', lore: '첫눈이 오면 화로를 한 번 끈다', myth: '칼이 추위를 갈라 계절을 나누었다', learn: '멈춤은 편안하지만 아무것도 자라지 않는다', t: '첫 겨울과 함께 첫 죽음이 왔다', w: '추위가 벌이었다', law: '놓는 순간', held: '겨울' },
  { n: 5, region: 'ruins', boss: 'eternalsentinel', name: '어긋난 선들', land: '고대 유적', lm: 'ruins_statue', lore: '밤마다 같은 별을 세고 적는다', myth: '칼은 하늘을 붙든 못이다', learn: '신화들은 같은 일을 말하고 있다', t: '하늘에는 움직이지 않는 한 점이 있다', w: '칼이 하늘을 묶어 두었다', law: '돌지 않는 축', held: '명령' },
  { n: 6, region: 'plains', boss: 'solarcolossus', name: '그 밤의 값', land: '석양의 평원', lm: 'plains_dial', lore: '해를 향해 작은 칼을 던진다', myth: '칼이 잠든 해를 맞혀 깨웠다', learn: '해는 움직이게 된 것이다. 누군가에 의해', t: '해는 원래 움직이지 않았다', w: '해가 스스로 일어났다', law: '멈춘 것에 움직임을 건넨다', held: '낮' },
  { n: 7, region: 'magic', boss: 'crystalqueen', name: '여왕의 성당', land: '마법의 숲', lm: 'magic_pond', lore: '아이가 태어나면 팽이를 돌린다', myth: '칼이 밤을 베어 별빛이 샜다', learn: '회전이 있어야 생명이 자란다', t: '우샤나케는 아이였다', w: '우샤나케는 별이었다', law: '도는 동안에만 선다', held: '빛' },
  { n: 8, region: 'dragon', boss: 'vorath', name: '옮겨 가는 불', land: '용의 협곡', lm: 'dragon_bones', lore: '불씨를 이웃에게 나눈다', myth: '칼이 하늘을 긁어 첫 불이 났다', learn: '힘은 넘겨줄 때 이어진다', t: '칼에는 사람의 숨이 들어 있다', w: '칼은 용의 불로만 벼려졌다', law: '스치면 열이 난다', held: '불' },
  { n: 9, region: 'abyss', boss: 'abyssalking', name: '던진 자리', land: '어둠의 심연', lm: 'abyss_gate', lore: '구멍에 이름을 부르지 않는다', myth: '칼이 떠난 자리에 구멍이 남았다', learn: '칼은 하늘이 아니라 땅에서 떠났다', t: '던진 자리는 땅에 있다', w: '하늘에서 떨어진 구멍이다', law: '던진 만큼 밀린다', held: '자기 심장' },
  { n: 10, region: 'arena', boss: 'eternalsovereign', name: '한가운데의 사람', land: '전설의 투기장', lm: 'arena_court', lore: '마지막 한 자루는 남겨 둔다', myth: '아키나케스는 아직 날고 있다', learn: '누가, 왜 던졌는가', t: '자스타나케스는 아직 여기 있다', w: '자스타나케스는 신이었다', law: '숨을 내쉬고 놓는다', held: '하늘의 축' },
];
const byRegion = id => CH.find(c => c.region === id);
const HEARTS = ['h_cheer', 'h_tale', 'h_lamp', 'h_beans', 'h_listen', 'h_knife'];
const NAMES = [['아키나케스', '하늘을 돌린 첫 번째 칼'], ['아스마나케', '열 개의 땅을 모두 품은 이 세계. 도는 하늘 아래의 땅'], ['마유나케스', '하늘 한가운데 움직이지 않는 별. 아키나케스의 자루 끝'], ['자스타나케스', '아키나케스를 던진 이. 신이라고 전해진다'], ['우샤나케', '자스타나케스가 사랑한 이. 신화에서는 별의 이름으로만 남아 있다'], ['샤파나케이아', '밤마다 하늘로 칼을 던지던 풍습. 이제는 거의 사라졌다'], ['스타나케', '하늘을 따라 돌지 못하고 멎은 곳'], ['아라마나카이', '하늘을 멈추려는 이들']];
const LAWS = [['회전', '낮과 밤, 계절, 나이', '태어나고 떠나는 일', '칼은 돌며 날고, 회전은 조금씩 준다'], ['각도', '기운 하늘, 산과 강의 방향', '같은 일을 다르게 보는 눈', '진입 각도가 꽂힘과 튕김을 가른다'], ['세기', '해의 열, 바람, 심장 박동', '무엇을 위해 힘을 쓰는가', '세게 던질수록 빠르지만 회전도 빨라진다']];
const BOUNDS = ['스타나케 안에서는 다치지 않고, 낫지도 않는다. 시간은 어떤 경우에도 거꾸로 가지 않는다.', '회전은 공짜로 생기지 않는다. 하늘에 회전을 넘긴 칼은 힘을 잃고 다시 돌아오지 않는다.', '사람이 스타나케 깊이 들어가면 함께 멎는다. 안쪽에 닿는 것은 손을 떠난 칼뿐이다.'];
const AGES = [['고요의 시대', '해가 하늘 한가운데 멈춰 있었다. 아무도 늙지 않고 죽지 않았다. 아이도 자라지 않았다.'], ['첫 투척', '누군가 아키나케스를 던졌다. 하늘이 돌기 시작했다. 첫 밤이 오고, 첫 비가 내리고, 첫 사람이 죽었다.'], ['회전의 시대', '열 개의 땅에 열 개의 문명이 일어났다. 저마다 첫 투척의 한 부분을 이어받았다.'], ['느려지는 하늘', '지금이다. 해마다 낮이 조금씩 길어졌고, 곳곳에 하늘을 따라 돌지 못하는 스타나케가 생긴다.']];
const SONG_FIRST = `처음에 하늘은 돌지 않았다.
해는 한낮에 못 박혀 있었고, 바다는 주름 하나 없었다.
아무도 죽지 않았으므로 아무도 내일을 묻지 않았다.

그때 자스타나케스가 일어섰다.
자스타나케스는 산에서 쇠를, 해에서 열을, 제 가슴에서 숨을 덜어
한 자루의 칼을 벼리고 아키나케스라 불렀다.

자스타나케스가 숨을 내쉬고 손을 놓았다.
칼이 돌자 하늘이 따라 돌았다.
칼이 스친 산은 기울고, 칼이 벤 밤에서는 별이 샜다.
칼이 긁은 자리에 불이 붙고, 칼이 떠난 자리에는 바닥 없는 구멍이 남았다.

첫 저녁이 왔을 때 사람들은 세상이 끝나는 줄 알고 울었다.
우샤나케만이 울지 않았다.
"기다려 봐요. 무언가 오고 있어요."

그리고 아침이 왔다.`;
const PHASE = { 2: '여섯 번 벼렸다. 여섯 번 모자랐다.', 3: '하늘이 멎는다. 놓으면, 멎는다!' };

export class Story {
  constructor(G) { this.G = G; this.depth = 0; this.darkT = 0; this.voice = 0; this.capQ = []; this.capT = 0; $('story-skip').onclick = e => { e.stopPropagation(); this.skipping = true; if (G.ui.dlgAbort) G.ui.dlgAbort(); }; }

  // ---------- state ----------
  get st() { const s = this.G.save; return s.story || (s.story = { v: 1, p: 3, f: {}, pick: {}, read: [], docs: [], epic: [], falls: 0, days: [], sky: 0, end: 0, filled: [] }); }
  init(save, fresh) {
    const d = { v: 1, p: fresh ? 0 : 3, f: {}, pick: {}, read: [], docs: [], epic: [], falls: 0, days: [], sky: 0, end: 0, filled: [] }; const o = save.story && typeof save.story === 'object' ? save.story : null; const st = save.story = { ...d, ...(o || {}) };
    for (const k of ['f', 'pick']) if (!st[k] || typeof st[k] !== 'object' || Array.isArray(st[k])) st[k] = {}; for (const k of ['read', 'docs', 'epic', 'days', 'filled']) if (!Array.isArray(st[k])) st[k] = [];
    for (const k of ['p', 'falls', 'sky', 'end']) st[k] = Math.max(0, +st[k] || 0); this.legacy = !fresh && !o; if (this.legacy) { st.f.legacy = 1; for (const c of CH) if (save.discovered.includes(c.region)) st.f['card' + c.n] = 1; }
  }
  has(k) { return !!this.st.f[k]; }
  set(k) { this.st.f[k] = 1; }
  won(id) { return this.G.save.bosses.includes(id); }
  regionLine(id) { if (id === 'village' && this.ended) return '저녁이 왔다. 집집이 창에 불을 켠다.'; return REGION_TEXT[id][this.has('re_' + id) || this.ended ? 1 : 0]; }
  get ended() { return !!this.st.end; }
  get dark() { return this.G.save && this.G.save.story && this.st.f.dark === 1; }
  get truth() { return this.has('truth'); }
  get hearts() { return HEARTS.filter(h => this.has(h)).length; }
  save(why = 'story') { this.G.persist(why); this.sync(); this.G.ui.hud(); }

  // ---------- telling ----------
  // Script lines:  "* narration"   "이름: words"   "나: the player's own words"
  parse(text) { const out = []; for (const raw of text.trim().split('\n')) { const l = raw.trim(); if (!l) continue; let who = '', say; if (l[0] === '*') say = l.slice(1).trim(); else { const i = l.indexOf(':'); who = l.slice(0, i).trim(); say = l.slice(i + 1).trim(); } const last = out[out.length - 1]; if (last && last.who === who) last.lines.push(say); else out.push({ who, lines: [say] }); } return out; }
  async say(text, choices) {
    const P = this.parse(text); let r = -1; this.open();
    for (let i = 0; i < P.length; i++) { const g = P[i], end = choices && i === P.length - 1; if (this.skipping && !end) continue; const me = g.who === '나', id = WHO[g.who]; const name = me ? this.G.save.name : g.who ? FULL[g.who] || (id && NPCS[id].name) || g.who : ''; const L = this.skipping ? g.lines.slice(-1) : g.lines; r = await this.G.ui.dialog(name, L, end ? choices : null, { face: me ? 'hero' : id, nar: !g.who, me }); }
    this.close(); return r;
  }
  ask(choices) { return this.say('* …', choices); }
  open() { if (!this.depth++) { $('app').classList.add('story-on'); this.G.ui.prompt(null); } }
  close() { this.depth = Math.max(0, this.depth - 1); clearTimeout(this._ct); this._ct = setTimeout(() => { if (!this.depth) { $('app').classList.remove('story-on'); this.skipping = false; } }, 60); }
  // keeps the letterbox up (and the world still) through a whole scene
  async scene(fn) { this.open(); this.skipping = false; return this.lock(fn).finally(() => this.close()); }
  // the hero stands still between two lines of one scene
  async lock(fn) { const was = this.G.inScene; this.G.inScene = true; try { return await fn(); } finally { this.G.inScene = was; } }
  cap(text, who = '') { if (this.skipping) return; this.capQ.push([text, who]); }
  async card(small, big, sub = '') { const el = $('chap'); el.innerHTML = `<small>${esc(small)}</small><b>${esc(big)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}`; el.className = ''; void el.offsetWidth; el.className = 'in'; audio.play('magic', .6); await wait(this.skipping ? 900 : 3400); el.className = 'hidden'; }
  // a sheet of paper: letters, inscriptions, the epic. Pages (or stanzas, one at a time) appear on click.
  paper(title, pages, { cls = '', btn = '덮는다', stanza = false, sub = '', art = '' } = {}) {
    return new Promise(res => {
      const el = $('paper'), P = Array.isArray(pages) ? pages : [pages]; let i = 0; this.G.dialogOpen = true; el.className = cls; audio.play('ui');
      const html = t => esc(t).split('\n').map(l => l[0] === '§' ? `<em>${l.slice(1)}</em>` : l).join('<br>');
      const draw = () => { const last = i >= P.length - 1; const body = stanza ? P.slice(0, i + 1).map((p, k) => `<p class="${k === i ? 'new' : ''}">${html(p)}</p>`).join('') : `<p class="new">${html(P[i])}</p>`; el.innerHTML = `<div class="paper-box"><h3>${esc(title)}</h3>${sub ? `<div class="paper-sub">${esc(sub)}</div>` : ''}${art ? `<img class="paper-art" alt="" src="${art}">` : ''}<div class="paper-body">${body}</div><div class="paper-foot"><span>${P.length > 1 ? `${i + 1} / ${P.length}` : ''}</span><span>${stanza && !last ? '<button data-p="all">한꺼번에 본다</button>' : ''}<button data-p="next" class="main">${last ? esc(btn) : '다음 ▸'}</button></span></div></div>`; const b = el.querySelector('.paper-body'); if (stanza) b.scrollTop = b.scrollHeight; };
      const shut = () => { el.className = 'hidden'; el.onclick = null; this.paperNext = null; this.G.dialogOpen = false; res(); };
      this.paperNext = () => { if (i >= P.length - 1) { audio.play('confirm'); shut(); } else { i++; audio.play('ui'); draw(); } };
      el.onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.p === 'all') { i = P.length - 1; draw(); el.querySelector('.paper-body').scrollTop = 0; } else if (b || e.target.closest('.paper-body')) this.paperNext(); }; draw();
    });
  }
  async doc(id) { const [t, p] = DOCS[id]; const st = this.st; await this.paper(t, id === 'hasul' && this.has('miru_met') && !st.days.includes('throw') ? p.map(x => x.replace(/근데 걔가 던진 칼,.*?울 것 같아\./s, '걔가 본 아침, 몇 개였는지 자꾸 세어 봐. 셋이더라. 셀 때마다.')) : p); if (!st.docs.includes(id)) { st.docs.push(id); this.save(); } }
  async hidden(i) { const st = this.st, k = 'hid' + i; await this.paper(HIDDEN[i][0], HIDDEN[i][1]); if (!st.docs.includes(k)) { st.docs.push(k); this.save(); } }
  // a mural, an old stone or a worn pattern, looked at up close. (kept in st.marks; older saves simply start with none)
  get marks() { const st = this.st; return Array.isArray(st.marks) ? st.marks : (st.marks = []); }
  async relic(id) {
    const q = RELICS[id]; if (!q) return; await this.paper(q.t, q.d, { cls: 'relic', btn: '물러선다', stanza: true, art: relicShot(id) }); const M = this.marks; if (M.includes(id)) return; M.push(id); this.save();
    const all = relicsOf(q.r).every(o => M.includes(o.id)), T = { 1: '나: 할머니 이야기책에 나오는 그림 같다.', 4: '나: 또 이 글자다. 칼처럼 생긴 글자.', 9: '나: 땅이 다른데, 글자 하나는 어디에나 있네.', 18: '나: 칼이 나무가 됐대. 해를 깨웠대. 하늘에 박혔대.\n나: 그림마다 말이 다른데, 별은 꼭 하나씩 있어.', 39: this.ended ? '나: 이제 다 봤다.\n나: 그 글자, 한 사람의 이름이 아니었네.' : '나: 이제 다 봤다.\n나: 돌아가면 할머니한테 그려 드려야지.' }[M.length];
    if (T) await this.say(T); else if (all) await this.say('* 이야기책 여백에 그림을 하나 더 베껴 둔다. 이 땅의 흔적을 모두 찾았다.');
  }
  async inscription(id) { const st = this.st; await this.paper(INSCRIPTION[id][0], INSCRIPTION[id][1], { cls: 'stone', btn: '물러선다' }); if (!st.read.includes(id)) { st.read.push(id); this.save(); } }

  // ---------- stages and throws ----------
  async enter(make) { const G = this.G; await G.fade(true); if (this.stage) this.stage.dispose(); if (G.mode !== 'story') this.prevMode = G.mode; this.stage = G.stage = make(); G.mode = 'story'; G.engine.use(this.stage.scene, this.stage.cam); G.engine.look({ tint: '#fff6ea', sat: 1.06, contrast: 1.04, vig: .5, lift: '#000000' }); for (const id of ['hud', 'bhud', 'touch', 'b-mode']) $(id).classList.add('hidden'); G.ui.prompt(null); await wait(120); await G.fade(false); return this.stage; }
  async leave() { const G = this.G; await G.fade(true); if (this.stage) this.stage.dispose(); this.stage = G.stage = null; if (G.explore) { G.useExplore(); this.sync(); } await wait(60); await G.fade(false); }
  // resolves with the finished StoryRange
  async throwing(o) {
    const G = this.G; await G.fade(true); if (this.stage) { this.stage.dispose(); this.stage = G.stage = null; } input.reset('story'); let done; const p = new Promise(r => done = r);
    const back = G.mode === 'battle' ? null : G.scene; if (back) back.dispose(); const R = G.scene = new StoryRange(G, { ...o, onDone: done }); G.mode = 'range'; G.engine.use(R.scene, R.cam); G.engine.look(THEMES[o.region].grade); if (o.music) audio.setMusic(o.music); $('app').classList.remove('story-on'); $('app').classList.add('story-throw');
    $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('bhud').classList.remove('hidden'); $('b-enemy').classList.add('hidden'); $('bb-dodge').classList.add('hidden'); G.ui.battleButtons(false); G.ui.prompt(null); $('bp-hp').style.width = '100%'; $('bp-hp-t').textContent = `${G.save.hp}/${G.maxHp()}`; $('bp-info').textContent = ''; const busy = G.busy; G.busy = false; await wait(80); await G.fade(false); if (o.begin) await o.begin(R);
    await p; await G.fade(true); R.dispose(); G.scene = null; G.mode = 'story'; $('grade').classList.add('hidden'); $('bhud').classList.add('hidden'); $('app').classList.remove('story-throw'); if (this.depth) $('app').classList.add('story-on'); G.busy = busy; return R;
  }
  async toExplore() { this.G.mode = 'explore'; this.G.useExplore(); this.sync(); await wait(60); await this.G.fade(false); }

  // ==================== PROLOGUE ====================
  bluntHtml() { return this.has('blunt') ? `<h4 class="mh2">이야기 물건</h4><div class="mat-note"><span class="mat">무딘 부엌칼</span><span>${this.ended ? '아키나케스.' : '베른의 가게에서 가장 싼 칼. 무딘 날, 닳은 자루. 무게는 가볍고 멀리 가지 않는다. 그런데도 어디선가 자꾸 돌아오지 않는다.'}</span></div>` : ''; }
  async start() { // called by main right after a game has been created or loaded
    const G = this.G, st = this.st; G.inScene = false; if (st.p === 0) return this.prologue(); this.sync();
    if (this.legacy) { this.legacy = false; st.epic = EPIC.map((_, i) => i).filter(i => this.epicOpen(i)); G.ui.hud(); const k = await this.say('* 이야기가 더해졌다. 언덕 위의 집에, 할머니가 있었다.\n* 지금까지 던진 칼은 하나도 사라지지 않았다. 지나온 땅으로 돌아가면, 그곳의 이야기를 처음부터 겪을 수 있다.', ['첫날 저녁을 떠올린다', '나중에']); if (k === 0) await this.scene(() => this.memory()); this.save(); }
  }
  async prologue() {
    const st = this.st; await this.scene(async () => {
      await this.card('하늘을 돌린 칼', '국 식기 전에', '프롤로그'); await this.yard(); await this.kitchen(); st.p = 1; const s = this.G.save; if (!s.quests.m1) s.quests.m1 = { state: 'active', prog: 0 };
      const E = this.G.explore; E.p.x = HOME.x; E.p.z = HOME.z + .9; E.unstick(); E.camInit = false; await this.leave();
    }); this.save('checkpoint'); this.cap('훈련장은 마을 왼쪽 아래에 있다. 국이 식기 전에 다녀오자.');
  }
  async yard(memory) {
    const G = this.G, st = this.st; const sheet = makeCharSheet(NPCS.grandma.look); let missed = false, hits = 0;
    await this.throwing({ region: 'village', dists: [6, 9, 0], vanish: true, breath: true, music: 'village', people: [{ sheet, x: -1.5, z: -.7 }], note: () => '<div class="mh" style="font-size:13px;margin:0 0 4px">마당</div>할머니가 보고 있다.',
      begin: () => this.say('할머니: 팔로 던지는 게 아니란다. 손은 그냥 보내 주는 거야.'),
      after: async (S, i, hit) => { if (hit && i < 2) { hits++; await this.say(hits === 1 ? '할머니: 어머나. 할미보다 낫구나.' : '* 할머니가 웃는다. 이번에는 표적을 치우고 먼 언덕을 가리킨다.'); return; } missed = true; S.stop = true; await this.say('할머니: 괜찮다. 어딘가에는 닿겠지.\n* 던진 칼이 보이지 않는다.\n할머니: 놓을 때는 숨을 내쉬렴. 쥐고 있으면 숨도 쥐게 되거든.'); } });
    if (!memory && missed) st.f.first_lost = 1;
  }
  async kitchen() {
    const H = await this.enter(() => new HomeStage(this.G, 'dusk')); audio.setMusic('village'); const left = [['어깨 아파요?', async () => { H.shot('gran'); await this.say('나: 어깨 아파요?\n할머니: 나이가 들면 밤에 잠을 험하게 잔단다.'); }], ['부엌칼이 또 없네요.', async () => { H.shot('gran'); await this.say('나: 부엌칼이 또 없네요.\n할머니: 그러게. 발이 달렸나 보다.'); }], ['부엌 벽을 본다', () => this.hidden(0)], ['문기둥을 본다', () => this.hidden(1)]];
    await this.say('* 저녁 냄새가 난다. 할머니가 오른쪽 어깨를 주무른다.');
    while (left.length && !this.skipping) { H.shot('wide'); const k = await this.say('* 국이 다 되어 간다.', [...left.map(x => x[0]), '식탁에 앉는다']); if (k >= left.length || k < 0) break; await left[k][1](); left.splice(k, 1); }
    H.shot('table'); await H.walk(.75, .75, 900); await this.say('할머니: 옛날에, 해가 한낮에 박혀 꼼짝도 안 하던 때가 있었단다.\n할머니: 자스타나케스라는 신이 칼을 하나 벼렸지. 이름이—\n나: 아키나케스.\n할머니: 그래, 아키나케스.\n나: 할머니, 그 얘기 백 번도 더 들었어요.\n* 할머니가 웃는다.\n할머니: 그랬니. 그럼 끝은 다음에 하자꾸나.\n나: 끝은 할머니도 모른다면서요.\n할머니: 그러니까 말이다.');
    H.shot('door'); await H.walk(4.2, 1.2, 1600); H.shot('wide'); await this.say('나: 던지고 올게요. 국 식기 전에.\n할머니: 식기 전에.');
  }
  // returning from the training ground during the prologue
  async afterRange() {
    const st = this.st; if (st.p !== 1) return; st.p = 2; const q = this.G.save.quests.m1; await this.say('카즈: …이상하군. 해가 아까부터 저기 있다.\n토토: 배고픈데 저녁이 안 와!'); if (q && q.state !== 'done') { q.state = 'ready'; } this.save(); this.cap('국이 식기 전에, 언덕 위 집으로.');
  }
  async frozen(memory) {
    const H = await this.enter(() => new HomeStage(this.G, 'still')); audio.stopMusic(); H.shot('wide'); await wait(this.skipping ? 0 : 900);
    await this.say('* 국에서 오르던 김이 그 자리에 떠 있다.'); H.shot('gran'); await wait(this.skipping ? 0 : 1300); await this.say('할머니: 얘야, 실은 그 칼은—\n* 그다음이 없다.'); H.shot('wide');
    const acts = ['안으로 들어간다', '부른다', '칼을 던진다']; for (; ;) { const k = await this.say('* 할머니는 문 쪽을 보고 있다. 내가 들어올 쪽을.', acts); if (k === 0) { H.shot('door'); await H.walk(3.95, 1.2, 900); await this.say('* 발끝이 굳는다. 더 나아갈 수 없다.'); await H.walk(4.35, 1.35, 700); } else if (k === 1) await this.say('* 목소리가 문지방을 넘지 못한다.'); else { H.shot('wide'); await H.throwIn(); await wait(500); await this.say('* 칼만 들어간다. 할머니 발치에 꽂힌다.'); break; } }
    if (memory) return; await this.G.fade(true); await wait(700); await this.G.fade(false); H.shot('door');
    await this.say('* 이튿날, 문밖. 해는 여전히 어제의 자리에 있다.\n리아: 의원 말로는… 하늘이 멈춰서 저 숨이 남아 있는 거래요.\n나: 그럼 괜찮은 거죠?\n리아: 하늘이 다시 돌면, 하시던 말씀을 마치실 거래요.\n리아: …그게 마지막 말씀이 될 거고요.\n* 침묵.\n오르웬: 하나는, 아니, 자네 할머니는 말일세. 그 책을 아무에게나 주지 않았네.\n나: 할머니 성함을 처음 들어요.\n오르웬: …내가 말이 헛나왔군.\n* 문밖 선반에 할머니의 낡은 이야기책이 있다. 장마다 빈칸이 있고, 한 장은 찢겨 있다.\n* 끝을 보지 못했다는 그 이야기의 끝이라도 알아 오자. 그다음에 정하자.');
  }
  async home2() { // the still house, first time
    await this.scene(async () => { await this.frozen(); const st = this.st; st.p = 3; this.set('book'); await this.leave(); await this.card('하늘을 돌린 칼', '여정이 시작된다', '이야기책을 얻었다'); }); this.save('checkpoint'); this.G.ui.toast('메뉴에 「이야기책」이 생겼다.'); await this.say('* 책의 첫 장. 할머니의 글씨가 숲을 가리키고 있다. 촌장에게 들렀다가, 동쪽으로 가자.');
  }
  async memory() { await this.yard(true); await this.kitchen(); await this.frozen(true); await this.leave(); }

  // ==================== ARRIVING ====================
  // true = not yet: something here still has to happen
  async hold(to) {
    const st = this.st, from = this.G.explore && this.G.explore.id; if (st.p < 3 && to !== 'village') { await this.say('* 국이 식기 전에 돌아가야 한다.'); return true; }
    if (to === 'abyss' && this.miruHere) { await this.say('* 골짜기 어귀에서 미루가 손을 흔든다. 아직 아침이 남아 있다.'); return true; } return false;
  }
  get miruHere() { return this.has('miru_met') && !this.has('bye'); }
  async onEnter(id) {
    const st = this.st; if (st.p < 3) return; const c = byRegion(id); this.sync();
    if (c && !st.f['card' + c.n] && !(c.n === 6 && !this.won('eternalsentinel'))) { st.f['card' + c.n] = 1; await this.card(`제${c.n}장`, c.name, MEMO[c.n - 1][1].length < 40 ? `“${MEMO[c.n - 1][1]}”` : c.land); }
    if (id === 'plains' && !this.won('solarcolossus') && !st.f.inter) { st.f.inter = 1; await this.card('막간', '지지 않는 해'); }
    const T = REGION_TEXT[id], won = c ? this.won(c.boss) : id === 'village' ? st.f.book : this.won(regionById(id).boss); if (T) { if (!st.f['in_' + id]) { st.f['in_' + id] = 1; if (this.ended || won) st.f['re_' + id] = 1; this.cap(this.regionLine(id)); } else if (won && !st.f['re_' + id]) { st.f['re_' + id] = 1; this.cap(this.regionLine(id)); } }
    if (id === 'hollow' && !this.won('abandonedmayor') && !st.f.clap) { st.f.clap = 1; await this.say('* 아무도 없는 광장에 박수가 울린다.\n시장: 친애하는 주민 여러분!\n시장: 오늘도 빠짐없이 나와 주셨군요. 빠짐없이. 빠짐없이.'); }
    if (id === 'plains' && !this.has('met')) await this.meetHasul();
    if (id === 'plains' && this.won('eternalsentinel') && !this.has('c6_lamp') && !this.has('c6_in')) { this.set('c6_in'); await this.say('* 평원에는 이제 밤과 낮이 온다. 불이 꺼져 있던 집의 문이 열려 있다.'); }
    if (id === 'arena' && this.has('met') && !this.ended) this.cap('길가에 냄비 하나가 놓여 있다.'); this.save('checkpoint');
  }
  async meetHasul() { const sun = !this.won('solarcolossus'); this.set('met'); await this.say(`* ${sun ? '누군가 냄비를 젓고 있다' : '길가에서 누군가 냄비를 젓고 있다'}. 곁의 등불이 바람에도 흔들리지 않는다.\n${sun ? '하슬: 이틀 치 끓였는데 해가 안 지니까 다 하루 치가 됐어. 먹을래?' : '하슬: 많이 끓였어. 먹을래?'}\n나: 누구세요?\n하슬: 하슬. 배고픈 사람 편.\n나: 그 불은 왜 안 흔들려요?\n하슬: 좋은 기름 써서 그래. 국물 더 줄까?`); this.save(); }

  // ==================== TALKING ====================
  // [condition, scene]. A scene returning 'go' lets the ordinary conversation (quests, shops) follow.
  events(id) {
    const S = this, st = this.st, W = b => this.won(b), F = k => this.has(k), P = st.pick; const ev = {
      trainer: [[st.p === 1 && !F('kaz0'), async () => { S.set('kaz0'); return 'go'; }]],
      hunter: [[st.p >= 3 && S.here('forest') && !F('c1_1'), async () => { await S.say('로덴: 고대 트렌트… 첫 번째 나무가 잠들지 못하고 있어. 껍질 문 안쪽의 빛을 노려.\n나: 나무가 왜 못 자요?\n로덴: 나무는 나이를 먹어야 자. 근데 요새 새길 게 없었나 봐.\n로덴: 푸른 불빛은 쏘지 마. 길을 잃으면 그게 데려다주거든. 나도 그랬어.\n로덴: 그리고 이 숲에선 첫 칼자국은 지우지 않아. 까닭은 몰라. 다들 그래 왔으니까.'); S.set('c1_1'); return 'go'; }]],
      villager2: [[['ready', 'done'].includes((this.G.save.quests.s1 || {}).state) && !P.c1, async () => {
        await S.say('* 가시토끼들이 나온 굴을 따라가 본다. 굴은 늙은 나무 뿌리 밑에서 끝난다. 나무가 움직이면서 무너진 자리다.\n마르타: 나무 밑에서 쫓겨나온 거였어요? 그럼 저 애들도 갈 데가 없네요.'); const k = await S.ask(['굴을 막을게요. 밭이 먼저죠.', '새 길을 내 볼게요. 밭은 좀 상할 거예요.']);
        if (k === 0) { P.c1 = 'block'; await S.say('마르타: 고마워요. …저 애들, 어디로 갈까요.'); } else { P.c1 = 'path'; await S.say('마르타: 반은 남겠죠? 그럼 됐어요. 우리 엄마도 토끼는 쫓지 말라 했거든요.'); } return 'go'; }]],
      guide_bridge: [[!F('c2_1'), async () => { await S.say('넬: 다리를 건널 땐 강바람을 조심해요. 칼도 바람을 탄답니다.\n넬: 건너편 마을에 가면 빈집에도 인사를 해 주세요.\n나: 아무도 없는데요?\n넬: 물도 빈 배를 기억해요. 집이라고 다르겠어요.\n나: 같이 가실래요?\n넬: …저는 노를 놓으면 안 돼요.'); S.set('c2_1'); return 'go'; }],
        [P.c2 === 'show' && !F('c2_5'), async () => { await S.say('나: 이렇게 팔을 들더라고요.\n* 인형들이 하던 대로 하늘로 팔을 뻗어 보인다.\n넬: 할아버지가 꼭 그렇게 주무셨어요. 팔을 들고. 가족들은 잠버릇인 줄 알았죠.'); S.set('c2_5'); return 'go'; }]],
      sheriff: [[S.here('western') && !W('solarcolossus') && !F('i1'), async () => { await S.say('그레이: 평원에 태양의 거상이 일어선 뒤로 해가 지질 않아. 장사가 말이 아니야.\n그레이: 애들이 열흘째 못 잤어. 그러니 좀 멈춰 줘.\n나: 할게요.\n그레이: …그래. 부탁한 건 나다. 그건 기억해 둬.'); S.set('i1'); return 'go'; }],
        [S.st.docs.includes('wanted') && !W('solarcolossus') && !F('i_small'), async () => { S.set('i_small'); await S.say('나: 의뢰서에 작은 글씨가 있던데요. 다른 위험이 뭐예요?\n* 그레이는 잠시 말이 없다.\n그레이: 하기나 해.'); return 'go'; }]],
      climber: [[!F('c3_1'), async () => {
        await S.say('시온: 여기선 바람이 칼을 몇 미터씩 밀어내. 바람 표시를 꼭 봐.\n시온: 저 꼭대기 봐! 아무도 깃발을 못 꽂았어. 내일이면 내가 꽂아.\n시온: 탑? 다 비스듬하지. 하늘이 기울어 있으니까 그래야 하늘에 곧대. 어른들 말로는.'); S.set('c3_1'); if (W('peaktitan')) { P.c3 = 'after'; return 'go'; }
        const k = await S.ask(['저 산, 숨을 쉬어요.', '제단으로 가는 길 좀 알려 주세요.']); if (k === 0) { P.c3 = 'tell'; await S.say('시온: 농담이지. …농담 아니구나.\n시온: 그럼 내가 여태 남의 어깨를 밟고 다녔다고?'); } else { P.c3 = 'ask'; await S.say('시온: 왼쪽 능선! 발 디딜 데는 다 내가 파 놨어!'); } return 'go'; }],
        [F('c3_1') && W('peaktitan') && !F('c3_re'), async () => { await S.say(P.c3 === 'tell' ? '* 시온이 누운 산에 손을 얹고 있다. 무어라 말을 건다. 처음이라고 한다.\n* 벗의 밧줄을 그 자리에 두고 온다.\n시온: 나 요즘 산한테 먼저 물어봐. 올라가도 되냐고.' : '시온: 네가 싸운 거, 산이 아니었지.\n* 시온은 오래 말이 없다. 평생 밟고 다닌 길을 올려다본다.\n시온: 나 요즘 산한테 먼저 물어봐. 올라가도 되냐고.'); S.set('c3_re'); return 'go'; }]],
      snowsage: [[!F('c4_1'), async () => { await S.say(`이나: 카렐. 오덴. 미르. 작은 미르.\n나: 누구를 부르세요?\n이나: 저기 서 있는 사람들요. 대답은 없어요.\n이나: 하루라도 거르면, 제가 먼저 잊을까 봐요.\n이나: 첫눈이 오면 화로를 한 번 끄던 마을이었어요. 추위를 알아야 온기를 안다고.${W('frostemperor') ? '' : '\n이나: 서리 황제의 왕좌는 녹지 않아요. 얼음 봉인 안쪽의 청옥이 약점이에요.'}`); S.set('c4_1'); return 'go'; }],
        [F('c4_1') && W('frostemperor') && !P.c4, async () => {
          await S.say('* 얼음이 녹는다. 깨어난 사람들과 호수의 얼음 망령이 모두 떤다.\n이나: 불씨가 하나뿐이에요. 저는… 못 고르겠어요.'); const can = W('vorath'); const k = await S.ask(['마을에 피워요.', '호숫가에 피워요.', ...(can ? ['나눠요. 불은 나눠도 안 줄어요.'] : [])]); P.c4 = ['village', 'lake', 'share'][k]; await S.fire(P.c4); return 'go'; }],
        [P.c4 && P.c4 !== 'share' && W('vorath') && !F('c4_share_no'), async () => { const k = await S.say(`* 불씨는 아직 이나의 손에 있다. 지난번에는 ${P.c4 === 'village' ? '마을' : '호숫가'}에만 피웠다.`, ['나눠요. 불은 나눠도 안 줄어요.', '다음에 이야기한다']); if (k === 0) { P.c4 = 'share'; await S.fire('share'); } return 'go'; }]],
      scholar: [[!F('c5_1'), async () => { await S.say(`테오: 영원의 감시자는 고대인이 만든 별 세는 기계예요.${W('eternalsentinel') ? '' : ' 관측 렌즈를 보세요.'}\n테오: 여기선 밤마다 같은 별을 세고 적어요. 천 년째요. 까닭은 아무도 안 물어요.\n테오: 다른 땅의 신화요? 들어는 드리죠. 다만 틀린 이야기를 백 개 모아도 하나가 맞진 않아요.`); S.set('c5_1'); S.save(); if (CH.slice(0, 4).every(c => W(c.boss))) await S.lines(); return 'go'; }],
        [F('c5_1') && !F('c5_2') && CH.slice(0, 4).every(c => W(c.boss)), async () => { await S.lines(); return 'go'; }],
        [this.G.save.flags.secret_ruins && st.docs.includes('master') && !P.c5, async () => {
          await S.say('* 숨겨진 방의 기록이 손에 있다. 별은 모두 조금씩 늦어지는데, 한 점만 늦지 않는다.'); const k = await S.ask(['이걸 보세요. 하늘이 느려지고 있대요.', '선이 땅 밑에서 만나는 건 맞는 것 같아요.', '(아무 말도 하지 않는다)']); P.c5 = ['all', 'part', 'none'][k];
          if (k === 0) await S.say('* 테오가 오래 읽는다.\n테오: 스승님 글씨체랑 똑같네요. 숫자 7을 이렇게 쓰셨어요.\n나: 스승님이 맞았던 거예요?\n테오: 저는 그날 아무 말도 안 했어요. 그게 제 측정값이에요.'); else if (k === 1) await S.say('테오: 오류를 찾아 드리죠. 사흘이면 돼요. 닷새.'); return 'go'; }],
        [P.c5 === 'none' && S.truth && !F('c5_late'), async () => { S.set('c5_late'); await S.say('* 테오가 숨겨진 방의 기록을 들고 있다. 혼자 찾아냈다고 한다.\n테오: 왜 말하지 않았어요?\n* 나무라는 말투가 아니다. 테오도 그 대답을 알고 있다.'); return 'go'; }],
        [P.c5 === 'part' && S.truth && !F('c5_late'), async () => { S.set('c5_late'); await S.say('테오: 내가 틀린 게 아니라 숨긴 것이었어요.'); return 'go'; }]],
      fairy: [[!F('c7_1'), async () => { const q = W('crystalqueen'); await S.say(q ? '루미: 나 흐려졌지. 근데 바람이 느껴져.\n루미: 여기선 아이가 태어나면 팽이를 돌려. 도는 동안은 서 있으니까.' : '루미: 여왕님이 수정 속에 갇혀 슬퍼하고 있어. 드레스가 깨질 때 심장을 노려.\n루미: 원래 여기선 아이가 태어나면 팽이를 돌렸어. 도는 동안은 서 있으니까. 여왕님은 쓰러지는 걸 못 봐.\n나: 여왕이 풀려나면 너는 어떻게 돼?\n루미: 흐려져. 조금. 아니, 많이.\n나: 그래도 괜찮아?\n루미: 예쁜 건 흔들려서 예쁜 거야. 나는 지금 하나도 안 예뻐.'); S.set('c7_1'); return 'go'; }]],
      dragonknight: [[!F('c8_1'), async () => {
        await S.say(`바르크: 고룡 보라스… ${W('vorath') ? '네 칼은 닿았군.' : '내 창은 닿지 않았지만 너의 칼이라면.'}\n바르크: 이 골짜기는 불씨를 이웃에게 나눈다. 꺼진 화로를 지나치지 않는 것이 법이다.\n바르크: 하늘은 돌아야 한다. 멎은 자들은 잊어라. 이미 죽은 것과 같다.`); S.set('c8_1'); const k = await S.ask(['정말 잊으셨어요?', '알겠습니다.']);
        if (k === 0) { P.c8 = 'names'; await S.say('바르크: 잊었다.\n나: 한 사람 이름만 알려 주세요.\n바르크: …레온. 코를 골았다. 다비. 활을 거꾸로 멨지. 세르. 세르는—\n* 열두 명의 이름이 모두 나온다.'); } else { P.c8 = 'silent'; await S.say('바르크: …그래. 그게 편하다.'); } return 'go'; }],
        [(this.G.save.quests.s12 || {}).state === 'done' && !st.docs.includes('twelve'), async () => { await S.say('* 바르크가 갑옷 안쪽을 열어 보인다. 이름들이 새겨져 있다.'); await S.doc('twelve'); return 'go'; }]],
      wanderer: [[!F('c9_1') && !W('abyssalking'), async () => { await S.say('방랑자: 여기까지 온 자는 처음이군. 심연의 왕을 잠재워 다오.\n* 칼을 한 번 던져 본다. 숨을 내쉬며.'); audio.play('breath'); await wait(700); await S.say('방랑자: …그 숨은, 누구에게 배웠지.\n나: 할머니요.\n방랑자: …그렇군.\n방랑자: 구멍에 대고 이름을 부르지 마라. 돌아온다.'); S.set('c9_1'); return 'go'; }],
        [W('abyssalking') && !S.truth, async () => { await S.scene(() => S.abyssTruth()); return true; }]],
      villager1: [[S.dark && !F('toto9'), async () => { S.set('toto9'); await S.say('토토: 나 다 외웠어! 옛날에 해가 한낮에 박혀 꼼짝도 안 하던 때가 있었단다!\n토토: …할머니가 그랬어. 네가 나가면 나한테 한 번 더 해 줬거든. 잊어버릴까 봐 연습하는 거래. 너한테 해 주려고.'); return true; }],
        [W('ancienttreant') && !F('song') && !S.dark, async () => { S.set('song'); await S.say('* 토토가 손을 흔들며 노래한다. 칼을 던지는 손짓이다.'); await S.paper('아이들이 부르는 노래', SONG[0]); return true; }],
        [S.ended && !F('song2'), async () => { S.set('song2'); await S.paper('아이들이 부르는 노래', `${SONG[0]}\n\n${SONG[1]}`); return true; }]],
      merchant: [[F('dark') && !S.dark && !F('blunt') && !S.ended, async () => { S.set('blunt'); await S.say('베른: 부엌칼 열 자루 챙겨 놨네. 값은 됐어.'); await S.paper('무딘 부엌칼', '베른의 가게에서 가장 싼 칼. 무딘 날, 닳은 자루.\n무게는 가볍고 멀리 가지 않는다. 그런데도 어디선가 자꾸 돌아오지 않는다.', { btn: '한 자루를 받는다' }); return 'go'; }]],
      hasul: S.hasulEvents(), miru: S.miruEvents(),
      girl: [[S.atHouse && !F('c6_lamp'), () => S.oldHouse()]], daughter: [[S.atHouse && !F('c6_lamp'), () => S.oldHouse()]],
    }; return ev[id] || [];
  }
  get atHouse() { return this.won('eternalsentinel'); }
  here(r) { return this.G.explore && this.G.explore.id === r; }
  async onTalk(id) {
    if (id === 'sheriff' && this.here('plains')) { if (!this.has('c6_lamp')) { await this.say('그레이: 거긴… 나중에 가지.\n나: 왜요?\n그레이: 해가 지던 날 밤에, 어르신이 가셨다.\n나: …제가 해를 지게 한 날요?\n그레이: 내가 부탁한 날.'); this.set('c6_g'); this.save(); } else await this.say('그레이: 네 탓 아니다. 내 몫까지 지지 마.'); return true; }
    const e = this.events(id).find(x => x[0]); this.told = !!e; if (e) { const r = await e[1](); this.save(); this.G.afterQuestChange(); if (r !== 'go') return true; }
    const npc = NPCS[id]; if (npc.role === 'story') { if (!e) await this.say(this.smallTalk(id)); return true; } return false;
  }
  smallTalk(id) {
    if (id === 'hasul') return this.ended ? '하슬: 콩이야. 먹을래?\n* 등에는 새 불이 들어 있다. 흔들린다.' : { western: '하슬: 잠은 좀 잤어? 나도 못 잤어.', plains: '하슬: 국물 더 줄까?', cliff: '하슬: 업어 달라고 하지 마. 냄비 들었어.', snow: '하슬: 오래 앉아 있지 마. 국 식어.', ruins: '하슬: 오늘은 콩. 어제도 콩. 내일은 놀랍게도 콩.', magic: '* 하슬은 성당 쪽을 보고 있다.', dragon: '하슬: 조용히. 걔 자.' }[this.G.explore.id] || '하슬: 밥은 먹고 다녀?';
    if (id === 'miru') return '미루: 그럼 그다음은?'; if (id === 'girl') return this.ended ? '손녀: 어두우니까 별이 보이네.' : '손녀: 할아버지 자리, 이제 제가 앉아요.'; if (id === 'daughter') return '딸: 차 한잔하고 가세요.'; return '* …';
  }
  ambient(id) { const A = AMBIENT[id]; if (!A) return null; const reg = this.G.npcRegion(id), boss = id === 'guide_bridge' ? 'abandonedmayor' : reg === 'village' || reg === 'forest' ? 'ancienttreant' : regionById(reg).boss; return this.ended ? A[2] : this.has('dark') ? A[1] : this.won(boss) && !(id === 'wanderer') ? A[0] : null; }
  npcName(id) { return id === 'wanderer' && this.truth ? '이엘' : NPCS[id].name; }
  pending(id) { if (!this.G.save.story || this.st.p < 3) return this.st.p === 1 && id === 'trainer'; if (this.dark) return false; return this.events(id).some(e => e[0]); }

  fire(k) { const A = '* 한 사람이 눈을 비비며 이나를 본다.\n깨어난 사람: 이나? 머리가 왜 그렇게 희어.\n이나: …늦잠을 잤어요, 당신이.', B = '* 안개가 물이 되어 흐른다.\n이나: 오늘은 부르면 대답하는 것 같네요. 잘 가요. 잘 가요, 작은 미르.'; return this.say(k === 'village' ? A : k === 'lake' ? B : `이나: 누가 가르쳐 줬어요?\n나: 추위를 타는 용이요.\n* 불씨를 둘로 나눈다. 둘 다 밝다.\n${A}\n${B}`); }
  async lines() { // the four directions meet under the ground
    await this.say('테오: 숲, 마을, 절벽, 설원. 넷을 연장하면 하늘의 한 점에서—'); await this.starmap(4); await this.say('* 선들이 지도 아래로 내려간다.\n테오: …자를 잘못 댔네요.\n* 다시 긋는다. 같은 곳이다.\n테오: 0.2도쯤 틀어졌을 거예요. 분명히.'); this.set('c5_2'); }

  // ---------- 하슬 ----------
  hasulEvents() {
    const S = this, F = k => this.has(k), at = r => this.here(r), W = b => this.won(b); if (this.ended) return [[!this.st.docs.includes('miru') && F('miru_met'), async () => { await S.say('하슬: 콩이야. 먹을래?\n* 등에는 새 불이 들어 있다. 흔들린다.\n* 하슬이 등 속에서 나온 종이를 내민다. 혼자 읽기 싫었다고 한다.'); await S.doc('miru'); return true; }]];
    return [[!F('met'), async () => { await S.meetHasul(); return true; }],
      [at('snow') && !F('lamp'), async () => { S.set('lamp'); await S.say('나: 그 불은 왜 안 흔들려?\n* 여기서는 바람이 세다. 등불은 그림처럼 서 있다.\n하슬: 좋은 기름 써서 그래.'); const k = await S.ask(['그렇구나. 따뜻하네.', '기름 때문이 아니잖아.']); if (k === 0) { S.set('h_lamp'); await S.say('* 하슬이 등을 조금 내 쪽으로 밀어 준다.'); } else await S.say('* 하슬은 대답하지 않고 눈을 턴다.'); return true; }],
      [at('ruins') && !F('beans'), async () => { S.set('beans'); await S.say('하슬: 오늘은 콩. 어제도 콩. 내일은 놀랍게도 콩.'); const k = await S.ask(['다 먹는다', '조금 남긴다']); if (k === 0) { S.set('h_beans'); await S.say('하슬: 잘 먹네. 걔도 콩은 남겼는데.\n나: 누구?\n하슬: …개. 예전에 키우던 개.'); } else await S.say('하슬: 괜찮아. 콩은 남기라고 있는 거야.\n* 하슬이 남은 그릇을 오래 들고 있다.'); return true; }],
      [at('plains') && F('c6_lamp') && !F('c6_4'), async () => { await S.confession(); return true; }],
      [at('dragon') && S.miruHere, () => S.morning()]];
  }
  async confession() {
    const told = this.st.pick.c6 === 'told'; await this.say('* 멈춘 해시계 앞. 해가 지고 있다.'); if (!told) { const k = await this.ask(['무슨 생각해?', '말없이 곁에 앉는다']); await this.say(k === 0 ? '* 하슬이 한참 만에 입을 연다.' : '* 하슬이 자리를 조금 비켜 준다.'); }
    await this.say('하슬: 이쯤에서 돌아가면 안 돼?\n나: 왜?\n하슬: 다음이 마법의 숲이잖아.\n하슬: 거기 성당에 내 동생이 있어. 미루. 아홉 살.'); const k = await this.ask(['왜 이제야 말해?', '(기다린다)']);
    if (k === 0) await this.say('하슬: …밥 먹자. 나중에 할게.'); else { await this.say('하슬: 숨이 이만큼 남았을 때 눕혔어. 이만큼.\n* 하슬이 손가락 한 마디를 보인다.\n하슬: 약 찾으면 깨우려고 했어. 육 년 됐어. 걔는 아직 아홉 살이야.'); const j = await this.ask(['그럼 여왕을 이기면, 미루는?', '(끝까지 기다린다)']); if (j === 1) { this.set('h_listen'); await this.say('하슬: 이 불은 안 흔들리는 게 아니야. 못 흔들리는 거야.'); } else await this.say('* 하슬은 대답하지 않는다. 해가 다 진다.'); }
    this.set('c6_4');
  }
  async oldHouse() {
    const f = this.st.f, P = this.st.pick; await this.scene(async () => {
      if (!f.c6_g) { await this.say('그레이: 거긴… 나중에 가지.\n나: 왜요?\n그레이: 해가 지던 날 밤에, 어르신이 가셨다.\n나: …제가 해를 지게 한 날요?\n그레이: 내가 부탁한 날.'); f.c6_g = 1; }
      await this.say(f.knock ? '손녀: 그때 그 사람이다. 고모도 왔었어요. 다 있었어요.' : '딸: 저는 장에 나가 있었어요. 말씀은 전해 들었어요. 자세하게요.'); await this.say('* 침묵.\n손녀: 할아버지가 마지막에 뭐라고 하셨게요?\n손녀: "어두우니까 별이 보이네."'); const k = await this.ask(['제가 했어요. 해를 지게 한 거.', '(말없이 등을 켠다)']);
      if (k === 0) { P.c6 = 'told'; await this.say('* 아무도 말하지 않는다. 물 끓는 소리가 난다.\n딸: 앉으세요. 차가 식겠어요.\n* 문가에 그레이가 서 있다.\n그레이: 부탁한 건 나요. 알고도 말을 안 했고.\n딸: 알아요, 아저씨. 그날 모자 벗고 계신 거 봤어요.\n* 노인의 자리 곁에 등을 켠다.'); } else { P.c6 = 'lamp'; await this.say('딸: 고마워요. 낯선 분이 이렇게까지.\n* 문을 나설 때.\n손녀: 알아요. 그래도 켜 줘서 고마워요.'); }
      f.c6_lamp = 1; }); this.save(); this.cap('집 하나에 처음으로 등이 켜졌다. 해시계 쪽에서 하슬이 기다린다.'); return true;
  }

  // ---------- the door of the cathedral ----------
  async duel() {
    const G = this.G, P = this.st.pick, F = k => this.has(k); let way = null; await this.scene(async () => {
      await this.say('* 하슬이 등을 내려놓고 문 앞에 서 있다.\n하슬: 세 자루씩 하자. 지는 사람이 비키기.'); const k = await this.ask(['칼을 든다', '칼을 들지 않는다']); let fight = k === 0;
      if (k === 1) { this.set('h_knife'); if (this.hearts >= 4) { way = 'push'; await this.say('하슬: 왜 안 던져.\n나: 네 동생 일이잖아. 네가 정해.\n* 아주 오래, 아무 말도 없다.\n하슬: 이거 혼자선 안 열려. 같이 밀어 줘.'); } else { fight = true; await this.say('* 하슬은 비키지 않는다. 먼저 칼을 쥔 손이 떨리고 있다.\n* 칼을 든다.'); } }
      if (fight) {
        const ring = []; let mine = 0; const R = await this.throwing({ region: 'magic', dists: [9, 9, 9], R: .6, people: [{ sheet: makeCharSheet(NPCS.hasul.look), x: -1.4, z: -.9 }], note: S => `<div class="mh" style="font-size:13px;margin:0 0 4px">세 자루</div>나 <b>${S.score}</b> · 하슬 <b>${S.foeScore}</b><br><span class="muted">남은 칼 ${Math.max(0, 3 - S.thrown)}</span>`,
          begin: () => this.say('하슬: 나 좀 잘해. 밤마다 던졌거든. 거꾸로.\n나: 하늘을 멈추려고?\n하슬: 하루라도 더 늦추려고. 너희 할머니 쪽이 먼저 멎을 줄은 몰랐어. 그건 정말 몰랐어.'),
          after: async (S, i, hit) => { await wait(250); await S.foe([7, 8, 6][i]); await wait(650); if (S.wide && !S.told) { S.told = true; await this.say('하슬: 봐주지 마.\n하슬: 봐주지 말라고! 네가 봐주면, 내가 비켜야 할 이유가 없어지잖아.'); } } });
        way = R.wide ? 'let' : R.score > R.foeScore ? 'win' : 'lose'; await this.stillBlack(way === 'win' ? '하슬: …졌네. 약속은 약속이지.\n* 등이 꺼진다.' : way === 'let' ? '* 하슬은 자기 칼을 주워 들지 않는다. 문 앞에서 한 걸음 비켜선다.\n* 등이 꺼진다.' : '* 하슬이 이겼다. 그런데 문을 가로막던 팔이 내려간다.\n하슬: 이기면 시원할 줄 알았는데.\n하슬: …가. 내 맘 변하기 전에.\n* 등이 꺼진다.');
      } else await this.stillBlack('* 둘이 함께 문을 민다. 등불이 한 번 크게 흔들리고, 꺼진다.');
      P.c7 = way; this.set('duel'); await this.toExplore(); }); this.save('checkpoint');
  }
  async stillBlack(text) { $('story-black').classList.remove('hidden'); await this.G.fade(false); await this.say(text); await this.G.fade(true); $('story-black').classList.add('hidden'); }
  async queen() { this.set('miru_met'); await this.say('* 빛이 흩어진다. 가지마다 갇혀 있던 빛이 제 갈 곳으로 흐른다.\n루미: 여왕님 웃는다. 나 저거 기억나.\n* 루미의 빛이 흐려진다.\n* 성당의 가장 오래된 창에 그림이 남아 있다. 우샤나케. 별이라고 들었는데, 누군가의 품에 안긴 아이다.\n* 그 아래에서 아이 하나가 눈을 뜬다.\n미루: …하슬? 왜 이렇게 커?\n하슬: 네가 늦잠 자서.\n미루: 밥은?\n하슬: 콩.\n미루: 으.\n* 하슬이 웃는다. 얼굴을 소매로 가린다.\n미루: 네가 깨웠어? 고마워.\n미루: 나 해 뜨는 쪽 보고 싶어.\n* 하슬이 미루를 업고 먼저 길을 나선다. 용의 협곡 쪽이다.'); }

  // ---------- three mornings ----------
  miruEvents() { return this.here('dragon') && this.miruHere ? [[true, () => this.morning()]] : []; }
  async morning() {
    const st = this.st, D = st.days; const W = this.won('vorath'); const all = [['sun', '해 뜨는 것 보기'], ['throw', '칼 던져 보기'], ['dragon', '용에게 인사하기'], ['meal', '하슬과 밥 먹기']];
    if (!this.has('m_intro')) { this.set('m_intro'); await this.say('* 미루의 숨은 사흘 치가 남았다고 한다. 미루가 먼저 말했다. 아무렇지 않게.\n미루: 하루에 하나씩 할 거야. 네 개 있는데 사흘이니까, 골라 줘.'); }
    if (D.length >= 2 && !W) { await this.say('* 미루가 협곡 안쪽을 본다.\n미루: 마지막 날은 용이 안 싸울 때. 그때 하자.'); return true; }
    const L = all.filter(([k]) => !D.includes(k) && (k !== 'dragon' || W)); const k = await this.say(`* ${['첫째', '둘째', '셋째'][D.length]} 날 아침이 온다.${W ? '' : ' 용에게는 아직 다가갈 수 없다.'}`, [...L.map(x => x[1]), '조금 있다가']); if (k < 0 || k >= L.length) return true; const pick = L[k][0]; D.push(pick);
    await this.scene(async () => {
      if (pick === 'sun') await this.say('* 높은 곳까지 미루를 업고 오른다.\n미루: 빨강. 더 빨강. 어, 노랑.\n미루: 이게 매일 공짜로 나온다고? 다들 왜 자?');
      if (pick === 'throw') {
        await this.throwing({ region: 'dragon', dists: [7], vanish: true, skew: true, breath: true, sheet: makeCharSheet(NPCS.miru.look), people: [{ sheet: this.G.playerSheet, x: -1.2, z: -.5 }], note: () => '<div class="mh" style="font-size:13px;margin:0 0 4px">미루의 첫 칼</div>미루의 손을 잡고 겨눠 준다.', begin: () => this.say('나: 팔로 던지는 게 아니야. 손은 그냥 보내 주는 거야.'), after: () => this.say('* 칼이 엉뚱한 데로 날아간다.\n미루: 어디 갔지?\n나: 괜찮아. 어딘가에는 닿겠지.\n* 말하고 나서야, 누가 한 말인지 생각난다.') });
        const s = this.G.save.stats; s.throws = Math.max(0, s.throws - 1); await this.toExplore(); }
      if (pick === 'dragon') await this.say('미루: 안 뜨거워?\n보라스: …너는 작구나. 나도 그랬다.\n* 새끼용이 미루 곁에서 잠든다.'); if (pick === 'meal') await this.say('* 자리를 비켜 준다.\n* 멀리 불빛 두 개. 웃음소리. 무슨 말인지는 들리지 않는다.');
      if (D.length >= 3) {
        if (W) await this.say(`나: 하나를 못 했네. ${all.find(([x]) => !D.includes(x))[1]}.\n미루: 그건 다음 사람이 하면 되지.`); await this.G.fade(true); $('story-black').classList.remove('hidden'); await this.G.fade(false); await wait(500);
        await this.say('* 셋째 밤이 지나간다.\n미루: 하슬. 나 사실 알고 있었어. 못 깰 수도 있는 거.\n하슬: …근데 왜 눕는다고 했어.\n미루: 하슬이 울어서.\n* 해가 뜬다.\n미루: 노랑이다. 봤지? 이번엔 내가 먼저 봤다.\n* 아침이 다 밝는다. 하슬은 오래 일어나지 않는다.'); await wait(900);
        if (this.hearts >= 4) { this.set('lantern'); await this.say('하슬: 너 때문이라고 하고 싶어. 근데 걔가 사흘 내내 웃어서, 그것도 못 하겠어.\n* 꺼진 등을 내 손에 쥐여 준다.\n하슬: 나 잠깐 혼자 있을게. 따라오지 마. 밥은 먹고 다니고.'); } else await this.say('* 아침에 일어나니 하슬의 자리가 비어 있다. 냄비만 씻겨 엎어져 있다.');
        this.set('bye'); await this.G.fade(true); $('story-black').classList.add('hidden'); this.sync(); await this.G.fade(false); } });
    this.save('checkpoint'); return true;
  }

  // ---------- the abyss ----------
  async abyssTruth() {
    const st = this.st, P = st.pick; await this.say('방랑자: 처음이 아니다. 세 번째다.\n방랑자: 첫 번째는 나와 하나였다.\n나: 바위에 긁혀 있던 이름이…\n이엘: 이엘. 내가 긁었다.\n나: 세 번째는 저고, 두 번째는요?\n이엘: 그것도 너다.\n* 바람이 멎는다.\n이엘: 여기에 아기가 있었다. 열이 높았다. 눕히기만 하면 되었다. 그러면 영영 아프지 않으니까.\n이엘: 하나가 안아 들더군. 내가 물었다. 그 애는 앓을 거라고. 넘어질 거라고. 언젠가 죽을 거라고.\n나: 할머니는 뭐라고 했어요?\n이엘: "그럼 저녁을 먹여야겠네."\n* 침묵.\n이엘: 이야기의 끝이 바로 저기였다. 하나는 평생 그걸 찾아왔어. 그런데 돌아섰다. 뒤도 안 돌아보고.');
    const A = ['왜 찢었어요?', '할머니는 잘 살았어요. 잘 웃고, 부엌칼을 자꾸 잃어버리고.']; await this.say('이엘: 이건 네 책의 것이다.\n* 찢겨 있던 한 장이다.'); const k = await this.ask(A);
    if (k === 0) { P.c9 = 'why'; await this.say('이엘: 자스타나케스도 하늘을 붙든 적이 있다. 나처럼.\n이엘: 그리고 놓았다. …그건 나처럼이 아니지.'); } else { P.c9 = 'life'; await this.say('* 이엘이 그 자리에 앉는다.\n이엘: 부엌칼을.\n이엘: …여태 던지고 있었군. 그 어깨로.'); }
    this.set('truth'); if (!st.epic.includes(11)) st.epic.push(11); await this.readEpic(11); await this.say('* 소식이 온다.\n리아의 전갈: 언덕까지 멎었어요. 문 앞에 등은 켜 두었어요. 천천히 와요.\n이엘: 놓지 않아도 된다.\n이엘: 너는 이미 두 번 보았지. 평원에서, 용의 골짜기에서. 세 번째는 하지 않아도 된다.\n* 칼을 내려놓는다.'); st.f.dark = 1; this.darkT = 0; this.voice = 0; audio.stopMusic && audio.stopMusic(); this.sync(); this.G.persist('checkpoint');
  }
  get voices() { const P = this.st.pick, f = this.st.f; return [f.c6_lamp && ['손녀', '어두우니까 별이 보이네.'], f.c4_1 && ['이나', '모르면 이름이라도 불러야죠.'], P.c8 === 'names' && ['바르크', '레온. 다비. 세르.'], f.c7_1 && ['루미', '나 이제 예뻐? 흔들려.'], f.miru_met && ['미루', '그럼 그다음은?']].filter(Boolean); }
  async pickUp() {
    const id = this.G.explore.id; this.capQ = []; await this.scene(async () => { await this.say('* 칼이 손에 있다.\n* 던진다.'); await this.throwing({ region: id, dists: [0], breath: true, vanish: true, note: () => '', after: () => this.say('* 숨을 내쉬고 있었다.') }); this.st.f.dark = 2; await this.toExplore(); }); this.save('checkpoint');
  }

  // ==================== BOSSES ====================
  async onBossWin(id) {
    const st = this.st, f = st.f; if (f['b_' + id]) return; f['b_' + id] = 1; const T = {
      ancienttreant: '* 나무가 눕는다. 바깥 나이테마다 무딘 자국이 하나씩 있다.\n나: 누가 매일 왔었나 봐.', abandonedmayor: '* 태엽이 한 칸 풀린다.\n시장: …다들, 잘 갔습니까.\n* 처음으로 마을에 진짜 고요가 온다. 무대 위의 인형들은 아직 손을 들고 있다.',
      peaktitan: '* 거신이 하늘에서 손을 뗀다. 아무것도 떨어지지 않는다.\n거신: …무너지지 않는군.\n거신: …언제부터?', frostemperor: '* 처마에서 물방울이 떨어진다.', vorath: '나: 처음 불을 봤을 때, 뭐가 지나갔어요?\n보라스: 칼이었다. 그리고 숨소리.\n나: 신의 숨이요?\n보라스: 아니. 겁먹은 숨이었다.',
      abyssalking: `* 손이 펴진다. 어둠 아래에 흙이 있다. 흙 위에 발자국 한 쌍이 있다.${st.pick.c5 === 'all' ? '\n* 누군가 숨을 헐떡이며 내려온다.\n테오: 선은 안 틀렸어요. 우리가 하늘만 본 거예요.' : ''}\n* 발자국에 발을 맞춰 선다. 거의 같은 크기다.\n* 사람이, 여기서 던졌다.` };
    if (id === 'solarcolossus') await this.firstNight(); else if (id === 'eternalsentinel') { await this.say('* 감시자의 렌즈가 별 하나를 오래 본다. 움직이지 않는 별이다.', ['이제 쉬어도 돼.']); await this.say('감시자: …명령, 확인.\n* 이제 멈춘 해시계를 읽을 수 있다. 불이 켜지지 않던 집이 떠오른다. 석양의 평원으로 돌아가자.'); } else if (id === 'crystalqueen') { if (f.duel) await this.queen(); else delete f['b_' + id]; } else if (id === 'eternalsovereign') await this.sovereign(); else if (T[id]) await this.say(T[id]);
    this.G.persist('checkpoint');
  }
  async firstNight() {
    await this.say('* 오랜만에 밤이 온다.\n* 환호가 터진다. 누군가 나를 안아 올린다.\n그레이: …수고했다.\n* 보안관은 모자를 벗고 평원 끝을 본다.'); if (!this.has('met')) return; await this.say('* 하슬은 하늘을 보지 않는다. 등을 가슴에 안고 있다.'); const k = await this.ask(['하슬 곁으로 간다', '사람들 사이에 남는다']);
    if (k === 0) { this.set('h_cheer'); await this.say('하슬: 가서 축하받아. 네가 한 거잖아.\n나: 여기가 조용해서.\n하슬: …그래. 앉아.'); } else await this.say('* 노래가 밤늦도록 이어진다. 돌아보았을 때 하슬은 여전히 등을 안고 있다.'); await this.say('* 절벽으로 가는 길이 열린다. 하슬이 함께 가겠다고 한다.');
  }
  // before laying a hand on the altar. true = the altar waits
  async onAltar(a, b) {
    const st = this.st, f = st.f; if (this.dark) { await this.say('* 손에 칼이 없다.'); return true; }
    if (a.won && b.id !== 'crystalqueen' && b.id !== 'eternalsovereign' && !f['b_' + b.id]) { await this.say('* 제단에 손을 얹자, 그날 미처 보지 못한 것이 떠오른다.'); await this.onBossWin(b.id); this.sync(); return true; }
    if (b.id === 'crystalqueen' && !f.duel && (a.won || !a.lock)) {
      if (this.won('eternalsentinel') && !f.c6_4 && !f.legacy) { await this.say('* 성당 문 앞에서 걸음이 멎는다. 평원에 두고 온 저녁이 마음에 걸린다.\n* 석양의 평원, 불이 켜지지 않던 집. 그리고 해시계.'); return true; }
      if (!f.met) await this.meetHasul(); await this.duel(); if (a.won) { await this.onBossWin(b.id); this.save(); return true; } return false; }
    if (b.id === 'eternalsovereign' && !a.lock) {
      if (f.dark !== 2 && this.won('abyssalking')) { await this.say('* 심연의 방랑자가 아직 할 말을 남겨 두었다. 그 말을 듣기 전에는 이 제단에 손이 가지 않는다.'); return true; }
      if (a.won) { if (!this.ended) { await this.sovereign(); return true; } return false; } if (!f.c10_2) { await this.say(`영원의 군주: 오래 기다렸다. 이름을 말하라.\n나: ${this.G.save.name}.\n영원의 군주: 손을 보여라.\n* 손을 편다. 굳은살이 있다.\n영원의 군주: …던진 손이구나.${st.pick.c10 === 'mine' ? '\n* 그가 뜰 쪽을 본다. 꽂혀 있는 내 칼을, 이미 보았다는 듯이.' : ''}`); f.c10_2 = 1; this.save(); } }
    return false;
  }
  onPhase(id, ph) { if (id === 'eternalsovereign' && PHASE[ph]) this.cap(PHASE[ph], '영원의 군주'); }
  nextFall() { const st = this.st; let i = st.falls % FALLS.length; if (i === 3 && !(this.has('met') && !this.has('bye'))) { st.falls++; i++; } st.falls++; if (!st.fallen) st.fallen = []; st.fallen.push(i); if (st.fallen.length > 60) st.fallen.shift(); return FALLS[i]; }

  // ==================== THE END ====================
  async sovereign() {
    const st = this.st, P = st.pick; await this.scene(async () => {
      await this.say(`* 그가 왕좌를 가리킨다. 나는 앉지 않는다.\n나: 아무도 안 기다려도 돼요.\n자스타나케스: 하늘은 누가 돌보느냐.\n나: 다들요.\n* 그는 그 말을 알아듣지 못한다. 아직은.${P.c10 === 'pass' ? '\n* 둘이 뜰의 빈자리를 함께 본다.' : ''}`);
      await this.say('* 그가 축에서 한 걸음 내려온다. 머리카락 한 올이 희어진다.\n자스타나케스: 밖에는 지금도 아침이 오느냐.\n나: 느려졌지만요. 와요.\n자스타나케스: 우샤나케가 무어라 했는지, 이제는 목소리가 기억나지 않는다.\n나: "아침이 참 많았어요."\n* 그가 두 손으로 얼굴을 가린다. 큰 손이다.\n자스타나케스: …그랬다. 그렇게 말했다.'); await this.finale(); });
  }
  async finale() {
    const G = this.G, s = G.save, st = this.st, P = st.pick, f = st.f; const T = s.stats.throws, H = Math.min(T, s.stats.hits), M = Math.max(0, T - H); const slow = ms => wait(this.skipping ? Math.min(ms, 250) : ms);
    await this.card('종장', '하늘이 돈다'); const K = await this.enter(() => new SkyStage(G, 'arena', T)); audio.stopMusic && audio.stopMusic(); K.person(NPCS.zasta.look, -1.5, .1, 1.62);
    await this.say('* 마지막 칼을 쥔다.', ['숨을 내쉬고, 손을 놓는다']); audio.play('breath'); K.heroThrow(); await slow(300); audio.play('throw'); K.rise({ from: [1.1, 2, 0], size: 1.6, r: 12 }); K.turn(.03); await slow(2200); K.turn(0); await this.say('* 하늘이 조금 흔들린다. 멎는다.\n자스타나케스: 한 사람으로는 되지 않는다. 내가 안다.'); await slow(1200);
    await K.rise({ color: '#fff0c0', size: 2.6, r: 9 }); audio.play('perfect'); await this.say('* 어두운 하늘에 작은 빛이 하나 켜진다.\n나: …첫날 잃어버린 칼이다.'); audio.setMusic('finale'); K.look = 6.6; K.turn(.02);
    const lit = K.light(this.skipping ? 1.2 : 9); await slow(2200); this.cap('맞힌 칼은 땅을 움직였다.'); await slow(3600); this.cap('빗나간 칼은 하늘을 움직였다.'); await lit; await slow(1500);
    const R = async (txt, n = 1, o = {}) => { for (let i = 0; i < n; i++) { K.rise(o); if (i % 3 === 0) audio.play('magic', .5); await wait(this.skipping ? 20 : Math.min(160, 900 / n)); } await slow(700); await this.say(txt); };
    await R('카즈: 빗나갔다. …좋다.\n카즈: 마흔한 자루. 다 저기 있었군.', 41, { color: '#ffd8a0', size: 1 }); if (P.c2 === 'show') await R('넬: 할아버지, 이렇게 드는 거 맞죠?', 9, { color: '#a8d8ff' }); await R('손녀: 할아버지, 별 하나 더 보내요!', P.c6 === 'told' ? 12 : 1, { color: '#ffc070' }); if (f.c3_re) await R('시온: 올라가는 건 자신 있지!', 1, { color: '#ffa878', r: 28 }); if (P.c4 === 'lake' || P.c4 === 'share') await R('이나: 카렐. 오덴. 미르. …작은 미르.', 5, { color: '#c8e8ff' }); if (P.c5 === 'all') await R('테오: 각도는 정확해요. 이번엔.', 1, { color: '#c8ffd8', r: 20 });
    await R('루미: 봐, 나 흔들려!', 3, { color: '#e8b8ff' }); if (P.c8 === 'names') await R('바르크: 열두 자루. 너희 것까지 던진다.', 12, { color: '#ff9a78' }); else await R('* 바르크가 혼자 이름을 부른다. 한 사람씩, 늦게.', 1, { color: '#ff9a78' });
    if (st.days.includes('throw')) await R('* 엉뚱한 쪽에서 작은 빛이 하나 켜진다. 미루의 칼이다.', 1, { color: '#fff07a', size: 1.5, r: 31 }); if (f.met) await R('* 그 곁에 빛이 하나 더 켜진다. 바른 쪽으로 돌고 있다.\n하슬: …봤지. 이번엔 내가 먼저 던졌다.', 1, { color: '#b8a0ff', size: 2 });
    for (let i = 0; i < (this.skipping ? 12 : 60); i++) { K.rise({ color: '#fff6dc', size: 1.1, from: [-9 + Math.random() * 3, -1, -30] }); await wait(this.skipping ? 10 : i < 4 ? 800 : 70); } await this.say(`* 마지막으로, 언덕 위에서 무딘 빛이 켜진다. 하나, 또 하나. 셀 수 없다.\n자스타나케스: 저 빛. 밤마다 올라오던 빛이다. 누구냐.${P.c10 === 'gran' ? '\n* 뜰에 두고 온 무딘 칼도 함께 빛난다.' : ''}\n나: 우리 할머니예요.`);
    K.turn(.17); G.engine.shake = .4; audio.play('slam', .6); await slow(2500); await this.card('', '하늘이 돈다'); await slow(1200);
    const h = Math.floor(s.playTime / 3600), m = Math.floor(s.playTime / 60) % 60; await this.paper('', [`당신이 던진 칼 ${T.toLocaleString()}자루\n그중 빗나간 칼 ${M.toLocaleString()}자루\n함께한 시간 ${h ? h + '시간 ' : ''}${m}분`, '§하나도 헛되지 않았습니다.'], { cls: 'sky', stanza: true, btn: '고개를 든다' });
    await this.say('자스타나케스: 나는 하늘을 돌린 것이 나인 줄 알았다.\n* 그가 웃는다. 운다.\n자스타나케스: 그저 첫 번째였구나.\n자스타나케스: 가거라. 기다리는 사람이 있지 않으냐.');
    // running home through the ten lands
    K.hero.setFrame('side', 'walk0', true); let run = true; const legs = (async () => { let i = 0; while (run) { K.hero.setFrame('side', 'walk' + (i++ % 4), true); await wait(110); } })(); for (const r of ['abyss', 'dragon', 'magic', 'plains', 'ruins', 'snow', 'cliff', 'western', 'hollow', 'forest']) { const el = $('cap'); el.className = 'run'; el.innerHTML = `<small>${esc(regionById(r).ko)}</small>${esc(REGION_TEXT[r][1])}`; await wait(this.skipping ? 250 : 2700); } run = false; await legs; $('cap').className = 'hidden';
    const E = await this.enter(() => new HomeStage(G, 'still')); audio.stopMusic && audio.stopMusic(); E.shot('wide'); await slow(1200); E.setMood('dusk'); E.gran.setFrame('side', 'idle0', false); E.gran.group.position.set(-1.85, 0, .75); E.hero.group.position.set(4.2, 0, 1.2); E.shot('gran'); await slow(1200);
    await this.say('* 국에서 김이 오른다.\n할머니: —하나가 아니란다.'); this.set('answer'); E.shot('wide'); E.walk(-.95, .85, 2600); await slow(2700); E.shot('gran'); await this.say('* 할머니가 나를 본다. 신발을 본다. 손을 잡는다.\n할머니: 손이 거칠어졌구나. 고생 많았다.\n할머니: 국 식기 전에 왔구나.\n* 그릇은 아직 따뜻하다.\n나: 할머니. 그 얘기, 한 번만 더 해 주세요.\n할머니: 백 번도 더 들었다면서.\n나: 백한 번째요.');
    await G.fade(true); E.gran.group.position.set(-2.4, .1, 0); E.hero.group.position.set(.75, 0, .75); E.hero.setFrame('side', 'idle0', true); E.shot('table'); E.sky.material.color.set('#e0583a'); await wait(300); await G.fade(false); audio.setMusic('finale'); await this.say('할머니: 옛날에, 해가 한낮에 박혀 꼼짝도 안 하던 때가 있었단다.\n* 이야기가 흐른다. 창밖이 붉어진다.\n할머니: …그래서 끝은, 나도 못 보았단다.\n나: 제가 봤어요.\n* 할머니가 의자에 등을 기댄다.\n할머니: 그래. 해 주렴.\n나: 하늘이 느려지니까요. 그 아이의 아이가 언덕에 올라갔대요. 부엌에서 쓰던 칼을 들고.\n* 할머니가 눈을 감고 웃는다.\n할머니: 무딘 칼이었겠구나.\n나: 아주 무딘 칼요.\n할머니: 그래서?\n나: 그래서 아침이 왔대요.');
    E.shot('gran'); E.setMood('night'); E.gran.setFrame('side', 'idle0', false); E.rest = true; E.hero.group.position.set(.75, 0, .75); E.gran.group.position.set(-2.4, .1, 0); audio.stopMusic && audio.stopMusic(); await slow(1500); await this.say('* 창밖에는 아주 오랜만에 밤이 와 있다.\n나: 할머니?'); E.steam.forEach(x => { x.userData.p = 0; }); await slow(1800); await this.say('* 국그릇에서 마지막 김이 오른다.'); E.steam.forEach(x => x.visible = false); await slow(2600);
    const L = await this.enter(() => { const k = new SkyStage(G, 'hill', T); k.all(); k.pole.rotation.z = .4; k.spin = k.spinTo = .03; k.look = 5; k.hero.group.position.set(.5, 0, .4); k.person(NPCS.elder.look, -2.7, -.3); k.person(NPCS.trainer.look, -1.6, -.7); k.person(NPCS.innkeeper.look, 2.2, -.5); k.person(NPCS.villager1.look, 3.1, -.1); for (let i = 0; i < 40; i++) k.rise({ color: '#fff6dc', size: 1, from: [0, 14, -56] }); return k; });
    await this.say('* 깎다 만 칼자루를 쥔다. 반만 새겨진 이름 위에 작은 글씨가 있다. 아키나케스.\n* 언덕에는 먼저 온 사람들이 있다. 오르웬. 카즈. 리아. 토토.'); if (P.c9 === 'life') await this.say('* 할머니 집 앞 멀리에 이엘이 서 있다. 문은 두드리지 않는다.'); else if (P.c9 === 'why') await this.say('* 문 앞에 종이 한 장이 놓여 있다. 이엘이 찢었던 장의 남은 귀퉁이다.'); await this.say('오르웬: 수십 년을 올려다보기만 했네. 늦었지만, 나도 한 자루 던지겠네.\n* 아무도 더 말하지 않는다.', ['숨을 내쉰다']); audio.play('breath'); await slow(1400); await this.say('* …', ['손을 놓는다']);
    L.heroThrow(); audio.play('throw', .9); L.rise({ from: [.5, 1.8, 0], size: 2.4, r: 7 }); L.people.forEach((a, i) => setTimeout(() => { a.setFrame('up', 'throw', false); L.rise({ from: [a.group.position.x, 1.8, 0], size: 1.5 }); setTimeout(() => a.setFrame('up', 'idle0', false), 500); }, 1500 + i * 500)); L.look = 6.4; L.turn(.1); audio.setMusic('finale'); await slow(6500); L.dawn(); L.look = 4.6; await slow(5200); await this.card('', '이튿날, 아침이 온다'); await slow(1500);
    s.ending = s.ending || { t: Date.now(), playTime: s.playTime, level: s.level }; s.finale = s.finale || { t: Date.now(), level: s.level, playTime: s.playTime }; st.end = Date.now(); st.f.b_eternalsovereign = 1; this.keepSky(); G.persist('ending'); this.skipping = false;
    await this.paper('', LETTER.replaceAll('{이름}', s.name).split('\n\n'), { cls: 'letter', stanza: true, btn: '고맙습니다' }); await G.fade(true); if (this.stage) this.stage.dispose(); this.stage = G.stage = null; G.mode = this.prevMode === 'battle' ? 'battle' : 'explore'; this.goHome = true;
  }
  // main.js calls this once the battle scene has been put away
  async settle() { if (!this.goHome) return; this.goHome = false; this.G.mode = 'explore'; this.G.busy = false; await this.G.enterRegion('village', 'force'); const E = this.G.explore; E.p.x = HOME.x; E.p.z = HOME.z + .9; E.unstick(); E.camInit = false; this.cap('밤마다 언덕에서 칼을 던질 수 있다. 열 땅의 하루도 흐르고 있다.'); this.save('ending'); }
  keepSky() { try { const s = this.G.save, n = s.stats.throws; const o = JSON.parse(localStorage.getItem('fl_sky') || 'null'); if (!o || n >= o.n || o.name === s.name) localStorage.setItem('fl_sky', JSON.stringify({ n, name: s.name })); } catch { } }
  async hillNight() {
    const G = this.G, s = G.save; await this.scene(async () => { const K = await this.enter(() => { const k = new SkyStage(G, 'hill', s.stats.throws); k.all(); k.spin = k.spinTo = .035; k.look = 6.2; return k; }); audio.setMusic('finale'); for (; ;) { const k = await this.say(`* 밤이다. 하늘에 ${s.stats.throws.toLocaleString()}자루가 돌고 있다.`, ['숨을 내쉬고, 던진다', '내려간다']); if (k !== 0) break; audio.play('breath'); K.heroThrow(); await wait(350); audio.play('throw'); s.stats.throws++; this.st.sky++; await K.rise({ from: [0, 1.8, 0], size: 1.8 }); } K.dawn(); await wait(1500); this.keepSky(); await this.leave(); }); this.save();
  }

  // ==================== THE HOUSE ====================
  async door() {
    const st = this.st; if (st.p === 1) { await this.say('* 아직 국이 끓고 있을 것이다. 한 바퀴만 던지고 오자.'); return; } if (st.p === 2) return this.home2();
    if (this.dark) { await this.say('* 언덕까지 멎어 있다. 문 앞에 리아가 켜 둔 등이 있다.'); return; } await this.scene(async () => {
      if (this.ended) {
        const H = await this.enter(() => new HomeStage(this.G, 'empty')); audio.setMusic('finale'); for (; ;) { H.shot('wide'); const k = await this.say('* 집 안은 조용하다. 창밖에는 밤과 낮이 온다.', ['침대 밑의 과자 상자를 연다', '부엌 벽을 본다', '문기둥을 본다', '집을 나선다']); if (k === 0) { if (!st.docs.includes('night')) st.docs.push('night'); await this.say('* 작은 수첩 열세 권이 들어 있다. 읽을 수 있는 것은 몇 장뿐이다.'); await this.paper('할머니의 밤 기록', NIGHTBOOK); } else if (k === 1) await this.hidden(0); else if (k === 2) await this.hidden(1); else break; } await this.leave(); return; }
      const H = await this.enter(() => new HomeStage(this.G, 'still')); audio.stopMusic && audio.stopMusic(); for (; ;) { H.shot('wide'); const n = st.filled.length; const k = await this.say('* 김은 그 자리에 떠 있다. 할머니는 문 쪽을 보고 있다.', [...(n ? ['그동안의 이야기를 들려준다'] : []), '조금 서 있다가 간다']); if (!n || k !== 0) break; H.shot('door'); const L = [...st.filled].sort((a, b) => a - b); const j = await this.say('* 무엇을 이야기할까.', [...L.slice(-5).map(x => `${x}. ${MEMO[x - 1][0]}`)]); const c = L.slice(-5)[j]; await this.say(`나: 할머니. ${MEMO[c - 1][2]}\n* 목소리는 문지방을 넘지 못한다. 그래도 끝까지 이야기한다.`); } await this.leave(); });
  }

  // ==================== THINGS IN THE WORLD ====================
  // [id, x, z, label, condition, what happens, main?]
  pointList(id) {
    const st = this.st, f = st.f, S = this, W = b => this.won(b), D = k => st.docs.includes(k), doc = k => () => S.doc(k), hid = i => () => S.hidden(i); const book = st.p >= 3, L = { village: [['door', HOME.x, HOME.z, this.ended ? '집에 들어간다' : st.p === 2 ? '집으로' : '할머니의 집', true, () => S.door(), st.p === 2], ['hill', HILL.x, HILL.z, '언덕에서 밤을 기다린다', S.ended, () => S.hillNight()], ['bern', 29.2, 15.6, '베른의 장사 장부', W('ancienttreant'), doc('bern')], ['kaz', 12.6, 29.5, '카즈의 장부', W('ancienttreant'), doc('kaz')], ['orwen', 21.6, 6.8, '촌장의 집 · 부치지 않은 편지', S.truth, doc('orwen')]],
      forest: [['oldtree', 35.5, 18.5, '가장 오래된 칼자국', book, async () => { await S.say('* 나무 앞에 선다. 자국은 어깨 높이에 있다.\n나: 할머니 책에 있는 그림이다.\n나: 신이라더니, 꽤 낮은 데서 던졌네.'); S.set('c1_2'); }, !f.c1_2]],
      hollow: [['show', 25, 14.2, '무대 위의 인형들', W('abandonedmayor') && !st.pick.c2, () => S.lastShow(), true], ['speech', 20.5, 11.5, '시장의 연설문', book, doc('speech')], ['roll', 37.5, 19.5, '초소의 명부', book, doc('roll')], ['bowl', 32, 13.5, '빈집의 식탁', book, hid(2)]],
      western: [['wanted', 18.5, 15.8, '고지판 · 의뢰서', book, doc('wanted')], ['leafw', 28.5, 20.5, '벽에 붙은 권유문', book, doc('leaflet')]],
      plains: [['knock', 7.5, 13.2, '불 꺼진 집', !W('solarcolossus') && !f.knock, async () => { const k = await S.say('* 평원 끝의 집. 창에 불이 없다.', ['그냥 지나간다', '문을 두드린다']); if (k === 1) { S.set('knock'); await S.say('손녀: 할아버지 주무세요. 엄청 오래.\n나: 오늘은 해가 질 거야.\n손녀: 진짜요? …그럼 고모 불러와야 해요.\n* 아이가 맨발로 뛰어간다.'); } }], ['old', 7.5, 13.2, '문이 열려 있는 집', S.atHouse && !f.c6_lamp, () => S.oldHouse(), true], ['cane', 7.5, 13.2, '노인의 지팡이', !!f.c6_lamp, hid(4)], ['dialback', 40.5, 17.2, '해시계 뒤편의 글씨', W('eternalsentinel'), async () => { await S.paper('해시계 뒤편', MEMO[5][1], { cls: 'stone' }); S.set('dialback'); }]],
      cliff: [['names', 9.6, 17.8, '쉼터 바위의 이름', book, () => S.rock(), !f.c3_4], ['sorry', 9.6, 17.8, '긁힌 이름 아래', !!f.c3_4 && S.truth, hid(3)]],
      snow: [['lakeword', 24.5, 22.5, '얼음 위의 글씨', book, async () => { await S.paper('얼어붙은 호숫가', MEMO[3][1], { cls: 'stone', btn: '고개를 든다' }); if (!S.has('c4_5')) { await S.say(`나: 할머니 글씨다.${S.has('met') && !S.has('duel') ? '\n하슬: 뭐래?\n나: 여기 있고 싶었대. 그런데 일어났대.\n하슬: …대단한 분이네.' : '\n나: 여기 있고 싶었대. 그런데 일어났대.'}`); S.set('c4_5'); } }, !f.c4_5], ['namelist', 13.8, 13.2, '이나의 명부', !!f.c4_1, doc('names')], ['edict', 36.5, 18.8, '얼어붙은 칙령', book, doc('edict')], ['leafs', 6.5, 20.5, '나무에 걸린 권유문', book, doc('leaflet')]],
      ruins: [['observe', 33, 27.5, '감시자의 관측 기록', book, doc('observe')], ['master', 42.5, 3.5, '먼지 앉은 쪽지', !!this.G.save.flags.secret_ruins, doc('master'), !D('master')]],
      magic: [['lights', 35.5, 14.5, '여왕의 목록', book, doc('lights')], ['top', 25.2, 15.2, '연못가의 팽이', book, async () => { await S.say(S.truth ? '* 아이 장난감 크기의 팽이다. 돌아가는 길에, 아기에게 깎아 준 것이다.' : '* 아이 장난감 크기의 팽이가 놓여 있다. 깎은 솜씨가 할머니 것 같다. 왜 여기 남겼을까.'); }], ['window', 36.5, 21.5, '성당의 가장 오래된 창', W('crystalqueen'), hid(5)]],
      dragon: [['hearth', 25.2, 13.4, '식은 화로 자리', book, hid(6)], ['leafd', 9.2, 20.5, '바위에 붙은 권유문', book, doc('leaflet')]],
      abyss: [['steps', 38.6, 17.2, '가장자리의 발자국', W('abyssalking'), hid(7)], ['iel', 7, 18.6, '겹쳐 쓴 편지들', S.truth && !S.dark, doc('iel')]],
      arena: [['pot', 5.5, 18.4, '엎어 둔 냄비 밑의 쪽지', !!f.met && !S.ended, async () => { await S.doc('hasul'); S.set('c10_note'); }, !D('hasul')], ['court', 24.6, 19.6, '도전자의 뜰 · 빈자리', !st.pick.c10 && !W('eternalsovereign') && f.dark === 2, () => S.court(), true], ['tally', 43.5, 18.4, '왕좌 뒤의 금', S.ended, hid(8)], ['post', 45, 18.2, '왕좌 아래의 나무 조각', S.ended, hid(9)]] }[id] || [];
    const E = this.G.explore; if (E && book) for (const l of E.map.landmarks) if (INSCRIPTION[l.id]) L.push(['lm_' + l.id, l.x, l.z, `${INSCRIPTION[l.id][0]} · 새겨진 글을 읽는다`, !(l.id === 'plains_dial' && !W('eternalsentinel')), () => S.inscription(l.id), false, true]);
    if (E && book) for (const o of E.map.relics || []) L.push(['rl_' + o.q.id, o.px, o.pz, `${o.q.t} · ${{ wall: '벽화를 본다', slab: '벽화를 본다', stone: '새긴 글을 읽는다', floor: '무늬를 들여다본다' }[o.q.k]}`, true, () => S.relic(o.q.id), false, true]);
    if (E && book && id === 'plains' && !W('eternalsentinel')) L.push(['dial0', E.map.landmarks[0].x, E.map.landmarks[0].z, '멈춘 해시계', true, () => S.say('* 글이 새겨져 있지만, 아직 읽을 수 없는 글자다.')]);
    if (this.dark) return [['knife', 0, 0, '칼', true, () => S.pickUp(), false], ...(id === 'village' ? [['door', HOME.x, HOME.z, '할머니의 집', true, () => S.door()]] : [])]; return L.filter(p => p[4]);
  }
  async court() { const f = this.st.f; const opt = [['mine', '내 칼을 꽂는다'], ...(f.blunt ? [['gran', '빈자리에 할머니의 칼을 둔다']] : []), ['pass', '지나간다']]; const k = await this.say('* 여기까지 온 이들이 두고 간 칼이 한 자루씩 꽂혀 있다. 한 자리가 비어 있다.', opt.map(o => o[1])); const p = this.st.pick.c10 = opt[k][0]; if (p === 'gran') await this.say('* 무딘 칼이다. 이 뜰에서 가장 많이 닳았다.'); if (p === 'mine') await this.say('* 칼이 돌 사이에 선다. 옆자리는 비어 있다.'); }
  async rock() {
    await this.say(`* 쉼터 바위에 이름 둘이 나란히 있다. 하나는 읽을 수 있고, 하나는 긁혀 있다.\n* 하나.`); if (this.has('c3_4')) return; this.set('c3_4'); if (!this.has('met') || this.has('duel')) { await this.say('나: 우리 할머니 이름일지도 몰라.'); return; } await this.say('하슬: 아는 사람이야?\n나: 우리 할머니 이름일지도 몰라.\n하슬: 젊었을 때 왔나 보네. 누구랑 같이.'); const k = await this.ask(['할머니 이야기를 들려준다', '고개만 끄덕인다']); if (k === 0) { this.set('h_tale'); await this.say('하슬: 국이 식기 전에, 라. …좋은 약속이다, 그거.'); }
  }
  async lastShow() {
    const P = this.st.pick; const k = await this.say('* 꼭두각시들이 같은 동작을 되풀이한다.', ['태엽을 풀어 준다', '관객석에 앉는다']); let see = k === 1; if (see) { await this.say('* 앞치마를 두른 인형이 하늘로 팔을 뻗는다. 하나, 둘.'); const j = await this.ask(['끝까지 자리를 지킨다', '그만 일어선다']); see = j === 0; if (see) { await this.say('* 모두가 팔을 뻗는다. 칼을 던지는 시늉이다. 신이 아니라, 저녁 하다 나온 사람들이다.\n* 박수는 한 사람 것뿐이다. 인형들이 절한다.'); P.c2 = 'show'; } else await this.say('* 등 뒤에서 태엽이 저절로 풀린다.'); } if (!see) { P.c2 = 'wind'; await this.say('* 하나씩 앉는다. 마지막 인형이 고개를 숙인다.'); }
  }
  extras(id) {
    const f = this.st.f, st = this.st, W = b => this.won(b), L = []; if (st.p < 3) return L; const has = !this.dark && !f.duel; const H = (x, z) => L.push({ id: 'hasul', x, z });
    if (this.ended) { if (id === 'village') H(22.4, 20.6); if (id === 'plains') L.push({ id: 'girl', x: 8.8, z: 14.4 }, { id: 'daughter', x: 6.4, z: 14.4 }); return L; }
    if (has && !(this.won('crystalqueen') && !f.legacy)) { if (id === 'western' && (!f.met || !W('solarcolossus'))) H(22.5, 16.4); if (id === 'plains' && f.met && (!W('solarcolossus') || (W('eternalsentinel')))) f.c6_lamp && !f.c6_4 ? H(36.5, 17.6) : H(4.6, 19.8); if (id === 'cliff' && W('solarcolossus')) H(5, 17.6); if (id === 'snow') H(5.2, 19.8); if (id === 'ruins') H(4.6, 19.4); }
    if (id === 'magic' && has && f.met) H(37.4, 19.6); if (id === 'dragon' && this.miruHere && !this.dark) { H(8.4, 19.2); L.push({ id: 'miru', x: 9.8, z: 19.6 }); }
    if (id === 'plains' && W('eternalsentinel')) { L.push({ id: 'girl', x: 8.8, z: 14.4 }, { id: 'daughter', x: 6.4, z: 14.4 }); if (st.pick.c6 !== 'lamp') L.push({ id: 'sheriff', x: 11, z: 15.2 }); } if (id === 'abyss' && W('abyssalking') && st.pick.c5 === 'all') L.push({ id: 'scholar', x: 40.6, z: 19.4 }); return L;
  }
  // all the cells the hero can actually walk to, so nothing is ever placed out of reach
  reach(E) { if (E._reach) return E._reach; const m = E.map, a = m.entry.west || m.start || m.entry.east; let Q = [[Math.floor(E.p.x), Math.floor(E.p.z)]], seen = new Set([Q[0].join()]); while (Q.length) { const [x, z] = Q.shift(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + i) + ',' + (z + j); if (!seen.has(k) && E.walkable(x + i + .5, z + j + .5, E.heightAt(x + .5, z + .5))) { seen.add(k); Q.push([x + i, z + j]); } } } return E._reach = seen; }
  spot(E, x, z, gap, taken) {
    const R = this.reach(E); let best = null, bd = 1e9; for (const k of R) { const [i, j] = k.split(',').map(Number), X = i + .5, Z = j + .5, d = Math.hypot(X - x, Z - z); if (d >= bd || !E.bodyFits(X, Z)) continue; if (d > .01 && taken.some(t => Math.hypot(t.x - X, t.z - Z) < (t.gap || gap))) continue; bd = d; best = { x: X, z: Z }; } return best || { x, z }; }
  // brings the people and the things on the map in line with the story
  sync() {
    const E = this.G.explore; if (!E || !this.G.save.story) return; const id = E.id; E.storyPts = E.storyPts || []; const want = this.extras(id), key = e => 'x_' + e.id; const base = [...E.map.npcs.map(n => ({ x: n.x, z: n.z })), ...E.chests, ...[E.portal, E.altar].filter(Boolean).map(o => ({ x: o.x, z: o.z, gap: 2.4 }))];
    for (const n of [...E.npcs]) if (n.extra && !want.some(w => key(w) === n.extra && Math.hypot(w.x - n.wx, w.z - n.wz) < .1)) { E.scene.remove(n.a.group); E.npcs.splice(E.npcs.indexOf(n), 1); }
    for (const w of want) if (!E.npcs.some(n => n.extra === key(w))) { const p = this.spot(E, w.x, w.z, 1.25, [...base, ...E.npcs]); const a = new Actor(makeCharSheet(NPCS[w.id].look)); a.group.position.set(p.x, E.heightAt(p.x, p.z), p.z); E.scene.add(a.group); const n = { id: w.id, x: p.x, z: p.z, wx: w.x, wz: w.z, dir: 'down', a, def: NPCS[w.id], ph: Math.random() * 3, extra: key(w) }; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: E.markTex, depthWrite: false, toneMapped: false })); s.scale.set(.32, .42, 1); s.position.set(0, 2.15, 0); a.group.add(s); n.mark = s; if (w.id === 'hasul') this.pot(a.group); E.npcs.push(n); }
    const P = this.pointList(id); for (const o of [...E.storyPts]) if (!P.some(p => p[0] === o.id)) { E.scene.remove(o.g); E.storyPts.splice(E.storyPts.indexOf(o), 1); }
    for (const p of P) { let o = E.storyPts.find(q => q.id === p[0]); if (!o) { let at; if (p[0] === 'knife') at = this.spot(E, E.p.x + 1, E.p.z + .6, .6, []); else if (p[7]) at = { x: p[1], z: p[2] }; else at = this.spot(E, p[1], p[2], 1.5, [...base, ...E.npcs, ...E.map.landmarks.map(l => ({ x: l.x, z: l.z }))]); const g = new THREE.Group(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('#ffffff', 64, .12), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.position.y = .9; g.add(s); g.position.set(at.x, E.heightAt(at.x, at.z), at.z); E.scene.add(g); o = { id: p[0], x: at.x, z: at.z, g, s, ph: Math.random() * 6 }; E.storyPts.push(o); } o.label = p[3]; o.run = p[5]; o.main = !!p[6]; { const w = p[0].startsWith('rl_'); o.r = w ? 1.7 : p[7] ? 2.2 : 1.5; o.g.visible = !w; } /* a mural has no marker: it is found by looking */ o.fresh = this.freshPoint(p[0]); o.s.material.color.set(o.main ? '#ffd870' : '#9ad0ff'); o.s.scale.setScalar(o.main ? 1.1 : .7); }
    if (id === 'village' && !E._smoke) { E._smoke = true; } E.updateMarks();
  }
  freshPoint(id) { const st = this.st; if (id.startsWith('rl_')) return false; if (id.startsWith('lm_')) return !st.read.includes(id.slice(3)); if (id === 'door') return st.p === 2; if (id === 'hill' || id === 'knife') return true; const map = { leafw: 'leaflet', leafs: 'leaflet', leafd: 'leaflet', namelist: 'names', bowl: 'hid2', cane: 'hid4', sorry: 'hid3', window: 'hid5', hearth: 'hid6', steps: 'hid7', tally: 'hid8', post: 'hid9', pot: 'hasul', oldtree: 0, names: 0, lakeword: 0, top: 0, dialback: 0, dial0: 0 }; if (map[id] === 0) return !{ oldtree: st.f.c1_2, names: st.f.c3_4, lakeword: st.f.c4_5, dialback: st.f.dialback, dial0: 1, top: 1 }[id]; return !st.docs.includes(map[id] || id); }
  pot(g) { const L = c => new THREE.MeshLambertMaterial({ color: c }); const p = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), L('#3a3436')); p.scale.y = .8; p.position.set(.62, .2, .12); p.castShadow = true; g.add(p); const l = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .22, 8), L('#6a4a2a')); l.position.set(-.5, .12, .16); g.add(l); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,210,130,.95)', 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(.6); s.position.set(-.5, .3, .18); g.add(s); }
  near(P) { const E = this.G.explore; let best = null, bd = 9; for (const o of E.storyPts || []) { const d = Math.hypot(o.x - P.x, o.z - P.z) + (o.id.startsWith('rl_') ? .35 : 0); /* people and the story come first */ if (d < o.r && d < bd) { bd = d; best = { kind: 'story', o, label: o.label, d }; } } return best; }
  async usePoint(o) { audio.play('ui'); await this.lock(() => o.run()); if (this.goHome) return this.settle(); this.save(); this.G.afterQuestChange(); }

  // ==================== EVERY FRAME ====================
  tick(dt) {
    const G = this.G; if (!G.save || !G.save.story || !G.slot) return; const E = G.explore; this.capTick(dt); if (!E || G.mode !== 'explore') return; for (const o of E.storyPts || []) { const k = .5 + .5 * Math.sin(E.t * 2.2 + o.ph); o.s.material.opacity = o.fresh || o.main ? .45 + .5 * k : .16; o.s.position.y = .9 + k * .12; }
    if (G.blocked() || G.inScene) return; const st = this.st;
    if (this.dark) { this.darkT += dt; const V = this.voices; if (this.voice < V.length && this.darkT > 16 + this.voice * 13) { const [w, t] = V[this.voice++]; this.cap(t, w); } return; }
    if (E.id === 'snow' && !st.f.c4_2 && !this.won('frostemperor') && E.p.x > 17 && st.p >= 3) { st.f.c4_2 = 1; this.snowSleep(); return; }
    this.idleT = (this.idleT || 0) + dt; if (this.idleT < 1.2 || st.p < 3) return; this.idleT = 0; const c = CH.find(c => !st.filled.includes(c.n) && this.steps(c).every(Boolean)); if (c) { this.lock(() => this.fill(c)); return; } const nw = EPIC.map((_, i) => i).filter(i => this.epicOpen(i) && !st.epic.includes(i)); if (nw.length) this.lock(() => this.offerEpic(nw));
  }
  capTick(dt) { const el = $('cap'); if (el.classList.contains('run')) return; this.capT -= dt; if (this.capT <= 0) { const n = this.capQ.shift(); if (n) { el.innerHTML = `${n[1] ? `<small>${esc(n[1])}</small>` : ''}${esc(n[0])}`; el.className = ''; void el.offsetWidth; el.className = 'in'; this.capT = 3.2 + n[0].length * .07; } else if (this.capT < -.1 && el.className !== 'hidden') el.className = 'hidden'; } }
  async snowSleep() { const h = this.has('met') && !this.has('duel'); await this.scene(async () => { await this.say('* 걸음이 느려진다. 춥지 않다. 발이 아프지 않다.\n나: 조금만 앉자.\n* 할머니 얼굴을 떠올려 본다. 앞치마가 생각난다. 얼굴이, 생각나지 않는다.'); const k = await this.ask(['일어선다', '조금 더 앉아 있기']); if (k === 0 || !h) await this.say(`${k ? '* 눈이 무릎을 덮는다. 편안하다. 편안한 것이 이상하다.\n' : ''}* 일어선다. 무릎이 아프다. 얼굴이 돌아온다.`); else await this.say('하슬: 야. 야! 일어나. 국 식는다며!\n* 무릎이 아프다. 얼굴이 돌아온다.'); if (h) await this.say('하슬: …나도 여기선 좀 앉아 있고 싶었어.'); }); this.save(); }

  // ==================== THE BOOK ====================
  steps(c) {
    const f = this.st.f, lore = { 1: f.c1_1, 2: f.c2_1, 3: f.c3_1, 4: f.c4_1, 5: f.c5_1, 6: f.c6_lamp, 7: f.c7_1, 8: f.c8_1, 9: f.c9_1 || f.truth, 10: f.in_arena }[c.n]; const myth = { 6: f.c6_4 && this.won(c.boss), 7: f.miru_met, 8: this.won(c.boss) && (f.bye || !f.miru_met), 9: f.truth, 10: this.ended }[c.n]; return [!!lore, this.st.read.includes(c.lm), !!(c.n in { 6: 1, 7: 1, 8: 1, 9: 1, 10: 1 } ? myth : this.won(c.boss))]; }
  async fill(c) {
    const st = this.st; if (st.filled.includes(c.n)) return; st.filled.push(c.n); audio.play('discover'); await this.paper(`제${c.n}장 · ${MEMO[c.n - 1][0]}`, [`“${MEMO[c.n - 1][1]}”\n\n할머니의 메모 아래, 빈칸이 있다.`, `§${MEMO[c.n - 1][2]}`, `${c.lore}.\n${c.myth}.\n\n그리고 나는 이렇게 이해했다.\n§${c.learn}.`], { cls: 'book', stanza: true, btn: '별 지도를 편다', sub: '빈칸에 글씨를 채운다' }); await this.starmap(); this.save(); }
  epicOpen(i) { const f = this.st.f, W = b => this.won(b); return [this.st.p >= 3, this.st.p >= 3, this.st.p >= 3, W('abandonedmayor'), W('frostemperor'), !!f.c6_4, W('vorath'), !!f.truth, !!f.truth, f.dark === 2 && W('eternalsovereign'), f.dark === 2 && W('eternalsovereign'), !!f.truth, !!f.truth, this.ended][i]; }
  async offerEpic(L) { const st = this.st; const many = L.length > 1, n = i => EPIC[i][0]; st.epic.push(...L); audio.play('magic'); const k = await this.say(`* 아키나케스 서사시의 ${many ? `${n(L[0]).split(':')[0]}부터 ${n(L[L.length - 1]).split(':')[0]}까지를` : eul(`「${n(L[0])}」`)} 읽을 수 있게 되었다.`, ['지금 읽는다', '나중에 이야기책에서']); if (k === 0) for (const i of L) await this.readEpic(i); this.save(); }
  readEpic(i) { return this.paper(EPIC[i][0], EPIC[i][1], { cls: 'epic', stanza: true, sub: '아키나케스 서사시', btn: '판을 내려놓는다' }); }
  starmap(upto) { return new Promise(res => { const el = $('paper'); this.G.dialogOpen = true; el.className = 'map'; el.innerHTML = `<div class="paper-box"><h3>별 지도</h3>${this.mapSvg(upto)}<div class="paper-foot"><span></span><span><button class="main">접는다</button></span></div></div>`; audio.play('magic', .6); const shut = () => { el.className = 'hidden'; el.onclick = null; this.paperNext = null; this.G.dialogOpen = false; audio.play('confirm'); res(); }; this.paperNext = shut; el.querySelector('button').onclick = shut; }); }
  mapSvg(upto) {
    const st = this.st, n = upto ? CH.slice(0, upto).map(c => c.n) : [...st.filled].sort((a, b) => a - b), deep = upto || st.f.c5_2, bx = 320, by = 330, gy = 214; let h = ''; const last = n[n.length - 1];
    for (let i = 0; i < 70; i++) h += `<circle cx="${(i * 97) % 640}" cy="${(i * 53) % 200}" r="${.5 + (i % 3) * .4}" fill="#e8dcb0" opacity="${.25 + (i % 4) * .12}"/>`; h += `<circle cx="320" cy="26" r="3.4" fill="#fff4d0"/><text x="330" y="22" class="sm">마유나케스</text><line x1="0" y1="${gy}" x2="640" y2="${gy}" stroke="#8a7a5a"/>`;
    CH.forEach((c, i) => { const x = 40 + i * 62, on = n.includes(c.n), t = c.n === last; if (c.n < 10) { const k = (x - bx) / (gy - by), up = 92, x2 = x + k * -up * 1; h += on ? `<line class="ray ${t ? 'new' : ''}" x1="${deep ? bx : x}" y1="${deep ? by : gy}" x2="${x2}" y2="${gy - up}"/>` : ''; } h += `<circle cx="${c.n === 10 ? bx : x}" cy="${c.n === 10 ? by : gy}" r="${c.n === 10 ? (on ? 6 : 0) : 4}" fill="${on ? '#ffd870' : '#5a5140'}"/>${c.n < 10 ? `<text x="${x}" y="${gy + 17 + (i % 2) * 13}" text-anchor="middle" class="sm ${on ? 'on' : ''}">${['에메랄드','나무 마을','서부','절벽','설원','유적','평원','마법 숲','협곡','심연'].find(t => c.land.includes(t.split(' ')[0]) && (t !== '마법 숲' || c.land.includes('마법'))) || c.land.split(' ').pop()}</text>` : ''}`; }); if (st.f.truth) h += `<text x="${bx + 12}" y="${by + 5}" class="on sm">던진 자리</text>`;
    const notes = upto ? ['넷을 연장하면…'] : n.slice(-3).map(i => STAR_LINES[i - 1]); return `<svg viewBox="0 0 640 356" class="starmap">${h}</svg><div class="map-notes">${notes.map(t => `<span>${esc(t)}</span>`).join('') || '<span>아직 선이 하나도 없다.</span>'}</div>`;
  }
  page() {
    const st = this.st, V = this.view || 'ch', N = [['ch', '이야기'], ['epic', '아키나케스 서사시'], ['map', '별 지도'], ['law', '법칙과 이름'], ['docs', '모은 글'], ['marks', '벽화와 흔적'], ['falls', '넘어진 날']]; if (st.p < 3) return '<p class="muted">아직 빈손이다.</p>'; const nav = `<div class="cx-nav">${N.map(([id, t]) => `<button data-act="bk:view:${id}" class="${V === id ? 'on' : ''}"><b>${t}</b></button>`).join('')}</div>`; let b = '';
    if (V === 'ch') {
      const o = this.objective(); b = `${o ? `<p class="bk-now">${esc(o)}</p>` : ''}${CH.map(c => { const s = this.steps(c), full = st.filled.includes(c.n), seen = this.G.save.discovered.includes(c.region), M = MEMO[c.n - 1]; if (!seen) return `<div class="bk-ch shut"><h4>제${c.n}장</h4><p class="gran">${c.n === 10 ? '백지.' : `“${esc(M[1])}”`}</p></div>`; const lore = [s[0] && ['전승', c.lore], s[1] && ['전설', INSCRIPTION[c.lm][1]], s[2] && ['신화', c.myth]]; const hint = [!s[0] && '이 땅의 사람에게 말을 건다', !s[1] && `「${INSCRIPTION[c.lm][0]}」에 새겨진 글을 읽는다`, !s[2] && (c.n === 6 || c.n > 6 ? '이야기를 끝까지 겪는다' : '제단의 보스를 만난다')].filter(Boolean);
        return `<div class="bk-ch ${full ? 'full' : ''}"><h4>제${c.n}장 · ${esc(c.name)} <small>${esc(c.land)}</small></h4><p class="gran">“${esc(M[1])}”</p>${lore.filter(Boolean).map(([a, t]) => `<div class="bk-l"><span>${a}</span><b>${esc(t)}</b></div>`).join('')}${full ? `<div class="bk-l"><span>참된 조각</span><b>${esc(c.t)}</b></div><div class="bk-l"><span>잘못 전해진 조각</span><b><s>${esc(c.w)}</s></b></div><div class="bk-l"><span>붙든 것</span><b>${esc(c.held)}</b></div><div class="bk-l"><span>투척의 원리</span><b>${esc(c.law)}</b></div><p class="mine">${esc(M[2])}</p>` : `<p class="blank">빈칸 · ${hint.map(esc).join(' · ')}</p>`}</div>`; }).join('')}<div class="bk-ch ${this.truth ? 'full' : 'shut'}"><h4>찢긴 장</h4><p class="gran">${this.ended && st.pick.c9 === 'why' ? '제자리에 붙어 있다.' : this.truth ? '서사시 열한째 판. 할머니가 늘 멈추던 자리다.' : '찢어진 자리를 꿰맨 바느질 자국.'}</p></div><div class="bk-ch ${this.ended ? 'full' : 'shut'}"><h4>마지막 장</h4><p class="gran">“끝은 나도 못 보았다.”</p>${this.ended ? `<p class="mine">${esc(LETTER.replaceAll('{이름}', this.G.save.name)).replace(/\n/g, '<br>')}</p><button class="btn" data-act="bk:finale">열 개의 제단을 돌아본다</button>` : ''}</div>`; }
    if (V === 'epic') b = `<p class="small muted">아스마나케에서 가장 오래된 노래. 열두 판의 쇠에 새겨졌다고 전한다.</p><div class="bk-epic">${EPIC.map((e, i) => { if (i === 13 && !this.ended) return ''; if (i === 12 && this.ended) return ''; const on = this.epicOpen(i); return `<button data-act="bk:epic:${i}" ${on ? '' : 'disabled'}><b>${on ? esc(e[0]) : i === 0 ? '서시' : `${e[0].split(':')[0]}`}</b><small>${on ? esc((e[1].flatMap(v => v.split('\n')).find(l => l.trim() && !/^§?잠을/.test(l)) || '').replace('§', '')) : '아직 되찾지 못했다'}</small></button>`; }).join('')}</div><h4 class="mh2">첫 던짐의 노래 <span class="small muted">아이들도 외우는 짧은 노래</span></h4><p class="bk-song">${esc(SONG_FIRST).replace(/\n/g, '<br>')}${this.ended ? '<br><br><em>아키나케스는 하나가 아니다.</em>' : ''}</p>`;
    if (V === 'map') b = `<p class="small muted">한 땅을 다 이해할 때마다 칼이 지나간 방향이 한 줄 그어진다.</p>${this.mapSvg()}<div class="bk-epic">${STAR_LINES.map((t, i) => st.filled.includes(i + 1) ? `<div class="bk-l"><span>${i + 1}. ${esc(CH[i].land)}</span><b>${esc(t)}</b></div>` : '').join('')}</div>`;
    if (V === 'law') b = `<h4 class="mh2">첫 투척이 남긴 세 가지</h4><div class="bk-law"><div class="h"><span></span><span>하늘에서</span><span>사람에게서</span><span>칼에서</span></div>${LAWS.map(l => `<div>${l.map((t, i) => i ? `<span>${esc(t)}</span>` : `<b>${t}</b>`).join('')}</div>`).join('')}</div>${BOUNDS.map(t => `<p class="small">· ${esc(t)}</p>`).join('')}<h4 class="mh2">네 시대</h4>${AGES.map(([a, t]) => `<div class="bk-l"><span>${a}</span><b>${esc(t)}</b></div>`).join('')}<h4 class="mh2">오래된 이름</h4>${NAMES.map(([a, t]) => `<div class="bk-l"><span>${a}</span><b>${esc(t)}</b></div>`).join('')}${this.ended ? '<p class="mine">하늘과 별과 손과 새벽과 밤. 그 모두의 이름에 처음부터 같은 소리가 들어 있었다. 나케. 하나가 아니었다.</p>' : '<p class="small muted">모두 같은 소리를 품고 있다. 옛말 버릇이라고들 한다.</p>'}`;
    if (V === 'docs') { const R = st.read.map(k => [INSCRIPTION[k][0], 'bk:ins:' + k]), D = st.docs.map(k => k === 'night' ? ['할머니의 밤 기록', 'bk:night'] : k.startsWith('hid') ? [HIDDEN[+k.slice(3)][0], 'bk:hid:' + k.slice(3)] : DOCS[k] ? [DOCS[k][0], 'bk:doc:' + k] : null).filter(Boolean); const g = (t, L) => `<h4 class="mh2">${t} <span class="small muted">${L.length}</span></h4><div class="bk-docs">${L.map(([n, a]) => `<button data-act="${a}">${esc(n)}</button>`).join('') || '<span class="muted small">아직 없다.</span>'}</div>`; b = g('비문과 표지', R) + g('편지와 문서, 숨겨진 기록', D) + (this.has('song') ? `<h4 class="mh2">아이들이 부르는 노래</h4><p class="bk-song">${esc(SONG[0] + (this.ended ? '\n\n' + SONG[1] : '')).replace(/\n/g, '<br>')}</p>` : ''); }
    if (V === 'marks') {
      const M = this.marks, seen = this.G.save.discovered, order = ['village', 'forest', 'bridge', 'hollow', 'western', 'plains', 'cliff', 'snow', 'ruins', 'magic', 'dragon', 'abyss', 'arena'], name = r => { const x = REGIONS.find(q => q.id === r); return (x && (x.ko || x.name)) || r; };
      b = `<p class="small muted">길에서 본 벽화와 새긴 돌, 바닥 무늬를 베껴 둔다. ${M.length} / ${Object.keys(RELICS).length}</p>${order.map(r => { const L = relicsOf(r), n = L.filter(q => M.includes(q.id)).length; return !seen.includes(r) && !n ? '' : `<h4 class="mh2">${esc(name(r))} <span class="small muted">${n} / ${L.length}</span></h4><div class="bk-marks">${L.map(q => M.includes(q.id) ? `<button data-act="bk:mark:${q.id}"><img alt="" src="${relicShot(q.id)}"><span>${esc(q.t)}</span></button>` : '<div>아직 보지 못했다</div>').join('')}</div>`; }).join('')}`;
    }
    if (V === 'falls') b = `<p class="small muted">넘어진 날마다 한 줄씩 남는다. 벌이 아니라 여행의 기록이다.</p>${[...(st.fallen || [])].reverse().map(i => `<p class="mine">${esc(FALLS[i])}</p>`).join('') || '<p class="muted">아직 넘어진 적이 없다.</p>'}`;
    return nav + `<div class="bk">${b}</div>`;
  }
  async action(a, b) { const ui = this.G.ui; if (a === 'view') { this.view = b; audio.play('ui'); ui.render(); $('menu-body').scrollTop = 0; return; } ui.closeMenu(); if (a === 'epic') await this.readEpic(+b); if (a === 'ins') await this.inscription(b); if (a === 'mark') await this.relic(b); if (a === 'hid') await this.hidden(+b); if (a === 'doc') await this.doc(b); if (a === 'night') await this.paper('할머니의 밤 기록', NIGHTBOOK); if (a === 'finale') { await this.G.oldFinale(); return; } ui.openMenu('book'); }
  objective() {
    const st = this.st, f = st.f, W = b => this.won(b); if (st.p === 1) return '훈련장에서 카즈에게 말을 걸고 칼을 던진다'; if (st.p === 2) return '국이 식기 전에, 언덕 위 집으로 돌아간다'; if (this.dark || this.ended) return ''; if (W('eternalsovereign')) return '전설의 투기장, 잠든 제단에서 마지막 칼을 던진다'; if (f.dark === 2) return '전설의 투기장. 한가운데의 사람이 기다린다'; if (W('abyssalking') && !f.truth) return '어둠의 심연, 방랑자에게 돌아간다';
    if (this.miruHere) return `용의 협곡, 미루의 사흘 (${st.days.length}/3)`; if (W('eternalsentinel') && !f.c6_4 && !W('crystalqueen')) return f.c6_lamp ? '석양의 평원, 해시계 앞의 하슬에게 간다' : '석양의 평원으로 돌아간다. 불이 켜지지 않던 집으로'; return ''; }
}
export function faceCanvas(G, id) { const sh = id === 'hero' ? G.playerSheet : NPCS[id] && makeCharSheet(NPCS[id].look); if (!sh) return null; const c = document.createElement('canvas'); c.width = 72; c.height = 72; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sh, 4, NPCS[id] && NPCS[id].look.small ? 8 : 4, 16, 16, 0, 0, 72, 72); return c; }
