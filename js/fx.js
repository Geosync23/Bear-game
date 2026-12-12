// Small effects: water that answers a bear (splash crowns, rings, wakes, spray, drips),
// dust and petals kicked up underfoot, paw prints in the mud, hearts, Zs and breath.
// Everything lives in fixed pools, so nothing is allocated while the game runs.
//   G.fx.splash(x, y, size)   a crown of droplets and spreading rings (size 1 = the mother)
//   G.fx.ripple(x, y, size)   one quiet ring
//   G.fx.dust(x, y, n)        a puff of trail dust
//   G.fx.burst(x, y, kind, n, z)  'water' | 'dust' | 'leaf' | 'petal' | 'star' | 'dirt'
//   G.fx.heart(x, y, z)  G.fx.zzz(x, y, z)  G.fx.puff(x, y, z)  G.fx.note(x, y, z)
//   G.fx.wake(x, y, yaw, size)  G.fx.spray(x, y, yaw, size)  G.fx.drip(x, y, z)  G.fx.track(x, y, yaw, size)
import { css } from './util.js';

const TAU = Math.PI * 2;
const pool = (n, f) => { const a = []; for (let i = 0; i < n; i++) a.push(f()); a.n = 0; return a; };
const UC = Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * TAU), Math.sin(i / 48 * TAU)]);

