// Authored areas. An area is a forest look plus a hand-laid world: the shape you can walk,
// the stream and its trail, landmarks, and named spots that the game systems hang things on.
import { ALL } from './styles.js';

const base = id => JSON.parse(JSON.stringify(ALL.find(s => s.id === id)));
// a trail that runs beside a stream: each point pushed off to one side
const beside = (pts, off) => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [Math.round(p[0] - (b[1] - a[1]) / l * off), Math.round(p[1] + (b[0] - a[0]) / l * off * 0.5)];
});

// ----- Day 1: The Den Meadow. A sheltered bowl below the den; no way out.
const stream = [[610, 268], [660, 330], [720, 420], [690, 500], [640, 570], [700, 650], [820, 700], [960, 716], [1080, 730], [1180, 780]];
const outflow = [[1400, 860], [1500, 900], [1600, 990], [1660, 1070], [1750, 1150], [1830, 1200]];
export const DEN_MEADOW = Object.assign(base('meadow'), {
  id: 'play', name: 'The Den Meadow', area: 'den-meadow', seed: 71,
  world: {
    w: 1900, h: 1400, start: [548, 318], pathW: 8, streamW: 7, dapple: 0.3, trees: 0.34, tuft: 0.62, flowers: 0.95,
    mix: { oak: 5, pine: 1, birch: 3, giant: 1 },
    // [cx, cy, rx, ry] lobes: den hollow, upper meadow, main meadow, pond bowl, lower run,
    // west glade + its neck, hidden north-east nook + its neck, south hollow + its neck
    shape: [[545, 300, 190, 100], [700, 465, 290, 160], [900, 700, 410, 190], [1300, 830, 320, 170], [1590, 1030, 220, 140],
      [370, 770, 210, 130], [590, 730, 190, 70], [1310, 425, 170, 100], [1130, 545, 130, 80], [985, 1035, 220, 115], [950, 900, 110, 110]],
    streams: [stream, outflow],
    ponds: [[1290, 825, 150, 52], [985, 1050, 46, 17]],
    paths: [[[548, 312]].concat(beside(stream, 26)).concat([[1150, 850], [1290, 905], [1440, 910]]).concat(beside(outflow, 24).slice(1, 4)),
      [[640, 600], [560, 700], [450, 750], [360, 770]], [[1010, 740], [1090, 620], [1150, 540], [1270, 450]], [[900, 740], [930, 860], [960, 980]]],
    clear: [[545, 300, 70], [400, 705, 26], [1310, 425, 40], [985, 1035, 30],
      // open ground in front of each food spot (logs, digs, riffle, berries) so no canopy hides it
      // (written before the north-south flip below, so 'in front' is a smaller y here)
      [775, 502, 78], [330, 777, 78], [1060, 952, 78], [850, 402, 78], [1345, 432, 78], [410, 797, 78], [1560, 1047, 78], [945, 676, 80], [300, 692, 70], [1620, 962, 70],
      [775, 455, 52], [330, 730, 52], [1060, 905, 52], [850, 355, 52], [1345, 385, 52], [410, 750, 52], [1560, 1000, 52], [945, 628, 56]],
    props: [
      { id: 'den', type: 'den', x: 520, y: 268 },
      { id: 'log1', type: 'log', x: 775, y: 540, len: 36 }, { id: 'log2', type: 'log', x: 330, y: 815, len: 40 }, { id: 'log3', type: 'log', x: 1060, y: 990, len: 32 },
      { id: 'rock1', type: 'rock', x: 1370, y: 400, r: 20 }, { id: 'rock2', type: 'rock', x: 930, y: 706, r: 9, solid: false }, { id: 'rock3', type: 'rock', x: 1215, y: 770, r: 13 },
      { id: 'berry1', type: 'bush', x: 300, y: 730, r: 15, dots: '#c8386a' }, { id: 'berry2', type: 'bush', x: 1620, y: 1000, r: 14, dots: '#c8386a' },
    ],
  },
  // named places for the game systems (world pixels)
  spots: {
    den: [520, 268], wake: [548, 318],
    logs: ['log1', 'log2', 'log3'],
    digs: [[850, 440], [1345, 470], [410, 835], [1560, 1085]],
    riffle: [945, 716], rubTree: [400, 700],
    camps: [{ id: 'nook', x: 1335, y: 418, kind: 'overhang' }, { id: 'hollow', x: 1020, y: 1020, kind: 'moss' }, { id: 'den', x: 560, y: 300, kind: 'den' }, { id: 'pond', x: 1180, y: 880, kind: 'open' }],
    duckWalk: [[1120, 880], [1160, 830], [1200, 800]],
    perches: [[700, 380], [1000, 640], [1250, 700], [430, 690], [1500, 960]],
  },
  fx: { rays: 2, rayA: 0.3, motes: 30, leaves: 34, fireflies: 0, fog: 0.12, vig: 0.28, grade: ['soft-light', '#fff0b0', 0.12] },
  critters: { deer: 2, rabbit: 9, fox: 0, butterfly: 46, bird: 16 },
});

