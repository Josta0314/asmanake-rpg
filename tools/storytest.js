// Developer helper (never loaded by the game): plays story scenes by itself and records every line, to check them quickly.
// In the console of http://127.0.0.1:8766 :  await import('/tools/storytest.js')   then use T.*
const $ = i => document.getElementById(i); const G = window.__G; const T = window.T = { log: [], err: Object.assign([], { push(m) { if (this.length < 4) this[this.length] = String(m).slice(0, 500); } }), pick: (t, c) => 0, on: true, last: '' };
addEventListener('error', e => T.err.push(e.message)); addEventListener('unhandledrejection', e => T.err.push('rejection ' + ((e.reason && e.reason.stack) || e.reason)));
const ce = console.error; console.error = (...a) => { T.err.push(a.map(x => (x && x.stack) || x).join(' ')); ce(...a); };
T.iv = setInterval(() => {
  if (!T.on) return; const cap = $('cap').textContent; if (cap !== T.last) { T.last = cap; if (cap) T.log.push('[cap] ' + cap); }
  if (G.story.paperNext) { const n = [...$('paper').querySelectorAll('.new')].pop(); T.log.push(`[paper] ${($('paper').querySelector('h3') || {}).textContent} :: ${n ? n.textContent.slice(0, 70) : ''}`); G.story.paperNext(); return; }
  if (!$('result').classList.contains('hidden')) { T.log.push('[result] ' + $('result-box').textContent.slice(0, 160)); const b = $('result-box').querySelector('[data-res]'); if (b) b.click(); return; }
  if (G.dialogOpen) {
    const who = $('dlg-name').textContent, t = $('dlg-text').textContent; if (G.ui.dlgNext) { T.log.push(`${who}: ${t}`); G.ui.dlgNext(); return; }
    const b = [...$('dlg-choices').children]; if (b.length) { const c = b.map(x => x.textContent), k = Math.max(0, Math.min(b.length - 1, T.pick(t, c))); T.log.push(`${who}: ${t} {${c.join(' | ')}} -> ${c[k]}`); b[k].click(); } return;
  }
  if (G.mode === 'range' && G.scene && G.scene.isStory && !G.busy && G.scene.canThrow()) G.scene.throwKnife();
}, 60);
T.take = () => { const l = T.log.join('\n'); T.log = []; return l; };
T.idle = async (ms = 60000) => { const t = Date.now(); let q = 0; while (Date.now() - t < ms) { await new Promise(r => setTimeout(r, 100)); const b = G.inScene || G.dialogOpen || G.busy || G.mode !== 'explore'; q = b ? 0 : q + 1; if (q > 8) return true; } return false; };
T.go = async (r, from = 'west') => { await G.enterRegion(r, from); await T.idle(); };
T.talk = async id => { await G.talk(id); await T.idle(); G.ui.closeMenu && G.menuOpen && G.ui.closeMenu(); };
T.use = async id => { const o = (G.explore.storyPts || []).find(x => x.id === id); if (!o) return 'no point ' + id; await G.story.usePoint(o); await T.idle(); return 'ok'; };
T.win = async id => { if (!G.save.bosses.includes(id)) G.save.bosses.push(id); await G.story.lock(() => G.story.onBossWin(id)); if (G.story.goHome) await G.story.settle(); G.explore.refreshAltar(); G.story.sync(); await T.idle(); };
T.state = () => JSON.stringify({ mode: G.mode, inScene: G.inScene, busy: G.busy, dlg: G.dialogOpen, p: G.save.story && G.save.story.p, pts: (G.explore && G.explore.storyPts || []).map(o => `${o.id}@${o.x},${o.z}`), npcs: G.explore && G.explore.npcs.filter(n => n.extra).map(n => `${n.id}@${n.x},${n.z}`), err: T.err });
// real clicks and keys are ignored in this tab while the helper runs, so a person looking on cannot change the result
for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup']) addEventListener(t, e => { if (e.isTrusted && T.on) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
{ const b = document.createElement('div'); b.textContent = '자동 확인 중 · 이 탭은 입력을 받지 않습니다'; b.style.cssText = 'position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:999;background:#000a;color:#9ad0ff;font-size:11px;padding:3px 10px;pointer-events:none'; document.body.appendChild(b); }
