// Save system (PART 36/37): exactly five independent slots A–E.
// Each slot has its own localStorage keys (main + last-good backup), a sealed envelope (version, slot id, time, FNV checksum),
// validation/repair, migration, read-back verification and a per-slot multi-tab guard. A cloud copy (cloud.js) mirrors the
// envelopes into the artifact's per-person store when the platform offers one.
// The game runs in the browser: the checksum detects corruption and casual edits, it is not server-side anti-cheat.
import { DEFAULT_KEYS, cleanKeys } from './keys.js';
import { KNIVES, OUTFITS, HATS, CAPES, ACCESSORIES, MATERIALS, QUESTS, REGIONS } from './data.js';
import { cleanCodex, AWAKENED_IDS } from './bestiary.js';

export const SLOT_IDS = ['A', 'B', 'C', 'D', 'E'];
const KEY = id => 'fl_slot_' + id, BAK = id => 'fl_slot_' + id + '_bak', CORRUPT = id => 'fl_slot_' + id + '_corrupt';
const LEGACY_KEY = 'ktl_hd2d_save_v1', LEGACY_BAK = 'ktl_hd2d_save_backup', MIGRATED = 'fl_legacy_migrated', SETTINGS = 'fl_settings';
export const SAVE_VERSION = 3;
export const SESSION = Math.random().toString(36).slice(2, 10);
export const DEFAULT_SETTINGS = { quality: 'high', music: 0.45, sfx: 0.7, preview: true, dof: true, touch: 'auto', shake: true, auto: true };

