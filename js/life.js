// The lived-in part of the world: windows that are lit and put out by the hour, lamps and flames, chimney smoke, wind in leaves and cloth, small creatures.
// All of it is drawn by a handful of shaders that share these values; nothing here touches walking, collision or placement.
import * as THREE from 'three';
import { tex, glowTex } from './textures.js';

export const LIFE = { uT: { value: 0 }, uHour: { value: 12 }, uGlow: { value: 0 }, uLamp: { value: 0 }, uStay: { value: new THREE.Vector3(.3, .3, 1) }, uSkyC: { value: new THREE.Color('#a8c0d0') }, uSmoke: { value: new THREE.Color('#d8d8dc') }, uGust: { value: 1 } };
// windows that never depend on the hour: [share of them, brightness]; third number: do people live here at all (1) or not (0)
const STAY = { western: [.5, .8, 1], snow: [.6, .75, 1], hollow: [.17, .7, 0], village: [.16, .35, 1], bridge: [.3, .4, 1] };
const LAMP = { western: .75, snow: .55, hollow: .7 }; // towns whose lamps burn by day as well, because their light never was full daylight
const GUST = { wind: 1.9, dust: 1.35, snow: 1.15, mist: .75 };
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export function setLife(scene, id, T, D) {
  const h = D.h === null || D.h === undefined ? 17.4 : D.h, L = scene.userData.life; LIFE.uHour.value = h; LIFE.uGlow.value = Math.max(D.night, D.gold * .6); const on = h > 12 ? sm(17, 17.7, h) : 1 - sm(6.2, 6.9, h); LIFE.uLamp.value = Math.max(on, LAMP[id] || 0);
  LIFE.uStay.value.set(...(STAY[id] || [.3, .35, 1])); LIFE.uSkyC.value.copy(D.sky[1]); LIFE.uSmoke.value.copy(D.hemi[0]).lerp(D.sunCol, .25).multiplyScalar((id === 'snow' ? .5 : .82) * (1 - .72 * D.night)); LIFE.uGust.value = GUST[T.weather] || 1;
  if (L) L.paint(LIFE.uLamp.value, D.night);
}

const HEAD = `uniform float uT, uHour, uGlow, uLamp; uniform vec3 uStay;
  float lHash(float n){ return fract(sin(n * 91.345) * 4758.5453); }
  // every window has its own evening: lit between five and half past seven, out between nine and half past four; some rise before the sun
  float winLit(float a, float b){ if (a > 1.5) return uLamp; float t = mod(uHour + 12., 24.), on = 5.2 + a * 2.3, off = 9. + b * 7.5, v = smoothstep(on, on + .06, t) * (1. - smoothstep(off, off + .06, t)); if (b > .55) v = max(v, smoothstep(16.5 + a * 1.2, 16.56 + a * 1.2, t) * (1. - smoothstep(18.9, 19.4, t)));
    return max(v * uStay.z, step(fract(a * 7.31 + b * 3.17), uStay.x) * uStay.y) * (.55 + .6 * fract(a * 5.7 + b)); }
  float candle(float s){ float k = floor(uT * 9.) / 9.; return .93 + .05 * sin(k * 7.3 + s * 40.) + .04 * sin(k * 13.7 + s * 91.); }
  vec3 warm(float b){ return mix(vec3(1., .55, .22), vec3(1., .78, .46), fract(b * 9.1)); }\n`;
const share = sh => { for (const k of ['uT', 'uHour', 'uGlow', 'uLamp', 'uStay', 'uSkyC']) sh.uniforms[k] = LIFE[k]; };

