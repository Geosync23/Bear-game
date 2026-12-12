// The ending. One view, held: the door of the den, painted as it is in the opening. The years go
// over it. Each spring the three come out and each autumn they go in, the cubs larger every time,
// until the spring when two grown bears come out, stop, and go their own ways. Nothing is said.
import { makeCanvas, hash2, clamp } from './util.js';
import { denCard, big } from './intro.js';

const FONT = '"Pixelify Sans", ui-monospace, monospace', K = 2;
const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
// [start, background, kind]: what the door looks like from each moment on
const SCENES = [
  [0, { season: 'winter', snow: 0.15 }], [5, { season: 'winter', snow: 1 }],
  [11, { season: 'spring', year: 1 }], [23, { season: 'autumn', year: 1 }], [32, { season: 'winter', snow: 1, year: 1 }],
  [37, { season: 'spring', year: 2 }], [47, { season: 'autumn', year: 2 }], [55, { season: 'winter', snow: 1, year: 2 }],
  [60, { season: 'spring', year: 3 }],
];
const END = 104, SKIPS = [11, 23, 37, 47, 60, 82, 96];

export function install(G, opts) {
  if (G.area !== 'home') return;
  const w = G.world, b = w.bear, E = { on: false, t: 0, tap: 0, done: false };
  let bg = null, dc, dx, cast;
  const build = () => {
    bg = SCENES.map(([, o]) => denCard(o)); dc = makeCanvas(bg[0].c.width, bg[0].c.height); dx = dc.getContext('2d'); dx.imageSmoothingEnabled = false;
    const S = w.S; cast = { mom: big('bear', 1.02, S), y1: [big('cub0', 1.22, S), big('cub1', 1.16, S)], y2: [big('cub0', 1.46, S), big('cub1', 1.42, S)], y3: [big('bear', 0.93, S), big('bear', 0.97, S)] };
  };
  G.ending = () => { if (E.on) return; if (!bg) build(); E.on = true; E.t = 0; b.lock = true; G.intro = true; if (G.audio) { G.audio.quiet = 1; G.audio.hushMusic(1.2, 600); } setTimeout(() => G.music && G.music('ending'), 1400);
    const hud = document.getElementById('hud'); if (hud) hud.style.visibility = 'hidden'; };
  G.endingSeek = t => { E.t = t; }; // for looking at one moment of it
  const finish = () => { if (E.done) return; E.done = true; const hud = document.getElementById('hud'); if (hud) hud.style.visibility = ''; if (G.audio) G.audio.quiet = 0; if (opts && opts.onEnd) opts.onEnd(); else if (G.leave) G.leave(); };
  // one bear walking a line between two times; `inn` fades it into the dark of the door, `out` out of it
  const leg = (list, C, t, t0, t1, ax, ay, bx, by, dir, o = {}) => {
    if (t < t0 || t > (o.hold || t1)) return; const u = ease((t - t0) / (t1 - t0)), x = ax + (bx - ax) * u, y = ay + (by - ay) * u, moving = t < t1;
    list.push({ C, x, y: y - (o.hop && moving ? Math.abs(Math.sin(t * 9)) * 3 : 0), gy: y, dir: moving ? dir : (o.face === undefined ? dir : o.face), pose: moving ? 'walk' : (o.pose || 'idle'), ph: t * (o.rate || 1.1),
      a: o.out ? clamp((t - t0) / 0.9) : o.inn ? clamp((t1 - t) / 0.8) : 1, r: o.r || 16, blink: (t * 0.9 + ax) % 4.1 < 0.14 });
  };
  w.ext.push({
    tap() { if (!E.on || E.done) return false; if (w.t - E.tap > 0.6 && E.t > 2) { E.tap = w.t; const nx = SKIPS.find(s => s > E.t + 0.5); if (nx) E.t = nx; else E.t = END; } return true; },
    update(dt) { if (E.on && !E.done) { E.t += dt; b.lock = true; if (E.t >= END) finish(); } },
    overlay(ctx, v) {
      if (!E.on || E.done) return;
      const { W, H } = v, t = E.t, d = dx, { mx, gy } = bg[0];
      let i = 0; while (i < SCENES.length - 1 && t >= SCENES[i + 1][0]) i++;
      d.globalAlpha = 1; d.drawImage(bg[Math.max(0, i - 1)].c, 0, 0); d.globalAlpha = i ? clamp((t - SCENES[i][0]) / 2.2) : 1; d.drawImage(bg[i].c, 0, 0); d.globalAlpha = 1;
      const A = [], m = cast.mom, door = [mx - 2, gy - 3], out = [mx + 30, gy + 19];
      // --- the first spring: out, and away to the right
      leg(A, m, t, 13, 16.5, door[0], door[1], out[0], out[1], 1, { out: 1, hold: 19, r: 21 }); leg(A, m, t, 19, 23.5, out[0], out[1], 215, gy + 30, 0, { r: 21 });
      leg(A, cast.y1[0], t, 15, 16.4, mx + 2, gy - 2, mx - 12, gy + 26, 5, { out: 1, hop: 1, hold: 19.4, pose: 'sit', rate: 2.4, r: 11 }); leg(A, cast.y1[0], t, 19.4, 22.4, mx - 12, gy + 26, 215, gy + 34, 0, { hop: 1, rate: 2.4, r: 11 });
      leg(A, cast.y1[1], t, 16.6, 18.4, mx + 4, gy - 2, mx + 8, gy + 30, 3, { out: 1, hold: 19.8, rate: 2, r: 11 }); leg(A, cast.y1[1], t, 19.8, 23, mx + 8, gy + 30, 215, gy + 38, 0, { rate: 2, r: 11 });
      // --- that autumn: back from the right, and in
      leg(A, cast.y1[0], t, 24.5, 28, 215, gy + 30, mx + 2, gy - 1, 9, { inn: 1, hop: 1, rate: 2.2, r: 12 }); leg(A, cast.y1[1], t, 25.4, 29.4, 215, gy + 36, mx + 4, gy - 1, 9, { inn: 1, rate: 1.9, r: 12 });
      leg(A, m, t, 26, 31, 215, gy + 26, door[0], door[1], 9, { inn: 1, r: 21 });
      // --- the second spring: all three at once, and off down the path
      leg(A, m, t, 38.6, 41.6, door[0], door[1], out[0], out[1], 1, { out: 1, hold: 42.6, r: 21 }); leg(A, m, t, 42.6, 46.8, out[0], out[1], 150, 150, 3, { r: 21 });
      leg(A, cast.y2[0], t, 39.4, 41, mx + 2, gy - 2, mx - 10, gy + 28, 5, { out: 1, hop: 1, hold: 42.2, rate: 2.1, r: 14 }); leg(A, cast.y2[0], t, 42.2, 45.6, mx - 10, gy + 28, 120, 152, 3, { hop: 1, rate: 2.1, r: 14 });
      leg(A, cast.y2[1], t, 40.2, 42, mx + 4, gy - 2, mx + 6, gy + 32, 4, { out: 1, hold: 43, rate: 1.8, r: 14 }); leg(A, cast.y2[1], t, 43, 46.4, mx + 6, gy + 32, 100, 156, 4, { rate: 1.8, r: 14 });
      // --- that autumn: up the path, and in
      leg(A, cast.y2[0], t, 48, 51.4, 130, 152, mx + 2, gy - 1, 11, { inn: 1, rate: 1.9, r: 14 }); leg(A, cast.y2[1], t, 48.8, 52.6, 110, 154, mx + 4, gy - 1, 12, { inn: 1, rate: 1.7, r: 14 });
      leg(A, m, t, 49.6, 54.4, 150, 152, door[0], door[1], 11, { inn: 1, r: 21 });
      // --- the third spring. She comes out and stands. Two grown bears come out after her and stop.
      const g0 = cast.y3[0], g1 = cast.y3[1];
      leg(A, m, t, 62, 66, door[0], door[1], out[0] + 6, out[1] + 2, 1, { out: 1, hold: 96, r: 21, face: t > 73 && t < 80.5 ? 14 : t >= 80.5 && t < 88 ? 5 : 1 });
      leg(A, g0, t, 66.5, 69.5, mx, gy - 2, mx - 22, gy + 16, 6, { out: 1, hold: 74, r: 19, face: 2 }); // one looks at her
      leg(A, g1, t, 68.5, 71.5, mx + 2, gy - 2, mx + 2, gy + 30, 4, { out: 1, hold: 76.5, r: 20, face: 0 });
      // one goes up, past the door, the way the stream comes down. It stops once and looks back.
      leg(A, g0, t, 74, 77, mx - 22, gy + 16, 18, gy - 14, 10, { hold: 79.2, r: 19, face: 1 }); leg(A, g0, t, 79.2, 81.6, 18, gy - 14, -40, gy - 34, 10, { r: 19 });
      // the other goes down the path, the way the stream runs on
      leg(A, g1, t, 76.5, 79.5, mx + 2, gy + 30, 60, 138, 5, { hold: 82.5, r: 20, face: 1 }); leg(A, g1, t, 82.5, 85.5, 60, 138, 20, 172, 5, { r: 20 });
      // she watches each of them out of sight. Then she walks out into the morning.
      if (t >= 96) { A.length = 0; leg(A, m, t, 96, 101.5, out[0] + 6, out[1] + 2, 215, gy + 34, 0, { r: 21, rate: 0.9 }); }
      A.sort((p, q) => p.gy - q.gy);
      for (const a of A) {
        const fr = a.pose === 'walk' ? Math.floor((a.ph % 1) * a.C.frames) : Math.floor(((t * 0.28) % 1) * a.C.frames), spr = a.C.sprite(a.dir, a.pose, fr, a.blink);
        d.globalAlpha = 0.22 * a.a; d.fillStyle = '#000'; for (let j = -3; j <= 3; j++) { const hw = Math.round(a.r * Math.sqrt(1 - (j / 3.6) ** 2)); d.fillRect(Math.round(a.x) - hw, Math.round(a.gy) + j, hw * 2, 1); }
        d.globalAlpha = a.a; d.drawImage(spr, Math.round(a.x - a.C.ax * K), Math.round(a.y - a.C.ay * K), spr.width * K, spr.height * K);
      }
      d.globalAlpha = 1;
      // weather over the door: snow in winter, leaves in autumn, a few petals and butterflies in spring
      const se = SCENES[i][1].season;
      if (se === 'winter') { d.fillStyle = '#ffffff'; for (let k = 0; k < 90; k++) { const x = (hash2(k, 1, 3) * 200 + t * (5 + k % 6) + Math.sin(t + k) * 5) % 190 - 3, y = (hash2(k, 2, 3) * 140 + t * (12 + (k % 7) * 3)) % 136; d.globalAlpha = 0.85; d.fillRect(Math.round(x), Math.round(y), k % 5 ? 1 : 2, 1); } }
      else if (se === 'autumn') { for (let k = 0; k < 40; k++) { const x = (hash2(k, 1, 4) * 200 + t * (7 + k % 5) + Math.sin(t * 1.4 + k) * 9) % 190 - 3, y = (hash2(k, 2, 4) * 140 + t * (9 + (k % 5) * 3)) % 136; d.fillStyle = ['#de3a1c', '#f6a23c', '#f6c23c', '#b82416'][k % 4]; d.globalAlpha = 0.95; d.fillRect(Math.round(x), Math.round(y), 2, 1); } }
      else { for (let k = 0; k < 3; k++) { const x = 40 + k * 52 + Math.sin(t * 0.8 + k * 3) * 14, y = 38 + k * 10 + Math.cos(t * 0.6 + k) * 10; d.fillStyle = ['#ffffff', '#ffd23a', '#ffb0c0'][k]; if (Math.sin(t * 20 + k) > 0) { d.fillRect(Math.round(x) - 1, Math.round(y), 1, 2); d.fillRect(Math.round(x) + 1, Math.round(y), 1, 2); } else d.fillRect(Math.round(x), Math.round(y), 1, 2); } }
      d.globalAlpha = 1;
      // onto the screen: full width, the card in the middle of a tall screen, drifting in a little over the whole of it
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1);
      const z = 1 + ease(t / END) * 0.08, ch = Math.round(Math.min(H, Math.max(W * dc.height / dc.width, H * 0.42))), oy = Math.round((H - ch) / 2), sh = dc.height / z, sw = Math.min(dc.width, sh * W / ch);
      ctx.drawImage(dc, clamp(mx + 14 - sw / 2, 0, dc.width - sw), clamp(gy - 14 - sh / 2, 0, dc.height - sh), sw, sh, 0, oy, W, ch);
      const fi = 1 - clamp(t / 2); if (fi > 0) { ctx.globalAlpha = fi; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
      const ti = clamp((t - 98.5) / 2); // the name, over the empty door
      if (ti > 0) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.font = `600 ${Math.round(Math.min(34, W / 5))}px ${FONT}`;
        ctx.globalAlpha = ti * 0.8; ctx.fillStyle = '#12301f'; ctx.fillText('BEAR', Math.round(W / 2) + 1, oy - 44 + 2); ctx.globalAlpha = ti; ctx.fillStyle = '#f3ea78'; ctx.fillText('BEAR', Math.round(W / 2), oy - 44);
        ctx.textAlign = 'left';
      }
      const fo = clamp((t - END + 1.8) / 1.8); if (fo > 0) { ctx.globalAlpha = fo; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
      ctx.globalAlpha = 1;
    },
  });
}
