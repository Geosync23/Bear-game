// The way up, after the meadow. Same mountain: the same stream, rock, water and animals, with the
// forest growing older and then steeper and more piney as the family climbs. North is uphill.
import { ALL } from './styles.js';
import { DEN_MEADOW } from './areas.js';

const base = id => JSON.parse(JSON.stringify(ALL.find(s => s.id === id)));
const beside = (pts, off) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [Math.round(p[0] - (b[1] - a[1]) / l * off), Math.round(p[1] + (b[0] - a[0]) / l * off * 0.5)];
});
// a chain of lobes strung along a line, so the walkable ground follows the water
const along = (pts, rx, ry) => pts.map((p, i) => [p[0], p[1], rx * (0.82 + ((i * 37) % 10) / 22), ry * (0.85 + ((i * 53) % 10) / 26)]);

// ----- Day 1's way out: where the stream comes down under the trees at the north-east corner
{
  const W = DEN_MEADOW.world;
  W.shape.push([1760, 262, 150, 80], [1840, 205, 90, 64]);
  W.exits = [{ x: 1838, y: 196, r: 44 }];
  W.clear.push([1800, 235, 70]);
  DEN_MEADOW.title = 'The Den Meadow';
}

// ----- Day 2: The Old Forest. Big trunks, gold light, the stream wide enough to fish.
const s2 = [[820, 40], [800, 240], [905, 470], [850, 700], [650, 900], [565, 1120], [700, 1340], [895, 1500], [960, 1720], [805, 1940], [665, 2150], [720, 2370], [700, 2680]];
export const OLD_FOREST = Object.assign(base('golden'), {
  id: 'play2', name: 'The Old Forest', title: 'The Old Forest', area: 'old-forest', seed: 83, day: 2,
  world: {
    w: 1500, h: 2720, start: [664, 2572], pathW: 9, streamW: 10, dapple: 0.4, trees: 0.6, tuft: 0.62, flowers: 0.2,
    mix: { oak: 6, pine: 2, birch: 1, giant: 3 },
    shape: along(s2, 250, 150).concat([
      [300, 1500, 200, 120], [520, 1430, 170, 70],     // the honey glade, west
      [1230, 820, 190, 120], [1050, 790, 150, 72],     // the fern dell, east
      [330, 610, 170, 105], [550, 665, 170, 70],       // the fox bank, north-west
      [1240, 2010, 200, 140], [1020, 2000, 160, 84],   // the cathedral of giants, east
      [300, 2330, 170, 110], [500, 2300, 150, 70],     // a quiet corner by the way in
    ]),
    streams: [s2], ponds: [[610, 1010, 118, 42], [940, 1610, 150, 50]],
    paths: [beside(s2, 30), [[560, 1380], [440, 1440], [310, 1500]], [[900, 760], [1050, 790], [1220, 820]], [[600, 800], [470, 700], [340, 620]], [[840, 1980], [1020, 2000], [1230, 2010]], [[640, 2260], [500, 2300], [310, 2330]]],
    clear: [[705, 2570, 60], [300, 1500, 40], [1230, 820, 40], [330, 610, 36], [1240, 2030, 70], [820, 150, 70]],
    exits: [{ x: 822, y: 92, r: 44 }],
    props: [
      { id: 'log1', type: 'log', x: 610, y: 2420, len: 38 }, { id: 'log2', type: 'log', x: 1190, y: 2080, len: 44 }, { id: 'log3', type: 'log', x: 420, y: 1470, len: 36 },
      { id: 'log4', type: 'log', x: 1010, y: 1330, len: 40 }, { id: 'log5', type: 'log', x: 420, y: 660, len: 34 },
      { id: 'berry1', type: 'bush', x: 800, y: 2470, r: 15, dots: '#c8386a' }, { id: 'berry2', type: 'bush', x: 1290, y: 780, r: 15, dots: '#c8386a' }, { id: 'berry3', type: 'bush', x: 250, y: 2300, r: 14, dots: '#c8386a' },
      { id: 'rock1', type: 'rock', x: 880, y: 1470, r: 16 }, { id: 'rock2', type: 'rock', x: 640, y: 905, r: 9, solid: false }, { id: 'rock3', type: 'rock', x: 1300, y: 1960, r: 22 }, { id: 'rock4', type: 'rock', x: 270, y: 560, r: 18 },
    ],
  },
  spots: {
    wake: [664, 2572], logs: ['log1', 'log2', 'log3', 'log4', 'log5'],
    digs: [[560, 2240], [1180, 1940], [1160, 880], [380, 1560], [760, 420]],
    riffle: [655, 905], rubTree: [1245, 2030],
    camps: [{ id: 'giants', x: 1270, y: 2040, kind: 'overhang' }, { id: 'fern', x: 1250, y: 850, kind: 'moss' }, { id: 'honey', x: 290, y: 1530, kind: 'moss' }, { id: 'bank', x: 760, y: 330, kind: 'open' }, { id: 'corner', x: 290, y: 2360, kind: 'moss' }],
    perches: [[720, 2450], [640, 2150], [820, 1930], [930, 1500], [700, 1330], [560, 1100], [860, 700], [900, 470], [800, 250], [1220, 830], [310, 1500], [340, 620], [1240, 2010]],
    // named places for this area's own stories
    pool: [610, 1010], beaverPond: [940, 1610], dam: [905, 1665], honeyTree: [285, 1470], foxDen: [300, 585], giants: [1240, 2010], fernDell: [1230, 820], way: [820, 150],
  },
  fx: { rays: 5, rayA: 0.7, motes: 44, leaves: 30, fireflies: 0, fog: 0.4, vig: 0.42, grade: ['soft-light', '#ffb040', 0.2] },
  critters: { deer: 4, rabbit: 8, fox: 0, butterfly: 18, bird: 14 },
  cubs: { indep: [0.25, 0.7] },
});
OLD_FOREST.world.open = [[655, 905, 44]];
OLD_FOREST.world.groves = [[1240, 1985, 130, 'giant', 7], [300, 1470, 95, 'giant', 3], [760, 2000, 80, 'giant', 2]];