export function defaultSave() {
  return {
    v: SAVE_VERSION, created: Date.now(), name: '여행자', slotId: null,
    level: 1, xp: 0, coins: 60, hp: 100, playTime: 0,
    knives: ['dagger'],
    equipped: { knife: 'dagger', outfit: 'traveler', hat: 'none', cape: 'none', title: 'novice', acc: 'none', skin: 'none' },
    owned: { outfits: ['traveler'], hats: ['none'], capes: ['none'], titles: ['novice'], accs: ['none'] },
    materials: {}, region: 'village', pos: null,
    discovered: ['village'], landmarks: [], chests: [], flags: {},
    quests: {}, kills: {}, regionKills: {}, bosses: [], bossTimes: {}, bossLoss: {},
    stats: { throws: 0, hits: 0, perfects: 0, bestDist: 0, bestScore: 0, grades: { PERFECT: 0, GREAT: 0, GOOD: 0, EDGE: 0 }, bestCombo: 0, bestPerfectCombo: 0, modeCombo: {} },
    records: {}, challenge: 0, stageRec: {}, achievements: [], codexSeen: [],
    codex: {}, claims: [], skins: ['none'], spawnN: {}, cleanStreak: 0, bossSeen: [], finale: null,
    enh: {}, knifeUse: {}, forge: { ok: 0, fail: 0, destroyed: 0, best: 0, log: [], tries: {} }, txDone: [],
    log: [], ending: null,
    settings: { ...DEFAULT_SETTINGS, keys: { ...DEFAULT_KEYS } },
  };
}
function merge(base, data) {
  for (const k in data) {
    if (data[k] && typeof data[k] === 'object' && !Array.isArray(data[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], data[k]);
    else base[k] = data[k];
  }
  return base;
}
// FNV-1a 32-bit over the JSON text (integrity check, not encryption)
function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
// The slot id is part of the checksum, so an envelope copied into another slot's key is detected.
export const seal = (data, slot, t = Date.now()) => { const json = JSON.stringify(data); return JSON.stringify({ v: SAVE_VERSION, slot, t, sid: SESSION, sum: hash('fl|' + slot + '|' + json), data }); };
export function openEnv(raw, slot) {
  if (!raw) return null; let env; try { env = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return { bad: 'parse' }; }
  if (env && env.data && env.sum && env.slot) { const ok = hash('fl|' + env.slot + '|' + JSON.stringify(env.data)) === env.sum && (!slot || env.slot === slot); return ok ? { data: env.data, t: env.t, sid: env.sid, slot: env.slot } : { bad: env.slot !== slot ? 'slot' : 'checksum', data: env.data, t: env.t }; }
  if (env && env.data && env.sum) { const ok = hash('ktl|' + JSON.stringify(env.data)) === env.sum; return ok ? { data: env.data, t: env.t, legacy: true } : { bad: 'checksum', data: env.data }; } // v2 single-save envelope
  if (env && typeof env === 'object' && 'level' in env) return { data: env, legacy: true }; // v1 bare object
  return { bad: 'format' };
}
function migrate(d) {
  d.v = d.v || 1;
  if (d.v < 2) { d.equipped = { acc: 'none', ...d.equipped }; d.owned = { accs: ['none'], ...d.owned }; d.v = 2; }
  if (d.v < 3) { d.ending = d.ending || null; d.v = 3; }
  return d;
}
const int = (v, lo, hi, def = lo) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; };
const ids = list => new Set(list.map(i => i.id));
// Type and range validation. Returns the repaired save plus a list of what had to be fixed.
export function validate(s) {
  const fix = []; const note = (m) => fix.push(m);
  const d = merge(defaultSave(), s); if (!s.created) d.created = 1; // must stay stable: the forge sequence depends on it
  d.name = String(d.name || '여행자').replace(/[<>]/g, '').slice(0, 12) || '여행자';
  const lv = int(d.level, 1, 99, 1); if (lv !== d.level) note('level'); d.level = lv;
  d.xp = int(d.xp, 0, 1e7); const c = int(d.coins, 0, 9999999, 0); if (c !== d.coins) note('coins'); d.coins = c;
  d.hp = int(d.hp, 1, 2000, 100); d.playTime = Math.max(0, Number(d.playTime) || 0);
  const K = ids(KNIVES); const kn = [...new Set((d.knives || []).filter(k => K.has(k)))]; if (!kn.includes('dagger')) kn.unshift('dagger'); if (kn.length !== (d.knives || []).length) note('knives'); d.knives = kn;
  for (const [slot, list, key] of [['outfit', OUTFITS, 'outfits'], ['hat', HATS, 'hats'], ['cape', CAPES, 'capes'], ['acc', ACCESSORIES, 'accs']]) {
    const I = ids(list); d.owned[key] = [...new Set((d.owned[key] || []).filter(i => I.has(i)))]; const first = list[0].id; if (!d.owned[key].includes(first)) d.owned[key].unshift(first);
    if (!d.owned[key].includes(d.equipped[slot])) { d.equipped[slot] = first; note('equip:' + slot); }
  }
  if (!d.knives.includes(d.equipped.knife)) { d.equipped.knife = 'dagger'; note('equip:knife'); }
  for (const k in d.enh) { if (!K.has(k)) delete d.enh[k]; else d.enh[k] = int(d.enh[k], 0, 10); }
  for (const m in d.materials) { if (!MATERIALS[m]) delete d.materials[m]; else d.materials[m] = int(d.materials[m], 0, 99999); }
  const R = ids(REGIONS); if (!R.has(d.region)) { d.region = 'village'; d.pos = null; note('region'); }
  d.discovered = d.discovered.filter(r => R.has(r)); if (!d.discovered.includes('village')) d.discovered.unshift('village');
  const Q = ids(QUESTS); for (const q in d.quests) if (!Q.has(q) || !['active', 'ready', 'done'].includes(d.quests[q]?.state)) delete d.quests[q];
  d.challenge = int(d.challenge, 0, 30);
  if (d.pos && !(Array.isArray(d.pos) && d.pos.every(Number.isFinite))) d.pos = null;
  if (!Array.isArray(d.log)) d.log = []; if (d.log.length > 120) d.log = d.log.slice(-120);
  if (!Array.isArray(d.forge.log)) d.forge.log = []; if (d.forge.log.length > 60) d.forge.log = d.forge.log.slice(-60);
  if (!d.forge.tries || typeof d.forge.tries !== 'object') d.forge.tries = {}; for (const k in d.forge.tries) d.forge.tries[k] = int(d.forge.tries[k], 0, 1e9);
  if (!Array.isArray(d.txDone)) d.txDone = []; if (d.txDone.length > 200) d.txDone = d.txDone.slice(-200);
  cleanCodex(d);
  d.settings = { ...DEFAULT_SETTINGS, ...d.settings }; d.settings.keys = cleanKeys(d.settings.keys);
  return { save: d, fixed: fix };
}

// ---------- runtime status (shown by the SAVING / SAVED / SAVE FAILED chip) ----------
export const status = { slot: null, loadedFrom: 'new', issues: [], lastWrite: 0, lastError: null, conflict: false, readOnly: false, listeners: [] };
const emit = (state, info) => status.listeners.forEach(f => { try { f(state, info); } catch { } });
export function onSaveState(f) { status.listeners.push(f); }

