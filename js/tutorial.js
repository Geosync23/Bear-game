// tutorial system: the first minutes teach the game without a tutorial screen.
//   - one small tooltip at a time, gone the moment the player does the thing, never to return
//   - "follow the stream": sparkles drifting up the trail once, and later a faint glint at the
//     screen edge on the stream's side when the family has strayed for a while
//   - cub curiosity: a cub trots to something off the path, looks back and squeaks
// See game.js for the extension interface. Exposes G.tutorial (tips, done(id), curio).
import { rng, clamp } from './util.js';

const TAU = Math.PI * 2;
const FONT = '8px "Pixelify Sans", ui-monospace, Menlo, Consolas, monospace';
const CARD = '#0d1a14', EDGE = '#12301f', GOLD = '#f3ea78', TEXT = '#e8f0d0';

// a four-pointed twinkle, bold enough to read against a meadow full of flowers
function star(ctx, X, Y, a, col, core) {
  ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#10240f'; ctx.fillRect(X - 1, Y + 2, 3, 1);
  ctx.globalAlpha = a * 0.85; ctx.fillStyle = col; ctx.fillRect(X - 1, Y - 1, 3, 3);
  const r = a > 0.75 ? 3 : a > 0.4 ? 2 : 1; ctx.fillRect(X - r, Y, r * 2 + 1, 1); ctx.fillRect(X, Y - r, 1, r * 2 + 1);
  ctx.globalAlpha = a; ctx.fillStyle = core; ctx.fillRect(X, Y, 1, 1); if (a > 0.6) { ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); }
}

