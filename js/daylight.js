// The sun of the world: where it stands, how strong it is and what colour it gives, hour by hour. Also the contact shading (AO).
// The story decides the clock: until the Solar Colossus falls the sun only wanders across the day and never sets;
// the evening comes back with that victory. While the sky stands still, so does the sun.
import * as THREE from 'three';
import { dayAir } from './atmos.js';
import { setLife } from './life.js';

const DAY = 1200, RISE = 6, SET = 19.5; // one day lasts twenty minutes of play
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// how far a region follows the sky: the abyss has none, the magic garden lives in its own dusk
const FOLLOW = { abyss: 0, magic: .35, dragon: .7, arena: .85 };

export function hourOf(save, region) {
  const t = save.playTime || 0, f = (save.story && save.story.f) || {};
  if (f.dark === 1) return 12.6;
  if (!(save.bosses || []).includes('solarcolossus')) return region === 'plains' ? null : 12.2 + 3.7 * Math.cos(t / 960 * Math.PI * 2); // null: the endless sunset of the plains
  if (save.story && !(f.dusk >= 0 && f.dusk <= t)) f.dusk = t; // the first evening begins now
  const u = ((t - (f.dusk || 0)) / DAY + .683) % 1; return u < .78 ? 5 + u / .78 * 15 : (20 + (u - .78) / .22 * 9) % 24;
}

const C = h => new THREE.Color(h), L = (a, b, k) => C(a).lerp(C(b), k);
export function daylight(T, id, h) {
  const w = FOLLOW[id] ?? 1, n3 = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
  if (h === null || h === undefined) return { dir: n3(T.sun), sunCol: C(T.sunCol), sunI: T.sunI * 1.12, hemi: [C(T.hemi[0]), C(T.hemi[1]), T.hemi[2] * .84], sky: T.sky.map(C), fog: C(T.fog[0]), night: 0, gold: h === null && id === 'plains' ? .55 : 0, h: null };
  const up = h >= RISE && h <= SET, a = Math.PI * (up ? (h - RISE) / (SET - RISE) : ((h - SET + 24) % 24) / (24 - SET + RISE)), s = Math.sin(a);
  const gold = (up ? 1 - sm(.12, .62, s) : 1 - sm(0, .3, s)) * w, night = (up ? .35 * (1 - sm(0, .2, s)) : .35 + .65 * sm(0, .35, s)) * w, rise = sm(.0, .16, s), dim = (1 - sm(0, .24, s)) * w; // dim: the minutes when neither sun nor moon reaches the ground, so the sky has to carry the view
  // east is +x, south is toward the camera: shadows swing from left to right and grow long near the horizon
  const ky = Math.max(.45, Math.min(1.05, T.sun[1] / .85)), dir = n3([Math.cos(a), Math.max(.24, s * .8) * ky, .55]);
  const g = up ? gold : gold * .5, I = up ? T.sunI * (1.14 - .2 * g) * rise : 1.75 * rise;
  const sunCol = up ? L(T.sunCol, '#ff9450', g * .62) : C('#a9c2ff').lerp(C(T.sunCol), 1 - w);
  const hemiS = L(T.hemi[0], '#ffc49c', g * .35).lerp(C('#8aa4ea'), night * .85), hemiG = L(T.hemi[1], '#39456a', night * .7);
  return { h, dir, sunCol, sunI: w ? I * w + T.sunI * (1 - w) : T.sunI, hemi: [hemiS, hemiG, T.hemi[2] * (1 - .18 * w * (1 - night) + .42 * night + .5 * dim)], night, gold: g,
    sky: [L(T.sky[0], '#6a5a8a', g * .4).lerp(C('#0b1434'), night * .92), L(T.sky[1], '#ffa764', g * .6).lerp(C('#2c406e'), night * .9), L(T.sky[2], '#b07a5a', g * .3).lerp(C('#141c32'), night * .9)],
    fog: L(T.fog[0], '#f0b48c', g * .42).lerp(C('#24345a'), night * .86) };
}
export function applyDay(R, D) {
  dayAir(R.scene, D); setLife(R.scene, R.id, R.theme, D);
  R.day = D; R.sun.color.copy(D.sunCol); R.sun.intensity = D.sunI; R.hemi.color.copy(D.hemi[0]); R.hemi.groundColor.copy(D.hemi[1]); R.hemi.intensity = D.hemi[2];
  const u = R.sky.material.uniforms; u.top.value.copy(D.sky[0]); u.mid.value.copy(D.sky[1]); u.bot.value.copy(D.sky[2]); u.sun.value.set(...D.dir); u.sunCol.value.copy(D.sunCol).multiplyScalar(1 - .75 * D.night);
  R.scene.fog.color.copy(D.fog); if (R.scene.background && R.scene.background.isColor) R.scene.background.copy(D.fog);
  for (const m of R.unlit) m.color.copy(m.userData.day || (m.userData.day = m.color.clone())).multiply(C('#ffffff').lerp(C('#34466e'), D.night));
}
// Keeps the shadow picture on whole texels while the view moves, so shadow edges do not crawl.
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Pt = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const SUN = { yaw: { value: 0 } };
export function placeSun(sun, dir, x, y, z) {
  const S = sun.userData.still; if (S) { const d = S.dir; if (d && d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2] > .999992 * Math.hypot(...d) * Math.hypot(...dir)) dir = d; else S.dir = [...dir]; } // quarter-degree steps: less than a drawn shadow pixel, and the still shadows can be kept in between
  const c = sun.shadow.camera, px = (c.right - c.left) / sun.shadow.mapSize.x; Z.set(...dir).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); Pt.set(x, y, z);
  const a = Pt.dot(X), b = Pt.dot(Y); const q = px * Math.round((S ? 2 : px) / px); Pt.addScaledVector(X, Math.round(a / q) * q - a).addScaledVector(Y, Math.round(b / q) * q - b); if (S) { const e = Pt.dot(Z); Pt.addScaledVector(Z, Math.round(e / 2) * 2 - e); }
  sun.target.position.copy(Pt); sun.position.copy(Pt).addScaledVector(Z, 42); SUN.yaw.value = Math.atan2(Z.x, Z.z);
}
// Sprites are flat cards: for the shadow they stand upright and turn to the sun, so a low side light never gives a hairline shadow.
export function sunDepth(map, alphaTest) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest });
  m.onBeforeCompile = sh => { sh.uniforms.uYaw = SUN.yaw; sh.vertexShader = 'uniform float uYaw;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition; { vec3 o = modelMatrix[3].xyz, w = o + vec3(cos(uYaw), 0., -sin(uYaw)) * transformed.x * length(modelMatrix[0].xyz) + vec3(0., transformed.y * length(modelMatrix[1].xyz), 0.); mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition; }'); };
  m.customProgramCacheKey = () => 'sunDepth'; return m;
}

