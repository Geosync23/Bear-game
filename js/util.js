// Shared helpers: seeded randomness, noise, palettes and a tiny pixel buffer.

export function rng(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, s = 0, oct = 3) {
  let a = 0, amp = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    a += amp * vnoise(x, y, s + i * 17);
    n += amp; amp *= 0.5; x *= 2; y *= 2;
  }
  return a / n;
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
export const bayer = (x, y) => B4[(x & 3) + ((y & 3) << 2)];

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// colours are packed 0xRRGGBB ints
export const rgb = h => parseInt(h.slice(1), 16);
export const ramp = arr => arr.map(rgb);
export const css = c => '#' + c.toString(16).padStart(6, '0');
export function mix(c1, c2, t) {
  const r = lerp((c1 >> 16) & 255, (c2 >> 16) & 255, t);
  const g = lerp((c1 >> 8) & 255, (c2 >> 8) & 255, t);
  const b = lerp(c1 & 255, c2 & 255, t);
  return (r << 16) | (g << 8) | (b | 0);
}
export function tint(c, m) {
  return (clamp(((c >> 16) & 255) * m[0], 0, 255) << 16) | (clamp(((c >> 8) & 255) * m[1], 0, 255) << 8) | (clamp((c & 255) * m[2], 0, 255) | 0);
}

// pick a ramp entry for value v in 0..1, optionally ordered-dithered
export function tone(r, v, x, y, dither) {
  const n = r.length;
  let f = clamp(v) * (n - 1);
  let i = Math.floor(f);
  // `dither` is the width of the blended band between two tones (true = full ordered dither)
  if (dither) { if (f - i > 0.5 + (bayer(x, y) - 0.5) * (dither === true ? 1 : dither)) i++; } else if (f - i >= 0.5) i++;
  return r[i > n - 1 ? n - 1 : i];
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  return c;
}

// Sprite buffer: -1 is transparent.
export class Buf {
  constructor(w, h) {
    this.w = w | 0; this.h = h | 0;
    this.d = new Int32Array(this.w * this.h).fill(-1);
  }
  px(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[x + y * this.w] = c;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.d[x + y * this.w];
  }
  line(x0, y0, x1, y1, c, th = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      for (let a = 0; a < th; a++) this.px(x + a, y, c);
    }
  }
  outline(c) {
    const { w, h, d } = this, add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (d[x + y * w] !== -1) continue;
      if (this.get(x - 1, y) !== -1 || this.get(x + 1, y) !== -1 || this.get(x, y - 1) !== -1 || this.get(x, y + 1) !== -1) add.push(x + y * w);
    }
    for (const i of add) d[i] = c;
    return this;
  }
  blit(o, ox = 0, oy = 0) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
      const c = o.d[x + y * o.w];
      if (c !== -1) this.px(x + ox, y + oy, c);
    }
    return this;
  }
  toCanvas() {
    const cv = makeCanvas(this.w, this.h), ctx = cv.getContext('2d');
    const im = ctx.createImageData(this.w, this.h), p = im.data;
    for (let i = 0; i < this.d.length; i++) {
      const c = this.d[i];
      if (c === -1) continue;
      p[i * 4] = (c >> 16) & 255; p[i * 4 + 1] = (c >> 8) & 255; p[i * 4 + 2] = c & 255; p[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    return cv;
  }
}

// Canvas with a dithered, low-alpha gradient (rays, fog, vignette) so overlays stay pixel-art.
export function ditherLayer(w, h, fn, color, levels = 4, maxA = 110) {
  const cv = makeCanvas(w, h), ctx = cv.getContext('2d');
  const im = ctx.createImageData(w, h), p = im.data;
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = clamp(fn(x, y)) * levels;
    let l = Math.floor(a);
    if (a - l > 0.5 + (bayer(x, y) - 0.5) * 0.45) l++;
    if (!l) continue;
    const i = (x + y * w) * 4;
    p[i] = r; p[i + 1] = g; p[i + 2] = b; p[i + 3] = l / levels * maxA;
  }
  ctx.putImageData(im, 0, 0);
  return cv;
}