const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => localStorage.setItem(k, v), del: k => { try { localStorage.removeItem(k); } catch { } } };
export function storageWorks() { try { const k = 'fl_probe_' + SESSION; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; } catch { return false; } }

// One-time: the old single save (before PART 36) becomes SLOT A so nobody loses progress.
export function migrateLegacy() {
  if (ls.get(MIGRATED)) return null;
  const raw = ls.get(LEGACY_KEY) || ls.get(LEGACY_BAK); let moved = null;
  if (raw && !ls.get(KEY('A'))) { const o = openEnv(raw); if (o && o.data) { const v = validate(migrate(o.data)).save; v.slotId = 'A'; try { ls.set(KEY('A'), seal(v, 'A', o.t || Date.now())); moved = 'A'; } catch { } } }
  try { ls.set(MIGRATED, String(Date.now())); } catch { }
  return moved;
}

// ---------- device settings (usable on the title screen before any slot is chosen) ----------
export function loadSettings() { let st = {}; try { st = JSON.parse(ls.get(SETTINGS) || '{}') || {}; } catch { } return { ...DEFAULT_SETTINGS, ...st, keys: cleanKeys(st.keys) }; }
export function saveSettings(st) { try { ls.set(SETTINGS, JSON.stringify(st)); return true; } catch { return false; } }

// ---------- slots ----------
export function readSlotRaw(id) { return { main: ls.get(KEY(id)), backup: ls.get(BAK(id)) }; }
export function slotSummary(id) {
  const { main, backup } = readSlotRaw(id); const o = openEnv(main, id); const b = openEnv(backup, id);
  const use = o && !o.bad ? o : b && !b.bad ? b : (o && o.data ? o : null);
  if (!use) return { id, empty: true, corrupt: !!main };
  const d = use.data;
  return { id, empty: false, name: d.name || '여행자', level: d.level || 1, region: d.region || 'village', stage: d.challenge || 0, bosses: (d.bosses || []).filter(b => AWAKENED_IDS.includes(b)).length, coins: d.coins || 0, playTime: d.playTime || 0, t: use.t || 0, equipped: d.equipped || {}, ending: d.ending || null, fromBackup: use === b, damaged: !!(o && o.bad), hasBackup: !!(b && !b.bad), backupT: b && !b.bad ? b.t : 0, backupLevel: b && !b.bad ? b.data.level : 0 };
}
export function listSlots() { return SLOT_IDS.map(slotSummary); }
// source: 'main' (default, falls back to backup) or 'backup' (explicit LOAD of the older copy)
export function loadSlot(id, source = 'main') {
  if (!SLOT_IDS.includes(id)) return null;
  const { main, backup } = readSlotRaw(id); const o = openEnv(main, id), b = openEnv(backup, id);
  const use = (e, from) => { const v = validate(migrate(e.data)); v.save.slotId = id; status.loadedFrom = from; status.issues = v.fixed; return v.save; };
  if (source === 'backup') return b && !b.bad ? use(b, 'backup') : null;
  if (o && !o.bad) return use(o, 'main');
  if (o && o.bad) { try { ls.set(CORRUPT(id), JSON.stringify({ t: Date.now(), why: o.bad })); } catch { } }
  if (b && !b.bad) { const s = use(b, 'backup'); status.issues.unshift('main:' + (o ? o.bad : 'missing')); return s; }
  if (o && o.data) { const s = use(o, 'repaired'); status.issues.unshift('checksum'); return s; }
  return null;
}
export function selectSlot(id) { status.slot = id; status.conflict = false; status.readOnly = false; status.lastWrite = 0; status.lastError = null; }