// ----- Day 3: The Night Climb. They walk on after dark to make up time. Pines, rock, cold water, moonlight.
const s3 = [[700, 40], [690, 230], [560, 430], [600, 650], [780, 840], [820, 1060], [640, 1250], [520, 1470], [600, 1690], [760, 1880], [700, 2100], [610, 2300], [640, 2500]];
export const NIGHT_CLIMB = Object.assign(base('moon'), {
  id: 'play3', name: 'The Night Climb', title: 'The Night Climb', area: 'night-climb', seed: 97, day: 3, night: true,
  world: {
    w: 1300, h: 2540, start: [596, 2402], pathW: 8, streamW: 9, dapple: 0.3, trees: 0.66, tuft: 0.5, flowers: 0.1,
    mix: { oak: 2, pine: 7, birch: 0, giant: 1 },
    shape: along(s3, 205, 135).concat([
      [1000, 1960, 180, 120], [870, 1920, 130, 70],    // the mushroom hollow, east
      [280, 1500, 170, 110], [420, 1480, 130, 66],     // the owl's clearing, west
      [1040, 900, 170, 110], [900, 880, 130, 66],      // the tarn, east
      [330, 520, 160, 100], [470, 470, 120, 62],       // the ledge, west
    ]),
    streams: [s3], ponds: [[1060, 900, 96, 34], [810, 950, 70, 26], [560, 1560, 76, 28]],
    paths: [beside(s3, 26), [[740, 1900], [870, 1920], [1000, 1960]], [[540, 1460], [420, 1480], [280, 1500]], [[810, 860], [900, 880], [1010, 900]], [[570, 450], [470, 470], [330, 520]]],
    clear: [[645, 2400, 56], [1000, 1960, 40], [280, 1500, 44], [330, 520, 36], [700, 150, 70]],
    exits: [{ x: 700, y: 92, r: 44 }],
    props: [
      { id: 'log1', type: 'log', x: 560, y: 2260, len: 36 }, { id: 'log2', type: 'log', x: 1050, y: 2010, len: 40 }, { id: 'log3', type: 'log', x: 700, y: 1290, len: 34 },
      { id: 'berry1', type: 'bush', x: 740, y: 2330, r: 14, dots: '#7ad8f0' }, { id: 'berry2', type: 'bush', x: 250, y: 1540, r: 14, dots: '#7ad8f0' },
      { id: 'rock1', type: 'rock', x: 520, y: 2120, r: 22 }, { id: 'rock2', type: 'rock', x: 860, y: 1700, r: 26 }, { id: 'rock3', type: 'rock', x: 420, y: 1300, r: 24 }, { id: 'rock4', type: 'rock', x: 900, y: 1080, r: 20 },
      { id: 'rock5', type: 'rock', x: 470, y: 700, r: 26 }, { id: 'rock6', type: 'rock', x: 760, y: 520, r: 22 }, { id: 'rock7', type: 'rock', x: 560, y: 250, r: 24 }, { id: 'rock8', type: 'rock', x: 830, y: 300, r: 20 }, { id: 'rock9', type: 'rock', x: 610, y: 655, r: 8, solid: false },
    ],
  },
  spots: {
    wake: [596, 2402], logs: ['log1', 'log2', 'log3'],
    digs: [[760, 2180], [1010, 1900], [330, 1470], [720, 760]],
    riffle: [606, 655], rubTree: [300, 1470],
    camps: [{ id: 'hollow', x: 1020, y: 1990, kind: 'moss' }, { id: 'owl', x: 270, y: 1530, kind: 'overhang' }, { id: 'tarn', x: 1000, y: 940, kind: 'open' }, { id: 'ledge', x: 320, y: 545, kind: 'overhang' }],
    perches: [[640, 2280], [700, 2100], [760, 1880], [600, 1690], [520, 1470], [640, 1250], [820, 1060], [780, 840], [600, 650], [560, 430], [690, 230], [1000, 1960], [280, 1500]],
    mushrooms: [1000, 1960], owlTree: [270, 1480], tarn: [1060, 900], ledge: [330, 520], falls: [810, 950], way: [700, 150],
  },
  fx: { rays: 3, rayA: 0.4, motes: 10, leaves: 12, fireflies: 70, fog: 0.3, vig: 0.62, grade: ['soft-light', '#1060a0', 0.2], shrooms: 4 },
  critters: { deer: 2, rabbit: 4, fox: 0, butterfly: 0, bird: 0 },
  cubs: { indep: [0.12, 0.4] },
});
NIGHT_CLIMB.world.open = [[606, 655, 40]];
// keep tall crowns off the places where things happen
for (const [x, y] of [[270, 1480], [1000, 1960], [880, 1930], [810, 950], [1060, 900], [530, 1590], [700, 1290], [330, 520]]) NIGHT_CLIMB.world.clear.push([x, y + 62, 84]);
NIGHT_CLIMB.world.glowSpots = [[1000, 1955, 85, 46], [285, 1500, 46, 14], [600, 1690, 36, 9], [820, 1060, 30, 7], [330, 525, 40, 10], [700, 2250, 30, 7]];

// where the family walks in at the south end, keep the tall trees back so they can be seen
for (const A of [OLD_FOREST, NIGHT_CLIMB]) { const [x, y] = A.world.start; A.world.clear.push([x, y + 95, 160], [x - 90, y + 30, 90], [x + 90, y + 30, 90]); }

// how long the sun takes to cross each area, in seconds: long enough to do everything there
DEN_MEADOW.dayLen = 900; OLD_FOREST.dayLen = 1500;

export const AREAS = [DEN_MEADOW, OLD_FOREST, NIGHT_CLIMB];
