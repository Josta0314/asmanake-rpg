// Water that mirrors what really stands around it, air that gathers with distance and in low places, and a limited depth of field.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { glowTex } from './textures.js';

// ---------- air ----------
// One small shared table feeds the fog of every material (a typed array is passed on by reference, so it is written once per frame):
// 0 top of the low mist, 1 its thickness, 2 its strength, 3-5 its colour, 6 distance that stays clear, 7 gain beyond it (0 = plain fog), 8 time, 9-10 the hero (kept free), 11 depth from which mist may appear
const MIST = new Float32Array(12);
{ const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogP;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogP = cameraPosition + mvPosition.xyz * mat3( viewMatrix );\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogP; uniform float uMist[12];\n #ifdef FOG_EXP2\n  uniform float fogDensity;\n #else\n  uniform float fogNear; uniform float fogFar;\n #endif\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG
  { float fd = uMist[7] > 0. ? max( 0., vFogDepth - uMist[6] ) * uMist[7] : vFogDepth;
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fd * fd );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, fd );
  #endif
    if ( uMist[2] > 0. ) { float lo = clamp( ( uMist[0] - vFogP.y ) / uMist[1], 0., 1. ); if ( lo > 0. ) {
      float tt = uMist[8], drift = .5 + .5 * sin( vFogP.x * .34 + tt * .21 + 1.7 * sin( vFogP.z * .47 - tt * .13 ) ) * cos( vFogP.z * .29 + vFogP.x * .11 - tt * .09 );
      float a = uMist[2] * lo * ( .4 + .6 * drift ) * smoothstep( 1.5, 5., distance( vFogP.xz, vec2( uMist[9], uMist[10] ) ) ) * smoothstep( uMist[11], uMist[11] + 4., vFogDepth );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( uMist[3], uMist[4], uMist[5] ), a ); } }
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor ); }
#endif`;
  for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) u.uMist = { value: MIST }; } }

// where the mist lies: [top above the water (or absolute height), thickness, strength]
const LOW = { bridge: [-1.6, 3.2, .3], cliff: [-2, 9, .7], abyss: [-2, 10, .5], arena: [-2, 9, .55], dragon: [null, .8, .2], snow: [null, .9, .2], western: [null, .9, 0], plains: [null, .9, .16] };
const WET = { mist: 1.35, snow: 1.15, dust: .6 }; // weather makes the air thicker or drier
export function makeAir(scene, id, T) { const L = LOW[id] || [null, .95, .2]; scene.userData.air = { y: L[0] === null ? T.wl + .5 : L[0], th: L[1], amt: L[2] * (WET[T.weather] || 1), k: .6, t: 0, p: [-999, -999], from: 0 }; }
export function dayAir(scene, D) { const a = scene.userData.air; if (a) { a.k = Math.min(1.25, .55 + .45 * D.night + .4 * D.gold); a.night = D.night; a.gold = D.gold; } }

