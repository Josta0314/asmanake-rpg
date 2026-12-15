// Boss cinematics: entrance and defeat. Both can be skipped (button, click, key). The entrance is short once a boss has been met before.
import { AWAKE, STAGES10 } from './bestiary.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export class Cine {
  constructor(B, kind, short) {
    this.B = B; this.kind = kind; this.t = 0; this.short = short; this.done = false; this.b = AWAKE[B.def.id]; this.step = 0;
    this.T = kind === 'intro' ? (short ? 1.9 : 6.4) : short ? 3 : 5.4;
    const el = this.el = $('cine'); el.className = kind; el.style.setProperty('--ac', this.b.accent); $('cine-card').innerHTML = ''; $('app').classList.add('cine-on');
    const skip = e => { if (this.B.G.dialogOpen) return; /* paused: the dialog has the input */ if (this.t > .35) { if (e && e.preventDefault) e.preventDefault(); if (e && e.stopPropagation) e.stopPropagation(); this.skip(); } };
    this._sk = skip; this._kd = e => { if (['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) skip(e); }; $('cine-skip').onclick = skip; el.onclick = skip; addEventListener('keydown', this._kd, true);
  }
  skip() { if (this.done) return; if (this.kind === 'intro') this.t = Math.max(this.t, this.T); else this.t = Math.max(this.t, this.T - .05); }
  // the place itself goes dark around the boss, then the light returns with the name
  dim(k) { const u = this.B.G.engine.grade.uniforms.tint.value; if (!this.tint0) this.tint0 = u.clone(); u.copy(this.tint0).multiplyScalar(1 - .62 * k); }
  card(html) { const c = $('cine-card'); c.innerHTML = html; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); }
  at(s, n, f) { if (this.step === n && this.t >= s) { this.step++; f(); } }
  update(dt) {
    if (this.done) return; this.t += dt; this.dim(this.dark || 0); const B = this.B, m = B.mon, b = this.b, S = STAGES10[b.stage - 1];
    if (this.kind === 'intro') {
      if (this.short) { this.at(0, 0, () => { this.card(`<small>${esc(b.title)}</small><b>${esc(b.name)}</b><i>${esc(b.ko)}</i>`); audio.voice(b.voice, 'spawn', .8); B.G.engine.shake = .4; }); this.dark = 0; }
      else {
        // 1 the place changes → 2 a sign → 3 the silhouette, feet to head → 4 the name → 5 the fight
        this.dark = this.t < 3.5 ? 1 : Math.max(0, 1 - (this.t - 3.5) / .7);
        this.at(0, 0, () => { this.card(`<small>STAGE ${b.stage} · ${esc(S.name)}</small><em>${esc(b.event[0])}</em>`); audio.play('swoosh', .5); });
        this.at(1.5, 1, () => { this.card(`<em>${esc(b.event[1])}</em>`); B.G.engine.shake = .5; audio.play('slam', .6); for (let i = 0; i < 30; i++) B.fx.emit(m.x + (Math.random() - .5) * 6, Math.random() * 1, (Math.random() - .5) * 2, 0, 1.5 + Math.random() * 3, 0, 1.6, .3, b.accent); });
        this.at(3.5, 2, () => { audio.voice(b.voice, 'spawn', .6); audio.play('roar', .6); B.G.engine.flash(.5, b.accent); B.G.engine.shake = .8; B.startMusic(); });
        this.at(4, 3, () => this.card(`<small>${esc(b.title)}</small><b>${esc(b.name)}</b><i>${esc(b.ko)}</i>`));
        if (this.t < 3.5 && Math.random() < .5) B.fx.emit(m.x + (Math.random() - .5) * 5, Math.random() * 5, .3, 0, .6, 0, 1, .16, b.accent);
      }
      // camera: low and close on the boss, climbing, then back out to the whole lane
      const u = this.short ? 1 : Math.min(1, this.t / 2.6), back = this.short ? this.t / this.T : Math.max(0, (this.t - 4.9) / 1.5); this.cam = { full: this.short ? 1 : Math.max(0, Math.min(1, (this.t - 1.9) / .8)), u, back: Math.min(1, back) };
      if (this.t >= this.T) this.end();
    } else {
      this.at(.5, 0, () => this.card(`<em>${esc(b.last)}</em>`)); this.at(this.short ? 1.3 : 2.9, 1, () => { this.card(`<small>${esc(S.ko)}</small><b>${esc(b.name)}</b><i>쓰러지다</i>`); audio.play('victory'); });
      if (Math.random() < .5) B.fx.emit(m.x + (Math.random() - .5) * 5, m.y + Math.random() * 4, .4, (Math.random() - .5), 1.5 + Math.random() * 2, 0, 1.6, .24, b.accent);
      if (this.t >= this.T) this.end();
    }
  }
  end() { if (this.done) return; this.done = true; this.dark = 0; if (this.tint0) this.dim(0); $('cine-card').classList.remove('in'); this.el.className = 'hidden'; this.el.onclick = null; $('app').classList.remove('cine-on'); removeEventListener('keydown', this._kd, true); if (this.onEnd) this.onEnd(); }
  dispose() { this.onEnd = null; this.end(); }
}