export function lifeMats(mats) {
  const win = mats.win = new THREE.MeshLambertMaterial({ map: tex('window', '#ffd890', '#4a3020'), vertexColors: true }); // frames take daylight like any wood; only the panes shine
  const shade = win.userData.shade = win.onBeforeCompile = sh => { share(sh); sh.fragmentShader = HEAD + 'uniform vec3 uSkyC;\n' + sh.fragmentShader.replace('#include <color_fragment>', `vec3 wt = diffuseColor.rgb; float pane = step(.25, wt.g), lit = winLit(vColor.r, vColor.g); vec2 wq = floor(vMapUv * 16.);
      diffuseColor.rgb = mix(wt, mix(vec3(.035, .05, .075), uSkyC * .3, .35 + .5 * step(mod(wq.x + wq.y + floor(vColor.r * 9.), 11.), 2.)) * (.7 + .4 * wt.g), pane);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float s = vColor.r + vColor.g, who = fract(uT * (.011 + .012 * vColor.b) + s * 7.) * 60. - 12., body = step(abs(wq.x - floor(who)), 2.) * step(wq.y, 9.) + step(length(vec2(wq.x - floor(who), wq.y - 10.)), 2.3); /* now and then someone walks past the light */
        totalEmissiveRadiance += pane * lit * wt * warm(vColor.g) * (.66 + .22 * uGlow) * candle(s) * (1. - .62 * clamp(body, 0., 1.) * step(.45, vColor.b)) * (1. - .25 * step(wq.y, 4.)); }`); };
  win.customProgramCacheKey = () => 'lifeWin'; void shade;
  // light thrown on the wall around a window and on the ground in front of it, stepped to drawn pixels
  mats.winglow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: LIFE,
    vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec2 vUv; void main(){ vC = color; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: HEAD + `varying vec3 vC; varying vec2 vUv; void main(){ float l = winLit(vC.r, vC.g) * uGlow; if (l < .01) discard; vec2 q = (floor(vUv * 36.) + .5) / 36.; float k; if (vC.b > .5) { float w = .22 + .24 * (1. - q.y); k = smoothstep(w, w * .45, abs(q.x - .5)) * smoothstep(0., .7, q.y) * smoothstep(1.02, .72, q.y) * .36; } else k = pow(max(0., 1. - length(q - .5) * 2.), 1.7) * .5; if (vC.b < .5 && vC.r < 1.5 && max(abs(q.x - .5), abs(q.y - .5)) < .16) k *= .18; /* the pane already shines by itself */
      k = floor(k * 14. + .5 + mod(floor(vUv.x * 36.) + floor(vUv.y * 36.), 2.) * .5 - .25) / 14.; gl_FragColor = vec4(warm(vC.r > 1.5 ? .05 : vC.g) * k * l * candle(vC.r + vC.g), 1.); }` });
  mats.glowL = new THREE.MeshBasicMaterial({ color: '#ffd890', toneMapped: false }); // lamp glass
  // flames drawn anew a dozen times a second on a coarse grid
  mats.glowflame = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: LIFE, vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec2 vUv; void main(){ vC = color; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: HEAD + `varying vec3 vC; varying vec2 vUv; float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lHash(i.x + i.y * 57.), lHash(i.x + 1. + i.y * 57.), f.x), mix(lHash(i.x + (i.y + 1.) * 57.), lHash(i.x + 1. + (i.y + 1.) * 57.), f.x), f.y); }
      void main(){ if (vC.g < .5 && uLamp < .5) discard; vec2 q = (floor(vUv * vec2(11., 15.)) + .5) / vec2(11., 15.); float t = floor(uT * 12.) / 12. + vC.r * 30.; float sway = (n2(vec2(t * 1.9, 3.)) - .5) * .5 * q.y; float x = abs(q.x - .5 - sway) * 2., body = (1. - q.y) * (.35 + .9 * smoothstep(0., .22, q.y)) - x * .75 + (n2(vec2(q.x * 5., q.y * 5. - t * 4.5)) - .5) * .55; if (body < .06) discard;
      gl_FragColor = vec4(body > .5 ? vec3(1.6, 1.45, .95) : body > .28 ? vec3(1.5, .95, .3) : vec3(1.25, .42, .1), 1.); }` });
}

