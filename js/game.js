// The game layer. Each system is an extension object pushed onto world.ext with any of:
//   update(dt)                      every frame
//   things(cx, cy, W, H) -> [...]   depth-sorted drawables { k: 3, x, y, draw(ctx, sx, sy, world) }
//   overlay(ctx, view)              drawn last in screen art-pixels; view = { W, H, fine(wx, wy), cx, cy, q, t }
//   tap(wx, wy) -> true             claim a tap before the bear walks to it
// Systems talk to each other through the shared object G (world.game):
//   G.day     day clock and light           (day.js)
//   G.needs   hunger, tiredness, the faces  (needs.js)
//   G.say     speech bubbles, cross-talk    (life.js)
//   G.note    one small picture per thing that happened today, shown at the night camp
import * as day from './day.js';
import * as needs from './needs.js';
import * as food from './food.js';
import * as life from './life.js';
import * as mother from './mother.js';
import * as intro from './intro.js';
import * as audio from './audio.js';
import * as fx from './fx.js';
import * as tutorial from './tutorial.js';
import * as events from './events.js';
import * as travel from './travel.js';
import * as save from './save.js';
import * as ending from './ending.js';
import * as area2 from './area2.js';
import * as area3 from './area3.js';
import * as area4 from './area4.js';
import * as area5 from './area5.js';
import * as squarebear from './squarebear.js';
import * as moments from './moments.js';
import * as honey from './honey.js';
import * as area6 from './area6.js';
import * as area7 from './area7.js';

export function attach(world, opts) {
  const G = world.game = { world, area: world.S.area, spots: world.S.spots, notes: [] };
  G.note = (id, label) => { if (!G.notes.some(n => n.id === id)) G.notes.push({ id, label, t: world.t }); };
  G.say = () => {}; // replaced by life.js
  G.sfx = () => {}; // replaced by audio.js: G.sfx(name, { x, y, vol }) plays a short synthesized sound
  G.intro = false;  // true while the opening cutscene has control
  for (const m of [audio, day, needs, food, life, mother, fx, tutorial, events, travel, area2, area3, area4, area5, squarebear, area6, area7, moments, honey, save, ending, intro]) m.install(G, opts);
  return G;
}
