// The logo, forged from the plain title text: every stroke is ground to a ridge like a blade and lit as metal. If anything fails, the plain text stays.
const PX = 250, TRACK = .035;
// distance to the nearest pixel where inside(i) is false (Felzenszwalb & Huttenlocher)
function edt(W, H, inside) {
  const D = new Float32Array(W * H), n = Math.max(W, H), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const line = (o, s, len) => { for (let i = 0; i < len; i++) f[i] = D[o + i * s]; let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < len; q++) { let x; do { const p = v[k]; x = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); } while (x <= z[k] && --k >= 0); k++; v[k] = q; z[k] = x; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; D[o + q * s] = d * d + f[v[k]]; } };
  for (let i = 0; i < D.length; i++) D[i] = inside(i) ? 1e9 : 0; for (let x = 0; x < W; x++) line(x, W, H); for (let y = 0; y < H; y++) line(y * W, 1, W); for (let i = 0; i < D.length; i++) D[i] = Math.sqrt(D[i]); return D;
}
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const ramp = (S, u) => { for (let i = 1; i < S.length; i++) if (u <= S[i][0]) return mix(S[i - 1][1], S[i][1], (u - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); return S[S.length - 1][1]; };
// what the metal mirrors, from the ground (0) to the sky (1)
const METAL = {
  silver: { env: [[0, [22, 26, 52]], [.3, [66, 78, 116]], [.46, [112, 126, 164]], [.54, [196, 208, 232]], [.72, [236, 243, 255]], [1, [255, 255, 255]]], warm: [255, 176, 120], rim: [226, 190, 118], dark: [10, 12, 34] },
  gold: { env: [[0, [62, 24, 6]], [.28, [132, 66, 14]], [.46, [190, 112, 28]], [.54, [240, 186, 84]], [.74, [255, 228, 150]], [1, [255, 252, 226]]], warm: [255, 120, 60], rim: [255, 232, 170], dark: [34, 12, 6] },
};
function forge(text, kind) {
  const M = METAL[kind], c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), font = `700 ${PX}px Cinzel, serif`; x.font = font; const w = s => x.measureText(s).width, pos = []; let at = 0; for (let i = 0; i < text.length; i++) { pos.push(at); at += (i < text.length - 1 ? w(text[i] + text[i + 1]) - w(text[i + 1]) : w(text[i])) + TRACK * PX; }
  const m = x.measureText(text), A = m.fontBoundingBoxAscent / PX, B = m.fontBoundingBoxDescent / PX, pad = Math.round(PX * .1), cap = m.actualBoundingBoxAscent, W = c.width = Math.ceil(at) + pad * 2, H = c.height = Math.ceil(cap + m.actualBoundingBoxDescent) + pad * 2, base = pad + cap;
  x.font = font; x.fillStyle = '#fff'; [...text].forEach((ch, i) => x.fillText(ch, pad + pos[i], base)); const im = x.getImageData(0, 0, W, H), p = im.data, al = new Uint8Array(W * H); for (let i = 0; i < al.length; i++) al[i] = p[i * 4 + 3];
  const IN = edt(W, H, i => al[i] > 127), OUT = edt(W, H, i => al[i] <= 127), K = new Float32Array(W * H); // a soft copy of the ridge keeps the planes clean
  { const R = 3, T = new Float32Array(W * H); K.set(IN); for (let n = 0; n < 2; n++) { for (let y = 0; y < H; y++) { let a = 0; for (let q = -R; q < W; q++) { a += q + R < W ? K[y * W + q + R] : 0; if (q - R - 1 >= 0) a -= K[y * W + q - R - 1]; if (q >= 0) T[y * W + q] = a / (R * 2 + 1); } } for (let q = 0; q < W; q++) { let a = 0; for (let y = -R; y < H; y++) { a += y + R < H ? T[(y + R) * W + q] : 0; if (y - R - 1 >= 0) a -= T[(y - R - 1) * W + q]; if (y >= 0) K[y * W + q] = a / (R * 2 + 1); } } } }
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, rows = Float32Array.from({ length: H }, r), brush = new Float32Array(W); let b = 0;
  for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
    const i = y * W + q, o = i * 4; brush[q] = b = b * .93 + (r() - .5) * .07 * 5 * .5; let C = M.dark, a = 0; const d = IN[i], e = OUT[i];
    if (d > 0) {
      let gx = (K[i + 1] || 0) - (K[i - 1] || 0), gy = (K[i + W] || 0) - (K[i - W] || 0); const l = Math.hypot(gx, gy), flat = 1 - ss(.15, 1.1, l); gx /= Math.max(l, .6); gy /= Math.max(l, .6);
      const up = .5 - gy * .34 - gx * .16 + flat * .1, v = (y - pad) / (H - pad * 2); let u = Math.max(0, Math.min(1, up + (.5 - v) * .2 + brush[q] * .1 + (rows[y] - .5) * .035)); C = ramp(M.env, u); C = mix(C, M.warm, Math.max(0, gy) * ss(.45, 1, v) * .3); // the last light of the horizon from below
      C = mix(C, [255, 255, 255], flat * ss(8, 16, d) * .55); const rim = 1 - ss(1.5, 5, d); C = mix(C, gy < -.2 || gx < -.5 ? [255, 255, 255] : M.env[1][1], rim * .75); a = 1; // sharp ridge, bright upper edge
    } else if (e < 13) { const t = ss(3, 4.5, e) * (1 - ss(7.5, 9, e)); C = mix(M.dark, mix(M.rim, M.dark, ss(0, 1, (y - pad) / (H - pad * 2)) * .62), t); a = 1 - ss(10.5, 13, e); }
    p[o] = C[0]; p[o + 1] = C[1]; p[o + 2] = C[2]; p[o + 3] = a * 255;
  }
  x.putImageData(im, 0, 0); return { c, left: pad / PX, top: (.98 + A - B) / 2 - base / PX, w: W / PX, h: H / PX };
}
export async function forgeLogo(root) {
  try {
    if (document.fonts) await Promise.race([document.fonts.load(`700 ${PX}px Cinzel`, 'FALINEG'), new Promise(r => setTimeout(r, 4000))]);
    for (const [sel, kind] of [['.fl-silver', 'silver'], ['.fl-gold', 'gold']]) { const el = root.querySelector(sel); if (!el || el.classList.contains('forged')) continue; const f = forge(el.textContent.trim(), kind), url = f.c.toDataURL(), box = `left:${-f.left}em;top:${f.top}em;width:${f.w}em;height:${f.h}em;`; f.c.style.cssText = box; const g = document.createElement('i'); g.className = 'gleam'; g.style.cssText = box + `-webkit-mask-image:url(${url});mask-image:url(${url});`; el.append(f.c, g); el.classList.add('forged'); }
  } catch (e) { console.warn('logo stays plain', e); }
}