// cloth: uv.y says how far a corner is from what holds it (0 = nailed, 1 = free)
export function clothMat(mat) { const old = mat.userData.shade; mat.userData.shade = mat.onBeforeCompile = sh => { if (old) old(sh); sh.uniforms.uT = LIFE.uT; sh.uniforms.uGust = LIFE.uGust; sh.vertexShader = 'uniform float uT, uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float k = uv.y * uGust, g = .6 + .4 * sin(uT * .43 + position.x * .09), a = uT * 4.1 - uv.x * 5. + position.x * .8; transformed.z += (sin(a) * .09 + sin(a * 1.73 + 1.) * .04) * k * g; transformed.y += (cos(a * .8) * .035 + .05 * g) * k; transformed.x += .05 * k * g; }`); }; const ck = old ? mat.customProgramCacheKey() : ''; mat.customProgramCacheKey = () => ck + 'cloth'; }
// leaves: whole crowns lean a little with each passing gust, single tufts tremble on top of it
export function windMat(mat, kind) { const old = mat.userData.shade; mat.userData.shade = mat.onBeforeCompile = sh => { if (old) old(sh); sh.uniforms.uT = LIFE.uT; sh.uniforms.uGust = LIFE.uGust; sh.vertexShader = 'uniform float uT, uGust;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float gust = smoothstep(-.3, 1., sin(position.x * .13 - uT * .55 + sin(position.z * .21 + uT * .17) * 1.6)) * uGust, k = ${kind === 'flora' ? 'uv.y * .9' : kind === 'clump' ? '(.6 + uv.y * .9)' : '.6'};
    transformed.x += (sin(uT * 1.27 + position.x * .4 + position.z * .6) * .03 + gust * .055 ${kind === 'leaf' ? '' : '+ sin(uT * 3.9 + position.x * 2.3 + position.y * 1.7) * .018 * gust'}) * k; transformed.y += sin(uT * 1.91 + position.x * .7 - position.z * .5) * .015 * k; }`); }; const ck = old ? mat.customProgramCacheKey() : ''; mat.customProgramCacheKey = () => ck + 'wind' + kind; }

// ---------- things with their own drawing ----------
const CARD = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 0], [.5, 1], [-.5, 1]];
function cards(n, fill) { const p = new Float32Array(n * 18), c = new Float32Array(n * 18), a = new Float32Array(n * 24); for (let i = 0; i < n; i++) { const [o, s] = fill(i); CARD.forEach((q, j) => { p.set(o, (i * 6 + j) * 3); c.set([q[0], q[1], i], (i * 6 + j) * 3); a.set(s, (i * 6 + j) * 4); }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('card', new THREE.BufferAttribute(c, 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4)); return g; }
// Every hearth smokes after its own habit: pace, thickness, how high it stands and when the family cooks.
function smoke(list) {
  const N = 16, g = cards(list.length * N, i => { const h = list[i / N | 0]; return [[h.x, h.y, h.z], [(i % N + .5) / N, h.seed, h.kind || 0, 0]]; });
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: LIFE, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 card; attribute vec4 seed; uniform float uT, uHour, uGust; varying vec2 vQ; varying float vA, vS;
      float h1(float n){ return fract(sin(n * 91.345) * 4758.5453); } float bump(float c, float w){ return exp(-pow((uHour - c) / w, 2.)); }
      void main(){ float s = seed.y, rate = .075 + .05 * h1(s * 3.), turn = uT * rate + seed.x, age = fract(turn), id = floor(turn) + seed.x * 16. + s * 50.;
        float habit = seed.z > .5 ? .95 : clamp(.22 + .85 * bump(7. + h1(s) * 1.2, 1.1) + .6 * bump(12.2, .8) + 1. * bump(18.2 + h1(s * 2.) * 1.6, 1.7), 0., 1.); // forge all day; homes in the morning, at noon and in the evening
        float live = step(h1(id * 1.37), habit * .75 + .2), w = uGust * (.75 + .35 * sin(uT * .31 + s * 9.)), up = 2.2 + 1.8 * h1(s * 5.); vec3 p = position; p.y += up * pow(age, .8); p.x += w * 1.25 * age * age * up * .5 + sin(uT * .9 + id * 3. + age * 5.) * .16 * age; p.z += cos(uT * .6 + id * 5.) * .12 * age;
        float size = (.26 + (.8 + .5 * h1(id)) * pow(age, .7)) * live; vQ = card.xy + vec2(.5, 0.); vS = id; vA = smoothstep(0., .08, age) * pow(1. - age, 1.35) * (.32 + .4 * habit) * live; vec4 v = viewMatrix * vec4(p, 1.); v.xy += vec2(card.x, card.y - .5) * size; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uSmoke; varying vec2 vQ; varying float vA, vS; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.54); }
      void main(){ vec2 q = floor(vQ * 14.), c = (q + .5) / 14. - .5; float r = length(c) * 2. + (h(q + floor(vS * 7.)) - .5) * .3; if (r > .95 || vA < .01) discard; gl_FragColor = vec4(uSmoke * (.86 + .3 * (c.y - c.x * .5)), vA * (r > .7 ? .55 : 1.));\n#include <colorspace_fragment>\n }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}
// butterflies over the flowers while the sun is up, fireflies in the same places after dark
function creatures(spots, day) {
  const B = day ? Math.min(12, spots.length) : 0, F = Math.min(34, spots.length * 2), n = B + F, g = cards(n, i => { const s = spots[(i * 7) % spots.length]; return [[s[0], s[1], s[2]], [(i * .618) % 1, (i * .377) % 1, i < B ? 1 : 0, (i * .713) % 1]]; });
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, uniforms: LIFE,
    vertexShader: `attribute vec3 card; attribute vec4 seed; uniform float uT, uGlow, uHour; varying vec2 vQ; varying vec4 vI; void main(){ vec4 s = seed; float t = uT * (.35 + .3 * s.w) + s.x * 60.; vec3 p = position; float by = s.z;
      p += vec3(sin(t) * 1.1 + sin(t * 2.3 + s.y * 9.) * .5, .55 + .35 * sin(t * 1.7 + s.x * 5.) + (by > .5 ? .18 * sin(t * 6.1) : .25 * s.w), cos(t * .8 + s.w * 6.) * .9); float rest = by * step(.72, fract(t * .05 + s.y)); p = mix(p, position + vec3(s.x - .5, .42, s.y - .5), rest);
      float night = smoothstep(.35, .75, uGlow), flap = by > .5 ? .25 + .75 * abs(sin(uT * (9. + 4. * s.w) * (1. - rest * .85) + s.x * 9.)) : 1., size = by > .5 ? .24 * (1. - smoothstep(.15, .3, uGlow)) : .085 * night; vQ = card.xy + vec2(.5, 0.); vI = vec4(by, s.x, s.w, pow(max(0., sin(uT * (.8 + s.w) + s.y * 40.)), 3.));
      vec4 v = viewMatrix * vec4(p, 1.); v.xy += vec2(card.x * flap, card.y - .5) * size * (by > .5 ? 1. : 2.4); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vI; void main(){ if (vI.x > .5) { vec2 q = floor(vQ * vec2(9., 7.)); float x = abs(q.x - 4.); bool body = x < .5 && q.y > .5 && q.y < 5.5, up = x > .5 && x < 4.5 && q.y > 2.5 && q.y < 6.5 && !(x > 3.5 && q.y < 3.5), lo = x > .5 && x < 3.5 && q.y > .5 && q.y < 3.5; if (!body && !up && !lo) discard;
        vec3 c = vI.y < .3 ? vec3(.95, .93, .82) : vI.y < .6 ? vec3(.96, .62, .12) : vI.y < .8 ? vec3(.36, .6, .95) : vec3(.95, .85, .25); gl_FragColor = vec4(body ? vec3(.08, .06, .05) : (x > 3.5 || q.y > 5.5) ? c * .45 : c * .85, 1.); }
      else { vec2 q = floor(vQ * 6.) - 2.5; float r = max(abs(q.x), abs(q.y)); float k = r < 1. ? 1. : r < 2. && abs(abs(q.x) - abs(q.y)) > .5 ? .3 : 0.; if (k * vI.w < .03) discard; gl_FragColor = vec4(vec3(.85, 1.35, .4), k * vI.w); } }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; return o;
}
const FLY = { village: 1, forest: 1, bridge: 1, plains: 0, hollow: 0, ruins: 1 };
// L: { smoke: [...], halos: [[x, y, z, size]] } gathered while the props were built
export function addLife(scene, id, m, lights, L, mats, anim, r) {
  if (L.smoke.length) scene.add(smoke(L.smoke));
  if (id in FLY) { const S = m.props.filter(p => p.type === 'flowers').map(p => [p.x, (m.at(p.x | 0, p.z | 0) || { h: 0 }).h, p.z]); for (let i = 0; S.length < 22 && i < 200; i++) { const x = r() * m.W | 0, z = r() * m.D | 0, c = m.at(x, z); if (c && c.t === 'g' && !c.blk && c.h > -2) S.push([x + .5, c.h, z + .5]); } if (S.length) scene.add(creatures(S, FLY[id])); }
  const hm = new THREE.SpriteMaterial({ map: glowTex('rgba(255,186,96,0.75)', 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, opacity: 0 }); for (const [x, y, z, s] of L.halos) { const o = new THREE.Sprite(hm); o.position.set(x, y, z); o.scale.set(s, s, 1); scene.add(o); }
  const ls = lights.map((l, i) => ({ l, k: l.userData.kind || 'lamp', b: l.intensity, s: i * 3.7 + 1 })), off = new THREE.Color('#8f8b7c'), on = new THREE.Color('#ffd890'), dk = new THREE.Color('#30343e'); let lamp = 0, night = 0;
  scene.userData.life = { paint(a, n) { lamp = a; night = n; mats.glowL.color.copy(off).lerp(dk, n).lerp(on, a); } };
  anim.push((dt, t) => { LIFE.uT.value = t; for (const q of ls) { const f = 1 + .05 * Math.sin(t * 7.1 + q.s) + .04 * Math.sin(t * 12.7 + q.s * 2) + (q.k === 'forge' ? .12 * Math.sin(t * 4.3) * Math.sin(t * 1.9) : 0); q.l.intensity = q.b * f * (q.k === 'forge' ? .55 + .45 * LIFE.uGlow.value : lamp * (.75 + .5 * night)); } hm.opacity = lamp * (.12 + .5 * LIFE.uGlow.value) * (.97 + .03 * Math.sin(t * 8.3)); });
}
