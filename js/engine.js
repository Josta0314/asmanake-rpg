// Renderer + HD-2D post stack (depth-of-field, bloom, colour grade), sky, sprite actors, particles.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { canvasTex, glowTex } from './textures.js';
import { FW, FH, FRAMES, DIRS } from './sprites.js';
import { sunDepth } from './daylight.js';
import { DofPass, prepareScene } from './atmos.js';
import { shadowCache, crispOutput, Pace, STILL } from './perf.js';
export const GFX = { shadow: 2048, pbr: true, mirror: .5, lights: 5, fx: 1, grass: 1, inner: 1, part: 0 }; // size of the shadow picture, read when a region is built

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, tint: { value: new THREE.Color(1, 1, 1) }, sat: { value: 1.1 }, contrast: { value: 1.06 }, vig: { value: .42 }, time: { value: 0 }, lift: { value: new THREE.Color(0, 0, 0) }, flash: { value: 0 }, flashCol: { value: new THREE.Color(1, 1, 1) }, ca: { value: .003 }, split: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  // HD-2D grade: lens fringe toward the corners, cool shadows / warm highlights (split toning), soft S-curve, saturation, tint, vignette, fine grain
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 tint; uniform float sat,contrast,vig,time,flash,ca,split; uniform vec3 lift,flashCol; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec2 dd=vUv-.5; float r2=dot(dd,dd); vec4 c=texture2D(tDiffuse,vUv); vec3 col=c.rgb;
    if (ca>0.) { col.r=texture2D(tDiffuse,vUv-dd*ca*r2*4.).r; col.b=texture2D(tDiffuse,vUv+dd*ca*r2*4.).b; }
    float l=dot(col,vec3(.299,.587,.114));
    col=mix(col,col*vec3(.95,.985,1.05),(1.-smoothstep(0.,.42,l))*.35*split); col=mix(col,col*vec3(1.07,1.01,.9),smoothstep(.5,1.,l)*.32*split);
    col=mix(vec3(l),col,sat); col=(col-.18)*contrast+.18; /* middle grey is .18 in linear light; .5 crushed every dark colour to black */ vec3 q=clamp(col,0.,1.); col=max(vec3(0.),col+(q*q*(3.-2.*q)-q)*.18); /* the curve is only valid in 0…1: brighter values used to turn negative and show as neon colours */ col*=tint; col+=lift*(1.-l);
    vec2 d=vUv-.5; d.x*=1.25; float v=smoothstep(.85,.25,length(d)); col*=mix(1.-vig,1.,v);
    col+= (h(vUv*vec2(1920.,1080.)+time)-.5)*.025; col=mix(col,flashCol,flash);
    gl_FragColor=vec4(col,c.a); }`
};

export class Engine {
  constructor(el) {
    this.el = el;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 3)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; shadowCache(r, () => this.quality === 'high' ? 1 : 2); this.pace = new Pace(); // the canvas has the screen's own pixels; how large the world is drawn is a separate matter (inner)
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(r.domElement);
    this.camera = new THREE.PerspectiveCamera(30, 1, .3, 600);
    this.scene = new THREE.Scene();
    this.composer = new EffectComposer(r); for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) t.depthTexture = new THREE.DepthTexture(t.width, t.height); this.focusD = 20;
    this.rp = new RenderPass(this.scene, this.camera); this.composer.addPass(this.rp);
    this.dof = new DofPass(); this.dof.enabled = false; this.composer.addPass(this.dof);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .55, .5, .82); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader); this.composer.addPass(this.grade);
    this.out = new OutputPass(); crispOutput(this.out); this.composer.addPass(this.out);
    this.shake = 0; this.quality = 'high';
    addEventListener('resize', () => this.resize()); this.resize();
  }
  setQuality(q) {
    this.quality = q; const r = this.renderer;
    this.pace.reset(); GFX.lights = q === 'low' ? 2 : q === 'medium' ? 4 : 5; GFX.fx = q === 'low' ? .45 : q === 'medium' ? .75 : 1; GFX.grass = q === 'low' ? .6 : 1; GFX.part = q === 'low' || (q === 'medium' && matchMedia('(pointer: coarse)').matches) ? 24 : 0;
    this.bloom.enabled = q !== 'low'; GFX.shadow = q === 'low' ? 1024 : 2048; GFX.pbr = q !== 'low'; GFX.mirror = q === 'high' ? .5 : q === 'medium' ? .35 : 0; r.shadowMap.enabled = true; this.grade.uniforms.ca.value = q === 'high' ? .003 : 0; this.resize();
  }
  setAuto(on) { if (on === this.pace.on) return; this.pace.on = on; this.pace.reset(); this.resize(); }
  // kind: null (all sharp) · 'play' (only the far edge and things right at the lens) · 'scene' (miniature look of staged shots) · 'menu'
  setDof(kind) { const d = this.dof, f = this.focusD; d.enabled = !!kind && this.quality !== 'low'; if (!d.enabled) return; const K = { play: [.28, .5, .0022], scene: [.22, .26, .0042], menu: [.14, .16, .0045], vista: [.42, 400, .004] }[kind]; d.near = f * K[0]; d.far = f * K[1]; d.max = K[2]; d.focus = f; }
  use(scene, camera) { this.scene = scene; this.camera = camera || this.camera; this.rp.scene = scene; this.rp.camera = this.camera; this.dof.camera = this.camera; this.camera.layers.enable(STILL); this.pace.rest(); this.resize(); }
  resize() { const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight; const D = devicePixelRatio, k = GFX.inner = Math.min(D, { low: 1, medium: 1.25, high: 1.5 }[this.quality] || 1.5) * this.pace.k, r = this.renderer; r.setPixelRatio(Math.min(D, 3)); r.setSize(w, h); this.composer._pixelRatio = 1; this.composer.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); const t = this.composer.renderTarget1; r._inner = [t.width, t.height]; this.out.material.uniforms.uIn.value.set(t.width, t.height); this.out.material.uniforms.uK.value = Math.max(1, r.domElement.width / t.width); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  look({ tint, sat, contrast, vig, lift } = {}) { const u = this.grade.uniforms; if (tint) u.tint.value.set(tint); if (sat !== undefined) u.sat.value = sat; if (contrast !== undefined) u.contrast.value = contrast; if (vig !== undefined) u.vig.value = vig; u.lift.value.set(lift || '#000000'); }
  focus(dist) { this.focusD = dist; }
  flash(v, c = '#ffffff') { this.grade.uniforms.flash.value = v; this.grade.uniforms.flashCol.value.set(c); }
  render(dt) {
    if (this.pace.tick(performance.now())) this.resize();
    const u = this.grade.uniforms; u.time.value = (u.time.value + dt * 37) % 1000; if (u.flash.value > 0) u.flash.value = Math.max(0, u.flash.value - dt * 3);
    let sx = 0, sy = 0; if (this.shakeOn === false) this.shake = 0; if (this.shake > 0) { sx = (Math.random() - .5) * this.shake; sy = (Math.random() - .5) * this.shake; this.shake = Math.max(0, this.shake - dt * 2.5); }
    this.camera.position.x += sx; this.camera.position.y += sy;
    this.dof.focus = this.focusD; prepareScene(this.renderer, this.scene, this.camera, this.focusD, GFX.mirror);
    this.composer.render(dt);
    this.camera.position.x -= sx; this.camera.position.y -= sy;
  }
}

// ---------- Sky dome ----------
export function makeSky(top, mid, bot, sunDir, sunCol = '#fff2d0') {
  const g = new THREE.SphereGeometry(400, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bot) }, sun: { value: new THREE.Vector3(...sunDir).normalize() }, sunCol: { value: new THREE.Color(sunCol) } },
    vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top,mid,bot,sun,sunCol; varying vec3 vP; void main(){ float y=vP.y; vec3 c= y>0.? mix(mid,top,pow(y,.6)) : mix(mid,bot,pow(-y,.5)); float s=max(dot(vP,sun),0.); c+=sunCol*(pow(s,600.)*2.+pow(s,12.)*.35); gl_FragColor=vec4(c,1.); }` });
  const s = new THREE.Mesh(g, m); s.renderOrder = -10; return s;
}

