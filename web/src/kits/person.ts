// People from the front. Like the animals they are drawn as in a picture book: every part is one smooth outline, and what comes
// later is painted over what is there.
import type { Vec3 } from '../shape.ts';
import { WINGS } from './birds.ts';
import { star } from './places.ts';
import { blob, curls, panel, ring, shade, smooth, strip, swing, toward, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

export const personDefaults = {
  pose: 'stand', // wave, dance, run, jump, sit, yoga, kick, cheer, walk, bow, hero, swim, hold, kneel, lie, fly, point, think, climb, punch, pray, lift, ride, push, salute, embrace, ballet
  build: [1, 1], // width and height
  outfit: 'plain', // dress, gown, suit, robe, armor, coat, apron, tutu, shorts, spacesuit, cape, tail, skirt, kimono, bones, bandages, smoke, count, boxer, fur, half
  haircut: 'short', // long, bun, ponytail, bald, afro, curly, beard, bigbeard, snakes
  wings: 'none', // angel, bat, butterfly, dragon
  feathers: 'white', // color of the wings
  look: 'plain', // smile, mask, skull, visor, clown, zombie, ghost, sad, angry, surprised, laugh, cry, love, asleep, tired, cyclops, bull, fangs
  skin: 'skin',
  hair: 'brown',
  color: 'blue', // top
  second: 'navy', // trousers
  accent: 'white', // shoes, details
};
export type Person = typeof personDefaults;

// Angles of upper and lower arm and of upper and lower leg, right then left. 0 is right, -90 hangs down.
const POSES: Record<string, { arms: readonly (readonly [number, number])[]; legs: readonly (readonly [number, number])[]; lean?: number; lift?: number }> = {
  stand: { arms: [[-68, -80], [-112, -100]], legs: [[-82, -88], [-98, -92]] },
  wave: { arms: [[36, 78], [-114, -98]], legs: [[-82, -88], [-98, -92]] },
  hold: { arms: [[-52, 34], [-112, -100]], legs: [[-82, -88], [-98, -92]] },
  cheer: { arms: [[48, 74], [132, 106]], legs: [[-74, -84], [-106, -96]] },
  hero: { arms: [[-46, -138], [-134, -42]], legs: [[-70, -80], [-110, -100]] },
  dance: { arms: [[20, 70], [-160, -100]], legs: [[-52, -112], [-100, -92]], lean: -6 },
  walk: { arms: [[-58, -30], [-126, -104]], legs: [[-66, -84], [-108, -126]], lean: -4 },
  run: { arms: [[-34, 46], [-152, -76]], legs: [[-36, -96], [-122, -168]], lean: -12 },
  jump: { arms: [[44, 66], [136, 114]], legs: [[-48, -120], [-132, -60]], lift: 0.5 },
  kick: { arms: [[8, 40], [-164, 160]], legs: [[-8, 6], [-98, -94]], lean: 12 },
  sit: { arms: [[-60, -30], [-120, -150]], legs: [[-26, -92], [-154, -88]] },
  yoga: { arms: [[58, 112], [122, 68]], legs: [[-20, -168], [-160, -12]] },
  bow: { arms: [[4, 0], [176, 160]], legs: [[-70, -84], [-110, -96]] },
  swim: { arms: [[60, 60], [120, 120]], legs: [[-80, -86], [-100, -94]] },
  kneel: { arms: [[-16, 14], [-118, -96]], legs: [[-8, -92], [-94, -176]], lift: -0.5 },
  lie: { arms: [[-14, -4], [168, 176]], legs: [[-4, -2], [4, 2]], lean: 88, lift: -1.2 },
  fly: { arms: [[12, 10], [196, 188]], legs: [[192, 188], [176, 180]], lean: -74 },
  point: { arms: [[6, 4], [-126, -50]], legs: [[-78, -86], [-102, -94]] },
  think: { arms: [[-58, 128], [-120, -14]], legs: [[-82, -88], [-98, -92]] },
  climb: { arms: [[62, 84], [128, 98]], legs: [[-22, -104], [-104, -90]], lean: -6 },
  punch: { arms: [[2, 0], [-140, 36]], legs: [[-52, -84], [-124, -104]], lean: -8 },
  pray: { arms: [[-62, 142], [-118, 38]], legs: [[-84, -88], [-96, -92]] },
  lift: { arms: [[58, 96], [122, 84]], legs: [[-70, -84], [-110, -96]] },
  ride: { arms: [[-34, 4], [-70, -10]], legs: [[-24, -98], [-46, -112]], lean: -10 },
  push: { arms: [[-6, 2], [-34, 2]], legs: [[-58, -96], [-128, -116]], lean: -18 },
  salute: { arms: [[22, 148], [-112, -98]], legs: [[-84, -88], [-96, -92]] },
  ballet: { arms: [[56, 118], [124, 62]], legs: [[4, 10], [-90, -90]] },
  embrace: { arms: [[-12, 14], [-52, -4]], legs: [[-82, -88], [-98, -92]], lean: -5 },
};


type Spot = readonly [across: number, up: number];
const HEAD = 1.28; // big heads, because the face tells who it is

export function person(o: Person): Model {
  const [wide, tall] = o.build as [number, number];
  const pose = POSES[o.pose] ?? POSES.stand!;
  const [lift, lean] = [pose.lift ?? 0, pose.lean ?? 0];
  const bones = o.outfit === 'bones', space = o.outfit === 'spacesuit', furry = o.outfit === 'fur', boxes = o.outfit === 'boxer', wrap = o.outfit === 'bandages', long = ['gown', 'robe', 'kimono'].includes(o.outfit);
  const pieces: Piece[] = [];
  // Points along the body, which may lean to a side.
  const side = (from: Point, across: number, up: number, z = from[2] ?? 0): Vec3 => toward(toward(from, lean, across), 90 + lean, up, z);
  const hip: Point = [0, lift, 0];
  const neck = side(hip, 0, 1.15 * tall);
  const headAt = side(neck, 0, 0.5 * HEAD + 0.02);
  const from = (root: Point) => (name: string, color: string, spots: readonly Spot[], extra: Extra = {}) => smooth(name, color, spots.map(([x, y]) => side(root, x, y)), extra);
  const onNeck = from(neck), onHip = from(hip), onHead = (name: string, color: string, spots: readonly Spot[], extra: Extra = {}) => from(headAt)(name, color, spots.map(([x, y]): Spot => [x * HEAD, y * HEAD]), extra);
  const dot = (name: string, color: string, [x, y]: Spot, [w, h]: Spot, extra: Extra = {}, bumps = 0) => blob(name, color, side(headAt, x * HEAD, y * HEAD), [w * HEAD, h * HEAD], lean, extra, bumps);
  const line = (name: string, color: string, spots: readonly Spot[], width = 0.05) => tube(name, color, spots.map(([x, y]) => side(headAt, x * HEAD, y * HEAD)), (width * HEAD) / 2, (width * HEAD) / 2, { weight: 1.7 });

  const top = bones ? 'white' : o.color;
  const sleeve = o.outfit === 'armor' ? 'silver' : ['tutu', 'dress', 'shorts', 'tail', 'boxer'].includes(o.outfit) ? o.skin : top;
  const trouser = ['dress', 'tutu', 'shorts', 'skirt', 'boxer'].includes(o.outfit) ? o.skin : bones ? 'white' : furry || wrap ? top : o.second;
  const broad = Math.sqrt(wide);
  const fur = o.haircut === 'bigbeard' && o.hair === 'white' && ['red', 'crimson'].includes(o.color) ? 'white' : '';

  if (o.wings !== 'none') {
    const shape = o.wings === 'butterfly' ? [[0.06, 0.1], [0.3, 0.9], [0.86, 1.15], [1, 0.6], [0.62, 0.08], [0.94, -0.3], [0.66, -0.86], [0.24, -0.5]] as const : WINGS[o.wings]!;
    const back = side(neck, 0, -0.42);
    for (const s of [1, -1]) pieces.push(panel('wing', o.feathers, shape.map(([x, y]): Point => [back[0] + s * (0.1 + x * 1.62), back[1] + y * 1.05, -0.3]), { smooth: o.wings === 'butterfly', move: swing([back[0], back[1], -0.3], 7 * s) }));
  }
  if (o.outfit === 'count') {
    // The cape of a vampire, with a high collar.
    pieces.push(onNeck('cape', o.accent, [[-0.5 * wide, -0.06], [0, 0.06], [0.5 * wide, -0.06], [0.96 * wide, -1.3 * tall], [1.16 * wide, -2.4 * tall], [0.6 * wide, -2.28 * tall], [0, -2.42 * tall], [-0.6 * wide, -2.28 * tall], [-1.16 * wide, -2.4 * tall], [-0.96 * wide, -1.3 * tall]]));
    for (const s of [1, -1]) pieces.push(panel('collar', o.accent, ([[0.1, 0.0], [0.36, -0.12], [0.74, 0.52], [0.8, 0.86], [0.44, 0.5]] as Spot[]).map(([x, y]) => side(neck, s * x, y)), { weight: 1.3 }));
  }
  if (o.haircut === 'snakes') [-24, 6, 36, 64, 90, 116, 144, 174, 204].forEach((a, i) => {
    const from = toward(headAt, a, 0.4 * HEAD), bend = i % 2 ? 20 : -20;
    const [near, far] = [toward(from, a + bend, 0.26), toward(toward(from, a + bend, 0.26), a - bend, 0.24)];
    const snout = toward(far, a + bend * 1.6, 0.16);
    pieces.push(strip('snake', i % 2 ? shade(o.hair, 0.72) : o.hair, [from, near, far, snout], [0.15, 0.13, 0.12, 0.2]), blob('snake eye', 'yellow', snout, [0.07, 0.07], 0, { weight: 1.6 }));
  });
  if (o.outfit === 'cape') pieces.push(panel('cape', o.accent, [side(neck, -0.42 * wide, -0.02, -0.2), side(neck, 0.42 * wide, -0.02, -0.2), side(hip, 1.05 * wide, -1.0, -0.2), side(hip, 0.34 * wide, -0.9, -0.2), side(hip, -0.34 * wide, -1.0, -0.2), side(hip, -1.05 * wide, -0.88, -0.2)], { move: swing([neck[0], neck[1], -0.2], 3) }));
  if (!bones && !space) {
    if (o.haircut === 'long') pieces.push(onHead('hair', o.hair, [[0, 0.58], [0.34, 0.5], [0.52, 0.2], [0.54, -0.3], [0.62, -0.76], [0.34, -0.86], [-0.34, -0.86], [-0.62, -0.76], [-0.54, -0.3], [-0.52, 0.2], [-0.34, 0.5]]));
    if (o.haircut === 'afro') pieces.push(dot('hair', o.hair, [0, 0.16], [1.36, 1.26], {}, 0.05));
    if (o.haircut === 'curly') pieces.push(dot('hair', o.hair, [0, 0.14], [1.06, 1.0], {}, 0.07));
    if (o.haircut === 'bun') pieces.push(dot('bun', o.hair, [0, 0.62], [0.42, 0.4]));
    if (o.haircut === 'ponytail') pieces.push(onHead('ponytail', o.hair, [[0.2, 0.4], [0.52, 0.52], [0.82, 0.3], [0.86, -0.12], [0.74, -0.5], [0.66, -0.16], [0.56, 0.12], [0.3, 0.16]]));
    if (o.look === 'clown') pieces.push(dot('hair', 'red', [-0.46, 0.12], [0.5, 0.56], {}, 0.1), dot('hair', 'red', [0.46, 0.12], [0.5, 0.56], {}, 0.1));
  }
  if (space) pieces.push(onNeck('pack', shade(o.color, 0.6), [[-0.62, 0.02], [0.62, 0.02], [0.66, -0.1], [0.66, -0.98], [-0.66, -0.98], [-0.66, -0.1]]));

  // Arms and legs. What moves needs a plane of its own.
  const swings = ({ wave: [9, 0, 0], dance: [9, 9, 0], cheer: [6, 6, 0], jump: [6, 6, 5], walk: [8, 8, 9], run: [9, 9, 9], swim: [7, 7, 5] } as Record<string, readonly number[]>)[o.pose] ?? [0, 0, 0];
  const away = (o.outfit === 'cape' && swings[2]) || long ? 0 : swings[2]!;
  const limb = (name: string, color: string, root: Vec3, [a, b]: readonly [number, number], upper: number, lower: number, widths: readonly number[], end: string, turn: number, start: number): Vec3 => {
    const z = turn ? 0.16 : 0;
    const start3: Vec3 = [root[0], root[1], z];
    const joint = toward(start3, a, upper), tip = toward(joint, b, lower);
    const extra: Extra = turn ? { move: swing([root[0], root[1], 0], turn, start) } : {};
    const s = name === 'arm' ? 0 : root[0] - hip[0] >= 0 ? 1 : -1;
    const hand = toward(tip, b, 0.08);
    if (end && s) {
      // A shoe points away from the middle.
      const foot = ([u, v]: Spot): Vec3 => toward(toward(tip, b, v), b + 90 * s, u, z);
      pieces.push(smooth('foot', end, ([[-0.13, -0.06], [-0.15, 0.12], [0.1, 0.15], [0.36, 0.13], [0.36, 0.02], [0.14, -0.1]] as Spot[]).map(foot), { ...extra, weight: 1.2 }));
    }
    if (bones) {
      pieces.push(strip(name, color, [start3, joint], [0.13, 0.1], extra), strip(name, color, [joint, tip], [0.11, 0.09], extra), blob('joint', color, joint, [0.2, 0.2], 0, extra));
      if (!s) pieces.push(blob('hand', end, hand, [0.24, 0.24], 0, extra));
      return tip;
    }
    const mid = (p: Vec3, q: Vec3): Vec3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z];
    if (end && !s) pieces.push(blob('hand', end, boxes ? toward(tip, b, 0.2) : hand, boxes ? [0.62, 0.56] : furry ? [0.4, 0.38] : [0.27, 0.27], b, { ...extra, weight: 1.2 }));
    if (boxes && !s) pieces.push(blob('thumb', shade(end, 0.7), toward(toward(tip, b, 0.16), b + (root[0] < hip[0] ? -90 : 90), 0.2), [0.3, 0.2], b, extra));
    // Bent this far, one outline would cross itself.
    if (Math.cos(((b - a) * Math.PI) / 180) < -0.2) pieces.push(strip(name, color, [start3, mid(start3, joint), joint], [widths[0]!, widths[0]!, widths[1]!], extra), strip(name, color, [joint, mid(joint, tip), tip], [widths[1]!, widths[1]!, widths[2]!], extra));
    else pieces.push(strip(name, color, [start3, mid(start3, joint), joint, mid(joint, tip), tip], [widths[0]!, (widths[0]! + widths[1]!) / 2, widths[1]!, (widths[1]! + widths[2]!) / 2, widths[2]!], extra));
    if (wrap) for (const [p, q, k] of [[start3, joint, 0.5], [joint, tip, 0.1], [joint, tip, 0.62]] as const) { const at: Vec3 = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, z], along = q === joint ? a : b, half = widths[1]! * 0.44; pieces.push(strip('wrap', 'white', [toward(at, along + 66, half), toward(at, along - 114, half)], [0.13, 0.13], extra)); }
    if (fur && !s) pieces.push(strip('cuff', fur, [toward(tip, b + 90, 0.13), toward(tip, b - 90, 0.13)], [0.12, 0.12], { ...extra, weight: 1.3 }));
    return tip;
  };
  const thick = bones ? 0.5 : space ? 1.35 : furry ? 1.45 : 1;
  if (o.outfit === 'smoke') pieces.push(
    smooth('smoke', o.second, ([[-0.36 * wide, 0.1], [-0.5 * wide, -0.26], [-0.36, -0.66], [0.06, -0.92], [0.24, -1.16], [0.02, -1.36], [-0.34, -1.46], [-0.52, -1.7], [-0.22, -1.62], [0.26, -1.52], [0.52, -1.24], [0.44, -0.88], [0.3, -0.62], [0.52 * wide, -0.26], [0.36 * wide, 0.1]] as Spot[]).map(([x, y]): Point => [x, lift + y, 0])),
    smooth('lamp', 'gold', ([[-1.0, -1.78], [-0.5, -1.72], [-0.1, -1.84], [0.4, -1.62], [0.62, -1.6], [0.3, -2.0], [-0.1, -2.14], [-0.6, -2.12], [-0.92, -2.0]] as Spot[]).map(([x, y]): Point => [x, lift + y, 0]), { weight: 1.2 }));
  if (o.outfit === 'tail') pieces.push(
    smooth('tail fin', o.accent, ([[0.24, -1.58], [-0.1, -1.72], [-0.5, -2.1], [0.02, -2.02], [0.3, -1.96], [0.62, -2.04], [1.08, -1.94], [0.66, -1.66], [0.42, -1.56]] as Spot[]).map(([x, y]): Point => [x, lift + y, 0]), { weight: 1.2 }),
    smooth('fish tail', o.second, ([[-0.36 * wide, 0.1], [-0.42 * wide, -0.3], [-0.24, -0.86], [0.02, -1.3], [0.2, -1.66], [0.46, -1.6], [0.36, -1.24], [0.24, -0.84], [0.42 * wide, -0.3], [0.36 * wide, 0.1]] as Spot[]).map(([x, y]): Point => [x, lift + y, 0])));
  else if (!long && o.outfit !== 'smoke' && o.outfit !== 'half') for (const [k, s] of [[1, -1], [0, 1]] as const) limb('leg', trouser, side(hip, s * 0.19 * wide, 0.0), pose.legs[k]!, 0.7 * tall, 0.7 * tall, [0.42, 0.33, 0.27].map((w) => w * thick * broad), o.accent, away, k / 2);
  else if (long) for (const s of [1, -1]) pieces.push(onHip('foot', o.accent, [[s * 0.1, -1.4 * tall], [s * 0.12, -1.54 * tall], [s * 0.46, -1.55 * tall], [s * 0.44, -1.44 * tall], [s * 0.3, -1.36 * tall]]));
  if (o.outfit === 'shorts' || boxes) for (const [k, s] of [[0, 1], [1, -1]] as const) { const at = side(hip, s * 0.19 * wide, 0.02, away ? 0.16 : 0); pieces.push(strip('shorts', o.second, [at, toward(at, pose.legs[k]![0], 0.42 * tall)], [0.5 * broad, 0.48 * broad], away ? { move: swing([at[0], at[1], 0], away, k / 2) } : {})); }

  // The body
  const w = wide;
  if (!bones) pieces.push(onNeck('neck', space ? o.color : o.skin, [[-0.13, 0.2], [0.13, 0.2], [0.14, -0.1], [-0.14, -0.1]]));
  if (bones) pieces.push(strip('spine', 'white', [side(hip, 0, 0), side(neck, 0, 0.14)], [0.12, 0.1]), ...[0.3, 0.52, 0.74, 0.96].map((y, i) => strip('rib', 'white', [side(hip, -0.38 + Math.abs(i - 2) * 0.05, y - 0.02), side(hip, 0, y + 0.1), side(hip, 0.38 - Math.abs(i - 2) * 0.05, y - 0.02)], [0.09, 0.1, 0.09])), onHip('hips', 'white', [[-0.34, 0.14], [0, 0.06], [0.34, 0.14], [0.26, -0.1], [0.1, -0.12], [-0.1, -0.12], [-0.26, -0.1]]));
  else if (long) pieces.push(onHip('robe', top, [[-0.2, 1.18 * tall], [0.2, 1.18 * tall], [0.46 * w, 1.06 * tall], [0.42 * w, 0.66 * tall], [0.34 * w, 0.3], [0.56 * w, -0.4 * tall], [0.86 * w, -1.38 * tall], [0.4 * w, -1.47 * tall], [0, -1.5 * tall], [-0.4 * w, -1.47 * tall], [-0.86 * w, -1.38 * tall], [-0.56 * w, -0.4 * tall], [-0.34 * w, 0.3], [-0.42 * w, 0.66 * tall], [-0.46 * w, 1.06 * tall]]));
  else if (o.outfit === 'coat') pieces.push(onHip('coat', top, [[-0.2, 1.18 * tall], [0.2, 1.18 * tall], [0.47 * w, 1.06 * tall], [0.45 * w, 0.66 * tall], [0.42 * w, 0.3], [0.6 * w, -0.56 * tall], [0, -0.62 * tall], [-0.6 * w, -0.56 * tall], [-0.42 * w, 0.3], [-0.45 * w, 0.66 * tall], [-0.47 * w, 1.06 * tall]]));
  else if (furry) pieces.push(curls('fur', top, side(hip, 0, 0.42 * tall), [1.36 * w, 1.86 * tall], lean, 10));
  else pieces.push(onHip('body', ['tail', 'smoke', 'half', 'boxer'].includes(o.outfit) ? o.skin : top, [[-0.2, 1.18 * tall], [0.2, 1.18 * tall], [0.47 * w, 1.06 * tall], [0.45 * w, 0.66 * tall], [0.37 * w, 0.3], [0.4 * w, -0.08], [0, -0.16], [-0.4 * w, -0.08], [-0.37 * w, 0.3], [-0.45 * w, 0.66 * tall], [-0.47 * w, 1.06 * tall]]));
  if (wide > 1.45 && !bones) pieces.push(blob('round belly', top, side(hip, 0, 0.36), [1.0 * wide, 1.1], lean));
  const belt = (color: string, y: number, half: number, high = 0.16) => pieces.push(onHip('belt', color, [[-half, y], [0, y - 0.02], [half, y], [half, y + high], [0, y + high - 0.02], [-half, y + high]], { weight: 1.2 }));
  if (o.outfit === 'dress' || o.outfit === 'skirt') pieces.push(onHip('skirt', o.outfit === 'skirt' ? o.second : top, [[-0.35 * w, 0.32], [0.35 * w, 0.32], [0.54 * w, -0.1], [0.84 * w, -0.62], [0.42 * w, -0.72], [0, -0.74], [-0.42 * w, -0.72], [-0.84 * w, -0.62], [-0.54 * w, -0.1]]));
  if (o.outfit === 'dress') belt(o.accent, 0.24, 0.37 * w, 0.13);
  if (o.outfit === 'tutu') pieces.push(blob('tutu', o.accent, side(hip, 0, 0.02), [2.1 * w, 0.56], lean, {}, 0.05));
  if (o.outfit === 'tail') for (const s of [1, -1]) pieces.push(blob('shell', o.color, side(neck, s * 0.2 * w, -0.4), [0.36 * w, 0.32], lean, { weight: 1.2 }));
  if (o.outfit === 'suit' || o.outfit === 'count') pieces.push(
    onNeck('shirt', 'white', [[-0.17, 0.02], [0.17, 0.02], [0.13, -0.3], [0, -0.68], [-0.13, -0.3]], { weight: 1.2 }),
    panel('tie', o.accent === 'white' ? 'red' : o.accent, ([[-0.06, -0.02], [0.06, -0.02], [0.04, -0.12], [0.08, -0.42], [0, -0.54], [-0.08, -0.42], [-0.04, -0.12]] as Spot[]).map(([x, y]) => side(neck, x, y)), { weight: 1.5 }));
  if (o.outfit === 'apron') pieces.push(onNeck('apron', o.accent, [[-0.2, -0.16], [0.2, -0.16], [0.24, -0.6], [0.44 * w, -0.78], [0.46 * w, -1.5], [0, -1.6], [-0.46 * w, -1.5], [-0.44 * w, -0.78], [-0.24, -0.6]], { weight: 1.1 }));
  if (o.outfit === 'armor') pieces.push(onNeck('chest plate', o.accent, [[-0.3 * w, -0.1], [0.3 * w, -0.1], [0.32 * w, -0.5], [0, -0.92], [-0.32 * w, -0.5]], { weight: 1.1 }), panel('cross', 'gold', ([[-0.05, -0.18], [0.05, -0.18], [0.05, -0.34], [0.2, -0.34], [0.2, -0.44], [0.05, -0.44], [0.05, -0.74], [-0.05, -0.74], [-0.05, -0.44], [-0.2, -0.44], [-0.2, -0.34], [-0.05, -0.34]] as Spot[]).map(([x, y]) => side(neck, x, y)), { weight: 1.4 }));
  if (o.outfit === 'cape') belt('gold', 0.06, 0.39 * w), pieces.push(star('emblem', 'gold', side(neck, 0, -0.44), 0.25));
  if (o.outfit === 'coat') {
    if (fur) pieces.push(strip('fur', fur, [side(hip, 0, 1.12 * tall), side(hip, 0, 0.3), side(hip, 0, -0.56 * tall)], [0.13, 0.13, 0.13], { weight: 1.2 }), strip('fur', fur, [side(hip, -0.58 * w, -0.52 * tall), side(hip, 0, -0.58 * tall), side(hip, 0.58 * w, -0.52 * tall)], [0.17, 0.17, 0.17], { weight: 1.2 }));
    else pieces.push(line2('front', side(hip, 0, 1.0 * tall), side(hip, 0, -0.6 * tall), 'black'));
    belt(fur ? 'black' : ['white', 'black'].includes(o.accent) ? shade(top, 0.55) : o.accent, 0.2, 0.43 * w);
    pieces.push(blob('buckle', 'gold', side(hip, 0, 0.27), [0.2, 0.2], lean, { weight: 1.5 }));
  }
  if (o.outfit === 'robe' || o.outfit === 'gown') belt(o.accent, 0.24, 0.36 * w);
  if (o.outfit === 'smoke' || boxes) belt(boxes ? 'white' : 'gold', 0.02, 0.4 * w);
  if (wrap) for (const [y, d] of [[0.9, 0.12], [0.62, -0.1], [0.34, 0.1], [0.06, -0.08]] as const) pieces.push(strip('wrap', 'white', [side(hip, -0.38 * w, y * tall), side(hip, 0.38 * w, (y + d) * tall)], [0.15, 0.15]));
  if (o.outfit === 'kimono') pieces.push(onHip('sash', o.accent, [[-0.36 * w, 0.16], [0.36 * w, 0.16], [0.38 * w, 0.52], [-0.38 * w, 0.52]], { weight: 1.2 }), strip('collar', 'white', [side(neck, -0.22, 0.0), side(neck, 0.06, -0.46)], [0.09, 0.09], { weight: 1.4 }), strip('collar', 'white', [side(neck, 0.22, 0.0), side(neck, -0.02, -0.4)], [0.09, 0.09], { weight: 1.4 }));
  if (space) pieces.push(onNeck('controls', o.accent, [[-0.24, -0.42], [0.24, -0.42], [0.24, -0.72], [-0.24, -0.72]], { weight: 1.3 }));
  const arm = ([[1, -1], [0, 1]] as const).map(([k, s]) => limb('arm', sleeve, side(neck, s * 0.4 * w, -0.15), pose.arms[k]!, 0.56 * tall, 0.54 * tall, [0.34, 0.28, 0.23].map((v) => v * thick * broad), bones ? 'white' : space || boxes ? o.accent : o.skin, swings[k]!, 0));
  if (o.outfit === 'armor') for (const s of [1, -1]) pieces.push(blob('shoulder', 'silver', side(neck, 0.46 * w * s, -0.12), [0.44, 0.38], lean, { weight: 1.2 }));

  // The head
  const skull = bones || o.look === 'skull';
  const wrapped = o.look === 'mask' && o.skin === o.color; // a ninja shows only the eyes
  const iron = o.look === 'visor' && o.outfit === 'armor';
  if (o.look === 'bull') {
    for (const s of [1, -1]) pieces.push(blob('ear', shade(o.skin, 0.8), side(headAt, s * 0.52 * HEAD, 0.16 * HEAD), [0.46, 0.22], lean - s * 16), strip('horn', 'cream', ([[0.26, 0.34], [0.6, 0.42], [0.76, 0.66], [0.72, 0.98]] as Spot[]).map(([x, y]) => side(headAt, s * x * HEAD, y * HEAD)), [0.24, 0.2, 0.14, 0.05], { weight: 1.3 }));
    pieces.push(onHead('head', o.skin, [[0, 0.5], [0.3, 0.42], [0.42, 0.14], [0.34, -0.2], [0.34, -0.5], [0, -0.64], [-0.34, -0.5], [-0.34, -0.2], [-0.42, 0.14], [-0.3, 0.42]], { weight: 1.25 }), dot('muzzle', 'tan', [0, -0.38], [0.72, 0.46]));
    for (const s of [1, -1]) pieces.push(dot('eye white', 'white', [s * 0.18, 0.06], [0.17, 0.16], { weight: 1.3 }), dot('eye', 'black', [s * 0.16, 0.05], [0.07, 0.09], { weight: 1.3 }), line('brow', 'black', [[s * 0.06, 0.14], [s * 0.3, 0.26]], 0.07), dot('nostril', 'black', [s * 0.17, -0.34], [0.1, 0.12]));
    pieces.push(ring('nose ring', 'gold', side(headAt, 0, -0.52 * HEAD), 0.14, 0.05, { arc: [180, 360], weight: 1.8 }));
    return done();
  }
  if (furry) {
    pieces.push(curls('fur', top, side(headAt, 0, 0.02), [1.24 * HEAD, 1.2 * HEAD], lean, 9, { weight: 1.2 }), onHead('face', o.skin, [[0, 0.24], [0.2, 0.32], [0.36, 0.16], [0.34, -0.16], [0.2, -0.36], [0, -0.42], [-0.2, -0.36], [-0.34, -0.16], [-0.36, 0.16], [-0.2, 0.32]], { weight: 1.2 }));
    for (const s of [1, -1]) pieces.push(dot('eye white', 'white', [s * 0.15, 0.06], [0.16, 0.19], { weight: 1.3 }), dot('eye', 'black', [s * 0.14, 0.05], [0.07, 0.1], { weight: 1.3 }));
    pieces.push(onHead('mouth', 'crimson', [[-0.22, -0.14], [0, -0.17], [0.22, -0.14], [0.15, -0.3], [0, -0.33], [-0.15, -0.3]], { weight: 1.4 }), panel('teeth', 'white', ([[-0.15, -0.15], [-0.1, -0.24], [-0.05, -0.16], [0.05, -0.16], [0.1, -0.24], [0.15, -0.15]] as Spot[]).map(([x, y]) => side(headAt, x * HEAD, y * HEAD)), { weight: 1.7 }));
    return done();
  }
  const skin = iron ? 'silver' : o.look === 'zombie' ? 'lime' : skull || o.look === 'clown' || o.look === 'ghost' ? 'white' : o.skin;
  if (space) {
    pieces.push(dot('helmet', o.color, [0, 0.02], [1.16, 1.1], { weight: 1.2 }), dot('visor', o.accent === 'white' ? 'gold' : o.accent, [0.02, 0], [0.8, 0.64], { weight: 1.2 }), line('shine', 'white', [[-0.2, 0.16], [-0.06, 0.22]], 0.06));
    return done();
  }
  if (!skull && !wrapped && !iron) for (const s of [1, -1]) pieces.push(dot('ear', shade(skin, 0.85), [s * 0.43, -0.03], [0.18, 0.24]));
  if (skull) pieces.push(onHead('head', 'white', [[0, 0.46], [0.3, 0.38], [0.44, 0.1], [0.38, -0.16], [0.24, -0.24], [0.23, -0.46], [0, -0.5], [-0.23, -0.46], [-0.24, -0.24], [-0.38, -0.16], [-0.44, 0.1], [-0.3, 0.38]], { weight: 1.3 }));
  else pieces.push(onHead('head', skin, [[0, 0.46], [0.27, 0.39], [0.42, 0.14], [0.41, -0.12], [0.27, -0.36], [0, -0.46], [-0.27, -0.36], [-0.41, -0.12], [-0.42, 0.14], [-0.27, 0.39]], { weight: 1.25 }));
  const cap = !skull && !wrapped && !iron && !wrap && o.haircut !== 'snakes' && o.haircut !== 'bald' && o.look !== 'ghost' && o.look !== 'clown';
  if (cap) pieces.push(onHead('hair', o.hair, ['long', 'bun', 'ponytail'].includes(o.haircut)
    ? [[-0.44, -0.04], [-0.46, 0.24], [-0.28, 0.5], [0, 0.57], [0.28, 0.5], [0.46, 0.24], [0.44, -0.04], [0.36, 0.12], [0.2, 0.26], [0.02, 0.32], [-0.18, 0.24], [-0.34, 0.1]]
    : [[-0.44, 0.02], [-0.48, 0.28], [-0.3, 0.52], [0, 0.58], [0.3, 0.53], [0.48, 0.28], [0.44, 0.02], [0.36, 0.18], [0.16, 0.24], [-0.04, 0.2], [-0.22, 0.26], [-0.36, 0.16]], { weight: 1.2 }));
  if (o.haircut === 'beard') pieces.push(onHead('beard', o.hair, [[-0.42, 0.0], [-0.3, -0.12], [-0.12, -0.1], [0, -0.13], [0.12, -0.1], [0.3, -0.12], [0.42, 0.0], [0.38, -0.34], [0.16, -0.58], [0, -0.62], [-0.16, -0.58], [-0.38, -0.34]], { weight: 1.2 }));
  if (o.haircut === 'bigbeard') pieces.push(onHead('beard', o.hair, [[-0.43, 0.02], [-0.3, -0.1], [-0.12, -0.08], [0, -0.12], [0.12, -0.08], [0.3, -0.1], [0.43, 0.02], [0.46, -0.4], [0.3, -0.8], [0, -1.04], [-0.3, -0.8], [-0.46, -0.4]], { weight: 1.2 }));
  if (o.look === 'visor') {
    if (iron) pieces.push(line('visor', 'black', [[-0.3, 0.06], [-0.05, 0.03]], 0.07), line('visor', 'black', [[0.05, 0.03], [0.3, 0.06]], 0.07), line('nose guard', 'white', [[0, 0.3], [0, -0.16]], 0.06), ...[-0.18, 0, 0.18].map((x) => line('hole', 'black', [[x, -0.24], [x, -0.32]], 0.05)));
    else pieces.push(onHead('goggles', o.accent === 'white' ? 'cyan' : o.accent, [[-0.4, 0.14], [0, 0.17], [0.4, 0.14], [0.36, -0.12], [0.1, -0.12], [0, -0.05], [-0.1, -0.12], [-0.36, -0.12]], { weight: 1.3 }), line('shine', 'white', [[-0.22, 0.05], [-0.12, 0.08]]), line('mouth', 'red', [[-0.13, -0.27], [0, -0.31], [0.13, -0.27]]));
    return done();
  }
  if (o.look === 'mask') {
    if (wrapped) pieces.push(onHead('face', 'skin', [[-0.36, 0.1], [0, 0.13], [0.36, 0.1], [0.34, -0.12], [0, -0.09], [-0.34, -0.12]], { weight: 1.3 }), onHead('band', o.accent, [[-0.42, 0.17], [0, 0.21], [0.42, 0.17], [0.4, 0.32], [0, 0.36], [-0.4, 0.32]], { weight: 1.2 }), onHead('band', o.accent, [[0.4, 0.28], [0.7, 0.36], [0.92, 0.2], [0.66, 0.24], [0.42, 0.18]], { weight: 1.2 }));
    else pieces.push(onHead('mask', o.accent, [[-0.42, 0.12], [-0.2, 0.17], [0, 0.1], [0.2, 0.17], [0.42, 0.12], [0.36, -0.12], [0.16, -0.14], [0, -0.05], [-0.16, -0.14], [-0.36, -0.12]], { weight: 1.3 }));
  }
  if (o.look === 'cyclops') {
    pieces.push(dot('eye white', 'white', [0, 0.06], [0.42, 0.4], { weight: 1.3 }), dot('iris', o.accent === 'white' ? 'green' : o.accent, [0, 0.05], [0.24, 0.26], { weight: 1.3 }), dot('eye', 'black', [0, 0.05], [0.11, 0.14], { weight: 1.3 }), line('brow', 'black', [[-0.24, 0.3], [0, 0.35], [0.24, 0.3]], 0.07), line('mouth', 'red', [[-0.2, -0.26], [0, -0.3], [0.2, -0.26]], 0.07), panel('tooth', 'white', ([[0.05, -0.27], [0.1, -0.16], [0.15, -0.26]] as Spot[]).map(([x, y]) => side(headAt, x * HEAD, y * HEAD)), { weight: 2 }));
    return done();
  }
  if (wrap) {
    for (const [y, d, half] of [[0.35, -0.04, 0.26], [-0.2, 0.05, 0.36], [-0.38, -0.02, 0.2]] as const) pieces.push(strip('wrap', 'white', [side(headAt, -half * HEAD, (y - d) * HEAD), side(headAt, half * HEAD, (y + d) * HEAD)], [0.12, 0.12]));
    pieces.push(onHead('slit', 'black', [[-0.33, 0.12], [0.33, 0.14], [0.32, -0.06], [-0.32, -0.08]]), ...[1, -1].map((s) => dot('eye', o.accent === 'white' ? 'yellow' : o.accent, [s * 0.16, 0.03], [0.13, 0.13], { weight: 1.6 })), strip('loose end', o.color, [side(headAt, 0.4 * HEAD, 0.2 * HEAD), side(headAt, 0.72 * HEAD, 0.06 * HEAD), side(headAt, 0.8 * HEAD, -0.24 * HEAD)], [0.13, 0.12, 0.08]));
    return done();
  }
  const hollow = skull || o.look === 'ghost';
  for (const s of [-1, 1]) {
    const x = s * 0.17;
    if (hollow) pieces.push(dot('eye', 'black', [x * 1.06, 0.06], [0.2, 0.22]));
    else if (o.look === 'asleep' || o.look === 'tired' || o.look === 'laugh') pieces.push(line('eye', 'black', [[x - 0.09, 0], [x, o.look === 'laugh' ? 0.08 : -0.06], [x + 0.09, 0]]));
    else if (o.look === 'love') pieces.push(onHead('heart eye', 'red', [[x, -0.12], [x - 0.13, 0.02], [x - 0.08, 0.1], [x, 0.06], [x + 0.08, 0.1], [x + 0.13, 0.02]], { weight: 1.5 }));
    else if (o.look === 'surprised' || o.look === 'zombie' || (o.look === 'mask' && !wrapped)) pieces.push(dot('eye white', o.look === 'zombie' && s > 0 ? 'yellow' : 'white', [x, 0.02], o.look === 'zombie' && s < 0 ? [0.17, 0.18] : [0.21, 0.24], { weight: 1.3 }), dot('eye', 'black', [x, 0.01], [0.06, 0.08], { weight: 1.3 }));
    else pieces.push(dot('eye white', 'white', [x, 0.01], [0.16, 0.19], { weight: 1.3 }), dot('eye', 'black', [x + 0.01, 0.0], [0.07, 0.1], { weight: 1.3 }));
    if (o.look === 'clown') pieces.push(line('eye paint', 'blue', [[x, 0.14], [x, 0.26]], 0.07));
    if (o.look === 'angry' || o.look === 'sad' || o.look === 'cry') pieces.push(line('brow', 'black', [[s * 0.07, o.look === 'angry' ? 0.12 : 0.21], [s * 0.28, o.look === 'angry' ? 0.22 : 0.13]], 0.06));
    if (o.look === 'cry') pieces.push(onHead('tears', 'cyan', [[x + s * 0.04, -0.1], [x + s * 0.12, -0.3], [x + s * 0.04, -0.38], [x - s * 0.04, -0.3]], { weight: 1.5 }));
  }
  if (skull) pieces.push(onHead('nose', 'black', [[0, -0.06], [0.06, -0.17], [-0.06, -0.17]]), ...[-0.12, 0, 0.12].map((x) => line('tooth', 'black', [[x, -0.29], [x, -0.42]], 0.04)));
  else if (o.look === 'clown') pieces.push(dot('nose', 'red', [0, -0.08], [0.2, 0.2], { weight: 1.5 }));
  const lips = (...spots: Spot[]) => pieces.push(line('mouth', o.skin === 'silver' ? 'black' : 'red', spots, 0.06)); // a statue has no red lips
  if (wrapped || skull) return done();
  switch (o.look) {
    case 'sad': case 'cry': case 'angry': lips([-0.15, -0.31], [0, -0.23], [0.15, -0.31]); break;
    case 'surprised': case 'tired': pieces.push(dot('mouth', 'red', [0, -0.27], [0.15, 0.19])); break; // a yawn
    case 'ghost': pieces.push(dot('mouth', 'black', [0, -0.24], [0.17, 0.2])); break;
    case 'zombie': pieces.push(onHead('mouth', 'black', [[-0.19, -0.2], [0.19, -0.23], [0.16, -0.33], [-0.16, -0.31]])); break;
    case 'laugh': pieces.push(onHead('mouth', 'red', [[-0.2, -0.17], [0, -0.19], [0.2, -0.17], [0.13, -0.31], [0, -0.35], [-0.13, -0.31]], { weight: 1.4 })); break;
    case 'fangs': lips([-0.17, -0.2], [-0.08, -0.26], [0, -0.27], [0.08, -0.26], [0.17, -0.2]); for (const s of [1, -1]) pieces.push(panel('fang', 'white', ([[0.06, -0.26], [0.09, -0.4], [0.13, -0.24]] as Spot[]).map(([x, y]) => side(headAt, s * x * HEAD, y * HEAD)), { weight: 2 })); break;
    case 'smile': case 'clown': case 'love': case 'asleep': lips([-0.17, -0.2], [-0.08, -0.27], [0, -0.29], [0.08, -0.27], [0.17, -0.2]); break;
    default: lips([-0.11, -0.25], [0, -0.27], [0.11, -0.25]);
  }
  return done();

  function done(): Model {
    const lows: Record<string, number> = { sit: 0.75 * tall, ride: 0.9 * tall, yoga: 0.3, kneel: 0.86 * tall, lie: 0.34, fly: 0.4 };
    return { pieces, head: { at: side(headAt, 0, 0.02), size: space ? 1.4 : 0.88 * HEAD }, back: [0, lift, 0], hand: arm[1]!, ground: lift - (o.outfit === 'smoke' ? 2.14 : lows[o.pose] ?? 1.52 * tall) };
  }
}
const line2 = (name: string, a: Point, b: Point, color: string): Piece => tube(name, color, [a, b], 0.03, 0.03, { weight: 1.4 });
