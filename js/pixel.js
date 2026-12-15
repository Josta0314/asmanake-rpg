// Pixel-art canvas helpers: hue-shifted ramps, dithered sphere/cylinder shading, selective outlines.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
export function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const unpack = c => [c & 255, c >> 8 & 255, c >> 16 & 255, c >>> 24];
export function col(hex, a = 255) { const [r, g, b] = hex2rgb(hex); return pack(r, g, b, a); }
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
function hsl2rgb(h, s, l) { h = ((h % 1) + 1) % 1; if (s === 0) return [l, l, l].map(v => Math.round(v * 255)); const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)); }
function towardHue(h, target, amt) { let d = target - h; if (d > .5) d -= 1; if (d < -.5) d += 1; return h + d * amt; }
// 5-step ramp: darkest..lightest, shadows shift toward blue/violet, highlights toward warm yellow.
export function ramp(hex, spread = 1) {
  const [r, g, b] = hex2rgb(hex); const [h, s, l] = rgb2hsl(r, g, b);
  const steps = [-.27, -.14, 0, .11, .21];
  return steps.map(o => {
    const oo = o * spread; const nh = oo < 0 ? towardHue(h, .7, -oo * .35) : towardHue(h, .13, oo * .3);
    const ns = Math.max(0, Math.min(1, s + (oo < 0 ? .06 : -.08) * Math.abs(oo) * 4));
    const nl = Math.max(.02, Math.min(.97, l + oo));
    const [R, G, B] = hsl2rgb(nh, ns, nl); return pack(R, G, B);
  });
}
export function shade(c, f) { const [r, g, b, a] = unpack(c); return pack(Math.min(255, r * f) | 0, Math.min(255, g * f) | 0, Math.min(255, b * f) | 0, a); }
export function mix(c1, c2, t) { const a = unpack(c1), b = unpack(c2); return pack(...[0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)), 255); }

export class PX {
  constructor(w, h) { this.w = w | 0; this.h = h | 0; this.d = new Uint32Array(this.w * this.h); }
  set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = Math.floor(y); j < Math.floor(y + h); j++) for (let i = Math.floor(x); i < Math.floor(x + w); i++) this.set(i, j, c); }
  ell(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry; if (nx * nx + ny * ny <= 1) this.set(x, y, c); } }
  // dithered sphere shading
  shEll(cx, cy, rx, ry, R, o = {}) {
    const lx = o.lx ?? -.45, ly = o.ly ?? -.6, dz = o.dither ?? .45, bias = o.bias ?? 0;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry, d2 = nx * nx + ny * ny; if (d2 > 1) continue;
      if (o.clip && !o.clip(x, y)) continue;
      const nz = Math.sqrt(1 - d2); let lit = lx * nx + ly * ny + .68 * nz + bias;
      let t = (lit * .5 + .5) * R.length + (BAYER[(y & 3) * 4 + (x & 3)] - .5) * dz;
      this.set(x, y, R[Math.max(0, Math.min(R.length - 1, Math.floor(t)))]);
    }
  }
  // vertical cylinder shading box
  shBox(x, y, w, h, R, o = {}) {
    const bias = o.bias ?? 0;
    for (let j = Math.floor(y); j < Math.floor(y + h); j++) for (let i = Math.floor(x); i < Math.floor(x + w); i++) {
      const nx = ((i + .5) - (x + w / 2)) / (w / 2), ny = ((j + .5) - y) / h * 2 - 1;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx)); const lit = -.5 * nx - .28 * ny + .62 * nz + bias;
      const t = (lit * .5 + .5) * R.length + (BAYER[(j & 3) * 4 + (i & 3)] - .5) * .45;
      this.set(i, j, R[Math.max(0, Math.min(R.length - 1, Math.floor(t)))]);
    }
  }
  line(x0, y0, x1, y1, c, wd = 1) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)); for (let k = 0; k <= n; k++) { const t = k / n; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; if (wd <= 1) this.set(x, y, c); else this.ell(x, y, wd / 2, wd / 2, c); } }
  shLine(x0, y0, x1, y1, r0, R, r1 = r0, o) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let k = 0; k <= n; k++) { const t = k / n; this.shEll(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t, r0 + (r1 - r0) * t, R, o); } }
  poly(pts, c) {
    let minY = Infinity, maxY = -Infinity; for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) { const yc = y + .5; const xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
  }
  shPoly(pts, R, o = {}) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0); const bias = o.bias ?? 0;
    this.poly(pts, (x, y) => { const lit = -(x - cx) / w * .9 - (y - cy) / h * 1.1 + bias; const t = (lit * .5 + .5) * R.length + (BAYER[(y & 3) * 4 + (x & 3)] - .5) * .45; return R[Math.max(0, Math.min(R.length - 1, Math.floor(t)))]; });
  }
  // modify existing opaque pixels
  each(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = y * this.w + x; const c = this.d[i]; if (c) { const n = fn(x, y, c); if (n !== undefined) this.d[i] = n; } } }
  outline(f = .38, solid = null) {
    const src = this.d.slice(); const w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[y * w + x]) continue; let nb = 0;
      if (x > 0 && src[y * w + x - 1]) nb = src[y * w + x - 1]; else if (x < w - 1 && src[y * w + x + 1]) nb = src[y * w + x + 1]; else if (y > 0 && src[(y - 1) * w + x]) nb = src[(y - 1) * w + x]; else if (y < h - 1 && src[(y + 1) * w + x]) nb = src[(y + 1) * w + x];
      if (nb) this.d[y * w + x] = solid || shade(nb, f);
    }
    return this;
  }
  blit(src, ox, oy) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const c = src.d[y * src.w + x]; if (c) this.set(x + ox, y + oy, c); } }
  toCanvas() { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const ctx = c.getContext('2d'); const id = ctx.createImageData(this.w, this.h); id.data.set(new Uint8ClampedArray(this.d.buffer.slice(0))); ctx.putImageData(id, 0, 0); return c; }
  silhouette(c = pack(255, 255, 255)) { const p = new PX(this.w, this.h); for (let i = 0; i < this.d.length; i++) if (this.d[i]) p.d[i] = c; return p; }
}
export function seeded(seed) { let s = seed >>> 0 || 7; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