// ---------- pixel sprite actor ----------
const SPR_PX = .05;
export class Actor {
  constructor(sheet, { lean = .5 } = {}) {
    this.tex = canvasTex(sheet);
    const w = FW * SPR_PX, h = FH * SPR_PX;
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - .05, 0);
    this.uv = g.attributes.uv;
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, alphaTest: .5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = false;
    this.mesh.customDepthMaterial = sunDepth(this.tex, .5);
    this.group = new THREE.Group(); this.group.add(this.mesh); this.mesh.rotation.x = -lean;
    const blob = new THREE.Mesh(new THREE.CircleGeometry(.36, 16), new THREE.MeshBasicMaterial({ map: glowTex('rgba(0,0,0,0.55)', 64), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = .03; blob.scale.set(1, .6, 1); this.group.add(blob); this.blob = blob;
    this.dir = 'down'; this.flip = false; this.frame = 'idle0'; this.setFrame('down', 'idle0', false);
  }
  setSheet(sheet) { this.tex.image = sheet; this.tex.needsUpdate = true; }
  setFrame(dir, frame, flip) {
    if (dir === this.dir && frame === this.frame && flip === this.flip && this._init) return; this._init = true;
    this.dir = dir; this.frame = frame; this.flip = flip;
    const cols = FRAMES.length, rows = DIRS.length; const fi = FRAMES.indexOf(frame), ri = DIRS.indexOf(dir);
    let u0 = fi / cols, u1 = (fi + 1) / cols; const v1 = 1 - ri / rows, v0 = 1 - (ri + 1) / rows; if (flip) [u0, u1] = [u1, u0];
    const a = this.uv.array; a[0] = u0; a[1] = v1; a[2] = u1; a[3] = v1; a[4] = u0; a[5] = v0; a[6] = u1; a[7] = v0; this.uv.needsUpdate = true;
  }
}

// ---------- particles ----------
const PV = `attribute float size; attribute vec4 pcol; varying vec4 vC; uniform float scale; void main(){ vC=pcol; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/(-mv.z); gl_Position=projectionMatrix*mv; }`;
const PF = `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb,vC.a*t.a); if(gl_FragColor.a<.01) discard; }`;
export class Particles {
  constructor(max = 600, { additive = true, tex = null } = {}) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.age = new Float32Array(max); this.g = new Float32Array(max); this.s0 = new Float32Array(max); this.a0 = new Float32Array(max); this.drag = new Float32Array(max);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('pcol', new THREE.BufferAttribute(this.col, 4)); geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex || glowTex('#ffffff', 64, .15) }, scale: { value: 300 } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.geo = geo;
  }
  emit(x, y, z, vx, vy, vz, life, size, color, { g = 0, drag = 0, alpha = 1 } = {}) {
    if (this.n >= this.max) return; const i = this.n++; const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    this.pos.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.age[i] = 0; this.s0[i] = size; this.size[i] = size; this.g[i] = g; this.drag[i] = drag; this.a0[i] = alpha;
    this.col.set([c.r, c.g, c.b, alpha], i * 4);
  }
  burst(x, y, z, n, { speed = 3, life = .6, size = .3, color = '#ffffff', g = -6, spread = 1, up = .5, z0 = .4 } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = speed * (.4 + Math.random() * .8); this.emit(x, y, z + (Math.random() - .5) * z0, Math.cos(a) * s * spread, Math.sin(a) * s + up * speed, (Math.random() - .5) * s * .6, life * (.6 + Math.random() * .6), size * (.6 + Math.random() * .8), color, { g, drag: 1.5 }); }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { const j = --this.n; if (i !== j) { for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[j * 3 + k]; this.v[i * 3 + k] = this.v[j * 3 + k]; } for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[j * 4 + k]; this.life[i] = this.life[j]; this.age[i] = this.age[j]; this.s0[i] = this.s0[j]; this.g[i] = this.g[j]; this.a0[i] = this.a0[j]; this.drag[i] = this.drag[j]; } i--; continue; }
      const d = Math.max(0, 1 - this.drag[i] * dt); this.v[i * 3] *= d; this.v[i * 3 + 1] = this.v[i * 3 + 1] * d + this.g[i] * dt; this.v[i * 3 + 2] *= d;
      this.pos[i * 3] += this.v[i * 3] * dt; this.pos[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const t = this.age[i] / this.life[i]; this.col[i * 4 + 3] = this.a0[i] * (t < .15 ? t / .15 : 1 - (t - .15) / .85); this.size[i] = this.s0[i];
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.pcol.needsUpdate = true; this.geo.attributes.size.needsUpdate = true; this.geo.setDrawRange(0, this.n);
  }
  setScale(h) { this.mat.uniforms.scale.value = h * .9 * GFX.inner; }
}