// ---------- water ----------
// distance to the bank (r) and depth of the bed (g), 5 samples per unit
function shoreMap(hAt, W, D, SK, wl) {
  const Q = 5, w = (W + SK * 2) * Q, h = (D + SK * 2) * Q, d = new Float32Array(w * h), o = new Uint8Array(w * h * 2), chunks = new Map(); const dep = new Float32Array((W + SK * 2) * (D + SK * 2));
  for (let z = -SK; z < D + SK; z++) for (let x = -SK; x < W + SK; x++) { const k = wl - hAt(x, z); dep[(z + SK) * (W + SK * 2) + x + SK] = k; if (k > .01 && k < 12) { const ck = (x >> 2) + ',' + (z >> 2); if (!chunks.has(ck)) chunks.set(ck, new THREE.Box3(new THREE.Vector3((x >> 2) * 4, wl - .1, (z >> 2) * 4), new THREE.Vector3((x >> 2) * 4 + 4, wl + .1, (z >> 2) * 4 + 4))); } }
  const at = (x, z) => dep[(z / Q | 0) * (W + SK * 2) + (x / Q | 0)];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) d[z * w + x] = at(x, z) > .01 ? 99 : 0;
  const pass = (x, z, dx, dz, c) => { const a = x + dx, b = z + dz; if (a >= 0 && b >= 0 && a < w && b < h) { const v = d[b * w + a] + c; if (v < d[z * w + x]) d[z * w + x] = v; } };
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { pass(x, z, -1, 0, 1); pass(x, z, 0, -1, 1); pass(x, z, -1, -1, 1.414); pass(x, z, 1, -1, 1.414); }
  for (let z = h - 1; z >= 0; z--) for (let x = w - 1; x >= 0; x--) { pass(x, z, 1, 0, 1); pass(x, z, 0, 1, 1); pass(x, z, 1, 1, 1.414); pass(x, z, -1, 1, 1.414); }
  for (let i = 0; i < w * h; i++) { o[i * 2] = Math.min(255, d[i] / Q / 3 * 255); o[i * 2 + 1] = Math.max(0, Math.min(255, at(i % w, i / w | 0) / 2 * 255)); }
  const t = new THREE.DataTexture(o, w, h, THREE.RGFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { tex: t, box: new THREE.Vector4(SK, SK, W + SK * 2, D + SK * 2), chunks: [...chunks.values()] };
}
export function makeWater(scene, T, m, SK, hAt, sky, sun) {
  const S = shoreMap(hAt, m.W, m.D, SK, T.wl), U = { uMirror: { value: null }, uHas: { value: 0 }, uTM: { value: new THREE.Matrix4() }, uShore: { value: S.tex }, uBox: { value: S.box }, uT: { value: 0 }, uSky: { value: sky.material.uniforms.mid.value }, uSunL: { value: 1 }, uMirK: { value: .9 }, uShal: { value: new THREE.Color(T.water).lerp(new THREE.Color('#8ad8d0'), .22) } };
  const mat = new THREE.MeshLambertMaterial({ color: T.water, transparent: true }); mat.userData.cut = true; mat.customProgramCacheKey = () => 'water4';
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    // Everything is decided per drawn pixel (20 to a unit), so the water is made of the same squares as the banks.
    sh.fragmentShader = `varying vec3 vWP; uniform sampler2D uMirror, uShore; uniform float uHas, uT, uSunL, uMirK; uniform mat4 uTM; uniform vec4 uBox; uniform vec3 uSky, uShal;
      float wHash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      vec3 wave(vec2 p, float t){ // slope (xy) and height (z): a long swell with the wind, shorter ripples across it, gusts that roughen it in patches
        float gust = .55 + .45 * sin(p.x * .23 - t * .31 + 1.3 * sin(p.y * .31 + t * .17)); vec3 s = vec3(0.);
        float a = p.x * 1.1 + p.y * .7 - t * 1.1; s += vec3(1.1 * cos(a), .7 * cos(a), sin(a)) * .34;
        a = p.x * 2.3 - p.y * 3.1 - t * 1.9; s += vec3(2.3 * cos(a), -3.1 * cos(a), sin(a)) * .13 * gust;
        a = p.x * 1.7 + p.y * 6.1 + t * 2.3 + sin(p.x * .9); s += vec3(1.7 * cos(a), 6.1 * cos(a), sin(a)) * .075 * gust; return s; }\n` +
    sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 wp = (floor(vWP.xz * 20.) + .5) / 20.; float wt = floor(uT * 12.) / 12.; vec4 ws = texture2D(uShore, (wp + uBox.xy) / uBox.zw); float bank = ws.r * 3.; vec3 wv = wave(wp, wt);
      float deep = smoothstep(.1, 2.6, bank) * clamp(.5 + ws.g, 0., 1.); deep = floor(deep * 7. + .5 + (mod(floor(vWP.x * 20.) + floor(vWP.z * 20.), 2.) * .5 - .25)) / 7.;
      float crest = step(.4, wv.z) * smoothstep(.3, 1.2, bank), lap = .1 + .07 * sin(wt * 1.4 + wp.x * 1.3 + wp.y * 1.7) + .05 * sin(wp.x * 5.1 - wp.y * 4.3 + wt);
      float foam = step(bank, lap) * .75 + step(abs(bank - lap - .24 - .05 * wv.z), .035) * step(.35, wHash(floor(wp * 7.))) * .4;
      diffuseColor.rgb = mix(uShal, diffuseColor.rgb * 1.05, deep); diffuseColor.rgb *= 1. - .3 * (1. - smoothstep(.05, .7, bank)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .9, .92), clamp(foam + crest * .07, 0., 1.));
      float wcos = clamp(normalize(cameraPosition - vWP).y, 0., 1.), wF = (.3 + .6 * pow(1. - wcos, 3.)) * (1. - clamp(foam, 0., 1.) * .8); diffuseColor.a = 1. - (1. - mix(.82, .97, deep)) * (1. - wF);`)
    .replace('#include <opaque_fragment>', `{ float far = smoothstep(0., 1.2, bank); vec2 off = wv.xy * vec2(.07, .11) * (.35 + .65 * far); vec4 q = uTM * vec4(wp.x + off.x, vWP.y, wp.y + off.y, 1.);
      vec3 mir = uHas > .5 ? min(texture2DProj(uMirror, q).rgb, vec3(3.)) : uSky * .8; mir *= mix(vec3(1.), diffuse / max(.05, dot(diffuse, vec3(.333))), .42) * uMirK; /* the water lends its own colour to what it shows */ outgoingLight = mix(outgoingLight * 1.12, mir, wF);
      float lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.)) / max(.0001, dot(diffuseColor.rgb, vec3(.318)) * uSunL), 0., 1.); // glitter only where sun or moon really reaches
      float sp = step(.983, wHash(floor(wp * 10.) + floor(wt * 3. + wHash(floor(wp * 10.)) * 3.) * 17.)) * step(.22, wv.z) * smoothstep(.2, .8, bank) * smoothstep(.45, .8, lit); outgoingLight += sp * directionalLights[0].color * .45; }
      #include <opaque_fragment>`).replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;'); };
  const w = new THREE.Mesh(new THREE.PlaneGeometry(m.W + 40, m.D + 40), mat); w.rotation.x = -Math.PI / 2; w.position.set(m.W / 2, T.wl, m.D / 2); w.receiveShadow = true; scene.add(w);
  scene.userData.water = { mesh: w, U, chunks: S.chunks, y: T.wl, sun, hide: [], n: 0 }; (scene.userData.own = scene.userData.own || []).push(S.tex); return w;
}
// thin banks of mist drifting over the water near the shore
export function shoreMist(scene, m, T, r, anim, unlit) {
  const C = []; m.each((x, z, c) => { if (c.t !== 'w' || c.deck) return; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = m.at(x + a, z + b); if (o && o.t !== 'w') { C.push([x + .5, z + .5]); break; } } }); if (!C.length) return;
  const map = glowTex('rgba(255,255,255,0.8)', 64), air = scene.userData.air;
  for (let i = 0; i < Math.min(14, C.length); i++) { const [x, z] = C[r() * C.length | 0], mt = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }); unlit.push(mt); const s = new THREE.Sprite(mt), ph = r() * 20, wd = 3 + r() * 3; s.position.set(x, T.wl + .42, z); s.scale.set(wd, .8 + r() * .5, 1); scene.add(s); scene.userData.water.hide.push(s);
    const sp = .035 + r() * .03; anim.push((dt, t) => { const k = (t * sp + ph) % 1; s.position.x = x + (k - .5) * 4; const d = Math.hypot(s.position.x - air.p[0], z - air.p[1]); mt.opacity = Math.sin(k * Math.PI) * .2 * air.k * Math.min(1, Math.max(0, (d - 1.5) / 3)); }); }
}
export function fallTex(w, h) { // falling water, drawn in long broken strokes
  const W = Math.round(w * 20), H = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), P = ['#8fc4d8', '#a9d8e6', '#c6e9f1', '#e6f8fb', '#ffffff']; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < W; i++) { let t = 1 + (r() * 2 | 0), y = 0; const ed = Math.min(i, W - 1 - i); while (y < H) { const l = 5 + (r() * 16 | 0); x.fillStyle = P[Math.min(4, ed < 2 ? 4 : t)]; x.fillRect(i, y, 1, l); y += l; t = r() < .16 ? 4 : r() < .3 ? 3 : r() * 3 | 0; } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1, h * 20 / H); return t;
}