export function install(G) {
  const W = G.world, ysc = W.ysc, R = W.R;
  const WATER = ['#ffffff', '#d8f0ff', '#a0d8f4', '#6cb8ec'], DUST = ['#f6d080', '#dca458', '#b47a40'], LEAF = ['#82c947', '#55ab3e', '#b6e257', '#348a37'], DIRT = ['#5e3a22', '#885630', '#3a2418'];
  const PETAL = (W.P.flowers || []).map(css).concat(['#ffffff']);
  // droplets and flecks: ballistic pixels. kind 0 water, 1 dry
  const drops = pool(280, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 0, c: '', s: 1, g: 0, k: 0 }));
  const rings = pool(72, () => ({ x: 0, y: 0, t: 0, life: 0, r0: 0, r1: 0, a: 1 }));
  const foam = pool(110, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0 }));
  const puffs = pool(48, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, t: 0, life: 0, c: '', r: 1 }));
  const glyphs = pool(28, () => ({ x: 0, y: 0, z: 0, t: 0, life: 0, k: 0, ph: 0 }));
  const tracks = pool(70, () => ({ x: 0, y: 0, t: 99, s: 1, dx: 0, dy: 0 }));
  let ti = 0, vcx = 0, vcy = 0, vW = 0, vH = 0;
  const take = p => p.n < p.length ? p[p.n++] : p[(R() * p.length) | 0];
  const sweep = (p, dt) => { for (let i = p.n - 1; i >= 0; i--) { const e = p[i]; e.t += dt; if (e.t > e.life) { p[i] = p[--p.n]; p[p.n] = e; } } };
  const wet = (x, y) => W.kindAt(x, y) === 2;

  const drop = (x, y, z, vx, vy, vz, life, c, s = 1, g = 150, k = 0) => { const d = take(drops); d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz; d.t = 0; d.life = life; d.c = c; d.s = s; d.g = g; d.k = k; };
  const ring = (x, y, r0, r1, life, delay = 0, a = 1) => { const r = take(rings); r.x = x; r.y = y; r.r0 = r0; r.r1 = r1; r.life = life; r.t = -delay; r.a = a; };
  const fleck = (x, y, vx, vy, life) => { const f = take(foam); f.x = x; f.y = y; f.vx = vx; f.vy = vy; f.t = 0; f.life = life; };
  const puffOf = (x, y, z, vx, vy, life, c, r) => { const p = take(puffs); p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.t = 0; p.life = life; p.c = c; p.r = r; };
  const glyph = (x, y, z, k, life) => { const g = take(glyphs); g.x = x; g.y = y; g.z = z; g.k = k; g.t = 0; g.life = life; g.ph = R() * 9; };

  const F = G.fx = {
    splash(x, y, size = 1) {
      const n = Math.round(9 + 13 * size);
      for (let i = 0; i < n; i++) { // the crown: a ring of drops thrown up and out
        const a = (i + R() * 0.7) / n * TAU, s = (13 + R() * 17) * (0.55 + size * 0.5);
        drop(x + Math.cos(a) * 2, y + Math.sin(a) * 2 * ysc, 1, Math.cos(a) * s, Math.sin(a) * s * ysc, (52 + R() * 44) * (0.6 + size * 0.45), 0.5 + R() * 0.45, WATER[(R() * 3) | 0], size > 0.7 && R() < 0.4 ? 2 : 1);
      }
      for (let i = 0, m = Math.round(2 + size * 3); i < m; i++) drop(x + (R() - 0.5) * 3, y, 2, (R() - 0.5) * 7, (R() - 0.5) * 3, (88 + R() * 40) * (0.6 + size * 0.45), 0.7 + R() * 0.3, WATER[0], 1); // the column
      ring(x, y, 2, 9 + 9 * size, 0.7, 0); ring(x, y, 1, 13 + 12 * size, 1.0, 0.12, 0.8); if (size > 0.6) ring(x, y, 1, 17 + 13 * size, 1.3, 0.3, 0.55);
      for (let i = 0, m = Math.round(4 + size * 6); i < m; i++) { const a = R() * TAU, r = 3 + R() * 7 * size; fleck(x + Math.cos(a) * r, y + Math.sin(a) * r * ysc, Math.cos(a) * 5, Math.sin(a) * 5 * ysc, 0.5 + R() * 0.5); }
      G.sfx(size > 0.65 ? 'splash' : 'plop', { x, y, vol: Math.min(1, 0.4 + size * 0.6) });
    },
    ripple(x, y, size = 1) { ring(x, y, 1, 7 + 8 * size, 0.9 + size * 0.3, 0, 0.8); },
    wake(x, y, yaw, size = 1) { // two lines of foam peeling off behind
      const hx = Math.cos(yaw), hy = Math.sin(yaw);
      for (const s of [-1, 1]) fleck(x - hx * 5 * size - hy * s * 3 * size, y + (-hy * 5 * size + hx * s * 3 * size) * ysc, (-hy * s * 9 - hx * 5), (hx * s * 9 - hy * 5) * ysc, 0.75);
      if (R() < 0.3) ring(x - hx * 6 * size, y - hy * 6 * size * ysc, 1, 5 + 5 * size, 0.8, 0, 0.6);
    },
    spray(x, y, yaw, size = 1) { // running through the shallows
      const hx = Math.cos(yaw), hy = Math.sin(yaw);
      for (let i = 0, n = Math.round(3 + 3 * size); i < n; i++) { const s = (R() - 0.5) * 2; drop(x + hx * 4, y + hy * 4 * ysc, 1, hx * (10 + R() * 14) - hy * s * 14, (hy * (10 + R() * 14) + hx * s * 14) * ysc, 30 + R() * 34 * size, 0.4 + R() * 0.25, WATER[(R() * 4) | 0], 1); }
      ring(x, y, 1, 5 + 4 * size, 0.6, 0, 0.7);
    },
    drip(x, y, z) { drop(x + (R() - 0.5) * 8, y, z, 0, 0, 0, 0.5, WATER[2], 1, 170); },
    dust(x, y, n = 3) { for (let i = 0; i < n; i++) puffOf(x + (R() - 0.5) * 5, y + (R() - 0.5) * 2, 1, (R() - 0.5) * 8, -2 - R() * 3, 0.42 + R() * 0.25, DUST[(R() * 3) | 0], 1 + (R() * 2 | 0)); },
    puff(x, y, z) { puffOf(x, y, z, (R() - 0.5) * 3, -3, 0.6, '#ffffff', 1); puffOf(x + 1, y, z + 1, 2, -4, 0.75, '#eaf4ff', 1); },
    burst(x, y, kind = 'water', n = 10, z = 6) {
      if (kind === 'dust') return F.dust(x, y, n);
      const pal = kind === 'water' ? WATER : kind === 'leaf' ? LEAF : kind === 'petal' ? PETAL : kind === 'dirt' ? DIRT : ['#fff6a0', '#ffffff'];
      const dry = kind !== 'water', g = kind === 'leaf' || kind === 'petal' ? 46 : 150, sp = kind === 'water' ? 34 : kind === 'star' ? 26 : 16;
      for (let i = 0; i < n; i++) { const a = R() * TAU, s = sp * (0.4 + R() * 0.8); drop(x, y, z + R() * 3, Math.cos(a) * s, Math.sin(a) * s * ysc, (kind === 'water' ? 10 : 24) + R() * 26, dry ? 0.7 + R() * 0.6 : 0.4 + R() * 0.3, pal[(R() * pal.length) | 0], kind === 'petal' && R() < 0.5 ? 2 : 1, g, dry ? 1 : 0); }
    },
    heart(x, y, z = 14) { glyph(x, y, z, 0, 1.5); G.sfx('heart', { x, y }); },
    zzz(x, y, z = 10) { glyph(x, y, z, 1, 2.2); },
    note(x, y, z = 14) { glyph(x, y, z, 2, 1.1); },
    track(x, y, yaw, size = 1) { const t = tracks[ti = (ti + 1) % tracks.length]; t.x = Math.round(x); t.y = Math.round(y); t.t = 0; t.s = size; t.dx = Math.cos(yaw) >= 0 ? 1 : -1; t.dy = Math.sin(yaw) >= 0 ? 1 : -1; },
    get counts() { return [drops.n, rings.n, foam.n, puffs.n, glyphs.n]; },
  };

  const on = (x, y, m = 10) => x > vcx - m && x < vcx + vW + m && y > vcy - m && y < vcy + vH + m;
  // flat on the ground or the water, under every sprite
  const under = {
    k: 3, x: 0, y: -1e6 + 1, draw(ctx) {
      for (const t of tracks) { // prints in the mud fade over half a minute
        if (t.t > 28 || !on(t.x, t.y)) continue;
        const X = t.x - vcx, Y = t.y - vcy; ctx.globalAlpha = 0.5 * (1 - t.t / 28); ctx.fillStyle = '#2a1810';
        ctx.fillRect(X, Y, t.s > 0.8 ? 2 : 1, 1); ctx.fillRect(X + t.dx * 2, Y - t.dy, 1, 1); if (t.s > 0.8) ctx.fillRect(X + t.dx * 2, Y + t.dy, 1, 1);
      }
      for (let i = 0; i < rings.n; i++) {
        const r = rings[i]; if (r.t < 0 || !on(r.x, r.y, 40)) continue;
        const u = r.t / r.life, e = 1 - (1 - u) * (1 - u), rad = r.r0 + (r.r1 - r.r0) * e, ry = rad * ysc, X = r.x - vcx, Y = r.y - vcy;
        const step = rad < 5 ? 6 : rad < 11 ? 3 : rad < 20 ? 2 : 1, al = (1 - u) * r.a;
        ctx.fillStyle = WATER[1]; ctx.globalAlpha = al;
        for (let k = (i & 1); k < 48; k += step) { if (((k * 7 + i * 3) % 11) < (u * 8 | 0)) continue; ctx.fillRect(Math.round(X + UC[k][0] * rad), Math.round(Y + UC[k][1] * ry), UC[k][1] > 0.3 ? 2 : 1, 1); }
        if (rad > 6) { ctx.fillStyle = WATER[3]; ctx.globalAlpha = al * 0.7; for (let k = 0; k < 48; k += step * 2) ctx.fillRect(Math.round(X + UC[k][0] * (rad - 2)), Math.round(Y + UC[k][1] * (ry - 1)), 1, 1); }
      }
      ctx.fillStyle = WATER[0];
      for (let i = 0; i < foam.n; i++) { const f = foam[i]; if (!on(f.x, f.y)) continue; ctx.globalAlpha = Math.min(1, (f.life - f.t) * 3) * 0.9; ctx.fillRect(Math.round(f.x) - vcx, Math.round(f.y) - vcy, f.t < f.life * 0.5 ? 2 : 1, 1); }
      ctx.globalAlpha = 1;
    },
  };
  // in the air, over every sprite
  const over = {
    k: 3, x: 0, y: 1e6 + 1, draw(ctx) {
      for (let i = 0; i < puffs.n; i++) {
        const p = puffs[i], X = Math.round(p.x) - vcx, Y = Math.round(p.y - p.z) - vcy, u = p.t / p.life, s = p.r + (u * 2.4 | 0);
        ctx.globalAlpha = (1 - u) * 0.7; ctx.fillStyle = p.c; ctx.fillRect(X - (s >> 1), Y - (s >> 1), s, Math.max(1, s - 1));
      }
      for (let i = 0; i < drops.n; i++) {
        const d = drops[i], X = Math.round(d.x) - vcx, Y = Math.round(d.y - d.z) - vcy;
        if (X < -4 || Y < -4 || X > vW + 4 || Y > vH + 4) continue;
        ctx.globalAlpha = Math.min(1, (d.life - d.t) * 5); ctx.fillStyle = d.c;
        if (d.k === 0 && d.vz > 30) ctx.fillRect(X, Y, 1, 2); else ctx.fillRect(X, Y, d.s, 1); // drops stretch on the way up
      }
      for (let i = 0; i < glyphs.n; i++) {
        const g = glyphs[i], u = g.t / g.life, X = Math.round(g.x + Math.sin(g.ph + g.t * 3) * (g.k === 1 ? 2 : 0.6)) - vcx, Y = Math.round(g.y - g.z - g.t * (g.k === 1 ? 7 : 6)) - vcy;
        ctx.globalAlpha = Math.min(1, (1 - u) * 3);
        if (g.k === 0) { ctx.fillStyle = '#ff5a80'; ctx.fillRect(X - 2, Y, 2, 2); ctx.fillRect(X + 1, Y, 2, 2); ctx.fillRect(X - 2, Y + 1, 5, 2); ctx.fillRect(X - 1, Y + 3, 3, 1); ctx.fillRect(X, Y + 4, 1, 1); ctx.fillStyle = '#ffc0d0'; ctx.fillRect(X - 2, Y, 1, 1); }
        else if (g.k === 1) { const b = u > 0.5 ? 1 : 0; ctx.fillStyle = '#eaf2ff'; ctx.fillRect(X, Y, 3 + b, 1); ctx.fillRect(X + 2 + b - 1, Y + 1, 1, 1); ctx.fillRect(X + 1, Y + 2, 1, 1); ctx.fillRect(X, Y + 3, 3 + b, 1); if (b) ctx.fillRect(X, Y + 2 + 0, 1, 1); }
        else { ctx.fillStyle = '#fff6c0'; ctx.fillRect(X, Y, 1, 4); ctx.fillRect(X - 1, Y + 3, 2, 2); ctx.fillRect(X + 1, Y, 2, 1); ctx.fillRect(X + 2, Y + 1, 1, 1); }
      }
      ctx.globalAlpha = 1;
    },
  };
  const layers = [under, over];

  W.ext.push({
    update(dt) {
      for (let i = drops.n - 1; i >= 0; i--) {
        const d = drops[i]; d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vz -= d.g * dt;
        let dead = d.t > d.life;
        if (d.z <= 0 && d.vz < 0) { // it comes down: a tiny ring on water, nothing on land
          if (d.k === 0) { if (wet(d.x, d.y) && R() < 0.6) ring(d.x, d.y, 0.5, 3 + d.s, 0.45, 0, 0.7); dead = true; }
          else { d.z = 0; d.vz = 0; d.vx *= 0.3; d.vy *= 0.3; }
        }
        if (dead) { drops[i] = drops[--drops.n]; drops[drops.n] = d; }
      }
      for (let i = rings.n - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; if (r.t > r.life) { rings[i] = rings[--rings.n]; rings[rings.n] = r; } }
      for (let i = foam.n - 1; i >= 0; i--) { const f = foam[i]; f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 1.5; f.vy *= 1 - dt * 1.5; if (f.t > f.life || !wet(f.x, f.y)) { foam[i] = foam[--foam.n]; foam[foam.n] = f; } }
      for (let i = 0; i < puffs.n; i++) { const p = puffs[i]; p.x += p.vx * dt; p.z -= p.vy * dt; }
      sweep(puffs, dt); sweep(glyphs, dt);
      for (const t of tracks) if (t.t < 30) t.t += dt;
      // anything else that drops a plain ripple into the water (a frog, a duck) gets a small plop too
      const rp = W.ripples;
      for (let i = rp.length - 1; i >= 0 && !rp[i].fx; i--) { rp[i].fx = 1; if (!rp[i].g && rp[i].t < 0.05) { const r = rp[i]; for (let k = 0; k < 4; k++) { const a = R() * TAU; drop(r.x, r.y, 1, Math.cos(a) * 9, Math.sin(a) * 5, 34 + R() * 22, 0.45, WATER[(R() * 3) | 0], 1); } } }
    },
    things(cx, cy, vw, vh) { vcx = cx; vcy = cy; vW = vw; vH = vh; return layers; },
  });
}
