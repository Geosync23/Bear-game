// Home (day 6): the meadow they left in spring, under the first snow. Quiet. Nearly everyone is asleep or gone.
// No quests: a handful of small things to find, one more meal if they need it, and the door.
import { clamp, hash2 } from './util.js';

const TAU = Math.PI * 2;

export function install(G) {
  if (G.area !== 'home' || !G.events) return;
  G.waterLines = {}; // home: nobody needs telling the way
  const w = G.world, b = w.bear, sp = G.spots || {}, ysc = w.ysc, N = G.needs, WHO = ['mother', 'bramble', 'moss'];
  const P = a => ({ x: a[0], y: a[1] }), dist = (a, c) => Math.hypot(a.x - c.x, (a.y - c.y) / ysc);
  const cubs = (on, spots, poses, tag) => w.cubs.forEach((c, i) => {
    if (on && spots[i]) { if (c.called > 0 && tag !== 'elk') return; if (!c.lead || c.leadBy === tag) { c.lead = { x: spots[i][0], y: spots[i][1] }; c.leadBy = tag; if (dist(c, c.lead) < 6) { c.pose = poses[i]; c.poseBy = tag; } else if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } } }
    else if (c.leadBy === tag) { c.lead = null; c.leadBy = null; if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; }
  });
  const ring = (ctx, view, x, y, r, col = '#ffe070', a = 0.95) => { const [sx, sy] = view.fine(x, y); ctx.fillStyle = col; const n = 26, rr = r + Math.sin(view.t * 5) * 1.5; for (let i = 0; i < n; i++) { const an = i / n * TAU + view.t * 0.8; ctx.globalAlpha = a; ctx.fillRect(Math.round(sx + Math.cos(an) * rr), Math.round(sy + Math.sin(an) * rr * 0.6), 2, 1); } ctx.globalAlpha = 1; return [sx, sy]; };
  const arrow = (ctx, view, x, y) => { const [sx, sy0] = view.fine(x, y), sy = Math.round(sy0 - 4 + Math.sin(view.t * 6) * 2); ctx.globalAlpha = 1; for (let j = 0; j < 5; j++) { ctx.fillStyle = '#1c1410'; ctx.fillRect(Math.round(sx) - (4 - j) - 1, sy - 6 + j, (4 - j) * 2 + 3, 1); ctx.fillStyle = '#ffe070'; if (j < 4) ctx.fillRect(Math.round(sx) - (3 - j), sy - 6 + j, (3 - j) * 2 + 1, 1); } };
  const free = (c, tag) => { if (c.leadBy === tag) { c.lead = null; c.leadBy = null; } if (c.poseBy === tag) { c.pose = null; c.poseBy = null; } c.asleep = false; c.z = 0; };
  const openUp = (x, y, rx = 60, n = 110) => { w.trees = w.trees.filter(tr => !(Math.abs(tr.x - x) < rx && tr.y > y - 6 && tr.y < y + n)); };
  const ground = (x, y) => { for (let r = 0; r < 90; r += 8) for (let a = 0; a < TAU; a += 0.7) { const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * ysc; if (w.kindAt(px, py) !== 2 && w.inside(px, py) > 10) return { x: Math.round(px), y: Math.round(py) }; } return { x, y }; };
  const H = G.home = { snow: false, ice: 0, in: false, hinted: false };
  G.noTips = true;
  // the rabbits have their winter coats
  if (w.kinds.rabbit && G.events.cr) w.kinds.rabbit = G.events.cr('snowhare');
  // a little cold and a little wary, all day: it never gets bad
  if (N) for (const n of WHO) { N.add(n, 'cold', 0.16); N.add(n, 'fear', 0.1); }
  const start = P(sp.arrive || sp.wake), dn = P(sp.den), bush = (w.props || {}).berry1;
  w.trees = w.trees.filter(tr => !(Math.abs(tr.x - dn.x) < 120 && tr.y > dn.y - 12 && tr.y < dn.y + 200));
  const ate = () => !!(G.food && G.food.berries && G.food.berries.some(B => B.bites >= 3));
  const ready = () => !N || !N.fat || N.fat() >= 0.8 || ate();

  // ============================================================================================
  // The yellow songbird of the first morning, who should have gone south
  let bird = null;
  const birdSay = (lines, o) => { if (bird && !bird.hidden && bird.E.flags.met) { bird.E.say(bird, lines, o); bird.E.hop = 0; return true; } return false; };
  G.events.add({
    id: 'bird', first: 'wait',
    setup(E) { bird = E.a = E.actor('songbird', start.x + 200, start.y - 40, { hidden: true, sh: 2, bh: 14, z: 70 }); E.hop = 0; },
    states: {
      wait: { update(E) { if (w.t > 9 && (dist(b, start) > 70 || w.t > 24) && !G.events.busy) { const a = E.a; a.hidden = false; a.x = b.x + 150; a.y = b.y - 30; a.z = 70; E.to = { x: b.x + 26, y: b.y + 6 }; E.go('come'); } } },
      come: {
        update(E, dt) { const a = E.a; a.pose = 'fly'; E.walk(a, E.to.x, E.to.y, 90, dt); a.z = Math.max(0, a.z - dt * 34); if (a.z <= 0 && dist(a, E.to) < 4) { a.pose = null; E.go('talk'); } },
      },
      talk: {
        live: true,
        enter(E) { E.flags.met = 1; G.sfx('chirp', { x: E.a.x, y: E.a.y }); E.say(E.a, ['I waited.', 'I wanted to see if you would come back round.', 0.6, 'Everyone else went south. I kept thinking, one more day.', 'Go on. It is all still here.'], { delay: 0.5 }); },
        update(E, dt) { E.face(E.a, b.x, b.y, dt); if (!E.talking) E.go('with'); },
      },
      with: { // she keeps them company from a few hops off
        update(E, dt) {
          const a = E.a, d = E.dist(a);
          if (E.fly) { a.pose = 'fly'; const u = (E.fly.t += dt / E.fly.dur); a.x = E.fly.x0 + (E.fly.x - E.fly.x0) * Math.min(1, u); a.y = E.fly.y0 + (E.fly.y - E.fly.y0) * Math.min(1, u); a.z = Math.sin(Math.min(1, u) * Math.PI) * 22; a.yaw = Math.atan2((E.fly.y - E.fly.y0) / ysc, E.fly.x - E.fly.x0); if (u >= 1) { E.fly = null; a.pose = null; a.z = 0; } return; }
          E.face(a, b.x, b.y, dt);
          if (d > 96 && !E.talking && !H.in) { const g = ground(b.x + (hash2(w.t | 0, 1, 3) < 0.5 ? 34 : -34), b.y + 14); E.fly = { t: 0, dur: clamp(d / 110, 0.5, 2.2), x0: a.x, y0: a.y, x: g.x, y: g.y }; }
          if (E.talking || G.events.busy || H.in) return;
          if (!H.hinted && !ready() && (H.snow || dist(b, dn) < 80)) { H.hinted = true; E.say(a, ['You could be rounder. For what is coming.', 'There is still fruit on the bush by the west path.', 'I left it. It seemed like a thing to leave.'], { delay: 0.4 }); }
        },
      },
    },
    overlay(E, ctx, view) { if (H.hinted && !ready() && bush && !b.lock) { ring(ctx, view, bush.x, bush.y - 8, 16); if (dist(b, bush) < 200) arrow(ctx, view, bush.x, bush.y - 28); } },
  });

  // ============================================================================================
  // The old badger, half asleep in his doorway, the kits in a heap
  const st = sp.sett ? ground(sp.sett[0], sp.sett[1]) : null;
  if (st) G.events.add({
    id: 'doze', first: 'idle',
    setup(E) { openUp(st.x, st.y, 60); E.bd = E.actor('badger', st.x, st.y, { yaw: 1.3, pose: 'sleep' }); E.kits = [[-15, 6], [-9, 10], [-19, 11]].map((o, i) => E.actor('badgerkit', st.x + o[0], st.y + o[1], { yaw: 0.6 + i * 2, pose: 'sleep', sh: 3 })); E.n = 0; E.gap = 0; E.z = 0; },
    states: { idle: { update(E, dt) {
      const d = E.dist(E.bd); E.gap -= dt; E.z -= dt;
      if (E.z < 0 && d < 200) { E.z = 2.6; if (G.fx) G.fx.zzz(E.n >= 3 ? E.bd.x : E.kits[1].x, (E.n >= 3 ? E.bd.y : E.kits[1].y), E.n >= 3 ? 14 : 8); }
      if (d > 70 || E.talking || E.gap > 0 || E.n >= 3 || G.events.busy || !E.onScreen(E.bd)) return;
      const L = [['Mm. You.', 'Round again, are you.'], ['The kits are down.', 'Do not... mind the kits.'], ['Good walk? Good.', 'You can tell me in the...']][E.n++];
      E.bd.pose = E.n < 3 ? null : 'sleep'; E.say(E.bd, L, { delay: 0.4 + E.n * 0.5, gap: 0.6 + E.n * 0.7 }); E.gap = 9 + E.n * 4; G.sfx('grumble', { x: E.bd.x, y: E.bd.y, vol: 0.5 - E.n * 0.1 });
      if (E.n === 3) { E.after(7, () => { E.bd.pose = 'sleep'; }); G.note('doze', 'The badger, asleep'); E.done = true; }
    } } },
  });

  // ============================================================================================
  // Skin ice on the pond's rim: it creaks, it cracks in a line, and a cub slides. No danger.
  const cracks = [];
  let last = { x: -999, y: -999 }, slide = null;
  const rim = e => { if (w.kindAt(e.x, e.y) === 2) return null; for (let a = 0; a < TAU; a += TAU / 8) { const x = e.x + Math.cos(a) * 10, y = e.y + Math.sin(a) * 10 * ysc; if (w.kindAt(x, y) === 2) return { x, y, a }; } return null; };
  w.ext.push({
    update(dt) {
      for (let i = cracks.length - 1; i >= 0; i--) { cracks[i].t += dt; if (cracks[i].t > 40) cracks.splice(i, 1); }
      const r = b.moving ? rim(b) : null;
      if (r && Math.hypot(b.x - last.x, b.y - last.y) > 13) {
        last = { x: b.x, y: b.y }; H.ice++; cracks.push({ x: r.x, y: r.y, a: r.a + (hash2(H.ice, 1, 8) - 0.5), n: 4 + ((hash2(H.ice, 2, 8) * 5) | 0), t: 0 });
        G.sfx(H.ice % 3 ? 'step' : 'groan', { x: r.x, y: r.y, vol: H.ice % 3 ? 0.8 : 0.22 });
        if (H.ice === 2) birdSay(['Skin ice. It will hold a duck by morning.', 'Not a cub.'], { delay: 0.4 });
        if (H.ice === 3 && !slide) { const c = w.cubs[0]; if (dist(c, b) < 70) { slide = { c, t: 0, x0: c.x, y0: c.y, a: r.a + Math.PI / 2 }; G.note('ice', 'Skin ice'); } else H.ice = 2; }
      }
      if (slide) { const S = slide, c = S.c; S.t += dt; const u = Math.min(1, S.t / 1.1), k = 1 - (1 - u) * (1 - u), nx = S.x0 + Math.cos(S.a) * 36 * k, ny = S.y0 + Math.sin(S.a) * 36 * k * ysc; if (w.kindAt(nx, ny) !== 2 && w.inside(nx, ny) > 6) { c.x = nx; c.y = ny; } c.lead = { x: c.x, y: c.y }; c.leadBy = 'ice'; c.pose = 'lie'; c.poseBy = 'ice'; if (S.t > 2) { free(c, 'ice'); slide = null; G.sfx('squeak', { x: c.x, y: c.y, vol: 0.6 }); if (G.fx) G.fx.heart(c.x, c.y, 12); } }
    },
    overlay(ctx, view) {
      for (const c of cracks) { const k = Math.min(1, c.t * 6) * clamp((40 - c.t) / 8); let x = c.x, y = c.y, a = c.a; ctx.globalAlpha = k; for (let i = 0; i < c.n + 3; i++) { const [sx, sy] = view.fine(x, y); ctx.fillStyle = '#0a1830'; ctx.fillRect(Math.round(sx), Math.round(sy) + 1, 3, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(sx), Math.round(sy), 3, 1); a += (hash2(i, c.n, 12) - 0.5) * 1.4; x += Math.cos(a) * 2.4; y += Math.sin(a) * 1.3; } }
      ctx.globalAlpha = 1;
    },
  });

  // ============================================================================================
  // The muskrat's lodge, sealed for the winter. A wisp of steam; a kit's voice from inside.
  const mh = sp.muskrat && (sp.muskrat.home || sp.muskrat.burrow);
  if (mh) G.events.add({
    id: 'lodge', first: 'idle',
    setup(E) { const x = mh[0], y = mh[1]; openUp(x, y, 60); E.at = { x, y, bh: 22, E }; E.st = 0; E.lodge = { k: 3, x, y: y + 2, draw(ctx, sx, sy) { sx = Math.round(sx); sy = Math.round(sy); for (let j = 0; j < 11; j++) { const hw = Math.round(15 * Math.sqrt(1 - ((j - 10) / 11) ** 2)); ctx.fillStyle = '#20140c'; ctx.fillRect(sx - hw - 1, sy - 11 + j, hw * 2 + 2, 1); ctx.fillStyle = j < 4 ? '#eef4fa' : (j & 1 ? '#5a3c24' : '#6e4a2c'); ctx.fillRect(sx - hw, sy - 11 + j, hw * 2, 1); if (j >= 4) { ctx.fillStyle = '#3a2416'; for (let i = -hw + 1 + (j % 3); i < hw; i += 5) ctx.fillRect(sx + i, sy - 11 + j, 2, 1); } } ctx.fillStyle = '#cfdbe6'; ctx.fillRect(sx - 6, sy - 8, 5, 1); } }; },
    states: { idle: { update(E, dt) {
      E.st -= dt; const d = dist(b, E.at);
      if (E.st < 0 && d < 260) { E.st = 1.5; if (G.fx) G.fx.puff(E.at.x + 2, E.at.y, 14); }
      if (d < 170 && !E.flags.said && !G.events.busy && !E.talking) { E.flags.said = 1; G.sfx('squeak', { x: E.at.x, y: E.at.y, vol: 0.4 }); E.say(E.at, ['Big! It is the big!', 'Go to sleep.', 'But it is the BIG. It came back.', 'It will still be the big in the spring. Sleep.'], { delay: 0.4, gap: 0.7 }); G.note('lodge', "The muskrat's lodge"); E.done = true; }
    } } },
    things(E, out) { out.push(E.lodge); },
  });

  // ============================================================================================
  // Where the ducks stood in a row: a few feathers
  const dw = (sp.duckWalk || [])[0];
  if (dw) { const fx0 = ground(dw[0], dw[1]); G.events.add({
    id: 'feathers', first: 'idle',
    setup(E) { E.f = { k: 3, x: fx0.x, y: fx0.y, draw(ctx, sx, sy) { sx = Math.round(sx); sy = Math.round(sy); for (let i = 0; i < 5; i++) { const x = sx + [-14, -6, 2, 9, 17][i], y = sy + [1, -2, 2, -1, 1][i]; ctx.fillStyle = '#7a8a9a'; ctx.fillRect(x, y + 1, 4, 1); ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 3, 1); ctx.fillRect(x + 1, y - 1, 3, 1); } } }; },
    states: { idle: { update(E) { if (!E.flags.seen && dist(b, fx0) < 46 && !G.events.busy) { E.flags.seen = 1; if (G.fx) G.fx.burst(fx0.x, fx0.y, 'petal', 5, 3); birdSay(['They went the same morning as the geese.', 'All eleven. I counted, for her.'], { delay: 0.6 }); G.note('feathers', 'Where the ducks stood'); E.done = true; } } } },
    things(E, out) { out.push(E.f); },
  }); }

  // ============================================================================================
  // First snow. After a while it comes on properly, and the cubs stop and look up.
  let snowT = -1;
  w.ext.push({
    update(dt) {
      if (N) for (const n of WHO) { const s = N.get(n); if (s.cold < 0.12) s.cold = 0.12; }
      if (H.in) return;
      if (snowT < 0) { if (!H.snow && (w.t > 110 || dist(b, start) > 520) && !G.events.busy && !b.lock) { H.snow = true; snowT = 0; if (w.S.fx) { w.S.fx.leaves = Math.round(w.S.fx.leaves * 2.4); w.S.fx.fog = Math.min(0.8, (w.S.fx.fog || 0.4) + 0.15); } w.resize(w.W, w.H, w.q); G.note('firstsnow', 'First snow'); } return; }
      if (snowT > 9) return; snowT += dt;
      const at = w.cubs.map(c => [c.x, c.y]);
      w.cubs.forEach((c, i) => { if (!c.lead || c.leadBy === 'snow') { c.lead = { x: c.x, y: c.y }; c.leadBy = 'snow'; c.pose = 'sit'; c.poseBy = 'snow'; if (i === 1 && snowT > 4.5) c.yaw = Math.atan2((b.y - c.y) / ysc, b.x - c.x); else c.yaw = -1.57; } });
      if (snowT > 2 && !H.s1) { H.s1 = 1; birdSay(['There it is.', 'The real one.'], { delay: 0.2 }); }
      if (snowT > 9) for (const c of w.cubs) free(c, 'snow');
    },
  });

  // ============================================================================================
  // The den. The cubs go in without being told. She looks back at the meadow once, and follows.
  G.events.add({
    id: 'door', first: 'wait',
    states: {
      wait: { update(E) { if (w.t > 6 && !b.lock && !G.events.busy && ready() && dist(b, { x: dn.x, y: dn.y + 16 }) < 54) { H.in = true; G.noTips = true; E.go('cubs'); } } },
      cubs: {
        enter(E) { b.lock = true; b.go = false; b.pose = null; if (G.hush) G.hush(40); if (G.life) G.life.quiet = 40; birdSay(['That is the door you came out of.'], { delay: 0.3 }); E.inn = [false, false]; if (G.audio && G.audio.hushMusic) G.audio.hushMusic(3, 40); },
        update(E, dt) {
          b.go = false; b.yawT = Math.atan2((dn.y - b.y) / ysc, dn.x - b.x);
          w.cubs.forEach((c, i) => {
            if (E.inn[i]) { c.x = dn.x; c.y = dn.y - 60000; c.lead = { x: c.x, y: c.y }; return; }
            const wait = i === 1 && E.t < 5.5, tx = wait ? dn.x + 10 : dn.x, ty = wait ? dn.y + 20 : dn.y - 3;
            c.lead = { x: tx, y: ty }; c.leadBy = 'door'; c.called = 0; c.asleep = false;
            if (wait && dist(c, c.lead) < 6) { c.pose = 'sit'; c.poseBy = 'door'; c.yaw = Math.atan2((b.y - c.y) / ysc, b.x - c.x); } else if (c.poseBy === 'door') { c.pose = null; c.poseBy = null; }
            if (!wait && (dist(c, c.lead) < 10 || E.t > (i ? 11 : 5))) { E.inn[i] = true; G.sfx('rustle', { x: dn.x, y: dn.y, vol: 0.5 }); }
          });
          if (E.inn[0] && E.inn[1] && E.t > 7) E.go('look');
        },
      },
      look: { // one look back at all of it
        enter(E) { b.yawT = Math.atan2((start.y + 200 - b.y) / ysc, start.x + 400 - b.x); w.camWant = { x: 40, y: 46, k: 0.5 }; },
        update(E, dt) {
          b.go = false; w.cubs.forEach(c => { c.x = dn.x; c.y = dn.y - 60000; c.lead = { x: c.x, y: c.y }; });
          if (E.t > 1.2 && E.once('lk')) b.fid = { base: 'idle', k: 'lookL', t: 0, dur: 4 };
          if (E.t > 3 && E.once('bye')) birdSay(['Sleep well, bear.', 'I will go south now. I only wanted to see.'], { delay: 0.1 });
          if (E.t > 6.2) { b.yawT = Math.atan2((dn.y - b.y) / ysc, dn.x - b.x); w.camWant = null; }
          if (E.t > 7 && E.once('go')) { E.from = { x: b.x, y: b.y }; }
          if (E.t > 7) { const u = Math.min(1, (E.t - 7) / 1.6); b.x = E.from.x + (dn.x - E.from.x) * u; b.y = E.from.y + (dn.y - 2 - E.from.y) * u; b.tx = b.x; b.ty = b.y; b.ph = (b.ph + dt * 1.6) % 1; }
          if (E.t > 8.7) { G.note('home', 'Home'); E.done = true; E.go('after'); if (G.ending) G.ending(); else if (G.leave) G.leave(); }
        },
      },
      after: {},
    },
  });
}