// ---------- once per frame, before the picture is drawn ----------
const vc = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), M4 = new THREE.Matrix4(), N = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), C = new THREE.Vector3(), V = new THREE.Vector3(), L = new THREE.Vector3(), R4 = new THREE.Matrix4(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q4 = new THREE.Vector4(), sz = new THREE.Vector2();
export function prepareScene(renderer, scene, camera, focus, scale = .5) {
  const a = scene.userData.air; if (!a || !scene.fog) MIST.fill(0); else { const f = scene.fog.color, g = a.gold || 0, w = .16 * (1 - (a.night || 0)) * (1 - g), d = 1 - .45 * g; /* a low sun no longer lights the hollows */ MIST.set([a.y, a.th, a.amt * a.k, (f.r + (1 - f.r) * w) * d, (f.g + (1 - f.g) * w) * d, (f.b + (1 - f.b) * w) * d, focus * .6, 1.5, a.t, a.p[0], a.p[1], a.from]); }
  const W = scene.userData.water; if (!W) return false; camera.updateMatrixWorld();
  W.U.uMirK.value = .9 - .42 * ((a && a.gold) || 0); W.U.uSunL.value = Math.max(.05, W.sun.intensity * .4); fr.setFromProjectionMatrix(M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (!scale) { W.U.uHas.value = 0; return false; }
  if (!W.chunks.some(b => fr.intersectsBox(b))) return false;
  if (scale < .5 && W.U.uHas.value && W.n++ % 2) return false; // weaker devices renew the mirror every other frame; its matrix is kept with it, so nothing swims
  C.setFromMatrixPosition(camera.matrixWorld); if (C.y <= W.y) return false; P.set(C.x, W.y, C.z); R4.extractRotation(camera.matrixWorld);
  V.set(C.x, 2 * W.y - C.y, C.z); L.set(0, 0, -1).applyMatrix4(R4); L.y *= -1; L.add(V); vc.position.copy(V); vc.up.set(0, 1, 0).applyMatrix4(R4); vc.up.y *= -1; vc.lookAt(L); /* looking glass: the same view from below the surface */
  vc.layers.mask = camera.layers.mask; vc.near = camera.near; vc.far = camera.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
  W.U.uTM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  pl.setFromNormalAndCoplanarPoint(N, P).applyMatrix4(vc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const pm = vc.projectionMatrix, e = pm.elements; // nothing below the surface may appear in it
  q4.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q4)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1 - .003; e[14] = cp.w; vc.projectionMatrixInverse.copy(pm).invert();
  if (renderer._inner) sz.set(...renderer._inner); else renderer.getDrawingBufferSize(sz); const w = Math.max(64, Math.round(sz.x * scale)), h = Math.max(64, Math.round(sz.y * scale)); let rt = renderer._mirror; if (!rt) rt = renderer._mirror = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
  W.U.uMirror.value = rt.texture; W.U.uHas.value = 1;
  const H = [W.mesh, ...W.hide], vis = H.map(o => o.visible), old = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; H.forEach(o => { o.visible = false; }); renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = au; H.forEach((o, i) => { o.visible = vis[i]; }); return true;
}

// ---------- depth of field ----------
// Reads the depth the picture already has (no second drawing of the world). A wide band around the focus is never touched, and sharp things do not bleed into the blur.
export class DofPass extends Pass {
  constructor() { super(); this.needsSwap = true; this.focus = 20; this.near = 4; this.far = 6; this.max = .004; this.camera = null;
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, cam: { value: new THREE.Vector2() }, b: { value: new THREE.Vector4() }, asp: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform vec2 cam; uniform vec4 b; uniform float asp; varying vec2 vUv;
        float coc(vec2 u){ float z = texture2D(tDepth, u).x; z = cam.x * cam.y / (cam.y - z * (cam.y - cam.x)); float d = z - b.x; return d < 0. ? smoothstep(b.y, b.y * 2.5, -d) : smoothstep(b.z, b.z * 3., d); }
        void main(){ vec4 c = texture2D(tDiffuse, vUv); float k = coc(vUv); if (k > .02) { vec4 s = c; float n = 1.; for (int i = 1; i < 17; i++) { float f = float(i), r = sqrt(f / 16.), a = f * 2.39996; vec2 u = vUv + vec2(cos(a), sin(a) * asp) * r * k * b.w; float w = smoothstep(.02, .3, coc(u)); s += texture2D(tDiffuse, u) * w; n += w; } c = s / n; } gl_FragColor = c; }` }); this.q = new FullScreenQuad(this.mat); }
  render(r, write, read) { const u = this.mat.uniforms; u.tDiffuse.value = read.texture; u.tDepth.value = read.depthTexture; u.cam.value.set(this.camera.near, this.camera.far); u.b.value.set(this.focus, this.near, this.far, this.max); u.asp.value = read.width / read.height; r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r); }
  dispose() { this.mat.dispose(); this.q.dispose(); }
}
