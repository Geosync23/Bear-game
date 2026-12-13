// The day: a sun that crosses the sky whether you are ready or not, camp spots that
// start to glow at golden hour, and the night that ends every day the same way.
import { makeCanvas, hash2 } from './util.js';

const KEYS = [[0, [255, 236, 200], 0.3], [0.14, [255, 255, 255], 0], [0.64, [255, 255, 255], 0], [0.8, [255, 170, 96], 0.42], [0.92, [150, 120, 200], 0.6], [1, [64, 80, 160], 0.78]];
const OWL = {
  fine: 'First night under the sky. It is bigger than the den. They will get used to it.',
  hungry: 'They will sleep anyway. They trust you to fix it tomorrow.',
};
const FONT = '"Pixelify Sans", ui-monospace, monospace';

function wrap(ctx, text, maxW) {
  const out = []; let line = '';
  for (const wd of text.split(' ')) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = wd; } else line = t; }
  if (line) out.push(line);
  return out;
}

export function install(G, opts) {
  const w = G.world, b = w.bear, camps = (G.spots && G.spots.camps) || [];
  const m = /[?&]day=(\d+)/.exec(location.search);
  const D = G.day = { t: 0, len: m ? +m[1] : (w.S.dayLen || 600), phase: 'day', going: null, camp: null, nt: 0 };
  const ysc = w.ysc;
  // how far the cubs range: at her heels in the first minutes, bolder as the day goes, close again when the light fails
  G.cubs = { indep: 0.04, strays: 0, base: (w.S.cubs && w.S.cubs.indep) || [0.04, 0.5] };
  const sleep = camp => {
    D.phase = 'night'; D.camp = camp; D.nt = 0; D.going = null;
    b.lock = true; b.go = false; b.pose = 'lie'; b.yaw = 0.3;
    w.cubs.forEach((c, i) => { c.lead = { x: b.x + (i ? 7 : -4), y: b.y + (i ? 4 : 6) }; c.leadBy = 'camp'; });
    const hungry = G.needs && G.needs.worst && w.cubs.some(c => G.needs.worst(c) === 'hungry');
    D.owl = G.nightOwl !== undefined ? G.nightOwl : hungry ? OWL.hungry : OWL.fine; // an area may give the night its own line, or none ('')
  };
  const NIGHT = !!w.S.night; // an area walked after dark: no sun to cross the sky, and you may sleep whenever you find a place
  const wake = () => { // morning: on to the next area if there is one
    if (G.stayOnWake) { // some mornings belong to the place you slept in
      G.stayOnWake = false; D.t = 0.02; D.phase = 'day'; D.camp = null; D.hold = false; b.lock = false; b.pose = null;
      for (const c of w.cubs) { c.lead = null; c.leadBy = null; c.pose = null; c.asleep = false; }
      if (G.needs && G.needs.reset) G.needs.reset(); if (G.onMorning) G.onMorning(); return;
    }
    if (G.leave && opts && opts.onLeave) { G.leave(); return; }
    D.t = 0; D.phase = 'day'; D.camp = null; G.notes.length = 0;
    b.lock = false; b.pose = null;
    for (const c of w.cubs) { c.lead = null; c.leadBy = null; c.pose = null; c.asleep = false; }
    if (G.needs && G.needs.reset) G.needs.reset();
  };
  w.ext.push({
    tap(wx, wy) {
      if (D.phase === 'night') { if (D.nt > 17) wake(); return true; }
      if ((D.t < 0.66 && !NIGHT) || b.lock) return false;
      // sleeping ends the day, so it takes two taps on the same spot: the first asks, the second means it
      for (const c of camps) if (Math.hypot(wx - c.x, (wy - c.y) / ysc) < 20) {
        if (D.ask && D.ask.c === c && w.t - D.ask.t < 5) { D.ask = null; D.going = c; b.tx = c.x; b.ty = c.y; b.go = true; return true; }
        if (G.noSleep && G.noSleep()) return false; // somebody is waiting for her first
        D.ask = { c, t: w.t }; return false; // the first tap is still an ordinary step toward it
      }
      return false;
    },
    update(dt) {
      if (NIGHT && !D.dark && G.needs && G.needs.add) { D.dark = true; G.needs.add('bramble', 'fear', 0.3); G.needs.add('moss', 'fear', 0.42); G.needs.add('moss', 'cold', 0.2); G.needs.add('bramble', 'cold', 0.12); } // the dark is new, and they do not like it
      if (D.phase === 'day') {
        D.t = NIGHT ? 0.3 : D.hold ? D.t : Math.min(1, D.t + dt / D.len); // D.hold: a scene that must not be cut short by nightfall
        if (D.going) { if (Math.hypot(b.x - D.going.x, (b.y - D.going.y) / ysc) < 12 || !b.go) { if (Math.hypot(b.x - D.going.x, (b.y - D.going.y) / ysc) < 40) sleep(D.going); else D.going = null; } }
        if (D.t >= 1 && !b.lock) sleep({ id: 'open', kind: 'open', x: b.x, y: b.y });
      } else {
        D.nt += dt; D.t = Math.min(1, D.t + dt * 0.12);
        for (const c of w.cubs) if (c.state === 'idle' && D.nt > 1) { c.pose = 'lie'; c.asleep = D.nt > 4; }
        b.blink = D.nt > 5 ? -0.01 : b.blink; // eyes stay shut once she is asleep
      }
      { const [a0, a1] = G.cubs.base, up = Math.min(1, D.t / 0.6), dusk = Math.max(0, (D.t - 0.72) / 0.28); G.cubs.indep = D.phase === 'day' ? (a0 + (a1 - a0) * up) * (1 - dusk * 0.7) : 0; }
      // light
      let i = 0; while (i < KEYS.length - 2 && D.t > KEYS[i + 1][0]) i++;
      const A = KEYS[i], B = KEYS[i + 1], u = Math.max(0, Math.min(1, (D.t - A[0]) / (B[0] - A[0])));
      const c = A[1].map((v, k) => Math.round(v + (B[1][k] - v) * u)), al = A[2] + (B[2] - A[2]) * u;
      w.grade2 = al > 0.01 ? ['multiply', `rgb(${c[0]},${c[1]},${c[2]})`, al] : null;
      const ff = D.t > 0.86 ? 46 : 0;
      if (!NIGHT && w.S.fx.fireflies !== ff) { w.S.fx.fireflies = ff; w.resize(w.W, w.H); }
    },
    overlay(ctx, v) {
      const { W, H, t } = v;
      if (D.phase === 'day' && (D.t > 0.66 || NIGHT) && !b.lock) { // places a bear could sleep give off a warm shimmer
        ctx.fillStyle = '#ffe9a0';
        for (const c of camps) {
          const [sx, sy] = v.fine(c.x, c.y);
          if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
          for (let i = 0; i < 9; i++) {
            const ph = t * 0.6 + i * 0.7, a = i * 2.4, r = 6 + (i % 3) * 5;
            ctx.globalAlpha = 0.35 + 0.45 * Math.max(0, Math.sin(ph * 3 + i));
            ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r * 0.5 - ((ph * 5) % 9)), 1, 1);
          }
        }
        ctx.globalAlpha = 1;
      }
      if (D.ask && w.t - D.ask.t < 5 && D.phase === 'day') { // "sleep here?" over the spot she was sent to
        const [sx, sy] = v.fine(D.ask.c.x, D.ask.c.y - 20), a = Math.min(1, (5 - (w.t - D.ask.t)) / 0.6);
        ctx.font = `7px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; const tw = Math.ceil(ctx.measureText('Sleep here? Tap again.').width) + 8;
        ctx.globalAlpha = a * 0.9; ctx.fillStyle = '#0d1424'; ctx.fillRect(Math.round(sx - tw / 2), Math.round(sy - 2), tw, 12); ctx.fillStyle = '#f3ea78'; ctx.fillRect(Math.round(sx - tw / 2), Math.round(sy - 2), tw, 1);
        ctx.globalAlpha = a; ctx.fillStyle = '#e8f0d0'; ctx.fillText('Sleep here? Tap again.', Math.round(sx), Math.round(sy)); ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
      if (D.phase !== 'night') return;
      const n = D.nt, fade = (a, bb) => Math.max(0, Math.min(1, (n - a) / (bb - a)));
      // the sky
      const sky = fade(7.5, 10) * (1 - fade(16.5, 17.5) * 0.25);
      if (sky > 0) {
        ctx.globalAlpha = sky * 0.94; ctx.fillStyle = '#070b1e'; ctx.fillRect(0, 0, W + 1, H + 1);
        const rise = (1 - fade(7.5, 13)) * 30;
        for (let i = 0; i < 90; i++) {
          const x = Math.round(hash2(i, 1, 5) * W), y = Math.round(hash2(i, 2, 5) * H * 0.75 + rise), tw = Math.sin(t * (1 + hash2(i, 3, 5) * 2) + i);
          ctx.globalAlpha = sky * (0.35 + 0.65 * Math.max(0, tw)); ctx.fillStyle = i % 9 ? '#dfe6ff' : '#ffe9a0';
          ctx.fillRect(x, y, 1, 1); if (i % 17 === 0) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
        }
        ctx.globalAlpha = sky; ctx.fillStyle = '#f4f0d0'; const mx = Math.round(W * 0.74), my = Math.round(H * 0.16 + rise);
        for (let j = -6; j <= 6; j++) { const hw = Math.round(Math.sqrt(36 - j * j)); ctx.fillRect(mx - hw, my + j, hw * 2, 1); }
        ctx.fillStyle = '#070b1e'; for (let j = -6; j <= 6; j++) { const hw = Math.round(Math.sqrt(36 - j * j)); ctx.fillRect(mx - hw + 4, my + j - 2, hw * 2, 1); }
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      // the owl
      const ow = fade(3, 4) * (1 - fade(8.5, 9.5));
      if (ow > 0 && D.owl) {
        ctx.font = `8px ${FONT}`; const lines = wrap(ctx, D.owl, Math.min(W - 28, 170)), bw = Math.min(W - 16, 182), bh = lines.length * 10 + 10, bx = Math.round((W - bw) / 2), by = Math.round(H * 0.2);
        ctx.globalAlpha = ow * 0.9; ctx.fillStyle = '#0d1424'; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = '#f3ea78'; ctx.fillRect(bx, by, bw, 1); ctx.fillRect(bx, by + bh - 1, bw, 1);
        ctx.globalAlpha = ow; ctx.fillStyle = '#e8f0d0'; lines.forEach((l, k) => ctx.fillText(l, Math.round(W / 2), by + 5 + k * 10));
        ctx.fillStyle = '#9cc08a'; ctx.fillText('the owl', Math.round(W / 2), by - 11);
      }
      // a dream, when the day has earned one
      if (G.nightDream) { const da = fade(7.5, 9) * (1 - fade(10.6, 11.4)); if (da > 0) { const im = G.nightDream, k = Math.min((W - 14) / im.width, (H * 0.34) / im.height); ctx.globalAlpha = da; ctx.drawImage(im, Math.round((W - im.width * k) / 2), Math.round(H * 0.08), Math.round(im.width * k), Math.round(im.height * k)); ctx.globalAlpha = 1; } }
      // the day in small pictures
      const pc = fade(11, 12);
      if (pc > 0) {
        const notes = G.notes.slice(-6), cw = 52, ch = 30, cols = Math.max(1, Math.min(notes.length, Math.floor((W - 8) / (cw + 4)))), rows = Math.ceil(notes.length / cols);
        ctx.font = `7px ${FONT}`;
        notes.forEach((nt, k) => {
          const a = Math.max(0, Math.min(1, (n - 11 - k * 0.5) / 0.6)); if (a <= 0) return;
          const col = k % cols, row = (k / cols) | 0, inRow = row === rows - 1 ? notes.length - row * cols : cols;
          const x = Math.round(W / 2 - (inRow * (cw + 4) - 4) / 2 + col * (cw + 4)), y = Math.round(H * 0.44 + row * (ch + 5));
          ctx.globalAlpha = a; ctx.fillStyle = '#f3ea78'; ctx.fillRect(x - 1, y - 1, cw + 2, ch + 2);
          ctx.fillStyle = ['#2f6a2c', '#1c55a8', '#885630', '#7fae36', '#c8386a', '#3a752d'][k % 6]; ctx.fillRect(x, y, cw, ch);
          ctx.fillStyle = '#fff6e8'; wrap(ctx, nt.label, cw - 6).slice(0, 3).forEach((l, j) => ctx.fillText(l, x + cw / 2, y + 4 + j * 8));
        });
        ctx.globalAlpha = pc; ctx.font = `8px ${FONT}`; ctx.fillStyle = '#9cc08a';
        ctx.fillText(notes.length ? 'today' : 'a quiet day', Math.round(W / 2), Math.round(H * 0.44) - 14);
      }
      const end = fade(17, 18.5);
      if (end > 0) {
        ctx.globalAlpha = end; ctx.font = `600 16px ${FONT}`; ctx.fillStyle = '#f3ea78'; ctx.fillText('End of day ' + (['', 'one', 'two', 'three', 'four', 'five', 'six'][w.S.day || 1]), Math.round(W / 2), Math.round(H * 0.3));
        ctx.font = `8px ${FONT}`; ctx.fillStyle = '#e8f0d0'; ctx.globalAlpha = end * (0.5 + 0.5 * Math.sin(t * 3)); ctx.fillText('tap for morning', Math.round(W / 2), Math.round(H * 0.3) + 22);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    },
  });
}