// Writes the current slot only: previous good main → backup (at most every 20 s), new sealed main, then reads it back.
// SAVED is reported only when the read-back matches byte for byte.
let writing = false;
export function writeSave(s, reason = '') {
  const id = status.slot; if (!id || !s) return false;
  if (status.readOnly) { emit('failed', { reason, why: 'readonly' }); return false; }
  if (writing) return false; writing = true; emit('saving', { reason });
  s.slotId = id; let ok = false, env = null;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    try {
      const prev = ls.get(KEY(id)); const po = openEnv(prev, id);
      if (po && !po.bad && Date.now() - (status.lastBackup || 0) > 20000) { ls.set(BAK(id), prev); status.lastBackup = Date.now(); }
      env = seal(s, id); ls.set(KEY(id), env);
      ok = ls.get(KEY(id)) === env; if (!ok) status.lastError = 'verify';
    } catch (e) { status.lastError = e.name || 'error'; if (s.log && s.log.length > 20) s.log = s.log.slice(-20); if (s.forge && s.forge.log.length > 10) s.forge.log = s.forge.log.slice(-10); }
  }
  writing = false;
  if (ok) { status.lastWrite = Date.now(); status.lastError = null; emit('saved', { reason, slot: id, env }); }
  else emit('failed', { reason, why: status.lastError });
  return ok;
}
// Writes a brand-new game into a slot (after the NEW GAME confirmation). Touches no other slot.
export function createSlot(id, save) {
  if (!SLOT_IDS.includes(id)) return false; save.slotId = id;
  try { ls.del(BAK(id)); const env = seal(save, id); ls.set(KEY(id), env); const ok = ls.get(KEY(id)) === env; if (ok) emit('saved', { reason: 'new', slot: id, env }); return ok; } catch (e) { status.lastError = e.name; emit('failed', { reason: 'new', why: e.name }); return false; }
}
export function deleteSlot(id) { if (!SLOT_IDS.includes(id)) return false; ls.del(KEY(id)); ls.del(BAK(id)); ls.del(CORRUPT(id)); emit('deleted', { slot: id }); return !ls.get(KEY(id)); }
// Store an envelope that came from elsewhere (cloud copy / import) into a slot, keeping the current local copy as backup.
export function putEnvelope(id, envStr, keepBackup = true) {
  const o = openEnv(envStr, id); if (!o || o.bad) return false;
  try { const cur = ls.get(KEY(id)); if (keepBackup && cur && openEnv(cur, id) && !openEnv(cur, id).bad) ls.set(BAK(id), cur); ls.set(KEY(id), envStr); return ls.get(KEY(id)) === envStr; } catch { return false; }
}
export function restoreBackup() { const id = status.slot; if (!id) return false; try { const raw = ls.get(BAK(id)); const b = openEnv(raw, id); if (b && !b.bad) { ls.set(KEY(id), raw); return true; } } catch { } return false; }
export function backupInfo(id = status.slot) { if (!id) return null; const b = openEnv(ls.get(BAK(id)), id); return b && !b.bad ? { t: b.t, level: b.data.level } : null; }

// ---------- EXPORT / IMPORT (JSON backup file) ----------
export function exportSlot(id) {
  const raw = ls.get(KEY(id)); const o = openEnv(raw, id); if (!o || o.bad) return null;
  return JSON.stringify({ format: 'fallen-lineage-save', version: SAVE_VERSION, slot: id, exported: new Date().toISOString(), envelope: JSON.parse(raw) }, null, 1);
}
// Validates a backup file and returns {save, t} ready to be written into `target`, or {error}.
export function parseImport(text, target) {
  let f; try { f = JSON.parse(text); } catch { return { error: 'JSON 형식이 아닙니다.' }; }
  if (!f || f.format !== 'fallen-lineage-save' || !f.envelope) return { error: '이 게임의 저장 파일이 아닙니다.' };
  if (f.version > SAVE_VERSION) return { error: '더 새로운 버전에서 만든 저장 파일입니다.' };
  const o = openEnv(f.envelope, f.slot); if (!o || o.bad) return { error: '파일이 손상되었거나 수정되었습니다. (무결성 검사 실패)' };
  const v = validate(migrate(o.data)); v.save.slotId = target;
  return { save: v.save, t: o.t, from: f.slot, fixed: v.fixed };
}
export function importInto(id, save) { const env = seal(save, id); const ok = putEnvelope(id, env, true); if (ok) emit('saved', { reason: 'import', slot: id, env }); return ok; }

// Another tab writing the same slot → this tab stops writing so the two never overwrite each other.
export function watchOtherTabs(onConflict) {
  addEventListener('storage', e => { if (!status.slot || e.key !== KEY(status.slot) || !e.newValue) return; const o = openEnv(e.newValue, status.slot); if (o && o.sid && o.sid !== SESSION) { status.conflict = true; status.readOnly = true; onConflict(); } });
}