// North is up the mountain. The meadow was laid out with the den at the top; turn it over so the
// stream comes down from the north-east, passes the pond and the den, and runs on south.
(function flip(A, k) {
  const W = A.world, S = A.spots, f = p => { p[1] = k - p[1]; };
  for (const l of W.streams.concat(W.paths)) l.forEach(f);
  for (const l of [W.shape, W.ponds, W.clear, S.digs, S.duckWalk, S.perches]) l.forEach(f);
  for (const o of W.props.concat(S.camps)) o.y = k - o.y;
  for (const p of [S.den, S.wake, S.riffle, S.rubTree]) f(p);
})(DEN_MEADOW, 1400);
{ // the den sits at the south end with its mouth toward us; the family wakes on its doorstep
  const W = DEN_MEADOW.world, S = DEN_MEADOW.spots;
  W.props[0].y = 1118; S.den = [520, 1118]; S.wake = W.start = [552, 1164];
  W.shape[0] = [545, 1125, 200, 105]; W.clear[0] = [545, 1130, 78];
  W.streams[0].unshift([700, 1300], [640, 1215]); W.streams[0].reverse(); // on down the mountain, into the trees
  W.paths[0][0] = [556, 1150];
  S.camps.find(c => c.id === 'den').y = 1158;
  // open sky where the duck waits and counts, and where the first songbird sits by the den
  W.clear.push([1125, 540, 74], [1150, 610, 60], [592, 1150, 40], [1575, 470, 64]);
  // encounters (events.js): the old badger sunning himself on the trail; the bramble thicket in the
  // north hollow where the fawn is caught; and the spur path where the doe paces
  S.badger = [654, 887]; S.thicket = [900, 405]; S.doe = [928, 548];
  W.clear.push([654, 912, 66], [900, 432, 84], [928, 575, 60], [922, 612, 96]);
}
// the riffle is kept clear of reeds and bushes so the fish can be seen from the trail
DEN_MEADOW.world.open = [[DEN_MEADOW.spots.riffle[0], DEN_MEADOW.spots.riffle[1], 46]];
DEN_MEADOW.world.clear.push([DEN_MEADOW.spots.riffle[0], DEN_MEADOW.spots.riffle[1] + 40, 50]);
{ // a berry bush a few steps from the den: the first meal, and the lesson that food is something you look for
  const W = DEN_MEADOW.world, S = DEN_MEADOW.spots;
  W.props.push({ id: 'berry0', type: 'bush', x: 500, y: 1166, r: 13, dots: '#c8386a' });
  W.clear.push([500, 1186, 50]); W.open.push([500, 1166, 16]);
  // the flood at the pond (events.js): the muskrat's burrow on the north bank, her kits' log out on
  // the water, the jam where the stream leaves the pond, and her winter store in the bank
  S.muskrat = { home: [1338, 546], bank: [1342, 532], burrow: [1349, 530], log: [1290, 578], jam: [1180, 619], store: [1310, 518] };
  W.clear.push([1345, 560, 60], [1180, 646, 64], [1314, 548, 46], [1290, 650, 84], [1360, 660, 84], [1230, 660, 70]); W.open.push([1180, 622, 36], [1345, 532, 20], [1310, 520, 16]);
}
// the old badger's sett in the west glade, with open ground in front of it for his grand-kits
DEN_MEADOW.spots.sett = [372, 612];
DEN_MEADOW.world.clear.push([372, 660, 80], [330, 640, 50], [390, 730, 95], [350, 790, 70], [450, 760, 60]);
(DEN_MEADOW.world.open = DEN_MEADOW.world.open || []).push([394, 636, 26]);
