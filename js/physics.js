// Deterministic 2D knife physics (x right, y up, metres, seconds).
// Same inputs + same visible conditions → same result. No aim assist, no hit correction.
import { statsOf } from './data.js';
export const G = 9.81;
export const DT = 1 / 240;
export const KNIFE_LEN = .62; // collision length (tip ↔ pommel)
export const V_MIN = 3.5, V_MAX = 30;

const K0 = .0006; // air drag of the standard dagger
// Simulation values derived from the public stats; stab 50 / prec 50 reproduce the original dagger exactly.
export function knifePhys(knife) { const S = statsOf(knife.id); return { ...S, k: K0 * (1.2 - S.stab * .004), windK: 1.5 - S.stab / 100, precDeg: (S.prec - 50) / 10, grav: S.grav || 1 }; }
export function launch(knife, angleDeg, power, x, y) {
  const P = knifePhys(knife); const a = angleDeg * Math.PI / 180; const sp = (V_MIN + (V_MAX - V_MIN) * power) * P.speed;
  return {
    x, y, x0: x, y0: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
    th: a + .35,                        // blade leaves the hand tilted slightly upward
    om: -P.spin * Math.PI * 2 * (.7 + .3 * power), // clockwise rotation, a little faster with a harder throw
    m: P.mass, k: P.k, wk: P.windK, prec: P.precDeg, grav: P.grav, t: 0, alive: true, speed0: sp,
  };
}
export function step(s, wind, dt = DT) {
  const rx = s.vx - wind * s.wk, ry = s.vy; const v = Math.hypot(rx, ry); const kd = s.k / s.m * v;
  s.vx += -kd * rx * dt; s.vy += (-G * s.grav - kd * ry) * dt;
  s.x += s.vx * dt; s.y += s.vy * dt; s.th += s.om * dt; s.om *= (1 - .02 * dt); s.t += dt;
}
export const tipOf = s => [s.x + Math.cos(s.th) * KNIFE_LEN * .5, s.y + Math.sin(s.th) * KNIFE_LEN * .5];
export const pommelOf = s => [s.x - Math.cos(s.th) * KNIFE_LEN * .5, s.y - Math.sin(s.th) * KNIFE_LEN * .5];

// Grade an impact. n = outward surface normal (world), rim = 0 centre..1 edge of the struck shape.
export const GRADES = ['PERFECT', 'GREAT', 'GOOD', 'EDGE'];
export const GRADE_MULT = { PERFECT: 2.0, GREAT: 1.5, GOOD: 1.0, EDGE: .5 };
export function grade(s, n, rim = 0, viaTip = true) {
  const bx = Math.cos(s.th), by = Math.sin(s.th); const sp = Math.hypot(s.vx, s.vy);
  const vdx = s.vx / (sp || 1), vdy = s.vy / (sp || 1);
  const into = -(bx * n[0] + by * n[1]);
  const entry = Math.acos(Math.max(-1, Math.min(1, into))) * 180 / Math.PI;
  const lead = bx * vdx + by * vdy; // >0: point travelling first
  const info = { entry: Math.round(entry), speed: sp, lead };
  if (!viaTip) return { ...info, g: null, why: '손잡이로 맞음' };
  if (sp < 3.2) return { ...info, g: null, why: '힘이 부족함' };
  if (lead < .15) return { ...info, g: null, why: '칼날이 옆으로 맞음' };
  const e = entry - (s.prec || 0); // a precise knife forgives a few more degrees
  let gi = e <= 14 ? 0 : e <= 26 ? 1 : e <= 40 ? 2 : e <= 56 ? 3 : -1;
  if (gi < 0) return { ...info, g: null, why: '진입 각도가 너무 얕음' };
  if (rim > .86 && gi < 3) gi += 1;
  return { ...info, g: GRADES[gi] };
}
// Bounce: reflect velocity about the normal with restitution and add spin.
export function bounce(s, n, e = .32) {
  const d = s.vx * n[0] + s.vy * n[1];
  if (d < 0) { s.vx -= (1 + e) * d * n[0]; s.vy -= (1 + e) * d * n[1]; }
  s.vx *= .6; s.vy *= .6; s.om = (Math.random() < .5 ? -1 : 1) * (8 + Math.hypot(s.vx, s.vy) * 1.5);
  s.x += n[0] * .05; s.y += n[1] * .05;
}
// Predict flight until collide(s)→truthy or timeout. Uses the identical integrator.
export function predict(s0, wind, collide, maxT = 5) {
  const s = { ...s0 }; const pts = []; let hit = null; let k = 0;
  while (s.t < maxT) { step(s, wind); if (++k % 6 === 0) pts.push([s.x, s.y]); hit = collide(s); if (hit) break; if (s.y < -20) break; }
  return { pts, end: s, hit };
}
