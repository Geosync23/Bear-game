// Saving. The game saves by itself every few seconds and whenever the page is hidden, wherever you
// are; the title screen offers to carry on from there. One slot, kept in this browser.
const KEY = 'bear-save1', NUM = ['hunger', 'tired', 'cold', 'fear', 'health'];
export const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } };
export const clear = () => { try { localStorage.removeItem(KEY); } catch (e) { /* nothing to clear */ } };

export function install(G, opts) {
  const w = G.world, b = w.bear, index = (opts && opts.index) || 0, L = opts && opts.load && opts.load.area === index ? opts.load : null;
  const S = G.save = { t: 4, flash: 0, was: L ? L.done.slice() : [], applied: !L };
  const done = () => { const ids = new Set(S.was); for (const E of (G.events && G.events.list) || []) if (E.done) ids.add(E.id); return [...ids]; };
  const snap = () => ({ v: 1, area: index, name: w.S.title || w.S.name, x: Math.round(b.x), y: Math.round(b.y), t: G.day ? +G.day.t.toFixed(4) : 0,
    needs: G.needs && G.needs.state ? G.needs.state.map(n => { const o = {}; for (const k of NUM) if (typeof n[k] === 'number') o[k] = +n[k].toFixed(3); return o; }) : null,
    notes: G.notes.map(n => ({ id: n.id, label: n.label })), done: done(), when: Date.now() });
  S.now = () => { // not in the middle of the opening, a sleep or a walk out of the area
    if (!S.applied || G.intro || (G.travel && G.travel.leaving) || (G.day && G.day.phase !== 'day') || !w.inside || w.inside(b.x, b.y) < 0) return false;
    try { localStorage.setItem(KEY, JSON.stringify(snap())); S.flash = 1.6; return true; } catch (e) { return false; }
  };
  const hide = () => { if (document.visibilityState === 'hidden') S.now(); };
  document.addEventListener('visibilitychange', hide); addEventListener('pagehide', S.now);
  w.ext.push({
    dispose() { document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', S.now); },
    update(dt) {
      if (!S.applied) { // put everything back where it was; this runs once every system exists
        S.applied = true;
        b.x = b.tx = L.x; b.y = b.ty = L.y; b.go = false; w.cubs.forEach((c, i) => { c.x = L.x + (i ? 9 : -8); c.y = L.y + (i ? 5 : 7); c.lead = null; });
        w.cam.x = w.camTX(); w.cam.y = w.camTY();
        if (G.day) G.day.t = L.t;
        if (L.needs && G.needs && G.needs.state) L.needs.forEach((o, i) => { if (G.needs.state[i]) for (const k of NUM) if (typeof o[k] === 'number') G.needs.state[i][k] = o[k]; });
        for (const n of L.notes || []) G.note(n.id, n.label);
        // what was finished stays finished: those animals have gone about their day
        if (G.events && G.events.list) for (let i = G.events.list.length - 1; i >= 0; i--) { const E = G.events.list[i]; if (L.done.includes(E.id)) { E.done = E.gone = true; for (const a of E.actors || []) a.hidden = true; G.events.list.splice(i, 1); } }
      }
      S.flash -= dt; S.t -= dt; if (S.t <= 0) { S.t = 6; S.now(); }
    },
    overlay(ctx, v) { // a small mark, bottom right, each time it saves
      if (S.flash <= 0) return; const a = Math.min(1, S.flash / 0.5), x = v.W - 9, y = v.H - 9;
      ctx.globalAlpha = a * 0.8; ctx.fillStyle = '#f3ea78'; ctx.fillRect(x, y + 2, 5, 3); ctx.fillRect(x + 1, y, 3, 2); ctx.fillStyle = '#0d1424'; ctx.fillRect(x + 2, y + 3, 1, 1); ctx.globalAlpha = 1;
    },
  });
}
