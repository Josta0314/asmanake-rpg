// Saves drawing work without changing the picture: still shadows are kept, unseen parts of a region are skipped, the picture is enlarged with crisp pixels.
import * as THREE from 'three';

// ---------- shadows ----------
// Houses, trees and rocks are drawn into a shadow picture of their own, and only again when the sun or the view has moved on a little.
// Every frame starts from a copy of it and adds just what moves. Still things live on layer 1, everything else on layer 0.
export const STILL = 1;
const eye = new THREE.Camera();
export function shadowCache(renderer, every = () => 1) {
  const sm = renderer.shadowMap, draw = sm.render, gl = renderer.getContext();
  const pass = (L, scene, layer) => { eye.layers.set(layer); L.shadow.needsUpdate = true; draw.call(sm, [L], scene, eye); };
  sm.render = (lights, scene, camera) => {
    if (!sm.enabled || (!sm.autoUpdate && !sm.needsUpdate) || !lights.length) return;
    if (!lights.some(l => l.userData.still)) return draw.call(sm, lights, scene, camera);
    for (const L of lights) {
      const S = L.userData.still; if (!S) { draw.call(sm, [L], scene, camera); continue; }
      const p = L.position, q = L.target.position, key = [p.x, p.y, p.z, q.x, q.y, q.z].map(v => v.toFixed(3)).join(), fresh = key !== S.key;
      if (fresh) { S.key = key; const out = L.shadow.map; L.shadow.map = S.map || null; pass(L, scene, STILL); S.map = L.shadow.map; L.shadow.map = out; S.drawn = (S.drawn || 0) + 1; }
      if (!fresh && L.shadow.map && S.n++ % every()) continue; // weaker devices renew moving shadows every other frame
      const clear = renderer.clear; renderer.clear = () => { const a = renderer.properties.get(S.map).__webglFramebuffer, b = renderer.properties.get(L.shadow.map).__webglFramebuffer, w = S.map.width, h = S.map.height;
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, b); };
      try { pass(L, scene, 0); } finally { renderer.clear = clear; }
    }
  };
}

// ---------- parts of a region ----------
// One mesh per material covers the whole region, so all of it used to be drawn even when a corner was in view. Here it falls into squares;
// squares out of view are skipped. Positions, colours and order inside a square stay as they were.
// Only for low quality and for phones: a strong graphics card draws one big mesh faster than many small ones (measured), a phone chip is the one that counts triangles.
export function inParts(group, cell = 24, min = 3000) {
  for (const o of [...group.children]) {
    o.layers.set(STILL); const g = o.geometry, pos = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : pos.count; if (!cell || n / 3 < min) continue;
    const C = new Map(), P = pos.array, at = i => ix ? ix[i] : i;
    for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), k = Math.floor((P[a * 3] + P[b * 3] + P[c * 3]) / 3 / cell) + ',' + Math.floor((P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3 / cell); let L = C.get(k); if (!L) C.set(k, L = []); L.push(a, b, c); }
    if (C.size < 2) continue; group.remove(o);
    for (const L of C.values()) {
      const p = new THREE.BufferGeometry(); for (const k in g.attributes) { const q = g.attributes[k], n2 = q.itemSize, A = new q.array.constructor(L.length * n2); for (let i = 0; i < L.length; i++) for (let j = 0; j < n2; j++) A[i * n2 + j] = q.array[L[i] * n2 + j]; p.setAttribute(k, new THREE.BufferAttribute(A, n2, q.normalized)); }
      const bx = new THREE.Box3(), v = new THREE.Vector3(); for (const i of L) bx.expandByPoint(v.fromArray(P, i * 3)); p.boundingBox = bx; p.boundingSphere = bx.getBoundingSphere(new THREE.Sphere()); p.boundingSphere.radius += .4; // room for the wind
      const m = new THREE.Mesh(p, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.layers.set(STILL); group.add(m);
    }
  }
}

// ---------- picture size ----------
// The world may be drawn smaller than the screen; the last step enlarges it so that every drawn pixel keeps a hard edge instead of a blur.
export function crispOutput(pass) {
  const m = pass.material; m.uniforms.uIn = { value: new THREE.Vector2(1, 1) }; m.uniforms.uK = { value: 1 };
  m.fragmentShader = m.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform vec2 uIn; uniform float uK;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'vec2 tp = vUv * uIn, tc = floor(tp), td = tp - tc - .5; float hold = .5 - .5 / uK; gl_FragColor = texture2D( tDiffuse, (tc + .5 + (td - clamp(td, -hold, hold)) * uK) / uIn );'); m.needsUpdate = true;
}
// Watches the real frame time. Below 45 frames a second the picture is drawn a little smaller, at most three steps; if a step brings nothing it is taken back and the search ends.
export class Pace {
  constructor() { this.on = true; this.reset(); }
  reset() { this.k = 1; this.done = false; this.trial = 0; this.rest(); }
  rest() { this.t = 0; this.sum = 0; this.n = -40; } // a scene has just opened: the first frames do not count
  tick(now) { // true when the size should change
    const d = now - this.t; this.t = now; if (!this.on || this.done || d > 250 || d <= 0) return false; if (++this.n <= 0) return false; this.sum += d; if (this.n < 90) return false;
    const a = this.sum / this.n; this.sum = 0; this.n = -10;
    if (this.trial) { const gain = a < this.trial * .93; this.trial = 0; if (!gain) { this.k = this.was; this.done = true; return true; } }
    if (a > 22 && this.k > .56) { this.trial = a; this.was = this.k; this.k = Math.max(.55, this.k * .82); return true; } return false;
  }
}
