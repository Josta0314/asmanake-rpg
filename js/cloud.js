// Cloud copy of the five slots (PART 37). Uses the artifact's per-person private store (`db`, data/users/<id>/…) when the
// Claude artifact runtime provides it. That store lives on Anthropic's side, so it survives closing the app and clearing the
// browser's local storage. Off the platform (local dev, signed out, not granted) it is simply unavailable and the game
// runs on localStorage alone — the UI says which.
import { SLOT_IDS, openEnv, putEnvelope, readSlotRaw } from './save.js';

export const cloud = { state: 'off', detail: '확인 전', uid: null, db: null, last: 0, lastError: null, slots: {}, listeners: [] };
const emit = () => cloud.listeners.forEach(f => { try { f(cloud); } catch { } });
const set = (state, detail) => { cloud.state = state; cloud.detail = detail; emit(); };
const docOf = id => cloud.db.collection('data/users/' + cloud.uid).doc('slot_' + id);
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

export async function initCloud() {
  if (!window.claude || typeof window.claude.use !== 'function') { set('unavailable', '이 실행 환경에는 클라우드 저장소가 없습니다 (브라우저 저장소만 사용).'); return false; }
  set('connecting', '클라우드 저장소에 연결 중…');
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const uid = user && await user.id();
    if (!db || !uid) { set('unavailable', '로그인하지 않았거나 이 화면에서 클라우드 저장소를 쓸 수 없습니다 (브라우저 저장소만 사용).'); return false; }
    cloud.db = db; cloud.uid = uid; await pull(); return true;
  } catch (e) { cloud.lastError = e && (e.code || e.message); set('error', '클라우드 연결 실패 (' + cloud.lastError + ') — 브라우저 저장소만 사용'); return false; }
}
// Reconcile: for each slot the newer envelope wins (by its sealed time). The losing local copy is kept as that slot's backup.
export async function pull() {
  if (!cloud.db) return; set('syncing', '클라우드와 비교 중…'); const changed = [];
  try {
    for (const id of SLOT_IDS) {
      const snap = await timeout(docOf(id).get(), 10000); const body = snap.exists ? snap.data() : null;
      const remote = body && body.env ? openEnv(body.env, id) : null; const local = openEnv(readSlotRaw(id).main, id);
      cloud.slots[id] = body ? (body.deleted ? { deleted: true, t: body.t } : { t: remote && !remote.bad ? remote.t : 0 }) : null;
      if (body && body.deleted) { if (local && !local.bad && local.t > body.t) await push(id, readSlotRaw(id).main); continue; }
      if (remote && !remote.bad && (!local || local.bad || remote.t > local.t)) { if (putEnvelope(id, body.env, true)) changed.push(id); }
      else if (local && !local.bad && (!remote || remote.bad || local.t > remote.t)) await push(id, readSlotRaw(id).main);
    }
    cloud.last = Date.now(); set('online', '클라우드 동기화됨');
  } catch (e) { cloud.lastError = e && (e.code || e.message); set('error', '클라우드 동기화 실패 (' + cloud.lastError + ')'); }
  return changed;
}
// One write at a time per slot document; a newer envelope that arrives meanwhile replaces the queued one.
const queue = {}, busy = {};
export function push(id, env) { if (!cloud.db) return Promise.resolve(false); queue[id] = { env }; return run(id); }
function run(id) {
  if (busy[id]) return busy[id];
  busy[id] = (async () => {
    let ok = true;
    while (queue[id]) {
      const job = queue[id]; delete queue[id]; set('syncing', '클라우드에 저장 중…');
      const body = job.del ? { deleted: true, t: Date.now() } : { env: job.env, t: (openEnv(job.env, id) || {}).t || Date.now() };
      for (let attempt = 0; attempt < 2; attempt++) {
        try { await timeout(docOf(id).set(body), 12000); ok = true; cloud.slots[id] = job.del ? { deleted: true, t: body.t } : { t: body.t }; break; }
        catch (e) { ok = false; cloud.lastError = e && (e.code || e.message); if (!['unavailable', 'timeout'].includes(e && e.code)) break; await new Promise(r => setTimeout(r, 600 + Math.random() * 800)); }
      }
    }
    busy[id] = null; cloud.last = Date.now();
    set(ok ? 'online' : 'error', ok ? '클라우드 동기화됨' : '클라우드 저장 실패 (' + cloud.lastError + ') — 브라우저에는 저장됨');
    return ok;
  })();
  return busy[id];
}
// Deleting writes a tombstone so another device does not resurrect the slot on its next sync.
export function pushDelete(id) { if (!cloud.db) return Promise.resolve(false); queue[id] = { del: true }; return run(id); }
export const cloudLabel = () => ({ off: '확인 전', unavailable: '사용 불가', connecting: '연결 중', syncing: '동기화 중', online: '연결됨', error: '오류' }[cloud.state] || cloud.state);
