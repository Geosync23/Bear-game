// The mother's own verbs: tap her to call the cubs, hold on her to stand up,
// and when she is left alone she sits, then lies down and the cubs pile in.
export function install(G) {
  const w = G.world, b = w.bear, M = G.mother = { active: false, hold: 0, standing: false, mine: false, rings: [] };
  w.lift = 0; w.camOff = { x: 0, y: 0 };
  G.call = () => {
    for (const c of w.cubs) {
      // now and then a cub that has gone off after something is too taken with it to hear her: about one such wander in four.
      // It stays deaf for as long as that lasts, and she has to go and fetch it (walk up to it, or up behind it)
      const s = c.stray; if (s && !c.lead) { if (s.deaf === undefined) s.deaf = Math.random() < 0.27; if (s.deaf) { s.t = Math.min(s.t, 6); s.cried = true; if (G.fx) G.fx.burst(c.x, c.y - 9, 'petal', 2, 9); continue; } }
      c.called = 3.5; c.strayCd = Math.max(c.strayCd || 0, 5); if (c.leadBy !== 'camp') c.lead = null;
    } // a little longer to come, and no wandering straight off again M.rings.push({ t: 0 }); G.note('call', 'Calling the cubs');
    // she lifts her head and opens her mouth: the call is a sound, and it should look like one
    const base = b.pose || 'idle'; if (!b.moving && (base === 'idle' || base === 'sit' || base === 'lie')) b.fid = { base, k: 'yawn', t: 0.3, dur: 1.2 };
    if (G.sfx) G.sfx('call', { vol: 1 });
  };
  const cubPose = (c, p) => { if (p) { c.pose = p; c.poseBy = 'm'; } else if (c.poseBy === 'm') { c.pose = null; c.poseBy = null; } };
  w.ext.push({
    tap(wx, wy) {
      // her body, not the air above her back: a tap just ahead of her nose is a step, not a call
      if (b.lock || Math.abs(wx - b.x) > 14 || wy < b.y - 22 || wy > b.y + 5) return false;
      M.active = true; M.hold = 0; b.go = false; return true;
    },
    update(dt) {
      if (M.active) {
        if (w.ptr.raw && !b.lock) {
          M.hold += dt;
          if (M.hold > 0.28 && !M.standing) { M.standing = b.standing = true; b.pose = 'stand'; M.mine = true; M.st = 0; M.p0 = { x: w.ptr.x, y: w.ptr.y }; G.note('stand', 'Standing up'); }
        } else {
          if (!M.standing && !b.lock) G.call();
          M.active = false;
          if (M.standing) { M.standing = b.standing = false; if (M.mine) b.pose = null; M.mine = false; }
        }
      }
      w.lift += ((M.standing ? 0.14 : 0) - w.lift) * Math.min(1, dt * 4);
      { // while she stands, dragging the finger looks around: the view follows the drag, up to most of a screen
        const o = w.camOff, lim = 0.6; let tx = 0, ty = 0;
        if (w.camWant) { tx = w.camWant.x; ty = w.camWant.y; } // a scene is pointing the view somewhere
        else if (M.standing && M.p0) { tx = Math.max(-w.W * lim, Math.min(w.W * lim, (w.ptr.x - M.p0.x) * 2.2)); ty = Math.max(-w.H * lim, Math.min(w.H * lim, (w.ptr.y - M.p0.y) * 2.2)); }
        const k = Math.min(1, dt * (w.camWant ? (w.camWant.k || 0.9) : M.standing ? 7 : 3.5)); o.x += (tx - o.x) * k; o.y += (ty - o.y) * k; if (!M.standing && Math.abs(o.x) + Math.abs(o.y) < 0.3) o.x = o.y = 0;
      }
      if (M.standing) { // the cubs try it too, and go over backwards
        M.st += dt;
        w.cubs.forEach((c, i) => { const u = M.st - 0.9 - i * 0.6; cubPose(c, u < 0 ? null : u < 1.5 ? 'stand' : u < 3 ? 'lie' : null); });
      } else if (!b.lock) {
        if (!b.moving && b.idle > 5 && (!b.pose || M.mine)) { b.pose = b.idle > 10 ? 'lie' : 'sit'; M.mine = true; }
        else if (M.mine && (b.moving || b.idle < 5)) { b.pose = null; M.mine = false; }
        for (const c of w.cubs) cubPose(c, M.mine && b.pose === 'lie' && c.state === 'idle' ? 'lie' : null);
      }
      for (const r of M.rings) r.t += dt;
      if (M.rings.length && M.rings[0].t > 0.9) M.rings.shift();
    },
    overlay(ctx, v) {
      for (const r of M.rings) { // the call: a soft ring of sound
        const [sx, sy] = v.fine(b.x, b.y - 8), rad = 6 + r.t * 46;
        ctx.globalAlpha = Math.max(0, 1 - r.t / 0.9) * 0.8; ctx.fillStyle = '#fff6d8';
        for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; ctx.fillRect(Math.round(sx + Math.cos(a) * rad), Math.round(sy + Math.sin(a) * rad * 0.5), 1, 1); }
      }
      ctx.globalAlpha = 1;
    },
  });
}