// ---------- weather (wrapping field around a focus point) ----------
export class Weather {
  constructor(kind, count = 500) {
    this.kind = kind; this.n = kind === 'none' ? 0 : Math.round(count * GFX.fx); const add = kind !== 'snow' && kind !== 'ash' && kind !== 'leaves' && kind !== 'rain';
    this.p = new Particles(Math.max(1, this.n), { additive: add, tex: glowTex('#ffffff', 32, kind === 'rain' ? .6 : .2) });
    this.box = [44, 18, 34]; this.seed = [];
    const C = { snow: '#ffffff', ash: '#6a6070', motes: '#fff2c0', fireflies: '#d8ff8a', embers: '#ff9a40', dust: '#e8c890', wind: '#ffffff', mist: '#ffffff', shafts: '#fff6d0', rain: '#a8c0e0', leaves: '#8ab04a' }[kind] || '#ffffff';
    for (let i = 0; i < this.n; i++) {
      const x = (Math.random() - .5) * this.box[0], y = Math.random() * this.box[1], z = (Math.random() - .5) * this.box[2];
      const size = { snow: .16, ash: .14, motes: .1, fireflies: .2, embers: .14, dust: .1, wind: .06, mist: 1.6, shafts: .09, rain: .06, leaves: .14 }[kind] || .1;
      this.p.emit(x, y, z, 0, 0, 0, 1e9, size * (.6 + Math.random() * .8), C, { alpha: kind === 'mist' ? .032 : kind === 'wind' ? .35 : .85 });
      this.seed.push(Math.random() * 100);
    }
    this.t = 0; this.center = new THREE.Vector3();
  }
  update(dt, center, wind = 0) {
    this.t += dt; const P = this.p; const [bx, by, bz] = this.box; const k = this.kind;
    for (let i = 0; i < this.n; i++) {
      const s = this.seed[i]; let vx = 0, vy = 0, vz = 0;
      if (k === 'snow') { vy = -1.1; vx = Math.sin(this.t + s) * .4 + wind * .15; }
      else if (k === 'rain') { vy = -14; vx = wind * .5; }
      else if (k === 'ash') { vy = -.4; vx = Math.sin(this.t * .5 + s) * .3; }
      else if (k === 'embers') { vy = .9 + Math.sin(s) * .3; vx = Math.sin(this.t * 1.3 + s) * .5; }
      else if (k === 'fireflies' || k === 'motes' || k === 'shafts') { vx = Math.sin(this.t * .7 + s) * .25; vy = Math.cos(this.t * .6 + s * 1.3) * .18; vz = Math.sin(this.t * .5 + s * 2) * .2; }
      else if (k === 'dust') { vx = 1.2 + Math.sin(s) * .5 + wind * .2; vy = Math.sin(this.t + s) * .1; }
      else if (k === 'wind') { vx = 9 + wind; vy = Math.sin(this.t * 2 + s) * .3; }
      else if (k === 'leaves') { vx = .8 + Math.sin(this.t + s) * .6; vy = -.7; }
      else if (k === 'mist') { vx = .25; }
      let x = P.pos[i * 3] + vx * dt, y = P.pos[i * 3 + 1] + vy * dt, z = P.pos[i * 3 + 2] + vz * dt;
      const rx = x - center.x, rz = z - center.z;
      if (rx < -bx / 2) x += bx; if (rx > bx / 2) x -= bx; if (rz < -bz / 2) z += bz; if (rz > bz / 2) z -= bz;
      if (y < center.y - 2) y += by; if (y > center.y + by - 2) y -= by;
      P.pos[i * 3] = x; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z;
      if (k === 'fireflies') P.col[i * 4 + 3] = .5 + .5 * Math.sin(this.t * 3 + s * 5);
    }
    P.geo.attributes.position.needsUpdate = true; P.geo.attributes.pcol.needsUpdate = true; P.geo.setDrawRange(0, this.n);
  }
}
