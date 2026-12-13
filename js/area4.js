// The Way to the Lake (day 4, side-on): the company on the last walk up. There is nothing to do here
// but walk; everyone the family has met is on the same path, going the same way.
export function install(G) {
  if (G.area !== 'approach' || !G.events) return;
  const w = G.world, b = w.bear, BW = w.BW;
  const GROUPS = [
    { kind: 'otter', n: 2, x: 520, y: 58, sp: 27, line: ['Nearly there, bears!', 'The elk has been watching this path for days.', 'For you, I think.'] },
    { kind: 'duck', small: 'duckling', n: 5, x: 900, y: 66, sp: 11, line: ["You'll smell it before you see it.", 'Water. A great deal of water.'] },
    { kind: 'doe', small: 'fawn', n: 1, x: 1250, y: 44, sp: 13, line: ['You helped one of ours, down the mountain.', 'Word goes up the path faster than feet.'] },
    { kind: 'deer', n: 1, x: 1600, y: 60, sp: 9, line: ['Last ones up. But up.', 'Go and stand before the elk, when you are there.', 'Everyone does. She is the oldest of us.'] },
    { kind: 'hedgehog', n: 1, x: 1950, y: 70, sp: 6, line: ['I set off at the thaw.', 'Do not tell me how long you took.'] },
  ];
  G.events.add({
    id: 'company', first: 'walk',
    setup(E) {
      E.gs = GROUPS.map(g => { const lead = E.actor(g.kind, g.x, g.y, { yaw: 0, sh: g.kind === 'deer' || g.kind === 'doe' ? 9 : 5, bh: g.kind === 'deer' || g.kind === 'doe' ? 41 : 16 }); const kids = []; for (let i = 0; i < (g.small ? g.n : g.n - 1); i++) kids.push(E.actor(g.small || g.kind, g.x - 12 - i * 8, g.y + (i & 1 ? 3 : -2), { yaw: 0, sh: 3, bh: g.small === 'fawn' ? 27 : 10 })); return { g, lead, kids, said: false }; });
    },
    states: {
      walk: {
        update(E, dt) {
          for (const q of E.gs) {
            const { g, lead, kids } = q, near = Math.abs(lead.x - b.x) < 60;
            // they keep going while the family is behind them, and let it pass when it catches up
            if (lead.x < BW - 90 && (lead.x - b.x < 150)) E.walk(lead, lead.x + 30, g.y, near ? g.sp * 0.5 : g.sp, dt);
            kids.forEach((k, i) => { const tx = lead.x - 12 - i * 8, ty = g.y + (i & 1 ? 3 : -2); if (Math.hypot(k.x - tx, k.y - ty) > 3) E.walk(k, tx, ty, g.sp * 1.6, dt); else k.yaw = 0; });
            if (!q.said && near && !G.intro && !E.talking && E.onScreen(lead)) { q.said = true; E.say(lead, g.line, { delay: 0.2 }); }
          }
        },
      },
    },
  });
}