// ---------- contact shading ----------
// A map of how much each spot of ground is closed in by whatever stands on it, measured from the real geometry once per region.
const RES = 10;
export function contactMap(groups, hAt, W, D, SK) {
  const gw = (W + SK * 2) * RES, gd = (D + SK * 2) * RES, occ = new Float32Array(gw * gd), CW = W + SK * 2, CD = D + SK * 2, H = new Float32Array(CW * CD);
  for (let z = 0; z < CD; z++) for (let x = 0; x < CW; x++) H[z * CW + x] = hAt(x - SK, z - SK);
  const hh = (x, z) => { x = Math.floor(x + SK); z = Math.floor(z + SK); return x < 0 || z < 0 || x >= CW || z >= CD ? -99 : H[z * CW + x]; }, TOP = .9;
  for (const g of groups) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) {
    const y0 = Math.min(p[i + 1], p[i + 4], p[i + 7]), cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (y0 > hh(cx, cz) + TOP) continue;
    const e = Math.max(Math.hypot(p[i] - p[i + 3], p[i + 1] - p[i + 4], p[i + 2] - p[i + 5]), Math.hypot(p[i] - p[i + 6], p[i + 1] - p[i + 7], p[i + 2] - p[i + 8]), Math.hypot(p[i + 3] - p[i + 6], p[i + 4] - p[i + 7], p[i + 5] - p[i + 8])), n = Math.max(1, Math.ceil(e * RES));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, q = 1 - u - v, x = p[i] * q + p[i + 3] * u + p[i + 6] * v, z = p[i + 2] * q + p[i + 5] * u + p[i + 8] * v, d = p[i + 1] * q + p[i + 4] * u + p[i + 7] * v - hh(x, z); if (d > TOP || d < -.8) continue;
      const gx = Math.floor((x + SK) * RES), gz = Math.floor((z + SK) * RES); if (gx < 0 || gz < 0 || gx >= gw || gz >= gd) continue; const k = gz * gw + gx, o = 1 - Math.max(0, d) / TOP; if (o > occ[k]) occ[k] = o; } } }
  const blur = (src, R) => { let a = src; for (let pass = 0; pass < 2; pass++) { const b = new Float32Array(gw * gd), c = new Float32Array(gw * gd), k = 1 / (R * 2 + 1);
    for (let z = 0; z < gd; z++) { let s = 0; const o = z * gw; for (let x = -R; x < gw; x++) { if (x + R < gw) s += a[o + x + R]; if (x - R - 1 >= 0) s -= a[o + x - R - 1]; if (x >= 0) b[o + x] = s * k; } }
    for (let x = 0; x < gw; x++) { let s = 0; for (let z = -R; z < gd; z++) { if (z + R < gd) s += b[(z + R) * gw + x]; if (z - R - 1 >= 0) s -= b[(z - R - 1) * gw + x]; if (z >= 0) c[z * gw + x] = s * k; } } a = c; } return a; };
  const A = blur(occ, 1), B = blur(occ, 4), out = new Uint8Array(gw * gd); for (let i = 0; i < out.length; i++) out[i] = 255 * Math.min(1, A[i] * .65 + B[i] * 1.35);
  const t = new THREE.DataTexture(out, gw, gd, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  const ht = new THREE.DataTexture(H, CW, CD, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
  return { occ: { value: t }, height: { value: ht }, box: { value: new THREE.Vector4(SK, SK, CW, CD) } };
}
// Shading goes into the light, not into the picture: it dims the sky light most, direct sun only a little. Ground steps follow the drawn pixels.
export function groundShade(mat, U, isGround) {
  const fn = mat.userData.shade = sh => {
    sh.uniforms.uOcc = U.occ; sh.uniforms.uGH = U.height; sh.uniforms.uBox = U.box;
    sh.vertexShader = 'varying vec3 vSW; varying vec3 vSN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vSW = (modelMatrix * vec4(transformed, 1.)).xyz; vSN = mat3(modelMatrix) * normal;');
    sh.fragmentShader = 'varying vec3 vSW; varying vec3 vSN; uniform sampler2D uOcc; uniform sampler2D uGH; uniform vec4 uBox;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float ao = 1.;
      ${isGround ? `vec2 px = floor(vSW.xz * 20.); float o = texture2D(uOcc, ((px + .5) / 20. + uBox.xy) / uBox.zw).r; float dz = mod(px.x + px.y, 2.) * .5 - .25; ao = 1. - .7 * clamp(floor(o * 10. + .5 + dz) / 10., 0., 1.);`
        : `float up = abs(vSN.y) / max(length(vSN), .001); vec2 q = vSW.xz + vSN.xz / max(length(vSN), .001) * .2; float d = max(0., vSW.y - texture2D(uGH, (q + uBox.xy) / uBox.zw).r); ao = 1. - .5 * exp(-d * 4.2) * (1. - smoothstep(.6, .95, up));`}
      reflectedLight.indirectDiffuse *= ao; reflectedLight.directSpecular *= ao; reflectedLight.directDiffuse *= mix(1., ao, .62) * (1. + clamp(vSW.y * .022, -.1, .1)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n#ifdef USE_NORMALMAP\n roughnessFactor ${isGround ? '=' : '*='} texture2D(normalMap, vNormalMapUv).a;\n#endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= uSpec; material.specularF90 *= uSpec;').replace('void main() {', 'uniform float uSpec;\nvoid main() {'); sh.uniforms.uSpec = { value: mat.userData.spec === undefined ? 1 : mat.userData.spec }; };
  mat.onBeforeCompile = fn; mat.customProgramCacheKey = () => isGround ? 'shadeG' : 'shadeP';
}
