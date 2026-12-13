// Square Bear and the Bear Club. Five small, soft, not entirely explicable bears in a clearing just
// off the trail at the lake. Nothing to do here: Square Bear tells you who they are, the club
// admits you (you are bears; that is the whole rule), and they do the salute.
const INK = [34, 20, 22];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ramp = h => { const b = hex(h); return [mix(b, [40, 20, 30], 0.3), b, mix(b, [255, 244, 220], 0.3)]; }; // shade, base, light

class Spr {
  constructor(w = 30, h = 30) { this.w = w; this.h = h; this.px = new Map(); }
  put(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px.set(x + y * this.w, c); }
  ell(cx, cy, rx, ry, col) { for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1) this.put(x, y, typeof col === 'function' ? col(dx, dy) : col); } }
  rect(x0, y0, x1, y1, col) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, typeof col === 'function' ? col(x, y) : col); }
  outline() { const add = []; for (const k of this.px.keys()) { const x = k % this.w, y = (k / this.w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < this.w && ny < this.h && !this.px.has(nx + ny * this.w)) add.push(nx + ny * this.w); } } for (const k of add) this.px.set(k, INK); return this; }
  canvas() { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const g = c.getContext('2d'), im = g.createImageData(this.w, this.h); for (const [k, col] of this.px) { im.data[k * 4] = col[0]; im.data[k * 4 + 1] = col[1]; im.data[k * 4 + 2] = col[2]; im.data[k * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c; }
}
const flat = r => (dx, dy) => (dx * -0.5 + dy * -0.6 > -0.35 ? r[1] : r[0]); // storybook: two flat tones

// a cube with ears on its top corners and four nub paws, seen a little from above
function cube(base, faceKind) {
  const s = new Spr(), r = ramp(base), x0 = 9, x1 = 20, y0 = 13, y1 = 23, paw = [r[1], r[2], r[2]];
  for (const ex of [x0 + 1, x1 - 1]) s.ell(ex, y0 - 3, 2.5, 2.5, flat(r));
  s.rect(x0, y0 - 2, x1, y0 - 1, r[2]);                                   // the top face
  s.rect(x0, y0, x1, y1, (x, y) => (y < y1 - 1 ? r[1] : r[0]));           // the front
  for (const [px, py] of [[x0, y0 + 6], [x1, y0 + 6], [x0 + 2.5, y1], [x1 - 2.5, y1]]) s.ell(px, py, 1.7, 1.7, flat(paw));
  const cx = (x0 + x1) / 2, cy = y0 + 3.5;
  if (faceKind === 'patch') { s.ell(cx, cy + 1, 2.1, 1.6, [255, 250, 240]); s.put(cx, cy + 0.4, INK); s.put(cx, cy + 1.4, INK); s.put(cx - 3.5, cy - 1, INK); s.put(cx + 3.5, cy - 1, INK); }
  else { s.ell(cx, cy + 1, 1.8, 1.4, [238, 170, 170]); s.put(cx, cy + 1, [150, 70, 80]); for (const d of [-3.5, 3.5]) { s.put(cx + d - 0.5, cy - 1, [120, 70, 50]); s.put(cx + d + 0.5, cy - 1, [120, 70, 50]); } } // asleep
  return s.outline().canvas();
}
// a round one lying on its front
function blob(base, panda) {
  const s = new Spr(), r = ramp(base), er = panda ? ramp('#2a2228') : r, cx = 15, cy = 18;
  for (const ex of [cx - 5, cx + 5]) s.ell(ex, cy - 5.5, 2.2, 2.2, flat(er));
  s.ell(cx, cy, 8, 5.6, flat(r));
  for (const px of [cx - 6.5, cx + 6.5]) s.ell(px, cy + 4.2, 2, 1.5, flat(er));
  if (panda) { for (const d of [-2.5, 2.5]) { s.ell(cx + d, cy - 0.5, 1.2, 1.2, INK); s.put(cx + d, cy - 0.5, [255, 255, 255]); } s.put(cx, cy + 1.4, INK); s.put(cx - 4.5, cy + 1.4, [244, 150, 160]); s.put(cx + 4.5, cy + 1.4, [244, 150, 160]); }
  else { s.ell(cx + 1, cy + 1.5, 2.6, 2, [255, 250, 240]); s.put(cx + 1, cy + 0.8, INK); s.put(cx + 1, cy + 2, INK); s.put(cx - 3, cy - 1.5, INK); s.put(cx + 5, cy - 1.5, INK); }
  return s.outline().canvas();
}
// flopped on his back, four paws in the air
function koala(base) {
  const s = new Spr(), r = ramp(base), cx = 15, cy = 15;
  for (const ex of [cx - 6, cx + 6]) s.ell(ex, cy - 4, 3, 3, flat(r));
  s.ell(cx, cy - 2.5, 5.6, 4.5, flat(r));
  s.ell(cx, cy + 4, 6.4, 5, flat(r)); s.ell(cx, cy + 4, 3.6, 3, r[2]);
  for (const [px, py] of [[cx - 6, cy + 2.5], [cx + 6, cy + 2.5], [cx - 4, cy + 8.5], [cx + 4, cy + 8.5]]) s.ell(px, py, 1.9, 1.8, flat(r));
  s.put(cx - 2, cy - 4, INK); s.put(cx + 2, cy - 4, INK); s.put(cx, cy - 2.6, INK);
  return s.outline().canvas();
}

function drawToy(ctx, sx, sy, world) {
  const z = Math.round(this.z || 0);
  world.shadow(ctx, Math.round(sx), Math.round(sy), this.sh);
  ctx.drawImage(this.img, Math.round(sx - 15 + (this.jx || 0)), Math.round(sy - this.foot - z));
}

export function install(G) {
  const sp = G.spots || {};
  if (G.area !== 'lake' || !G.events || !sp.club) return;
  const w = G.world, b = w.bear, [X, Y] = sp.club;
  G.events.add({
    id: 'bearclub', first: 'wait', leave: 170, back: 90,
    home: E => E.sq,
    setup(E) {
      const mk = (img, dx, dy, foot, o) => E.actor('toy', X + dx, Y + dy, Object.assign({ img, foot, sh: 5, bh: 17, voice: 'rabbit', draw: drawToy, hop: 0, ph0: Math.random() * 6 }, o));
      E.sq = mk(cube('#7a4a3a', 'patch'), 0, 6, 25, { voice: 'badger' });
      E.honey = mk(cube('#d8a04a', 'sleepy'), -23, -5, 25);
      E.mochi = mk(blob('#f4f0ea', true), 2, -19, 24, { bh: 14 });
      E.biscuit = mk(blob('#d89a3c', false), 27, -5, 24, { bh: 14 });
      E.blue = mk(koala('#a8d0e0'), -31, 13, 25, { bh: 13, sh: 6 });
      E.all = [E.sq, E.honey, E.mochi, E.biscuit, E.blue];
    },
    // several speakers, one after another
    chat(E, list, delay = 0.3) { let at = delay; for (const [who, line] of list) { if (typeof who === 'number') { at += who; continue; } at = E.G.say(who, line, { delay: at }) + 0.3; } E.talk = Math.max(E.talk, at); if (E.G.hush) E.G.hush(at + 3); return at; },
    idle(E, dt) {
      for (const a of E.all) { // soft things: they breathe, and now and then one hops
        if (a.hop > 0) { a.hop -= dt * 2.6; a.z = Math.max(0, Math.sin(Math.max(0, a.hop) * Math.PI)) * 5; if (a.hop <= 0 && E.G.fx && E.onScreen(a)) E.G.fx.dust(a.x, a.y, 1); }
        else a.z = a === E.honey ? 0 : Math.max(0, Math.sin(w.t * 2.2 + a.ph0)) * 0.9;
      }
      E.blue.jx = Math.sin(w.t * 3.1) > 0.6 ? 1 : 0; // he is trying to get up; he is not trying hard
    },
    salute(E) { E.all.forEach((a, i) => E.after(i * 0.16, () => { a.hop = 1; E.G.sfx('peep', { x: a.x, y: a.y, vol: 0.4 }); })); },
    free(E) { for (const c of w.cubs) if (c.leadBy === 'club') { c.lead = null; c.leadBy = null; if (c.poseBy === 'club') { c.pose = null; c.poseBy = null; } } },
    away(E) { E.def.free(E); },
    states: {
      wait: { update(E) { if (E.near(E.sq, 62) && E.onScreen(E.sq) && !b.lock && !E.sys.busy) E.go('hello'); } },
      hello: {
        live: true,
        enter(E) {
          E.sq.hop = 1;
          E.def.chat(E, [[E.sq, 'Halt.'], [E.sq, '...Hello.'], [E.sq, 'I am Square Bear.'], [E.sq, 'And this is the Bear Club.'],
            [E.mochi, "We're a club."], [E.biscuit, 'Or a band. We have not decided.'], [E.blue, 'I am the drummer.'], [E.sq, 'There are no drums.'], [E.blue, 'I am still the drummer.'],
            [E.honey, 'zzz.'], [E.sq, 'That one is the treasurer.']]);
        },
        update(E) {
          const c = w.cubs[0]; // Bramble goes and sits with them, naturally
          if (c && (!c.lead || c.leadBy === 'club')) { c.lead = { x: X + 20, y: Y + 17 }; c.leadBy = 'club'; if (Math.hypot(c.x - c.lead.x, c.y - c.lead.y) < 5) { c.pose = 'sit'; c.poseBy = 'club'; } }
          if (!E.talking) E.go('join');
        },
      },
      join: {
        live: true,
        enter(E) { E.def.chat(E, [[E.sq, 'You are bears.'], [E.sq, 'So you are in. That is the whole rule.'], [E.mochi, 'There is a salute.'], [E.sq, 'Club. The salute.']]); E.did = false; },
        update(E) {
          if (!E.talking && !E.did) { E.did = true; E.def.salute(E); if (E.G.fx) { E.G.fx.heart(E.sq.x, E.sq.y, 22); E.G.fx.heart(b.x, b.y, 30); } E.after(1.6, () => { E.def.chat(E, [[E.sq, 'Square Bear and the Bear Club.'], [E.sq, 'Tell everyone.'], [E.biscuit, 'Meetings are whenever.']]); E.after(0.1, () => { E.fin = true; }); }); }
          if (E.fin && !E.talking) { E.G.note('bearclub', 'Square Bear and the Bear Club'); E.def.free(E); E.done = true; E.sT = 6; E.go('after'); }
        },
      },
      after: { update(E, dt) { E.sT -= dt; if (E.sT < 0 && E.near(E.sq, 70) && E.onScreen(E.sq)) { E.sT = 9; E.def.salute(E); } } }, // they salute members whenever members are about
    },
  });
}
