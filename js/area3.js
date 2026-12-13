// The Night Climb (day 3). The family is late, so they walk on after dark up the steep, piney part
// of the mountain. Everything here is hushed: bats and moths for birds and butterflies, eyes at the
// edge of the trees, frogs that stop as you pass, and three animals who need a bear tonight:
// the owl whose owlet is on the ground, the keeper of the mushroom lights, and the frogs at the dark crossing.
import { clamp, hash2 } from './util.js';

const TAU = Math.PI * 2;

export function install(G) {
  if (G.area !== 'night-climb' || !G.events) return;
  const w = G.world, b = w.bear, sp = G.spots || {}, ysc = w.ysc, N = G.needs, fx = () => G.fx;
  const P = a => ({ x: a[0], y: a[1] }), dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const NS = G.night = { calm: 0, glow: 0, lit: 0 }; // calm: seconds the dark holds no fear; glow: seconds of spore-light on the family
  const WHO = ['mother', 'bramble', 'moss'];
  const soothe = (sec, rest = 0) => { NS.calm = Math.max(NS.calm, sec); if (N) for (const n of WHO) { N.add(n, 'fear', -1); N.add(n, 'cold', -1); if (rest) N.add(n, 'tired', -rest); } };
  // park the cubs somewhere with something to do (spots: [x, y, lookX, lookY]), or let them go
  const cubs = (on, spots, poses, tag = 'event') => w.cubs.forEach((c, i) => { // `tag` says whose lead it is, so one animal never lets go of another's cubs
    if (on && spots[i]) { if (c.called > 0) return; if (!c.lead || c.leadBy === tag) { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = tag; if (dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = tag; if (spots[i][2] != null) c.yaw = Math.atan2((spots[i][3] - c.y) / ysc, spots[i][2] - c.x); } else if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } }
    else if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } }
  });
  const sleeping = () => G.day && G.day.phase === 'night';
  // keep the tall pines from standing in front of the places where things happen (a crown hides whatever is just north of its trunk)
  const openUp = (x, y, rx = 46, n = 112) => { w.trees = w.trees.filter(tr => !(Math.abs(tr.x - x) < rx && tr.y > y + 3 && tr.y < y + n)); };
  const dot = (ctx, x, y, c, a = 1) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };

  // ============================================================================================
  // the night itself
  const bats = Array.from({ length: 7 }, (_, i) => ({ x: hash2(i, 1, 7) * 200, y: hash2(i, 2, 7) * 300, vx: (i & 1 ? 1 : -1) * (38 + hash2(i, 3, 7) * 40), ph: i * 1.7, t: hash2(i, 4, 7) * 6 }));
  const eyes = { on: 0, x: 0, y: 0, cd: 9, col: '#c8f08a' }, rocks = Object.values(w.props).filter(p => p.type === 'rock'), pools = (w.S.world.ponds || []).map(P);
  const glowSpots = (w.S.world.glowSpots || []).map(g => ({ x: g[0], y: g[1], r: g[2] }));
  let jarT = 12, frogT = 3, still = 0, star = { t: 0, cd: 30 };
  w.ext.push({
    update(dt) {
      if (G.intro || sleeping()) return;
      // the dark gets into the cubs slowly; light, company and a kind word take it out again
      if (NS.calm > 0) NS.calm -= dt;
      if (NS.glow > 0) NS.glow -= dt;
      if (N) {
        // the needs system lets fear and cold drain away by themselves; in the dark they are topped back up to a level
        // that depends on what is near: nothing (most), a mushroom patch (less), spore-light on your fur (little).
        // A kind word or a good deed (calm) switches the dark off altogether for a couple of minutes.
        const near = glowSpots.some(g => dist(b, g) < g.r + 30), k = NS.calm > 0 ? 0 : NS.glow > 0 ? 0.3 : near ? 0.7 : 1;
        [['mother', 0.12, 0.06], ['bramble', 0.32, 0.16], ['moss', 0.46, 0.22]].forEach(([n, top, chill]) => { const s = N.get(n); if (!s) return;
          if (s.fear < top * k) N.add(n, 'fear', dt * 0.05); if (s.cold < chill * k) N.add(n, 'cold', dt * 0.035); });
      }
      for (const q of bats) { q.x += q.vx * dt; q.ph += dt * 16; q.y += Math.sin(q.ph * 0.23) * 26 * dt; q.t -= dt; if (q.t < 0) { q.t = 1 + Math.random() * 4; q.vx = (Math.random() < 0.5 ? 1 : -1) * (36 + Math.random() * 44); } if (q.x < -20) q.x = w.W + 18; if (q.x > w.W + 20) q.x = -18; if (q.y < 20) q.y = 21; if (q.y > w.H * 0.8) q.y = w.H * 0.8; }
      still = !b.moving && b.idle > 2.5 ? Math.min(1, still + dt * 0.4) : Math.max(0, still - dt * 1.5);
      // something watching from the trees: two points of light that go out when you look at them
      if (eyes.on > 0) { eyes.on -= dt; if (dist(b, eyes) < 64) eyes.on = Math.min(eyes.on, 0.25); }
      else { eyes.cd -= dt; if (eyes.cd < 0 && b.moving && !(G.events && G.events.busy)) { eyes.cd = 16 + Math.random() * 16;
        for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, x = b.x + Math.cos(a) * (60 + Math.random() * 30), y = b.y + Math.sin(a) * (110 + Math.random() * 30) * ysc; if (w.inside(x, y) < -8 && w.inside(x, y) > -60) { eyes.x = x; eyes.y = y; eyes.on = 3 + Math.random() * 2.5; eyes.col = Math.random() < 0.5 ? '#c8f08a' : '#f0d27a'; if (N && NS.calm <= 0) { N.add('moss', 'fear', 0.04); } break; } } } }
      // voices of the night: a nightjar somewhere off in the pines, and the frogs at whichever pool is near
      jarT -= dt; if (jarT < 0) { jarT = 22 + Math.random() * 22; G.sfx('nightjar', { x: b.x + (Math.random() - 0.5) * 240, y: b.y - 60, vol: 0.7 }); }
      frogT -= dt; if (frogT < 0) { frogT = 1.6 + Math.random() * 3; let m = 1e9, q = null; for (const p of pools) { const d = dist(b, p); if (d < m) { m = d; q = p; } } if (q && m > 70 && m < 250) G.sfx('frog', { x: q.x + (Math.random() - 0.5) * 60, y: q.y, vol: 0.8 }); }
      star.cd -= dt; if (star.t > 0) star.t -= dt; else if (star.cd < 0) { star.cd = 45 + Math.random() * 50; star.t = 0.9; star.x = 0.2 + Math.random() * 0.6; star.y = Math.random() * 0.25; }
    },
    overlay(ctx, v) {
      if (G.intro) return;
      const { W, H, t } = v;
      // glow-worms on the rocks
      for (const r of rocks) { const [sx, sy] = v.fine(r.x, r.y); if (sx < -20 || sx > W + 20 || sy < -10 || sy > H + 20) continue; for (let i = 0; i < 4; i++) { const tw = Math.sin(t * 1.3 + i * 2.1 + r.x); if (tw > -0.2) dot(ctx, sx - 8 + hash2(i, r.x | 0, 3) * 16, sy - 4 - hash2(i, r.y | 0, 4) * 9, '#b8ff7a', 0.35 + 0.5 * Math.max(0, tw)); } }
      // moths round the mushroom lights
      for (const g of glowSpots) { const [sx, sy] = v.fine(g.x, g.y); if (sx < -g.r - 20 || sx > W + g.r + 20 || sy < -40 || sy > H + 40) continue; const n = Math.min(14, 4 + (g.r / 8 | 0)); for (let i = 0; i < n; i++) { const a = t * (0.5 + (i % 3) * 0.2) + i * 1.9, rr = (0.25 + hash2(i, 5, 9) * 0.7) * g.r, x = sx + Math.cos(a) * rr, y = sy + Math.sin(a * 1.3) * rr * 0.45 - 6 - (i % 4) * 3; ctx.globalAlpha = 0.75; ctx.fillStyle = '#e8ecd8'; if (Math.sin(t * 24 + i) > 0) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, 1); ctx.fillRect(Math.round(x) + 1, Math.round(y), 1, 1); } else ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } }
      // fireflies settle on a bear that keeps still
      if (still > 0.02) { const [sx, sy] = v.fine(b.x, b.y - 8); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const a = t * (0.4 + (i % 4) * 0.13) + i * 2.2, rr = 26 - still * 14 + (i % 5) * 4, x = sx + Math.cos(a) * rr, y = sy + Math.sin(a) * rr * 0.5 - (i % 3) * 3, on = Math.max(0, Math.sin(t * 2 + i * 1.3)); ctx.fillStyle = '#f0ff8a'; ctx.globalAlpha = still * on; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.globalAlpha = still * on * 0.3; ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); } ctx.globalCompositeOperation = 'source-over'; }
      // eyes
      if (eyes.on > 0) { const [sx, sy] = v.fine(eyes.x, eyes.y - 9), bl = eyes.on < 0.25 || (eyes.on % 1.7) < 0.12; if (!bl) { dot(ctx, sx - 2, sy, eyes.col, 0.95); dot(ctx, sx + 2, sy, eyes.col, 0.95); } }
      // bats
      ctx.globalAlpha = 0.8;
      for (const q of bats) { const x = Math.round(q.x), y = Math.round(q.y), up = Math.sin(q.ph) > 0; ctx.fillStyle = '#0a1016'; ctx.fillRect(x - 3, y + (up ? -1 : 1), 2, 1); ctx.fillRect(x + 2, y + (up ? -1 : 1), 2, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillStyle = '#26323e'; ctx.fillRect(x, y, 1, 1); }
      // now and then a star goes over
      if (star.t > 0) { const u = 1 - star.t / 0.9, x = star.x * W + u * 46, y = 30 + star.y * H + u * 18; for (let k = 0; k < 9; k++) dot(ctx, x - k * 2, y - k * 0.8, '#eaf4ff', (1 - k / 9) * Math.sin(u * Math.PI)); }
      // the family carrying spore-light
      if (NS.glow > 0) { const a = Math.min(1, NS.glow / 3); for (const e of [b, ...w.cubs]) { const [sx, sy] = v.fine(e.x, e.y - (e === b ? 9 : 5)), R1 = (e === b ? 17 : 9) + Math.sin(t * 5) * 1.2, n = e === b ? 30 : 18; for (let i = 0; i < n; i++) { const an = i / n * TAU + t * 0.7; dot(ctx, sx + Math.cos(an) * R1, sy + Math.sin(an) * R1 * 0.62, i % 2 ? '#ffffff' : '#9afff0', a * 0.9); } for (let i = 0; i < (e === b ? 7 : 3); i++) { const u = (t * 0.5 + i * 0.31) % 1; dot(ctx, sx + (hash2(i, 7, 41) - 0.5) * R1 * 1.6 + Math.sin(t * 2 + i) * 2, sy + 4 - u * 22, '#eafffa', a * Math.sin(u * Math.PI)); } }
        ctx.globalCompositeOperation = 'lighter'; for (const e of [b, ...w.cubs]) { const [sx, sy] = v.fine(e.x, e.y - (e === b ? 9 : 5)), R0 = e === b ? 15 : 8; for (let j = -R0 * 0.6; j <= R0 * 0.6; j++) { const hw = Math.sqrt(Math.max(0, R0 * R0 - (j / 0.6) ** 2)); ctx.globalAlpha = 0.07 * a; ctx.fillStyle = '#7af0e0'; ctx.fillRect(Math.round(sx - hw), Math.round(sy + j), Math.round(hw * 2), 1); } for (let i = 0; i < (e === b ? 12 : 6); i++) { const tw = Math.sin(t * 3 + i * 1.9 + e.x * 0.1); if (tw > 0) dot(ctx, sx + (hash2(i, 1, 21) - 0.5) * R0 * 1.5, sy + (hash2(i, 2, 21) - 0.5) * R0 * 0.9 - 1, '#b8fff0', a * tw); } } ctx.globalCompositeOperation = 'source-over'; }
      ctx.globalAlpha = 1;
    },
  });

  // a dead snag for an owl to sit on
  function drawSnag(ctx, sx, sy) { const h = this.h || 26; for (let k = 0; k < h; k++) { ctx.fillStyle = k % 5 ? '#2a2018' : '#3a2c20'; ctx.fillRect(sx - 2 + (k > h * 0.6 ? 1 : 0), sy - k, 4 - (k > h * 0.75 ? 1 : 0), 1); } ctx.fillStyle = '#3a2c20'; for (let k = 0; k < 9; k++) ctx.fillRect(sx + 1 + k, sy - h + 2 - (k >> 2), 1, 2); ctx.fillStyle = '#0a0806'; ctx.fillRect(sx - 2, sy, 5, 1); }
  // her tree: an old pine with one good low branch
  function drawOwlTree(ctx, sx, sy) {
    for (let k = 0; k < 64; k++) { const wd = k < 6 ? 7 - (k >> 1) : k > 50 ? 3 : 4; ctx.fillStyle = (k + (k >> 2)) % 4 ? '#2e2218' : '#44321f'; ctx.fillRect(sx - wd, sy - k, wd * 2, 1); ctx.fillStyle = '#6a8ea0'; ctx.globalAlpha = 0.35; ctx.fillRect(sx + wd - 1, sy - k, 1, 1); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#3a2a1c'; for (let k = 0; k < 20; k++) ctx.fillRect(sx + 3 + k, sy - 31 - (k > 12 ? 1 : 0), 1, 3); ctx.fillStyle = '#6a8ea0'; ctx.globalAlpha = 0.3; ctx.fillRect(sx + 4, sy - 32, 18, 1); ctx.globalAlpha = 1;
    for (let tier = 0; tier < 5; tier++) { const y0 = sy - 46 - tier * 9, hw = 20 - tier * 3; for (let j = 0; j < 11; j++) { const ww = Math.round(hw * (j / 11) + 2); ctx.fillStyle = j > 8 ? '#0a2a26' : (tier + j) % 3 ? '#103a34' : '#165046'; ctx.fillRect(sx - ww, y0 + j, ww * 2, 1); if (j === 2) { ctx.fillStyle = '#3a8a78'; ctx.fillRect(sx + ww - 3, y0 + j, 2, 1); } } }
  }

  // ============================================================================================
  // 1. The owl, and her owlet on the ground
  const flyTo = (e, x, y, z, T) => { e.fl = { fx: e.x, fy: e.y, fz: e.z, gx: x, gy: y, gz: z, u: 0, T: T || Math.max(0.6, Math.hypot(x - e.x, (y - e.y) / ysc) / 120) }; e.yaw = Math.atan2((y - e.y) / ysc, x - e.x); G.sfx('rustle', { x: e.x, y: e.y, vol: 0.4 }); };
  const flying = (e, dt) => { const f = e.fl; if (!f) return false; f.u = Math.min(1, f.u + dt / f.T); const u = f.u * f.u * (3 - 2 * f.u); e.x = f.fx + (f.gx - f.fx) * u; e.y = f.fy + (f.gy - f.fy) * u; e.z = f.fz + (f.gz - f.fz) * u + Math.sin(u * Math.PI) * 14; e.pose = 'fly'; e.ph = (e.ph + dt * 2.4) % 1; e.mv = true; if (f.u >= 1) { e.fl = null; e.pose = null; e.z = f.gz; } return true; };
  const st0 = P(w.S.world.start), TR = P(sp.owlTree || [270, 1480]), JN = { x: 540, y: 1460 };
  const OWL = {
    id: 'owlet', first: 'arrive', leave: 330, back: 190,
    home(E) { const s = E.state; return s === 'hunt' || s === 'herd' ? E.chick : s === 'climb' || s === 'thanks' ? TR : E.owl; },
    setup(E) {
      E.snag1 = { k: 3, x: st0.x - 34, y: st0.y - 66, h: 26, draw: drawSnag }; E.snag2 = { k: 3, x: JN.x - 14, y: JN.y - 26, h: 24, draw: drawSnag }; E.tree = { k: 3, x: TR.x, y: TR.y, draw: drawOwlTree };
      E.owl = E.actor('owl', E.snag1.x + 5, E.snag1.y + 0.5, { z: 25, sh: 0, bh: 22, yaw: 0.9 });
      E.chick = E.actor('owlet', TR.x + 92, TR.y + 50, { sh: 3, bh: 12, hidden: true, yaw: 2 });
      E.base = { x: TR.x + 10, y: TR.y + 7 }; E.cl = 0; E.hopCd = 0; E.coach = 4; E.hiss = 1; E.best = 1e9; E.nag = 0; E.nagT = 6; E.leg = 0; E.peep = 5;
      w.solids.push([TR.x, TR.y - 2, 6]);
    },
    away(E) {
      cubs(false);
      if (E.state === 'herd' || E.state === 'hunt') E.say(E.owl, ['Bear. She is still on the ground.']);
      else if (E.state === 'climb') { E.cl = 0; E.say(E.owl, ['She cannot climb air, bear.']); }
      else if (E.state === 'lead' || E.state === 'ask') E.say(E.owl, ['Bear. Please.']);
    },
    back2(E) { if (E.state === 'ask' || E.state === 'lead') { E.say(E.owl, ['Bear. This way. My small one is on the ground.']); G.sfx('hoot', { x: E.owl.x, y: E.owl.y }); } else if (E.state === 'herd') E.say(E.owl, ['Good. Behind her, and walk her to my tree.']); else if (E.state === 'climb') E.say(E.owl, ['Against the trunk. Stand tall.']); },
    idle(E, dt) {
      const owl = E.owl; if (!flying(owl, dt) && owl.pose !== 'talk') owl.pose = null;
      if (E.done) { // home on the branch, the two of them
        E.peep -= dt; const c = E.chick; c.x = TR.x + 21; c.y = TR.y + 0.6; c.z = 33; c.sh = 0;
        if (E.peep < 0 && E.near(TR, 90) && !E.talking) { E.peep = 14 + Math.random() * 10; G.sfx('peep', { x: c.x, y: c.y }); if (E.once('p1')) E.say(c, ['Big.'], { delay: 0.2 }); }
        E.face(owl, b.x, b.y, dt * 0.5);
      }
    },
    states: {
      arrive: { // a few breaths after they walk in: late to be walking, the water is loud, eat
        update(E, dt) {
          const owl = E.owl; E.face(owl, b.x, b.y, dt);
          if (!E.flags.hello) { if (E.t > 5.5 && E.near(owl, 190) && !sleeping()) { E.flags.hello = 1; owl.pose = 'talk'; G.sfx('hoot', { x: owl.x, y: owl.y, vol: 0.8 });
            E.say(owl, ['Late to be walking, bears.', 'The lake is a good climb yet.', 'You will not lose the water. It is loud in the dark.', 'Keep the sound of it on one side.', 1.2, 'Eat first. Night berries. The pale ones, by the water.'], { delay: 0.6 }); E.after(15, () => { if (G.food && G.food.hint) G.food.hint('berries'); }); } return; }
          owl.pose = E.talking ? 'talk' : null;
          if (!E.talking || !E.near(owl, 260)) { owl.pose = null; flyTo(owl, owl.x - 90, owl.y - 150, 60, 1.6); E.go('roost'); }
        },
      },
      roost: { // she is ahead of you; she comes down again where the path to her tree leaves the trail
        update(E) { const owl = E.owl; if (!owl.fl && !owl.hidden && E.t > 1.7) owl.hidden = true; if (owl.hidden && E.bearAt(JN.x, JN.y + 30, 120) && !sleeping()) { owl.hidden = false; owl.x = JN.x - 120; owl.y = JN.y - 120; owl.z = 60; flyTo(owl, E.snag2.x + 5, E.snag2.y + 0.5, 23, 1.3); E.go('ask'); } },
      },
      ask: {
        live: true,
        enter(E) { G.sfx('hoot', { x: JN.x, y: JN.y }); E.say(E.owl, ['Bear. Stop. I need you.', 'My small one has fallen. She cannot fly yet.', 'I cannot lift her. And the fox is about tonight.', 'This way. Follow my voice.'], { delay: 1.4 }); },
        update(E, dt) { const owl = E.owl; E.face(owl, b.x, b.y, dt); if (!owl.fl) owl.pose = E.talking ? 'talk' : null; if (!E.talking) { E.leg = 0; E.go('lead'); } },
      },
      lead: { // from perch to perch along the spur, hooting
        live: true,
        update(E, dt) {
          const owl = E.owl, route = [[430, 1478, 10], [340, 1492, 8], [TR.x + 14, TR.y + 0.5, 33]];
          if (owl.fl) return;
          const d = E.dist(owl);
          if (E.leg < route.length) { if (d < 92 || E.leg === 0) { const r = route[E.leg++]; flyTo(owl, r[0], r[1], r[2]); G.sfx('hoot', { x: r[0], y: r[1], vol: 0.7 }); if (E.leg === 2 && !E.talking) E.say(owl, ['She went down at dusk.', 'I have called and called.'], { delay: 1 }); E.nagT = 6; }
            else { E.face(owl, b.x, b.y, dt); E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 8; E.say(owl, [['This way, bear.'], ['Here. Come.'], ['Follow the hooting.']][E.nag++ % 3]); G.sfx('hoot', { x: owl.x, y: owl.y }); } } }
          else if (E.bearAt(TR.x + 40, TR.y + 20, 96)) E.go('hunt');
          else { E.face(owl, b.x, b.y, dt); E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 8; E.say(owl, ['My tree. Here.']); G.sfx('hoot', { x: owl.x, y: owl.y }); } }
        },
      },
      hunt: { // somewhere in the ferns, hissing
        live: true,
        enter(E) { E.chick.hidden = false; E.say(E.owl, ['Listen. That hissing. That is her.', 'In the ferns, to the south. Go gently.'], { delay: 0.3 }); },
        update(E, dt) {
          const c = E.chick, owl = E.owl; E.face(owl, c.x, c.y, dt); owl.pose = E.talking ? 'talk' : null;
          E.hiss -= dt; if (E.hiss < 0) { E.hiss = 2.1; G.sfx('hiss', { x: c.x, y: c.y }); c.jx = 1; } if (c.jx) c.jx = Math.max(0, c.jx - dt * 3);
          E.face(c, b.x, b.y, dt);
          if (E.near(c, 62)) E.go('herd');
        },
      },
      herd: { // she walks away from big things: be a big thing in the right place
        live: true,
        enter(E) { E.say(E.owl, ['There. Now. She will walk away from you.', 'So stand where she must NOT go.', 'Walk her to the foot of my tree.'], { delay: 0.2 }); E.best = E.dist(E.chick, E.base); E.coach = 11; },
        update(E, dt) {
          const c = E.chick, owl = E.owl, B0 = E.base, d = E.dist(c), toTree = E.dist(c, B0);
          owl.pose = E.talking ? 'talk' : null; E.face(owl, c.x, c.y, dt);
          cubs(true, [[TR.x + 34, TR.y + 22, c.x, c.y], [TR.x + 44, TR.y + 14, c.x, c.y]], ['sit', 'sit']);
          E.hopCd -= dt; E.hiss -= dt; if (E.hiss < 0) { E.hiss = 3; G.sfx('hiss', { x: c.x, y: c.y, vol: 0.6 }); }
          if (c.hop) { c.hop.u += dt * 3.2; const u = clamp(c.hop.u); c.x = c.hop.fx + (c.hop.gx - c.hop.fx) * u; c.y = c.hop.fy + (c.hop.gy - c.hop.fy) * u; c.z = Math.sin(u * Math.PI) * 5; c.pose = 'walk'; c.ph = u; c.mv = true; if (u >= 1) { c.hop = null; c.z = 0; c.pose = null; } }
          else if (d < 30 && E.hopCd < 0) {
            let a = Math.atan2((c.y - b.y) / ysc, c.x - b.x); const fast = b.run && b.moving; if (fast) a += (Math.random() - 0.5) * 2.4;
            let gx = c.x + Math.cos(a) * 15, gy = c.y + Math.sin(a) * 15 * ysc;
            if (w.inside(gx, gy) < 14 || w.kindAt(gx, gy) === 2) { a += 1.3; gx = c.x + Math.cos(a) * 15; gy = c.y + Math.sin(a) * 15 * ysc; }
            c.hop = { u: 0, fx: c.x, fy: c.y, gx, gy }; c.yaw = a; E.hopCd = 0.55; G.sfx('peep', { x: c.x, y: c.y, vol: 0.5 });
            if (fast && !E.talking) E.say(owl, [E.once('f1') ? 'Slower. You are frightening her.' : 'Slowly, bear. Walk.']);
          } else if (!c.hop) E.face(c, b.x, b.y, dt);
          // the owl coaches from the branch
          E.coach -= dt;
          if (toTree < E.best - 18) { E.best = toTree; if (!E.talking && E.coach < 4) { E.coach = 7; E.say(owl, [toTree < 46 ? 'Nearly. A little more.' : E.once('y1') ? 'Yes. Like that.' : 'Good. Keep behind her.']); } }
          if (E.coach < 0 && !E.talking) { E.coach = 8; const wrong = (c.x - b.x) * (B0.x - c.x) + (c.y - b.y) * (B0.y - c.y) / (ysc * ysc) < 0;
            if (wrong && d < 70) E.say(owl, [E.once('w1') ? 'Other side. Get behind her.' : 'She goes away from you. Put her between you and my tree.']);
            else if (d > 70) E.say(owl, ['Closer. She only moves when you are near.']);
            else if (E.once('hh')) G.gossip(c, ['She walks away from big things.', 'So be a big thing in the right place.'], { delay: 0.2 }); }
          if (toTree < 15 && !c.hop) { cubs(false); E.go('climb'); }
        },
      },
      climb: { // up the bear, since she cannot get up the bark
        live: true,
        enter(E) { const c = E.chick; c.x = E.base.x - 2; c.y = E.base.y - 3; E.cl = 0; E.wait = 0; E.say(E.owl, ['Good. Now. She cannot climb the bark.', 'Stand tall against my tree, bear.', 'She will climb your back.'], { delay: 0.2 }); },
        update(E, dt) {
          const c = E.chick, owl = E.owl, B0 = E.base, at = E.bearAt(B0.x, B0.y, 17), up = at && b.standing;
          owl.pose = E.talking ? 'talk' : null; E.face(owl, b.x, b.y, dt);
          E.wait += dt;
          if (up) { E.cl = Math.min(1, E.cl + dt / 3.4); E.slid = false; E.wait = 0; if (E.once('hold') && !E.talking) E.say(owl, ['Hold still. Hold still.']); if (Math.random() < dt * 3) G.sfx('peep', { x: c.x, y: c.y, vol: 0.3 }); }
          else if (E.cl > 0) { E.cl = Math.max(0, E.cl - dt * 0.9); if (!E.slid && E.cl < 0.6) { E.slid = true; if (!E.talking) E.say(owl, ['Down she slides.', 'Up again, bear. And hold.']); } }
          if (E.cl > 0) { c.x = b.x + 1; c.y = b.y + 0.4; c.z = 6 + E.cl * 26; c.sh = 0; c.pose = 'walk'; c.ph = (w.t * 2) % 1; c.mv = true; } else if (!E.near(c, 200) || true) { if (E.cl <= 0) { c.x = B0.x - 2; c.y = B0.y - 3; c.z = 0; c.sh = 3; c.pose = null; } }
          if (!E.talking && E.wait > 9) { E.wait = 0; E.say(owl, [at ? (E.once('h2') ? 'Hold your finger on yourself, bear. Up on your back legs.' : 'Finger on the bear. Hold it there.') : 'Here. Right against the trunk.']); E.asked = (E.asked || 0) + 1; if (E.asked > 3) E.wait = -14; }
          if (E.cl >= 1) { G.sfx('chime', { x: TR.x, y: TR.y }); if (fx()) fx().heart(TR.x + 18, TR.y, 40); E.done = true; E.go('thanks'); }
        },
      },
      thanks: { // the best bed on the mountain, pale berries, and what she has seen from up here
        live: true,
        enter(E) {
          soothe(80, 0.3); if (G.food && G.food.hint) E.after(9, () => G.food.hint('berries')); G.note('owlet', "The owl's owlet");
          E.say(E.owl, ['She is up. She is up.', 'Thank you, bear.', 1.6,
            'Sleep under my tree, if you are tired. Dry needles. No wind.', 'And pale berries behind the root. Eat.', 2,
            'I have watched bears go up this way every spring.', 'The old one from the low den always slept under my tree.', 'She snored.', 2,
            'A good climb still. Then the trees stop.', 'The stream is east of here. You can hear it.', 'Keep it on one side, and go up.'], { delay: 0.8 });
        },
        update(E, dt) { const owl = E.owl; owl.pose = E.talking ? 'talk' : null; E.face(owl, b.x, b.y, dt); if (!E.talking || (E.t > 8 && !E.near(TR, 120))) E.go('after'); },
      },
      after: {},
    },
    tap(E, wx, wy) { // a tap on her tree walks the bear to the standing place
      if (E.state !== 'climb' || E.gone || b.lock) return false;
      if (Math.abs(wx - b.x) <= 11 && wy >= b.y - 19 && wy <= b.y + 3) return false; // a touch on the bear herself is hers: that is how she stands
      if (Math.abs(wx - TR.x) < 16 && wy < TR.y + 10 && wy > TR.y - 60) { b.tx = E.base.x; b.ty = E.base.y; b.go = true; return true; }
      return false;
    },
    things(E, out) { out.push(E.tree); if (!E.flags.gone1 && E.state === 'arrive' || E.state === 'roost') out.push(E.snag1); out.push(E.snag2); },
    overlay(E, ctx, v) {
      const t = v.t;
      if (E.state === 'herd' && !E.gone) { // where she has to get to: a trail of pale marks to the foot of the tree
        const c = E.chick, B0 = E.base, n = 9; for (let i = 1; i <= n; i++) { const u = i / (n + 1), [sx, sy] = v.fine(c.x + (B0.x - c.x) * u, c.y + (B0.y - c.y) * u); dot(ctx, sx, sy, '#dff4ff', 0.25 + 0.5 * Math.max(0, Math.sin(t * 4 - i * 0.8))); }
      }
      if ((E.state === 'herd' || E.state === 'climb') && !E.gone) { const [sx, sy] = v.fine(E.base.x, E.base.y); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * 0.6; dot(ctx, sx + Math.cos(a) * 8, sy + Math.sin(a) * 4, '#fff6c0', 0.45 + 0.4 * Math.sin(t * 3 + i)); } }
      if (E.state === 'hunt' || E.state === 'herd') { const [sx, sy] = v.fine(TR.x - 86, TR.y + 46); if ((t % 6) > 0.3 && (t % 6) < 4.4 && w.inside(TR.x - 86, TR.y + 46) < 40) { dot(ctx, sx - 2, sy, '#ffb060', 0.9); dot(ctx, sx + 2, sy, '#ffb060', 0.9); } } // the fox, keeping his distance
      ctx.globalAlpha = 1;
    },
  };
  const owlE = G.events.add(OWL);
  for (const q of [[TR.x, TR.y, 60], [TR.x + 60, TR.y + 30, 70], [JN.x, JN.y, 50], [st0.x - 30, st0.y - 60, 40]]) openUp(q[0], q[1], q[2]);

  // ============================================================================================
  // the way out at the top
  const EX = (w.S.world.exits || [])[0];
  if (EX) G.events.add({
    id: 'top', first: 'wait',
    setup(E) { E.sn = { k: 3, x: EX.x - 46, y: EX.y + 118, h: 24, draw: drawSnag }; E.owl = E.actor('owl', E.sn.x + 5, E.sn.y + 0.5, { z: 23, sh: 0, bh: 22, hidden: true }); },
    states: {
      wait: { update(E, dt) { if (E.bearAt(EX.x, EX.y + 130, 150) && !sleeping() && !G.events.list.some(o => o !== E && o.talking)) { E.owl.hidden = false; E.go('say'); } } },
      say: { enter(E) { const o = E.owl; if (!G.gossip(b, ['Up there the trees stop.', 'Then it is only the lake.'], { delay: 0.3 })) E.say(o, ['Up there the trees stop.', 'Then it is only the lake.']); E.say(o, ['Straight up, along the water.', 'I will see you at the top.'], { delay: 6.5 }); G.sfx('hoot', { x: o.x, y: o.y, vol: 0.6 }); },
        update(E, dt) { E.owl.pose = E.talking ? 'talk' : null; E.face(E.owl, b.x, b.y, dt); } },
    },
    things(E, out) { out.push(E.sn); },
  });

  // ============================================================================================
  // 2. The mushroom hollow, and the very small, very serious hedgehog who keeps its lights
  const MC = P(sp.mushrooms || [1000, 1960]);
  function drawPatch(ctx, sx, sy) { // a clump of caps: blue-white when lit, grey when trodden out
    const lit = this.lit, t = w.t;
    for (const [dx, dy, r] of [[-7, 1, 3], [-2, -2, 4], [4, 0, 3], [8, 2, 2], [1, 3, 2], [-4, 4, 2]]) {
      const x = sx + dx, y = sy + dy - (lit ? 0 : -1); ctx.fillStyle = lit ? '#d8ecf0' : '#3a4a50'; ctx.fillRect(x, y - (lit ? r : 1), 1, lit ? r : 1);
      for (let j = 0; j < (lit ? 3 : 2); j++) { const hw = r - j + (lit ? 0 : 1); ctx.fillStyle = lit ? ['#b8fff4', '#5ae8dc', '#2ab4c0'][j] : ['#52626a', '#3c4a52'][j]; ctx.fillRect(x - hw, y - (lit ? r : 1) - 2 + j, hw * 2 + 1, 1); }
      if (lit && Math.sin(t * 2 + dx) > 0.2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - r - 2, 1, 1); }
    }
    if (this.white) { ctx.fillStyle = '#fffaf0'; for (const [dx, dy] of [[-5, 2], [0, 0], [5, 3], [2, 5]]) { ctx.fillRect(sx + dx - 2, sy + dy - 4, 5, 2); ctx.fillRect(sx + dx - 1, sy + dy - 5, 3, 1); ctx.fillStyle = '#d8c8a8'; ctx.fillRect(sx + dx, sy + dy - 2, 1, 2); ctx.fillStyle = '#fffaf0'; } }
  }
  const MUSH = {
    id: 'mushrooms', first: 'wait', leave: 250, back: 140,
    home(E) { return E.state === 'flies' && E.sw.mode !== 'home' ? { x: (MC.x + E.sw.x) / 2, y: (MC.y + E.sw.y) / 2 } : E.state === 'ask' || E.state === 'lead' ? E.kp : MC; },
    setup(E) {
      E.kp = E.actor('keeper', MC.x - 124, MC.y - 36, { sh: 6, bh: 18, yaw: 2.6, voice: 'hedgehog' });
      const mk = (dx, dy, lit, o) => Object.assign({ k: 3, x: MC.x + dx, y: MC.y + dy, lit, draw: drawPatch }, o);
      E.src = mk(2, -6, true); E.dark = [mk(-58, 20, false), mk(54, -30, false), mk(66, 36, false)]; E.white = mk(-18, 26, true, { white: true, eaten: false });
      // the trodden patches really are dark: take the world's own glow off them until they are lit again
      E.took = []; for (let i = w.glows.length - 1; i >= 0; i--) { const g = w.glows[i]; if (E.dark.some(d => Math.hypot(g[0] - d.x, (g[1] - d.y) / ysc) < 34)) { E.took.push(g); w.glows.splice(i, 1); } }
      E.sw = { x: MC.x - 250, y: MC.y - 58, mode: 'far', vx: 0, vy: 0 }; E.msg = 0; E.stood = 0; E.shake = 0; E.nagT = 8; E.eat = 0;
    },
    relight(E, d) { d.lit = true; for (let i = E.took.length - 1; i >= 0; i--) { const g = E.took[i]; if (Math.hypot(g[0] - d.x, (g[1] - d.y) / ysc) < 34) { w.glows.push(g); E.took.splice(i, 1); } } for (let i = 0; i < 5; i++) w.glows.push([d.x + (Math.random() - 0.5) * 22, d.y + (Math.random() - 0.5) * 9 - 3]); G.sfx('chime', { x: d.x, y: d.y }); if (fx()) { fx().burst(d.x, d.y - 4, 'star', 12, 8); } },
    away(E) { cubs(false); if (E.state === 'light') E.say(E.kp, ['Bear! My lights!']); else if (E.state === 'flies') E.say(E.kp, ['They are waiting for you, the flies.']); },
    back2(E) { if (E.state === 'light') E.say(E.kp, ['Bright ones first. Then a dark one, and shake.']); },
    idle(E, dt) {
      const S = E.sw; // the fireflies: a small cloud that follows a glowing thing, if it goes slowly
      S.x += S.vx * dt; S.y += S.vy * dt; S.vx *= 0.9; S.vy *= 0.9;
      if (E.shake > 0) { E.shake -= dt; b.pose = 'shake'; if (E.shake <= 0 && b.pose === 'shake') b.pose = null; }
      if (E.done && NS.lit < 1) NS.lit = Math.min(1, NS.lit + dt * 0.4);
    },
    states: {
      wait: { update(E, dt) { const k = E.kp; if (E.near(k, 150) && E.onScreen(k) && !E.talking && E.once('psst')) E.say(k, ['Psst. Bear. Big feet. Here.']); if (E.near(k, 56) && !sleeping()) E.go('ask'); } },
      ask: {
        live: true,
        enter(E) { E.say(E.kp, ['You. Bear. You have very big feet.', 'Something big came through my hollow. Before you.', 'Three of my lights are out. Trodden flat.', 'I keep the lights. It is what I do.', 'Come. I will show you. Mind where you step.'], { delay: 0.2 }); },
        update(E, dt) { E.face(E.kp, b.x, b.y, dt); if (!E.talking) E.go('lead'); },
      },
      lead: {
        live: true,
        update(E, dt) {
          const k = E.kp;
          if (E.near(k, 80)) { if (E.walk(k, MC.x - 12, MC.y + 6, 26, dt)) { E.go('light'); return; } E.nagT = 5; }
          else { E.face(k, b.x, b.y, dt); E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 8; E.say(k, [E.once('n1') ? 'Keep up. I am the small one here.' : 'This way. Toward the glow.']); } }
        },
      },
      light: { // carry the glow from a bright patch to each dark one, and shake it off there
        live: true,
        enter(E) { E.say(E.kp, ['There. See the three dark ones?', 'Stand in the bright ones. The light gets on your fur.', 'Then stand in a dark patch and shake. Before it fades!'], { delay: 0.2 }); E.nagT = 14; },
        update(E, dt) {
          const k = E.kp, dark = E.dark.filter(d => !d.lit), lit = [E.src, ...E.dark.filter(d => d.lit)];
          k.pose = null; E.face(k, b.x, b.y, dt);
          if (lit.some(p => E.bearAt(p.x, p.y, 13))) { if (NS.glow < 4) { G.sfx('chime', { x: b.x, y: b.y, vol: 0.6 }); if (fx()) fx().burst(b.x, b.y - 8, 'star', 8, 10); if (E.once('g1')) { E.say(k, ['There. You are carrying it.', 'Now a dark patch. Quick!']); E.after(3.4, () => { if (fx()) for (const c of w.cubs) fx().heart(c.x, c.y, 10); E.say(k, ['The small ones glow too. Do not let them lick it.'], { delay: 0.2 }); }); } } NS.glow = 22; E.faded = false; }
          const d = dark.find(q => E.bearAt(q.x, q.y, 15));
          if (d && NS.glow > 0) { E.stood = b.moving ? 0 : E.stood + dt; if (E.stood > 0.25 && E.once('sh' + E.dark.indexOf(d)) && !E.talking) E.say(k, ['Shake! Shake yourself, bear!']); if (E.stood > 1.6) MUSH.shakeOn(E, d); }
          else { E.stood = 0; if (d && NS.glow <= 0 && !E.talking && E.once('nol' + dark.length)) E.say(k, ['No light on you. The bright ones first.']); }
          if (NS.glow <= 0 && NS.glow > -1 && dark.length && !E.faded) { E.faded = true; NS.glow = -2; if (!E.talking) E.say(k, [E.once('f1') ? 'Faded. No harm done. Back to the bright ones.' : 'Gone again. More light.']); }
          E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 16; if (E.once('by')) G.gossip(k, ['He counts them every night.', 'Every single night.'], { delay: 0.2 }); else E.say(k, [NS.glow > 0 ? 'A dark patch. Stand in it. Shake.' : 'Stand in the bright ones first.']); }
          if (!dark.length && E.shake <= 0) E.go('flies');
        },
      },
      flies: { // the fireflies went down to the water when the lights went out: bring them home
        live: true,
        enter(E) { const S = E.sw; S.mode = 'wait'; E.say(E.kp, ['All three! Look at it. Look!', 1.2, 'But the fireflies have not come back.', 'They went down to the water when it went dark.', 'Glow, and fetch them. They follow a glowing thing.', 'Walk. Do not run. They are not clever.'], { delay: 0.3 }); E.nagT = 20; },
        update(E, dt) {
          const k = E.kp, S = E.sw, lit = [E.src, ...E.dark]; E.face(k, b.x, b.y, dt);
          if (lit.some(p => E.bearAt(p.x, p.y, 13))) { if (NS.glow < 4) { G.sfx('chime', { x: b.x, y: b.y, vol: 0.6 }); if (fx()) fx().burst(b.x, b.y - 8, 'star', 8, 10); } NS.glow = 45; }
          const d = E.dist(S);
          if (S.mode === 'wait') { if (d < 40 && NS.glow > 0) { S.mode = 'follow'; G.sfx('chime', { x: S.x, y: S.y, vol: 0.5 }); if (E.once('got') ) G.gossip(S, ['Oh, they like her.', 'Slowly now. Slowly.'], { delay: 0.2 }); } else if (d < 60 && NS.glow <= 0 && !E.talking && E.once('dull')) G.gossip(S, ['They do not know you without the light.', 'Go and glow first.']); }
          else if (S.mode === 'follow') {
            if (NS.glow <= 0) { S.mode = 'wait'; if (!E.talking) E.say(k, ['Your light is out! More light. They will wait.']); }
            else if (d > 78) { S.mode = 'wait'; if (!E.talking) G.gossip(S, [E.once('l1') ? 'Too fast. They have lost her.' : 'Lost again. Walk, bear.']); }
            else { const sp2 = 34, dx = b.x - S.x, dy = (b.y - 10 - S.y) / ysc, dd = Math.hypot(dx, dy) || 1; if (dd > 12) { S.vx = dx / dd * sp2; S.vy = dy / dd * sp2 * ysc; } }
            if (E.dist(S, MC) < 46) { S.mode = 'home'; E.go('feast'); return; }
          }
          E.nagT -= dt; if (E.nagT < 0 && !E.talking) { E.nagT = 18; E.say(k, [S.mode === 'follow' ? 'Slowly. Bring them in.' : NS.glow > 0 ? 'West, by the path to the water. Go and stand among them.' : 'Glow first. Then fetch them.']); }
        },
      },
      feast: { // everything lit: the brightest place on the mountain, and something to eat
        live: true,
        enter(E) {
          E.done = true; soothe(90, 0.3); G.note('mushrooms', 'The mushroom hollow'); G.sfx('chime', { x: MC.x, y: MC.y });
          for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()); w.glows.push([MC.x + Math.cos(a) * r * 96, MC.y + Math.sin(a) * r * 44 - 3]); }
          E.say(E.kp, ['There. THERE. That is how it should be.', 1.4, 'Eat. The white ones, by my foot.', 'Not the blue. Never the blue.', 2,
            'The lights are how small things find the stream at night.', 'Every patch points downhill, to the water.', 'When the lake freezes, far up, the lights go out.', 'That is how we know.', 'My mother kept them. Hers before her.', 2,
            'The water is west of here. Follow the lights down to it.', 'Then up. Further than you would think.'], { delay: 0.6 });
        },
        update(E, dt) {
          const k = E.kp, W0 = E.white; k.pose = null; E.face(k, b.x, b.y, dt);
          if (E.eat > 0) { E.eat -= dt; cubs(true, [[W0.x - 10, W0.y + 7, W0.x, W0.y], [W0.x + 11, W0.y + 6, W0.x, W0.y]], ['eat', 'eat']); if (E.eat <= 0) { cubs(false); if (E.mine) { E.mine = false; b.lock = false; if (b.pose === 'eat') b.pose = null; } } }
          else if (E.want && !W0.eaten && E.bearAt(W0.x, W0.y + 7, 12) && !b.lock) { W0.eaten = true; W0.white = false; E.mine = true; b.lock = true; b.go = false; b.pose = 'eat'; E.eat = 3; G.sfx('munch', { x: W0.x, y: W0.y }); if (N) for (const n of WHO) N.feed(n, 0.45); }
          if (E.t > 9 && E.eat <= 0 && !E.near(MC, 150)) { cubs(false); E.go('after'); return; } // she has heard enough
          if (!E.talking && E.eat <= 0) { if (!W0.eaten && E.once('eatnag')) { E.say(k, ['The white ones. Eat them. Go on.']); return; } if (W0.eaten || E.t > 70) E.go('after'); }
        },
      },
      after: {},
    },
    shakeOn(E, d) { E.shake = 0.9; E.stood = 0; MUSH.relight(E, d); G.sfx('shake', { x: b.x, y: b.y }); const left = E.dark.filter(q => !q.lit).length; if (left) E.say(E.kp, [left === 2 ? 'One! Yes!' : 'Two. The last one now.']); },
    tap(E, wx, wy) {
      if (E.gone || b.lock) return false;
      if (E.state === 'light' && NS.glow > 0 && Math.abs(wx - b.x) <= 11 && wy >= b.y - 19 && wy <= b.y + 3) { const d = E.dark.find(q => !q.lit && E.bearAt(q.x, q.y, 16)); if (d) { MUSH.shakeOn(E, d); return true; } }
      if (E.state === 'feast' && !E.white.eaten && Math.hypot(wx - E.white.x, (wy - E.white.y) / ysc) < 20) { E.want = true; b.tx = E.white.x; b.ty = E.white.y + 7; b.go = true; return true; }
      return false;
    },
    things(E, out) { out.push(E.src, ...E.dark); if (E.done) out.push(E.white); },
    overlay(E, ctx, v) {
      const t = v.t, S = E.sw;
      if (S.mode !== 'far' && S.mode !== 'home') { const [sx, sy] = v.fine(S.x, S.y); if (sx > -40 && sx < v.W + 40 && sy > -40 && sy < v.H + 40) { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const a = t * (0.5 + (i % 5) * 0.17) + i * 2.4, r = 6 + (i % 7) * 3, x = Math.round(sx + Math.cos(a) * r), y = Math.round(sy + Math.sin(a * 1.2) * r * 0.55), on = Math.max(0, Math.sin(t * 2.2 + i * 1.7)); ctx.fillStyle = '#f4ff8a'; ctx.globalAlpha = 0.3 + 0.7 * on; ctx.fillRect(x, y, 1, 1); ctx.globalAlpha = 0.25 * on; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } ctx.globalCompositeOperation = 'source-over'; } }
      if (E.state === 'light' && !E.gone) for (const d of E.dark) if (!d.lit) { const [sx, sy] = v.fine(d.x, d.y); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 0.5; dot(ctx, sx + Math.cos(a) * 12, sy + Math.sin(a) * 6, '#9ad0e0', 0.25 + 0.3 * Math.sin(t * 3 + i)); } }
      if (NS.lit > 0) { // the hollow alight: a slow breathing glow over all of it, and sparks going up
        const [sx, sy] = v.fine(MC.x, MC.y - 4); if (sx > -140 && sx < v.W + 140 && sy > -90 && sy < v.H + 90) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#58f0e0';
          for (let k = 0; k < 5; k++) { const R0 = (110 - k * 19) * (1 + 0.04 * Math.sin(t * 1.1 + k)); ctx.globalAlpha = 0.035 * NS.lit; for (let j = -R0 * 0.5; j <= R0 * 0.5; j += 1) { const hw = Math.sqrt(Math.max(0, R0 * R0 - (j / 0.5) ** 2)); ctx.fillRect(Math.round(sx - hw), Math.round(sy + j), Math.round(hw * 2), 1); } }
          for (let i = 0; i < 40; i++) { const u = (t * (0.08 + (i % 5) * 0.02) + i * 0.137) % 1, x = sx + (hash2(i, 1, 33) - 0.5) * 190 + Math.sin(t + i) * 3, y = sy + (hash2(i, 2, 33) - 0.5) * 80 - u * 34; ctx.fillStyle = i % 3 ? '#c8fff4' : '#f4ff8a'; ctx.globalAlpha = NS.lit * Math.sin(u * Math.PI) * 0.9; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
          ctx.globalCompositeOperation = 'source-over'; } }
      ctx.globalAlpha = 1;
    },
  };
  const mushE = G.events.add(MUSH);
  for (const q of [[MC.x, MC.y, 100], [MC.x - 60, MC.y + 20, 60], [MC.x + 60, MC.y + 20, 60], [MC.x - 124, MC.y - 36, 50], [MC.x - 250, MC.y - 58, 60], [MC.x - 180, MC.y - 46, 60]]) openUp(q[0], q[1], q[2]);

  // ============================================================================================
  // 3. The crossing in the dark. Bramble goes over the stones after a light; Moss will not follow
  //    over water he cannot see the bottom of; and then Bramble has to be found.
  const PL = P(sp.falls || [810, 950]), TN = P(sp.tarn || [1060, 900]);
  const stones = [0, 1, 2, 3, 4, 5].map(i => ({ k: 3, x: Math.round(PL.x - 62 + i * 24.5), y: Math.round(PL.y + 9 - Math.sin(i / 5 * Math.PI) * 5 + (i % 2) * 2), draw: drawStone }));
  function drawStone(ctx, sx, sy) { for (let j = -3; j <= 2; j++) { const hw = Math.round(6 * Math.sqrt(1 - (j / 3.6) ** 2)); ctx.fillStyle = j === -3 ? '#7c98a0' : j < 0 ? '#4e6670' : j === 2 ? '#0c1a20' : '#34484e'; ctx.fillRect(sx - hw, sy + j, hw * 2, 1); } ctx.fillStyle = '#b8fff4'; ctx.globalAlpha = 0.5; ctx.fillRect(sx - 2, sy - 3, 2, 1); ctx.globalAlpha = 1; }
  for (const s of stones) for (let dy = -4; dy <= 3; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const i = clamp((s.x + dx) >> 1, 0, w.kw - 1) + clamp((s.y + dy) >> 1, 0, w.kh - 1) * w.kw; if (w.kind[i] === 2) w.kind[i] = 1; } // somewhere dry to put a foot
  const WB = { x: stones[0].x - 22, y: stones[0].y + 4 }, EB = { x: stones[5].x + 22, y: stones[5].y + 2 }, SIT = { x: TN.x - 62, y: TN.y + 28 };
  const call0 = G.call; let lastCall = -99; if (call0) G.call = () => { call0(); lastCall = w.t; };
  const CROSS = {
    id: 'crossing', first: 'wait', leave: 340, back: 150,
    home(E) { return E.state === 'seek' || E.state === 'pool' ? { x: (EB.x + SIT.x) / 2, y: (EB.y + SIT.y) / 2 } : PL; },
    setup(E) {
      E.fr = [E.actor('frog', stones[2].x + 3, stones[2].y - 9, { sh: 0, bh: 9, yaw: 1.2 }), E.actor('frog', WB.x + 14, WB.y + 12, { sh: 2, bh: 9, yaw: 0.3 }), E.actor('frog', EB.x - 4, EB.y + 14, { sh: 2, bh: 9, yaw: 2.6 })];
      E.tf = E.actor('frog', SIT.x + 26, SIT.y - 6, { sh: 2, bh: 9, yaw: 2.9 });
      E.i = -1; E.back = 0; E.nagT = 10; E.sq = 2; E.seen = -99; E.stones = stones; E.EB = EB;
    },
    moss(E, x, y, pose) { const c = w.cubs[1]; c.called = 0; c.stray = null; c.lead = { x, y }; c.leadBy = 'event'; if (dist(c, c.lead) < 5) { c.pose = pose; c.poseBy = 'event'; c.yaw = Math.atan2((b.y - c.y) / ysc, b.x - c.x); } else if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } },
    bram(E, x, y, pose, lx, ly) { const c = w.cubs[0]; c.called = 0; c.stray = null; c.lead = { x, y }; c.leadBy = 'event'; if (dist(c, c.lead) < 6) { c.pose = pose; c.poseBy = 'event'; c.yaw = Math.atan2((ly - c.y) / ysc, lx - c.x); } else if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } },
    away(E) { cubs(false); if (E.state === 'cross' || E.state === 'bolt') E.i = -1; }, // she has gone on: the cubs are not left behind, they come after her
    back2(E) { if (E.state === 'cross') E.say(E.fr[1], ['Back, bear? The small one still will not cross.', 'Go over. Then call him.']); },
    idle(E, dt) {
      for (const f of E.fr) if (!E.talking) E.face(f, b.x, b.y, dt * 0.4);
      // she is walking on with one cub still on the bank: he says so, loudly, and so do the frogs, before the cubs give up and come after her
      if (E.cryP > 0) E.cryP -= dt * 0.8;
      if ((E.state === 'bolt' || E.state === 'cross') && !E.gone && E.i < 6 && !E.bearAt(PL.x, PL.y, 150)) {
        const c1 = w.cubs[1]; E.cryT = (E.cryT || 0) - dt;
        if (E.cryT < 0) { E.cryT = 2.2; E.cryP = 1; G.sfx('squeak', { x: b.x + clamp((c1.x - b.x) * 0.5, -120, 120), y: b.y + clamp((c1.y - b.y) * 0.5, -60, 60), vol: 1 }); if (fx()) fx().burst(c1.x, c1.y - 8, 'star', 3, 8);
          if (E.once('left')) E.say(E.fr[1], ['Bear! The small one is still on the bank.', 'Come back. Call him over the stones.'], { cut: true }); }
      } else E.cryT = 0.6;
    },
    states: {
      // it starts as she comes up the trail to the stones (the trail runs past their near end), early enough that she sees him go
      wait: { update(E) { if ((E.bearAt(WB.x, WB.y, 135) || (Math.abs(b.x - WB.x) < 80 && b.y > WB.y && b.y < WB.y + 78)) && !b.lock && !sleeping() && !G.events.list.some(o => o !== E && o.def.states[o.state] && o.def.states[o.state].live && !o.gone && !o.done)) E.go('bolt'); } },
      bolt: { // Bramble sees a light on the far side and is gone over the stones
        live: true,
        enter(E) { G.sfx('squeak', { x: w.cubs[0].x, y: w.cubs[0].y }); E.say(E.fr[1], ['There goes the loud one.'], { delay: 0.8 }); E.say(E.fr[0], ['Over the stones. After a light.'], { delay: 2.6 }); E.say(E.fr[2], ['And the small one will not follow. Look at him.'], { delay: 4.8 }); E.say(E.fr[0], ['He cannot see the bottom. I would not either.'], { delay: 7.6 }); E.hop = 0; },
        update(E, dt) {
          const c0 = w.cubs[0]; E.hopT = (E.hopT || 0) - dt;
          if (E.hop < 6) { CROSS.bram(E, stones[E.hop].x, stones[E.hop].y - 1, null, EB.x, EB.y); if (dist(c0, stones[E.hop]) < 7 || E.t > 2 + E.hop * 1.6) { E.hop++; if (fx()) fx().ripple(c0.x, c0.y, 0.5); } }
          else CROSS.bram(E, SIT.x, SIT.y, 'sit', TN.x - 14, TN.y + 4);
          CROSS.moss(E, WB.x, WB.y, 'sit');
          if (!E.talking && E.hop >= 6) { E.say(E.fr[0], ['Go a little ahead of him, bear, and call.', 'Call him. He comes to your voice.', 'One stone a call. Stand still, or he will not trust it.'], { delay: 0.3 }); E.go('cross'); }
        },
      },
      cross: { // she goes over; then one stone for every call, as long as she is standing still on the far side
        live: true,
        enter(E) { E.i = -1; E.nagT = 14; },
        update(E, dt) {
          const c1 = w.cubs[1], nx = E.i < 5 ? stones[E.i + 1] : EB, still = !b.moving, over = b.x > (E.i < 0 ? WB.x : stones[Math.min(5, E.i)].x) + 8 && E.bearAt(nx.x + 16, nx.y, 62); // a little ahead of him, where he can see her
          CROSS.bram(E, SIT.x, SIT.y, 'sit', TN.x - 14, TN.y + 4);
          const at = E.i < 0 ? WB : E.i > 5 ? { x: EB.x - 6, y: EB.y + 3 } : { x: stones[E.i].x, y: stones[E.i].y - 1 };
          CROSS.moss(E, at.x, at.y, E.i < 0 ? 'sit' : null);
          if (lastCall > E.seen && E.i < 6) { // she called
            E.seen = lastCall; const there = dist(c1, at) < 8;
            if (!over) { if (!E.talking) E.say(E.fr[1], [E.once('side') ? 'Ahead of him, bear. Just past the next stone. Then call.' : 'Closer to him. One stone ahead.']); }
            else if (!still) { if (!E.talking) E.say(E.fr[2], ['Stand still when you call. He is watching your feet.']); }
            else if (there) { E.i++; E.back = 0; G.sfx('squeak', { x: c1.x, y: c1.y, vol: 0.7 }); if (E.i <= 5) { if (!E.talking || E.i > 2) E.say(E.fr[E.i % 3], [['One.'], ['Two stones.'], ['Three. He is shaking.'], ['Four!'], ['Five. Nearly, small one.'], ['Last one. Call him!']][E.i]); } else { if (fx()) { fx().heart(c1.x, c1.y, 10); fx().heart(b.x, b.y, 16); } E.say(E.fr[0], ['Over! He is over!'], { delay: 0.5 }); E.say(E.fr[1], ['Braver than me.'], { delay: 2.4 }); E.after(4.4, () => E.go('seek')); E.i = 7; } }
          }
          // if she walks off while he is out on the stones, he goes back the way he came
          if (E.i >= 0 && E.i <= 5 && !E.bearAt(stones[E.i].x, stones[E.i].y, 130)) { E.back += dt; if (E.back > 2.2) { E.back = 0; E.i--; if (!E.talking) E.say(E.fr[1], [E.once('bk') ? 'He has gone back. He thought you were leaving.' : 'Back again. Stay where he can see you.']); } } else E.back = 0;
          E.nagT -= dt; if (E.nagT < 0 && !E.talking && E.i < 6) { E.nagT = 13; E.say(E.fr[over ? 2 : 1], [over ? (E.once('tapn') ? 'Call him, bear.' : 'Again. One call, one stone.') : (E.once('goon') ? 'Into the water, bear, one stone ahead of him. Then call.' : 'A little ahead of him. Then call.')]); }
        },
      },
      seek: { // and the loud one? East, squeaking at something
        live: true,
        enter(E) { cubs(false); E.say(E.fr[2], ['And the loud one? Listen.', 'East. He is squeaking at something.', 'Follow the squeak.'], { delay: 0.2 }); E.sq = 1.5; },
        update(E, dt) {
          const c0 = w.cubs[0]; CROSS.bram(E, SIT.x, SIT.y, 'sit', TN.x - 14, TN.y + 4);
          E.sq -= dt; if (E.sq < 0) { E.sq = 2.3; E.ping = 1; G.sfx('squeak', { x: b.x + clamp((c0.x - b.x) * 0.5, -120, 120), y: b.y + clamp((c0.y - b.y) * 0.5, -60, 60), vol: clamp(1.15 - E.dist(c0) / 420, 0.35, 1) }); }
          if (E.ping > 0) E.ping -= dt * 0.8;
          if (E.near(c0, 44)) E.go('pool');
        },
      },
      pool: { // he was never lost. He found the moon
        live: true,
        enter(E) {
          E.done = true; soothe(90, 0.25); if (N) N.add('mother', 'health', 0.12); G.note('crossing', 'The crossing in the dark'); G.sfx('chime', { x: TN.x, y: TN.y, vol: 0.6 });
          E.say(E.tf, ['Shh. He is not lost.', 'He found the moon.', 1.4, 'It lives in this pool. Most nights.', 'He has been telling it things.', 2,
            'The lake is a pool like this one.', 'Only you cannot see the other side.', 'The moon goes there too. You will see.', 'My cousins went up, one spring. They do not write.', 2,
            'Sit a while. It is a good pool for sitting.', 'Then back over the stones, and up the stream. A way yet.'], { delay: 0.6 });
        },
        update(E, dt) {
          E.face(E.tf, b.x, b.y, dt);
          const sit = !b.moving && b.idle > 1.5 && E.near(SIT, 60);
          CROSS.bram(E, SIT.x, SIT.y, 'sit', TN.x - 14, TN.y + 4); if (sit) CROSS.moss(E, SIT.x + 13, SIT.y + 3, 'sit'); else if (w.cubs[1].leadBy === 'event') { const c = w.cubs[1]; c.lead = null; c.leadBy = null; if (c.poseBy === 'event') { c.pose = null; c.poseBy = null; } }
          if (sit && E.once('hearts') && fx()) { fx().heart(SIT.x + 6, SIT.y, 14); }
          if ((!E.talking && E.t > 20) || (E.t > 9 && !E.near(SIT, 130))) { cubs(false); E.go('after'); }
        },
      },
      after: {},
    },
    things(E, out) { for (const s of stones) out.push(s); },
    overlay(E, ctx, v) {
      const t = v.t;
      { const [sx, sy] = v.fine(TN.x - 14, TN.y + 4); if (sx > -30 && sx < v.W + 30 && sy > -20 && sy < v.H + 20) { ctx.globalCompositeOperation = 'lighter'; for (let j = -4; j <= 4; j++) { const hw = Math.round(Math.sqrt(16 - j * j) * 1.6), wob = Math.round(Math.sin(t * 1.4 + j * 0.9) * 1.2); ctx.globalAlpha = 0.75; ctx.fillStyle = '#f4f8e0'; ctx.fillRect(sx - hw + wob, sy + Math.round(j * 0.6), hw * 2, 1); } ctx.globalAlpha = 0.25; ctx.fillRect(sx - 12, sy + 5, 24, 1); ctx.fillRect(sx - 8, sy + 7, 16, 1); ctx.globalCompositeOperation = 'source-over'; } } // the moon, in the tarn
      if ((E.state === 'seek' && E.ping > 0 && !E.gone) || E.cryP > 0) { // a squeak you can see: small arcs at the edge of the view, on his side
        const cry = !(E.state === 'seek' && E.ping > 0), c0 = w.cubs[cry ? 1 : 0], PING = cry ? E.cryP : E.ping, a = Math.atan2((c0.y - b.y) / ysc, c0.x - b.x), [bx, by] = v.fine(b.x, b.y - 8), r0 = Math.min(v.W * 0.42, 60);
        for (let k = 0; k < 3; k++) { const rr = r0 + k * 5 + (1 - PING) * 8; for (let i = -4; i <= 4; i++) { const aa = a + i * 0.06; dot(ctx, bx + Math.cos(aa) * rr, by + Math.sin(aa) * rr * 0.7, '#fff6c0', PING * (0.9 - k * 0.25)); } }
      }
      if (E.state === 'cross' && !E.gone && E.i < 6) { const s = E.i < 5 ? stones[E.i + 1] : EB, [sx, sy] = v.fine(s.x, s.y - 1); { const [mx, my] = v.fine(s.x + 20, s.y + 3); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU - t; dot(ctx, mx + Math.cos(a) * 9, my + Math.sin(a) * 5, '#9afff0', 0.35 + 0.35 * Math.sin(t * 4 + i)); } } /* and where she should stand to call */ for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t; dot(ctx, sx + Math.cos(a) * 8, sy + Math.sin(a) * 4, '#fff6c0', 0.3 + 0.4 * Math.sin(t * 4 + i)); } } // the next stone
      ctx.globalAlpha = 1;
    },
  };
  const crossE = G.events.add(CROSS);
  for (const q of [[PL.x, PL.y, 110], [SIT.x, SIT.y, 70], [TN.x, TN.y, 90], [(EB.x + SIT.x) / 2, (EB.y + SIT.y) / 2, 70]]) openUp(q[0], q[1], q[2]);

  // ============================================================================================
  // animals with nothing to ask of you. Stay near and they talk; sit down and they say the rest.
  const teller = (id, label, kind, x, y, opts, hello, chapters, sitting) => G.events.add({
    id, first: 'idle',
    setup(E) { E.a = E.actor(kind, x, y, opts); E.ch = 0; E.sx = 0; E.gap = 2; openUp(x, y, 54); },
    states: { idle: { update(E, dt) {
      const a = E.a, d = E.dist(a), near = d < 86, sit = near && !b.moving && b.idle > 3.5;
      if (d < 120) E.face(a, b.x, b.y, dt);
      if (kind === 'frog') a.pose = null; else if (kind === 'deer') a.pose = E.talking ? null : (near ? null : 'graze');
      cubs(sit && E.flags.hi && !G.events.busy, [[a.x - 13, a.y + 9, a.x, a.y], [a.x + 12, a.y + 10, a.x, a.y]], ['sit', 'lie'], 'tell-' + id);
      if (sleeping() || G.events.busy || E.talking) return;
      if (!E.flags.hi) { if (d < 66 && E.onScreen(a)) { E.flags.hi = 1; E.say(a, hello, { delay: 0.2 }); E.gap = 2.4; } return; }
      if (!near) { if (E.ch > 0 && (E.ch < chapters.length || E.sx < sitting.length) && d < 130 && E.once('bye' + E.ch + E.sx)) E.say(a, [opts.bye || 'Go well. Keep to the water.']); return; }
      E.gap -= dt; if (E.gap > 0) return;
      if (E.ch < chapters.length) { E.say(a, chapters[E.ch++]); E.gap = 3; }
      else if (E.sx < sitting.length) { if (sit) { E.say(a, sitting[E.sx++]); E.gap = 3.6; if (E.sx === sitting.length) { G.note(id, label); soothe(60); } } else if (E.once('sitHint')) { E.say(a, [opts.sit || 'Sit down, if you like. There is more.']); E.gap = 8; } }
    } } },
  });
  { // the toad by the lower pool keeps count of everyone who has gone up
    const pl = pools[2] || pools[0], pd = (w.S.world.ponds || [])[2] || [pl.x, pl.y, 76, 28]; let tx = pl.x, ty = pl.y + 46;
    for (const an of [2.2, 2.6, 1.8, 3.0, 1.4, 0.9, 3.6]) { const x = pl.x + Math.cos(an) * (pd[2] + 12), y = pl.y + Math.sin(an) * (pd[3] + 9); if (w.kindAt(x, y) !== 2 && w.inside(x, y) > 12) { tx = Math.round(x); ty = Math.round(y); break; } } // on the bank of his pool
    teller('toad', 'The toad who counts', 'frog', tx, ty, { sh: 2, bh: 10, yaw: 2.4, bye: 'Mind the edge. It is deeper than it looks.', sit: 'Sit. You are making the pool nervous, standing.' },
      ['Bears. At this hour.', 'You are the last ones up, you know.', 'I count. There is nothing else to do.'],
      [['Elk first. Two hundred, in a line, in the rain.', 'Then the otters. Loud. Then the deer.', 'Then the moose. Alone. As always.'],
       ['A wolf went up this year. An old one, by himself.', 'He drank here. He did not eat me.', 'I respect that.'],
       ['And bears. Four dens of them, weeks ago.', 'And now you. That makes five.']],
      [['The lake? I was born there.', 'I came down the whole stream as a tadpole. By accident.', 'I do not recommend it.'],
       ['It is so wide the far side is a different colour.', 'At night it holds every star at once.', 'I have this pool. It holds about nine.'],
       ['A way up yet. Keep the water on one side.', 'Tell the lake the pool is fine.']]);
    // the hare at the fallen log knows the old stories about this climb
    const lg = w.props.log3 || { x: 700, y: 1290 };
    teller('hare', "The hare's stories", 'rabbit', lg.x + 8, lg.y + 14, { sh: 4, bh: 14, yaw: 2.2, bye: 'Nobody stays. Go on, then.', sit: 'Sit, and I will tell you the old one. About the lake.' },
      ['Oh! Bears. You gave me a turn.', 'Stay a moment. Nobody ever stays.'],
      [['This is the steep part. The old ones call it the Stair.', 'Every bear that goes to the lake climbs it.', 'Mostly in daylight.'],
       ['My grandmother saw a bear climb it in snow.', 'A she-bear, with a cub on her back. Late, like you.', 'They made it. In the story they always make it.'],
       ['At night the mountain talks. Hear it?', 'That is the stream. That is the frogs.', 'That other one, I do not know. I never ask.']],
      [['They say the first bear dug the lake.', 'She was thirsty, and she was stubborn.', 'The stream is where she dragged her claws, coming down.'],
       ['So when you follow the water, you walk in her scratch.', 'I like that. I do not know if it is true.'],
       ['Go on up when you are rested.', 'The Stair is shorter than it looks. From the top.']]);
    // the old stag on the ledge is going up by night, slowly, and has seen the lake many times
    const ld = P(sp.ledge || [330, 520]);
    teller('stag', 'The stag on the ledge', 'deer', ld.x + 16, ld.y - 6, { sh: 9, bh: 40, yaw: 0.9, bye: 'I will be along. Eventually.', sit: 'Lie down a while. I will tell you what it is like, up there.' },
      ['Come up, bears. There is room on the ledge.', 'By day you can see a long way from here.'],
      [['My herd is at the lake already.', 'I had a bad winter. I am slow.', 'So I go up by night, when nobody hurries me.'],
       ['The lake sits in a ring of stone, right under the sky.', 'Grass to the water. Flowers in the grass.', 'Fish in the water like rain falling upward.'],
       ['Everyone is there. Things that would eat each other, down here.', 'At the lake they mostly look at one another.', 'And eat. Everyone eats.']],
      [['The old ones have their places. The elk mother, her shallow. The heron, his stone.', 'There is a great flat rock where the bears fish.', 'There is always a bear on it.'],
       ['It lasts a few weeks. Then the cold comes down off the top.', 'So nobody wastes a day of it. You will see.'],
       ['Not so far now. Straight up the water from here.', 'Save me some grass.']]);
  }
  // ==END==
}
