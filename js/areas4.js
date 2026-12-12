// The way down. A different valley in full autumn, and then home: the same meadow the family
// left in spring, under the first snow, with the pond grown where the beaver's water has backed up.
import { ALL } from './styles.js';
import { DEN_MEADOW } from './areas.js';
import { AREAS as UPPER } from './areas3.js';

const base = id => JSON.parse(JSON.stringify(ALL.find(s => s.id === id)));
const beside = (pts, off) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [Math.round(p[0] - (b[1] - a[1]) / l * off), Math.round(p[1] + (b[0] - a[0]) / l * off * 0.5)];
});
const along = (pts, rx, ry) => pts.map((p, i) => [p[0], p[1], rx * (0.82 + ((i * 37) % 10) / 22), ry * (0.85 + ((i * 53) % 10) / 26)]);

// ----- The Far Stream: autumn. Walked north to south: downhill is down the screen now.
const s6 = [[760, 30], [740, 230], [860, 450], [800, 680], [620, 880], [560, 1100], [700, 1320], [880, 1500], [930, 1720], [790, 1940], [660, 2150], [720, 2370], [700, 2690]];
export const FAR_STREAM = Object.assign(base('autumn'), {
  id: 'play6', name: 'The Far Stream', title: 'The Far Stream', area: 'far-stream', seed: 233, day: 5, mock: false, down: true,
  world: {
    w: 1500, h: 2720, start: [705, 190], pathW: 10, streamW: 12, dapple: 0.5, trees: 0.62, tuft: 0.6, flowers: 0.16, litter: 1.5,
    mix: { oak: 9, pine: 2, birch: 2, giant: 3 },
    shape: along(s6, 250, 150).concat([
      [1210, 560, 200, 125], [1030, 520, 160, 72],      // the oak grove where the acorns fall, east
      [300, 1010, 200, 125], [470, 1010, 150, 70],      // the bramble bank: the last berries, west
      [1230, 1500, 200, 130], [1060, 1500, 150, 76],    // the maple hollow: the leaf pile, east
      [320, 1900, 190, 120], [520, 1930, 160, 72],      // the wolf's rock, west
      [1180, 2330, 190, 120], [970, 2360, 160, 76],     // the squirrel's stump, east
    ]),
    streams: [s6], ponds: [[590, 1010, 96, 34], [905, 1630, 110, 38]],
    paths: [beside(s6, 32), [[820, 470], [1030, 520], [1210, 560]], [[590, 930], [470, 1000], [300, 1010]], [[900, 1520], [1060, 1500], [1230, 1500]], [[750, 1950], [520, 1930], [320, 1900]], [[730, 2380], [970, 2360], [1180, 2330]]],
    clear: [[705, 250, 150], [1210, 620, 70], [300, 1070, 70], [1230, 1560, 80], [320, 1960, 70], [1180, 2390, 70], [700, 2640, 80]],
    exits: [{ x: 702, y: 2640, r: 44 }],
    props: [
      { id: 'log1', type: 'log', x: 620, y: 430, len: 40 }, { id: 'log2', type: 'log', x: 1010, y: 1350, len: 38 }, { id: 'log3', type: 'log', x: 480, y: 1560, len: 42 }, { id: 'log4', type: 'log', x: 900, y: 2180, len: 36 },
      { id: 'berry1', type: 'bush', x: 250, y: 990, r: 16, dots: '#7a2a8a' }, { id: 'berry2', type: 'bush', x: 330, y: 1060, r: 15, dots: '#7a2a8a' }, { id: 'berry3', type: 'bush', x: 1010, y: 2280, r: 14, dots: '#7a2a8a' },
      { id: 'wolfRock', type: 'rock', x: 300, y: 1880, r: 26 }, { id: 'rock1', type: 'rock', x: 900, y: 700, r: 18 }, { id: 'rock2', type: 'rock', x: 560, y: 1104, r: 9, solid: false }, { id: 'rock3', type: 'rock', x: 1000, y: 1840, r: 20 },
    ],
  },
  spots: {
    wake: [705, 190], logs: ['log1', 'log2', 'log3', 'log4'],
    digs: [[900, 380], [1260, 520], [440, 1260], [1100, 1620], [560, 2260]],
    riffle: [566, 1104], rubTree: [1250, 1480],
    camps: [{ id: 'oaks', x: 1240, y: 600, kind: 'moss' }, { id: 'maples', x: 1260, y: 1540, kind: 'overhang' }, { id: 'wolf', x: 350, y: 1930, kind: 'overhang' }, { id: 'stump', x: 1200, y: 2370, kind: 'moss' }, { id: 'bank', x: 640, y: 2500, kind: 'open' }],
    perches: [[720, 320], [860, 450], [800, 680], [620, 880], [560, 1100], [700, 1320], [880, 1500], [930, 1720], [790, 1940], [660, 2150], [720, 2370], [1210, 560], [300, 1010], [1230, 1500], [320, 1900], [1180, 2330]],
    oakGrove: [1210, 560], brambles: [300, 1010], runPool: [590, 1010], maples: [1230, 1500], lowPool: [905, 1630], wolfRock: [300, 1880], stump: [1180, 2330], way: [700, 2600],
  },
  fx: { rays: 6, rayA: 0.9, motes: 50, leaves: 190, fireflies: 0, fog: 0.5, vig: 0.5, grade: ['soft-light', '#ff8a40', 0.14] },
  critters: { deer: 4, rabbit: 6, fox: 0, butterfly: 4, bird: 12 },
  cubs: { indep: [0.6, 1] },
});
FAR_STREAM.world.open = [[566, 1104, 44]];
FAR_STREAM.world.groves = [[1210, 540, 120, 'giant', 6], [1230, 1480, 110, 'oak', 6]];

// ----- Home: the Den Meadow again, in the first snow. Same ground, same den; the water has come up.
const M = JSON.parse(JSON.stringify(DEN_MEADOW.world)), SP = JSON.parse(JSON.stringify(DEN_MEADOW.spots));
export const HOME = Object.assign(base('snow'), {
  id: 'play7', name: 'Home', title: 'Home', area: 'home', seed: DEN_MEADOW.seed, day: 6, mock: false, down: true,
  world: Object.assign(M, {
    snow: 0.4, flowers: 0.03, tuft: 0.4, trees: M.trees, dapple: 0.2, mix: { oak: 5, pine: 2, birch: 3, giant: 1 },
    start: [330, 590], exits: [],
    // the beaver's water: the pond has spread across the low ground toward the north-east, where they left in spring
    ponds: M.ponds.concat([[1420, 520, 240, 90], [1640, 360, 170, 80]]),
    props: M.props.filter(p => !/^berry/.test(p.id)).concat([{ id: 'berry1', type: 'bush', x: 300, y: 670, r: 15, dots: '#8a2a3a' }]),
  }),
  spots: Object.assign(SP, { wake: [330, 590], arrive: [330, 590], logs: ['log1', 'log2', 'log3'] }),
  fx: { rays: 2, rayA: 0.3, motes: 30, leaves: 150, fireflies: 0, fog: 0.5, vig: 0.6, grade: ['soft-light', '#5a78c0', 0.22] },
  critters: { deer: 2, rabbit: 6, fox: 0, butterfly: 0, bird: 2 },
  cubs: { indep: [0.5, 0.2] },
});
HOME.world.clear = (HOME.world.clear || []).concat([[330, 650, 110]]);
HOME.world.shape = HOME.world.shape.concat([[330, 600, 150, 90]]);

FAR_STREAM.dayLen = 1500; HOME.dayLen = 720;

export const AREAS = UPPER.concat([FAR_STREAM, HOME]);
