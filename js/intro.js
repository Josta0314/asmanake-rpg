// Opening film and title reveal. It moves the camera of the title world (menu.js) and the few words and bars on top of it; it never touches a save.
// First visit: press a key → film (about 25 s, can be skipped at any moment) → a knife thrown at the star brings the logo. Later visits start at the last shot.
import * as THREE from 'three';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), SEEN = 'fl_intro_seen';
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// camera stops: time, where it stands, where it looks, lens
const SHOTS = [
  { t: 0, p: V(0, 6, -20), l: V(0, 96, -232), f: 46 }, { t: 7.4, p: V(0, 5, -21), l: V(0, 78, -226), f: 40 },
  { t: 12.6, p: V(-5, 2.2, -27), l: V(-2, 10, -150), f: 50 }, { t: 18.2, p: V(5, 3.4, -24), l: V(6, 17, -150), f: 46 },
];
const FILM = 24.2, HOME = 5.4, THROW = 1.15; // length, length of the return shot, flight of the knife
const LINES = [[.9, 6.7, '하늘은 태초에 던져진 칼 한 자루를 축으로 돈다.', 1], [8, 12.4, '사람들은 밤마다 그 하늘로 칼을 던졌고,'], [13.2, 17.8, '그 풍습이 잊히자 하늘이 느려지기 시작했다.'], [19.1, 23.2, '국이 식기 전에 돌아오겠다며, 한 사람이 길을 나섰다.']];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Intro {
  constructor(G) {
    this.G = G; this.on = false; this.gate = false; this.t = 0;
    this.key = e => { if (!this.on && !this.gate) return this.nav(e); if (e.repeat || ['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'F5', 'F11', 'F12'].includes(e.key) || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopImmediatePropagation(); this.press(); };
    addEventListener('keydown', this.key, true); $('intro').addEventListener('click', () => this.press()); $('title').addEventListener('pointerdown', e => { if (e.target.closest('button') || this.on || this.gate || G.mode !== 'title' || G.menuOpen || G.slotsOpen) return; audio.init(); if (!audio.score) audio.setMusic('title'); if (G.menu.throwAt(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, n => audio.skyNote(n - 1))) audio.play('throw', .8); });
    $('btn-opening').onclick = () => { audio.init(); audio.play('confirm'); this.play(true); };
  }
  // the first thing on screen: the turning sky and one line of text (browsers allow sound only after a press)
  open() { this.gate = true; this.full = !this.seen(); const m = this.G.menu; m.auto = false; if (this.full) { m.film = () => this.shot(0); m.longTo = .16; m.rateTo = .03; } $('title').classList.add('hidden'); $('intro').className = 'screen gate'; document.body.classList.add('film'); }
  seen() { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } }
  press() { if (this.gate) { this.gate = false; audio.init(); audio.play('confirm'); this.play(this.full, true); } else if (this.on && this.t > .35) this.skip(); }
  play(full, fromGate = false) {
    const m = this.G.menu; audio.stopMusic(); audio.setMusic('opening'); this.on = true; this.full = full; this.t = full ? 0 : FILM - HOME + (still() ? HOME : 0); this.line = -1; this.thrown = this.done = false; this.rose = 0; m.auto = false;
    $('title').classList.add('hidden'); $('title').classList.remove('reveal', 'ready'); $('intro').className = 'screen playing' + (full ? '' : ' short'); document.body.classList.add('film'); $('intro-line').className = ''; $('intro-line').textContent = '';
    m.knife(full ? .3 : .12, 1); if (full) { m.rateTo = .1; m.longTo = 1; if (!fromGate) this.cut(); } else { m.rateTo = .02; m.longTo = 0; } m.film = h => this.film(h);
    if (still()) this.skip();
  }
  cut() { const c = $('intro-cut'); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
  skip() { if (!this.on) return; if (!this.thrown) { this.thrown = true; this.t = FILM; this.cut(); this.reveal(); } else if (!this.done) this.reveal(); else this.finish(); }
  finish() { this.on = false; document.body.classList.remove('film'); $('intro').className = 'screen hidden'; $('title').classList.add('ready'); }
  // between the last far shot and the place the title screen is seen from, the camera backs over the traveller's shoulder
  shot(t) { const S = SHOTS; let i = 0; while (i < S.length - 2 && t > S[i + 1].t) i++; const a = S[i], b = S[i + 1], k = ease((t - a.t) / (b.t - a.t)); return { p: a.p.clone().lerp(b.p, k), l: a.l.clone().lerp(b.l, k), fov: a.f + (b.f - a.f) * k, side: 0 }; }
  film(home) {
    const t = this.t, a0 = FILM - HOME; if (t >= FILM) return home; if (t < a0) return this.shot(Math.min(t, SHOTS[3].t)); const k = ease((t - a0) / HOME), s = this.full ? this.shot(SHOTS[3].t) : { p: V(2.2, 5.4, -5), l: V(1, 26, -110), fov: 46 }; const arc = Math.sin(Math.PI * k);
    const p = s.p.clone().lerp(home.p, k); p.y += arc * (this.full ? 1.2 : .4); p.x -= arc * (this.full ? 5.4 : 4.2); /* round the left shoulder: the old tree stands on the right */ return { p, l: s.l.clone().lerp(home.l, ease((t - a0) / HOME * 1.05)), fov: s.fov + (home.fov - s.fov) * k, side: home.side * k, up: (home.up || 0) * k };
  }
  reveal() { if (this.done) return; this.done = true; this.t = Math.max(this.t, FILM); try { localStorage.setItem(SEEN, '1'); } catch { } const m = this.G.menu, E = this.G.engine; m.film = null; m.auto = true; m.rateTo = .012; m.longTo = 0; m.wake(); audio.setMusic('reveal'); if (!still()) { E.flash(.34, '#fff0cc'); E.shake = .12; } audio.play('metal');
    $('intro-line').className = ''; const T = $('title'); T.classList.remove('hidden', 'ready'); void T.offsetWidth; T.classList.add('reveal'); document.body.classList.remove('film'); $('intro').className = 'screen hidden'; this.on = false; setTimeout(() => { T.classList.add('ready'); if (!matchMedia('(pointer:coarse)').matches && !T.classList.contains('hidden')) $('btn-play').focus({ preventScroll: true }); }, still() ? 0 : 1500); }
  // ready-made title (coming back from the game): no film
  rest() { this.on = this.gate = false; const m = this.G.menu; m.film = null; m.auto = true; m.knife(.95); m.rateTo = .012; m.longTo = 0; $('intro').className = 'screen hidden'; document.body.classList.remove('film'); $('title').classList.remove('reveal'); $('title').classList.add('ready'); }
  nav(e) { const T = $('title'); if (T.classList.contains('hidden') || this.G.mode !== 'title' || this.G.menuOpen || this.G.slotsOpen) return; const d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code], B = [...T.querySelectorAll('.fl-btn')], i = B.indexOf(document.activeElement);
    if (d) { e.preventDefault(); B[i < 0 ? 0 : (i + d + B.length) % B.length].focus(); audio.play('ui'); } else if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); (i < 0 ? B[0] : B[i]).click(); } }
  update(dt) {
    if (!this.on) return; const m = this.G.menu, t = this.t += Math.min(dt, .1); const L = this.full ? LINES : []; let n = -1; L.forEach((q, i) => { if (t >= q[0] && t < q[1]) n = i; });
    if (n !== this.line) { this.line = n; const el = $('intro-line'); if (n < 0) el.className = ''; else { el.textContent = L[n][2]; el.className = ''; void el.offsetWidth; el.className = 'on' + (L[n][3] ? ' first' : ''); } }
    if (this.full) { // knives go up from the lands, then fewer and fewer, and the sky loses its speed
      const plan = [[8.2, 'village', -.2], [8.9, 'ruins', .1], [9.3, 'forest', .2], [10, 'plains', 0], [10.5, 'magic', .1], [11.1, 'village', .2], [12.2, 'ruins', -.2], [14.4, 'village', 0]]; while (this.rose < plan.length && t > plan[this.rose][0]) { const [, id, u] = plan[this.rose++]; m.rise(m.at[id](u, .1, 1.5), { d: 3.4, big: 1.8 }); audio.play('throw', .7); }
      if (t > 7.4) m.knife(t > 13.2 ? 0 : .5); if (t > 13.2) { m.rateTo = .006; m.longTo = .05; } }
    if (audio.score && audio.themeKey === 'opening') audio.score.film(t);
    if (!this.thrown && t >= FILM - THROW - .1) { this.thrown = true; audio.play('throw'); audio.play('swoosh'); m.heroThrow(() => { if (this.on) this.reveal(); }); }
    if (t > FILM + 1.5) this.reveal(); // never leaves the player without a menu
  }
}