export function install(G) {
  const w = G.world, b = w.bear, ysc = w.ysc, R = rng(w.S.seed * 13 + 5), sp = G.spots || {};
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) / ysc);
  const noted = id => G.notes.some(n => n.id === id);
  // the page's own first-run hint would sit under the tooltips
  try { const h = document.getElementById('hint'); if (h) h.style.display = 'none'; } catch (e) { /* no page */ }

  // ----- the trail beside the stream, as one measured line
  const trail = (w.S.world.paths && w.S.world.paths[0]) || [], seg = []; let tlen = 0;
  for (let i = 0; i < trail.length - 1; i++) { const l = dist(trail[i][0], trail[i][1], trail[i + 1][0], trail[i + 1][1]); seg.push([tlen, l]); tlen += l; }
  const trailAt = s => { // point at distance s along the trail
    s = clamp(s, 0, tlen - 0.01);
    for (let i = 0; i < seg.length; i++) if (s < seg[i][0] + seg[i][1]) { const u = (s - seg[i][0]) / seg[i][1]; return [trail[i][0] + (trail[i + 1][0] - trail[i][0]) * u, trail[i][1] + (trail[i + 1][1] - trail[i][1]) * u]; }
    return trail[trail.length - 1] || [b.x, b.y];
  };
  const nearestOn = (lines, x, y) => { // closest point on a set of polylines: [distance, px, py, s]
    let best = [1e9, x, y, 0];
    for (const pts of lines) { let acc = 0; for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], c = pts[i + 1], vx = c[0] - a[0], vy = (c[1] - a[1]) / ysc, px = x - a[0], py = (y - a[1]) / ysc, l2 = vx * vx + vy * vy || 1, u = clamp((px * vx + py * vy) / l2), d = Math.hypot(px - vx * u, py - vy * u), l = Math.sqrt(l2);
      if (d < best[0]) best = [d, a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, acc + l * u];
      acc += l;
    } }
    return best;
  };
  const streams = w.S.world.streams || [];

  // ----- tooltips. `when` makes one eligible, `done` retires it for good, `max` is the most
  // seconds it may spend on screen in total before it gives up.
  const T = G.tutorial = { tips: [], cur: null, a: 0, gap: 1.2, age: 0, walked: 0, far: 0, glint: 0, curio: null };
  // `wait` = seconds it must have been relevant before it shows: an animal usually says it first,
  // and the tooltip is only the fallback if the player still has not done the thing.
  // a tip that has been dealt with is dealt with for the whole game, not once per area
  let seen = []; try { seen = JSON.parse(localStorage.getItem('bear-tips') || '[]') || []; } catch (e) { seen = []; }
  const keep = () => { try { localStorage.setItem('bear-tips', JSON.stringify(T.tips.filter(t => t.over).map(t => t.id))); } catch (e) { /* not remembered */ } };
  const den = G.area === 'den-meadow', walked = () => T.tips[0].over || !den;
  const tip = (id, text, when, done, max = 14, wait = 0) => T.tips.push({ id, text, when, done, max, wait, elig: 0, shown: 0, over: seen.includes(id) });
  const nearAny = (list, r, ok) => list.some(o => (!ok || ok(o)) && dist(b.x, b.y, o.x, o.y) < r);
  const F = () => G.food || {};
  let prog0 = null;
  tip('walk', 'Tap to walk. Hold to keep going.', () => den, () => T.walked > 40, 1e9);
  tip('eat0', 'Tap the berry bush.', () => { const g = G.life && G.life.guide; return !!g && g.state === 'bush' && g.t > 20; }, () => { const g = G.life && G.life.guide; return !g || !g.bush || g.bush.bites >= 4 || (g.state !== 'bush' && g.state !== 'come' && g.state !== 'tobush' && g.state !== 'wait'); }, 30);
  tip('stream', 'Follow the stream.', () => den && T.tips[0].over, () => {
    const p = nearestOn([trail], b.x, b.y); if (prog0 === null) prog0 = p[3];
    return p[3] - prog0 > 250 && p[0] < 90;
  }, 20, 45); // the songbird says this and leads the way; words only if that has not worked
  tip('log', 'Hold to turn the log.', () => nearAny(F().logs || [], 58, L => !L.flipped), () => noted('logs'), 16, 6);
  tip('fish', 'Stand in the shallows. Tap to swipe.', () => sp.riffle && dist(b.x, b.y, sp.riffle[0], sp.riffle[1]) < 52, () => noted('fish'), 16, 6);
  tip('berry', 'Tap the bush to eat.', () => nearAny(F().berries || [], 48, B => B.bites < 4), () => noted('berries'), 12, 6);
  tip('dig', 'Tap where the scent pools.', () => { const s = F().scent; return !!s && s.a > 0.5 && s.d < 130; }, () => noted('dig'), 16, 6);
  tip('rub', 'Tap the tree for a scratch.', () => { const r = F().rubTree; return !!r && dist(b.x, b.y, r.x, r.y) < 54; }, () => noted('rub'), 12, 6);
  tip('nurse', 'Sit still. Hungry cubs will feed.', () => !b.moving && b.idle > 1.2 && !F().act && G.needs && w.cubs.some(c => G.needs.get(c).hunger > 0.55), () => noted('nurse'), 12);
  // said once, early: the water is the way on, and everything off it is worth a look
  tip('paths', 'The stream leads on. Side paths lead to stories.', () => walked() && T.walked > 45 && !(G.life && G.life.opening) && !(G.events && G.events.busy), () => false, 7, 0.4);
  // the first time one has gone off on its own and is waiting somewhere
  tip('wander', 'Cubs wander. Tap her to call them, or go and fetch them.', () => w.cubs.some(c => (c.stray && c.stray.t > 2) || (C.cub === c && C.state === 'wait')), () => false, 9, 0.6);
  tip('fetch', 'Too busy to listen. Go and fetch him.', () => w.cubs.some(c => c.stray && c.stray.deaf), () => false, 7, 0.8);
  tip('call', 'Tap her to call the cubs.', () => walked() && w.cubs.some(c => (!c.lead || c.leadBy === 'curio') && dist(c.x, c.y, b.x, b.y) > 90), () => noted('call'), 10);
  tip('stand', 'Hold on her to stand up and look around.', () => T.age > 40, () => noted('stand'), 10);
  tip('sleep', 'Find a place to sleep.', () => G.day && G.day.t > 0.66, () => G.day && G.day.phase === 'night', 12, 14);
  // the first time an animal with a story speaks: a gold ring round the bubble means it is worth staying
  const story = () => G.events && (G.events.list || []).some(E => !E.done && !E.def.quiet && (E.actors || []).some(a => !a.hidden && dist(a.x, a.y, b.x, b.y) < 80));
  // gold bubbles, explained twice and never again: two pages at the first story, one line at the second
  const storyId = () => { const E = G.events && (G.events.list || []).find(E => !E.done && !E.def.quiet && (E.actors || []).some(a => !a.hidden && dist(a.x, a.y, b.x, b.y) < 80)); return E ? G.area + ':' + E.def.id : null; };
  let story1 = null; try { story1 = localStorage.getItem('bear-story1'); } catch (e) { /* fine */ }
  const tipOver = id => { const t = T.tips.find(x => x.id === id); return !!t && t.over; };
  tip('listen1', 'Gold speech bubbles mark a story. Stay a while and it unfolds.', () => { const id = storyId(); if (id && !story1) { story1 = id; try { localStorage.setItem('bear-story1', id); } catch (e) { /* fine */ } } return !!id; }, () => false, 6, 0.3);
  tip('listen2', 'Stories are always optional. The journey goes on without them.', () => tipOver('listen1') && !!storyId(), () => false, 6, 0);
  tip('listen3', 'Gold speech bubbles: an optional side story.', () => { const id = storyId(); return tipOver('listen2') && !!id && id !== story1; }, () => false, 6, 0.3);
  // the faces, explained once and well away from every other tip: a good way into the second area, after a long quiet spell
  tip('faces', "A cub's face shrinks as it wanders off, and fades when it is out of sight.", () => G.area === 'old-forest' && T.age > 80 && (T.none || 0) > 22 && !(G.events && G.events.busy) && !G.intro, () => false, 9, 0);
  T.done = id => { const t = T.tips.find(x => x.id === id); return !!t && t.over; };

  // ----- cub curiosity
  const C = T.curio = { t: 16 + R() * 6, cub: null, poi: null, lead: null, state: null, st: 0, seen: new Map(), bang: [] };
  const pois = i => { // Bramble (0): things that move, and water. Moss (1): small still things.
    const out = [], f = F(), L = G.life;
    if (i === 0) {
      if (L) for (const e of L.ents) if (!e.hidden && (e.kind === 'frog' && e.state === 'sit' || e.kind === 'squirrel' && e.state === 'forage' || e.kind === 'duck' && L.duck && (L.duck.state === 'wait' || L.duck.state === 'swim'))) out.push({ key: e, x: e.x, y: e.y, off: e.kind === 'duck' ? 26 : 16 });
      if (sp.riffle && !noted('fish')) out.push({ key: 'riffle', x: sp.riffle[0], y: sp.riffle[1], off: 14 });
    } else {
      for (const o of f.logs || []) if (!o.flipped) out.push({ key: o, x: o.x, y: o.y, off: 14 });
      for (const o of f.digs || []) if (!o.dug) out.push({ key: o, x: o.x, y: o.y, off: 8 });
      for (const o of f.berries || []) if (o.bites < 4) out.push({ key: o, x: o.x, y: o.y, off: 16 });
      if (f.rubTree && !noted('rub')) out.push({ key: f.rubTree, x: f.rubTree.x, y: f.rubTree.y, off: 16 });
      if (L) for (const e of L.ents) if (e.kind === 'hedgehog') out.push({ key: e, x: e.x, y: e.y, off: 12 });
    }
    return out;
  };
  const release = () => { const c = C.cub; if (c && c.lead === C.lead) { c.lead = null; c.leadBy = null; } C.cub = C.poi = C.lead = C.state = null; C.t = 15 + R() * 10; };
  const curio = dt => {
    if (C.state) {
      const c = C.cub, p = C.poi;
      if (c.lead !== C.lead || b.lock && C.state === 'go') { C.cub = C.poi = C.lead = C.state = null; C.t = 12 + R() * 8; return; } // called away, or someone else needs the cub
      C.st += dt;
      const near = dist(b.x, b.y, p.x, p.y) < 52;
      if (C.state === 'go') {
        if (dist(c.x, c.y, C.lead.x, C.lead.y) < 7 || C.st > 5) { C.state = 'wait'; C.st = 0; C.sq = 0; }
      } else {
        if (c.state !== 'walk') c.yaw = Math.atan2((b.y - c.y) / ysc, b.x - c.x); // looks back at her
        if (C.st > C.sq) { C.sq += 2.3; C.bang.push({ c, t: 0 }); G.sfx('squeak', { x: c.x, y: c.y }); }
        if (near) { w.emotes.push({ c, t: 0 }); release(); }
        else if (C.st > 5.4) release();
      }
      return;
    }
    C.t -= dt * (b.moving ? 1 : 0.5);
    if (C.t > 0) return;
    C.t = 4;
    if (b.lock || (G.events && G.events.busy) || F().act || F().nursing || T.cur && T.cur.id === 'walk' || G.day && (G.day.phase !== 'day' || G.day.t > 0.8)) return;
    const order = R() < 0.5 ? [0, 1] : [1, 0];
    for (const i of order) {
      const c = w.cubs[i]; if (!c || c.lead || c.called > 0 || c.pose) continue;
      let best = null, bd = 1e9;
      for (const p of pois(i)) {
        const d = dist(c.x, c.y, p.x, p.y), n = C.seen.get(p.key) || 0;
        if (d < 30 || d > 200 || n >= 2 || dist(b.x, b.y, p.x, p.y) < 60) continue;
        const sc = d + n * 120; if (sc < bd) { bd = sc; best = p; }
      }
      if (!best) continue;
      // stop a little short of it, on her side
      const dx = b.x - best.x, dy = (b.y - best.y) / ysc, l = Math.hypot(dx, dy) || 1; let tx = best.x + dx / l * best.off, ty = best.y + dy / l * best.off * ysc;
      if (w.inside(tx, ty) < 8) continue;
      if (tx < w.cam.x + 14 || tx > w.cam.x + w.W - 14 || ty < w.cam.y + 46 || ty > w.cam.y + w.H - 24) continue; // she has to be able to see it
      if (w.kindAt(tx, ty) === 2 && i === 1) continue; // Moss does not go in
      C.cub = c; C.poi = best; C.lead = c.lead = { x: tx, y: ty }; c.leadBy = 'curio'; C.state = 'go'; C.st = 0;
      C.seen.set(best.key, (C.seen.get(best.key) || 0) + 1);
      return;
    }
  };

  let lx = b.x, ly = b.y, live = false;
  const sparks = Array.from({ length: 16 }, (_, i) => ({ u: i / 16, ph: R() * TAU, o: (R() - 0.5) * 14 }));
  w.ext.push({
    update(dt) {
      if (G.intro) { lx = b.x; ly = b.y; return; }
      if (!live) { live = true; lx = b.x; ly = b.y; }
      T.age += dt;
      const mv = Math.hypot(b.x - lx, b.y - ly); if (mv < 30) T.walked += mv; lx = b.x; ly = b.y;
      const night = G.day && G.day.phase === 'night';
      // retire whatever has been done, whether or not it was ever shown
      for (const t of T.tips) { if (!t.over && (t.done() || t.shown > t.max)) { t.over = true; keep(); } if (!t.over && t.when()) t.elig += dt; }
      const busy = G.events && G.events.busy; // an encounter is talking: tips wait
      T.none = T.cur ? (T.cur.id === 'faces' ? T.none : 0) : (T.none || 0) + dt; // how long the screen has been free of tips
      if (G.noTips) { T.cur = null; T.a = 0; return; } // a scene that wants the screen to itself
      if (T.cur && (T.cur.over || night || !T.cur.when() || (busy && T.cur.id !== 'walk' && !T.cur.id.startsWith('listen')))) T.cur = null;
      // something more to the point has come up (she has reached a log while being told to stand)
      if (T.cur && T.cur.shown > 2.5) { const first = T.tips.find(t => !t.over && t.elig >= t.wait && t.when() && (!busy || t.id.startsWith('listen'))); if (first && T.tips.indexOf(first) < T.tips.indexOf(T.cur)) T.cur = null; }
      if (T.cur) { T.a = Math.min(1, T.a + dt * 4); T.cur.shown += dt; T.txt = T.cur.text; T.gap = 1.4; }
      else {
        T.a = Math.max(0, T.a - dt * 5);
        if (T.a <= 0) { T.gap -= dt; if (T.gap <= 0 && !night) T.cur = T.tips.find(t => !t.over && t.elig >= t.wait && t.when() && (!busy || t.id.startsWith('listen'))) || null; }
      }
      // strayed from the water for a while: a glint on the stream's side of the screen
      const ns = nearestOn(streams, b.x, b.y);
      T.far = ns[0] > 260 ? T.far + dt : ns[0] < 200 ? 0 : T.far;
      T.glint += ((T.far > 12 && !night ? 1 : 0) - T.glint) * Math.min(1, dt * 1.5);
      T.sx = ns[1]; T.sy = ns[2];
      if (!night) curio(dt); else if (C.state) release();
      for (const e of C.bang) e.t += dt;
      if (C.bang.length && C.bang[0].t > 1.3) C.bang.shift();
    },
    overlay(ctx, v) {
      if (G.intro || !live) return;
      const { W, H, t } = v;
      // sparkles drifting up the trail, for the first stretch only
      const st = T.tips[1];
      if (T.tips[0].over && !st.over && tlen > 0) {
        const s0 = nearestOn([trail], b.x, b.y)[3], fade = clamp(1.3 - T.age / 80);
        for (const p of sparks) {
          const u = (p.u + t * 0.1) % 1, [x, y] = trailAt(s0 + 22 + u * 190), [sx, sy] = v.fine(x + p.o, y + p.o * 0.3 - 6 - Math.sin(u * 9 + p.ph) * 3);
          const a = Math.min(1, Math.sin(u * Math.PI) * 1.5) * (0.6 + 0.4 * Math.sin(t * 5 + p.ph)) * fade;
          if (a <= 0.05) continue;
          const X = Math.round(sx), Y = Math.round(sy);
          star(ctx, X, Y, a, '#ffd84a', '#fffdf0');
        }
        ctx.globalAlpha = 1;
      }
      // the glint at the edge of the screen
      if (T.glint > 0.03) {
        const [gx, gy] = v.fine(T.sx, T.sy), cx = W / 2, cy = H / 2, dx = gx - cx, dy = gy - cy, k = Math.min((W / 2 - 4) / (Math.abs(dx) || 1), (H / 2 - 6) / (Math.abs(dy) || 1));
        if (k < 1) {
          const ex = cx + dx * k, ey = cy + dy * k, nx = -dy / Math.hypot(dx, dy), ny = dx / Math.hypot(dx, dy);
          const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
          for (let j = 0; j < 4; j++) { // a soft wash of water-blue behind them
            ctx.globalAlpha = T.glint * 0.1; ctx.fillStyle = '#8fd0ff';
            const hw = 30 - j * 6, dp = 1 + j * 2; ctx.fillRect(Math.round(ex - ux * dp - Math.abs(nx) * hw - 1), Math.round(ey - uy * dp - Math.abs(ny) * hw - 1), Math.round(Math.abs(nx) * hw * 2 + 3), Math.round(Math.abs(ny) * hw * 2 + 3));
          }
          for (let i = 0; i < 11; i++) { // water-light, as if the stream were catching the sun just out of view
            const o = (i - 5) * 6 + Math.sin(t * 0.8 + i) * 3, in_ = 2 + (i * 7 % 5) * 2, a = T.glint * (0.25 + 0.75 * Math.max(0, Math.sin(t * 2.2 + i * 1.7))) * (1 - Math.abs(i - 5) / 7);
            if (a < 0.05) continue;
            const X = Math.round(ex + nx * o - ux * in_), Y = Math.round(ey + ny * o - uy * in_);
            star(ctx, X, Y, a, '#6cc0f4', '#ffffff');
          }
          ctx.globalAlpha = 1;
        }
      }
      // "!" over a cub that has found something
      for (const e of C.bang) {
        const [sx, sy] = v.fine(e.c.x, e.c.y), X = Math.round(sx), Y = Math.round(sy - 20 - Math.min(3, e.t * 14) + (e.t > 0.25 ? Math.min(1, (e.t - 0.25) * 6) : 0));
        ctx.globalAlpha = clamp((1.3 - e.t) * 4);
        ctx.fillStyle = '#2a1c14'; ctx.fillRect(X - 1, Y - 1, 4, 8);
        ctx.fillStyle = GOLD; ctx.fillRect(X, Y, 2, 4); ctx.fillRect(X, Y + 5, 2, 1);
        ctx.globalAlpha = 1;
      }
      // the tooltip
      if (T.a > 0.01 && T.txt) {
        ctx.font = FONT; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
        const maxW = Math.min(W - 26, 168), words = T.txt.split(' '), lines = []; let cur = '', mw = 0;
        for (const wd of words) { const tr = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(tr).width > maxW) { lines.push(cur); cur = wd; } else cur = tr; }
        lines.push(cur);
        for (const l of lines) mw = Math.max(mw, ctx.measureText(l).width);
        const bw = Math.ceil(mw) + 16, bh = lines.length * 10 + 9, x = Math.round((W - bw) / 2);
        let y = Math.round(H - Math.max(50, H * 0.17) - bh / 2 + (1 - T.a) * 4);
        // keep clear of any speech bubble that is up
        const rects = (G.life && G.life.rects) || [];
        for (const r of rects) if (x < r[0] + r[2] + 2 && x + bw + 2 > r[0] && y < r[1] + r[3] + 6 && y + bh + 2 > r[1]) y = r[1] + r[3] + 8 + bh < H - 6 ? r[1] + r[3] + 8 : r[1] - bh - 4;
        ctx.globalAlpha = T.a * 0.94;
        ctx.fillStyle = EDGE; ctx.fillRect(x + 1, y - 1, bw - 2, bh + 2); ctx.fillRect(x - 1, y + 1, bw + 2, bh - 2);
        ctx.fillStyle = CARD; ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = GOLD; ctx.fillRect(x + 3, y, bw - 6, 1);
        ctx.globalAlpha = T.a; ctx.fillStyle = TEXT;
        for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], Math.round(W / 2), y + 5 + i * 10);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
    },
  });
}
