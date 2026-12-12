// Moving between areas: the title that fades in when you arrive, the way out where the stream
// leaves through the brush, and the walk through it into the next place.
const FONT = '"Pixelify Sans", ui-monospace, monospace';

export function install(G, opts) {
  const w = G.world, b = w.bear, S = w.S, ysc = w.ysc, exits = S.world.exits || [];
  const T = G.travel = { t: 0, arrive: opts && opts.intro ? 99 : 0, leaving: 0, told: false, left: false };
  const first = !(opts && opts.intro) && (opts && opts.index > 0);
  G.leave = () => { if (T.leaving) return; T.leaving = 0.001; b.lock = true; if (G.sfx) G.sfx('rustle', { vol: 1 }); };
  w.ext.push({
    update(dt) {
      T.t += dt;
      if (T.t > 1.2 && T.t - dt <= 1.2 && first && G.music) G.music(S.night ? 'moonrise' : 'arrive');
      if (T.leaving) {
        T.leaving += dt; b.lock = true;
        if (T.leaving > 1.7 && !T.left) { T.left = true; if (opts && opts.onLeave) opts.onLeave(); }
        return;
      }
      if (G.intro || b.lock) return;
      for (const e of exits) {
        const d = Math.hypot(b.x - e.x, (b.y - e.y) / ysc);
        if (d < e.r) { // through the brush: the cubs first, at a run
          for (const c of w.cubs) { c.lead = { x: e.x, y: e.y - 20 }; c.leadBy = 'travel'; }
          b.tx = e.x; b.ty = e.y - 26; b.go = true; G.leave(); b.lock = false; T.walk = true;
        }
      }
    },
    overlay(ctx, v) {
      const { W, H, t } = v;
      // the gap where the stream comes through: light behind it, so it reads as a way on
      for (const e of exits) {
        const [sx, sy] = v.fine(e.x, e.y);
        if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = S.night ? '#9fd8ff' : '#fff2b0';
        for (let i = 0; i < 7; i++) { ctx.globalAlpha = 0.045 + 0.012 * Math.sin(t * 1.3 + i); const r = 8 + i * 6; for (let y = -r; y <= r; y += 2) { const hw = Math.round(Math.sqrt(r * r - y * y) * 1.2); ctx.fillRect(Math.round(sx - hw), Math.round(sy - 16 + y * 0.6), hw * 2, 2); } }
        ctx.globalAlpha = 0.8;
        for (let i = 0; i < 12; i++) { const ph = (t * 0.35 + i / 12) % 1, a = i * 2.4; ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.8; ctx.fillRect(Math.round(sx + Math.cos(a) * (6 + i * 2.2)), Math.round(sy - 6 - ph * 26 + Math.sin(a) * 6), 1, 1); }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      if (first) { // arriving: out of the dark, and the name of the place
        const fade = 1 - Math.min(1, T.t / 1.6);
        if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
        const a = Math.max(0, Math.min(1, (T.t - 0.6) / 1.2, (6 - T.t) / 1.4));
        if (a > 0) {
          ctx.globalAlpha = a * 0.75; ctx.fillStyle = '#0a1020'; ctx.font = `600 13px ${FONT}`; ctx.fillText(S.title || S.name, Math.round(W / 2) + 1, Math.round(H * 0.24) + 1);
          ctx.globalAlpha = a; ctx.fillStyle = '#f3ea78'; ctx.fillText(S.title || S.name, Math.round(W / 2), Math.round(H * 0.24));
          if (S.day) { ctx.font = `8px ${FONT}`; ctx.fillStyle = '#e8f0d0'; ctx.fillText('day ' + ['', 'one', 'two', 'three', 'four', 'five', 'six'][S.day], Math.round(W / 2), Math.round(H * 0.24) - 12); }
        }
      }
      if (T.leaving) { ctx.globalAlpha = Math.min(1, T.leaving / 1.5); ctx.fillStyle = '#060405'; ctx.fillRect(0, 0, W + 1, H + 1); }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    },
  });
}
