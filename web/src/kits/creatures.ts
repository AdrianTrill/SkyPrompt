// Fish and whales, bugs seen from above, animals with tentacles, and animals that run on two legs.
import type { Vec3 } from '../shape.ts';
import { ball, cone, panel, ring, shade, swing, toward, tube, type Model, type Piece, type Point } from './pen.ts';

export const fishDefaults = {
  body: [2.8, 1.1], // length and height
  tail: 'fork', // fan, whale, round
  fin: 'small', // shark, long, spiky, none
  nose: 'none', // sword, bottle, horn, hammer
  coat: 'plain', // stripes, spots, belly
  pose: 'swim', // jump
  extra: 'none', // spout, water, bubbles, lantern
  color: 'orange',
  second: '', // fins and markings
  accent: 'white', // belly, eye
};
export type Fish = typeof fishDefaults;

type Outline = readonly (readonly [number, number])[];
// Compared with the length and the height of the body.
const TAILS: Record<string, Outline> = {
  fork: [[-0.46, 0.08], [-0.72, 0.56], [-0.66, 0.02], [-0.72, -0.52], [-0.46, -0.08]],
  fan: [[-0.45, 0.1], [-0.68, 0.62], [-0.9, 0.52], [-0.78, 0.02], [-0.9, -0.5], [-0.68, -0.6], [-0.45, -0.1]],
  round: [[-0.45, 0.12], [-0.66, 0.36], [-0.78, 0], [-0.66, -0.36], [-0.45, -0.12]],
  whale: [[-0.44, 0.05], [-0.6, 0.3], [-0.76, 0.72], [-0.7, 0.24], [-0.86, -0.06], [-0.62, 0.04], [-0.46, -0.08]],
};
const BACK_FINS: Record<string, Outline> = {
  small: [[0.06, 0.44], [-0.06, 0.78], [-0.2, 0.66], [-0.2, 0.36]],
  shark: [[0.12, 0.42], [0, 0.78], [-0.12, 1.04], [-0.1, 0.7], [-0.13, 0.4]],
  long: [[0.24, 0.36], [0.1, 0.72], [-0.2, 0.72], [-0.36, 0.42], [-0.34, 0.2]],
  spiky: [[0.24, 0.36], [0.18, 0.7], [0.08, 0.52], [0, 0.78], [-0.1, 0.54], [-0.2, 0.68], [-0.26, 0.3]],
};

export function fish(o: Fish): Model {
  const [w, h] = o.body as [number, number];
  const fins = o.second || shade(o.color, 0.8);
  const curve = o.pose === 'jump' ? 1.35 / w : 0; // how much the body bends
  const at = (x: number, y: number, z = 0): Vec3 => {
    if (!curve) return [x, y, z];
    const r = 1 / curve;
    const a = (x + 0.15 * w) * curve;
    return toward([0, 0], 14 + (Math.atan2((r + y) * Math.cos(a) - r, (r + y) * Math.sin(a) - 0.15 * w) * 180) / Math.PI, Math.hypot((r + y) * Math.sin(a) - 0.15 * w, (r + y) * Math.cos(a) - r), z);
  };
  const bend = (points: readonly (readonly [number, number])[], z = 0) => points.map(([x, y]) => at(x * w, y * h, z));
  const pieces: Piece[] = [];
  const wag = { move: swing(at(-0.46 * w, 0), 8) };
  const tail = TAILS[o.tail] ?? TAILS.fork!;
  pieces.push(panel('tail', o.tail === 'whale' ? o.color : fins, bend(tail), { ...wag, smooth: o.tail !== 'fork', weight: 1.1 }));
  const top = BACK_FINS[o.fin];
  if (top) pieces.push(panel('back fin', fins, bend(top, -0.04), { weight: 1.1 }));
  if (o.fin !== 'none' && o.fin !== 'shark') pieces.push(panel('lower fin', fins, bend([[-0.04, -0.42], [-0.16, -0.74], [-0.28, -0.6], [-0.24, -0.32]], -0.04)));
  if (o.nose === 'sword') pieces.push(cone('sword', fins, at(0.46 * w, 0), at(0.88 * w, 0.06 * h), 0.09 * h, { weight: 2 }));
  if (o.nose === 'horn') pieces.push(cone('horn', 'gold', at(0.42 * w, 0.12 * h), at(0.95 * w, 0.42 * h), 0.09 * h, { weight: 2 }));
  if (o.nose === 'bottle') pieces.push(tube('beak', o.color, [at(0.4 * w, -0.06 * h), at(0.63 * w, -0.14 * h)], 0.14 * h, 0.08 * h, { weight: 1.5 }));
  if (o.nose === 'hammer') pieces.push(ball('hammer', o.color, at(0.5 * w, 0), [0.24, h * 0.95, h * 0.5], 0, { weight: 1.4 }));
  const outline = [[0.5, -0.04], [0.42, 0.22], [0.24, 0.42], [0, 0.5], [-0.24, 0.34], [-0.48, 0.1], [-0.48, -0.1], [-0.24, -0.32], [0, -0.48], [0.26, -0.42], [0.44, -0.22]] as const;
  pieces.push(panel('body', o.color, bend(outline), { smooth: true, weight: 1.2 }));
  if (o.coat === 'belly') pieces.push(panel('belly', o.accent, bend([[0.44, -0.16], [0.2, -0.16], [-0.1, -0.2], [-0.4, -0.1], [-0.22, -0.31], [0, -0.45], [0.26, -0.39]], 0.06), { smooth: true, weight: 1.2 }));
  if (o.coat === 'stripes') for (const x of [0.2, -0.05, -0.3]) pieces.push(panel('stripe', o.accent, bend([[x + 0.04, 0.42 - Math.abs(x) * 0.6], [x - 0.04, 0.42 - Math.abs(x) * 0.6], [x - 0.07, -0.02], [x - 0.04, -0.42 + Math.abs(x) * 0.6], [x + 0.04, -0.42 + Math.abs(x) * 0.6], [x + 0.03, 0]], 0.06), { smooth: true, weight: 1.4 }));
  if (o.coat === 'spots') for (const [x, y, r] of [[0.1, 0.24, 1], [-0.12, 0.12, 1.2], [0.04, -0.12, 1], [-0.28, -0.04, 0.9], [-0.1, -0.3, 0.8]] as const) pieces.push(ball('spot', fins, at(x * w, y * h, 0.06), [h * 0.17 * r, h * 0.16 * r, 0.05], 0, { weight: 1.6 }));
  pieces.push(panel('side fin', fins, bend([[0.16, -0.12], [0.0, -0.08], [-0.14, -0.36], [0.02, -0.3]], 0.14), { smooth: true, weight: 1.4, move: swing(at(0.1 * w, -0.1 * h, 0.14), 10) }));
  pieces.push(ball('eye', o.color === 'white' ? 'black' : 'white', at(0.33 * w, 0.12 * h, 0.1), [0.19 * h, 0.19 * h, 0.07], 0, { weight: 3 }), ball('pupil', 'blue', at(0.345 * w, 0.12 * h, 0.16), [0.09 * h, 0.09 * h, 0.05], 0, { weight: 3 }));
  if (o.extra === 'spout') for (const a of [60, 78, 102, 120]) pieces.push(tube('spout', 'cyan', [at(0.2 * w, 0.52 * h), toward(at(0.2 * w, 0.52 * h), a, 0.5), toward(at(0.2 * w, 0.66 * h), a < 90 ? a - 26 : a + 26, 0.72)], 0, 0, { weight: 1.8 }));
  if (o.extra === 'bubbles') for (const [x, y, r] of [[0.64, 0.3, 0.1], [0.72, 0.62, 0.14], [0.62, 0.95, 0.18]] as const) pieces.push(ring('bubble', 'cyan', [x * w, y * h], r * h, 0, { weight: 1.6, move: { type: 'slide', axis: [0, 1, 0], distance: 0.08 } }));
  if (o.extra === 'lantern') pieces.push(tube('rod', o.color, [at(0.24 * w, 0.42 * h), at(0.38 * w, 0.84 * h), at(0.62 * w, 0.66 * h)], 0, 0, { weight: 1.6 }), ball('light', 'yellow', at(0.64 * w, 0.58 * h), [0.2, 0.2, 0.14], 0, { weight: 2.4 }));
  if (o.extra === 'water' || o.pose === 'jump') {
    const low = Math.min(-0.62 * h, at(-0.72 * w, 0)[1] - 0.1);
    pieces.push(...[0, 1].map((k) => tube('water', k ? 'blue' : 'cyan', [-0.95, -0.6, -0.25, 0.1, 0.45, 0.8].map((x, i): Point => [(x + k * 0.1) * w * 0.8, low - k * 0.2 + (i % 2 ? 0.07 : -0.07)]), 0, 0, { weight: 1.5, move: { type: 'slide', axis: [1, 0, 0], distance: 0.12 } })));
  }
  return { pieces, head: { at: at(0.3 * w, 0.24 * h), size: h * 0.6 }, back: at(-0.02 * w, 0.46 * h), hand: at(0.5 * w, 0), ground: -h * 0.52 };
}

export const bugDefaults = {
  body: [0.7, 0.6, 0.6, 0.5, 1.0, 1.2], // width and height of every segment, from the head to the tail
  legs: [3, 1.1], // on each side, and their length
  claws: 'none', // crab, small
  feelers: 0.6,
  tail: 'none', // sting, fan
  coat: 'plain', // spots, stripes, split
  color: 'red',
  second: '', // legs, head
  accent: 'black', // markings
};
export type Bug = typeof bugDefaults;

export function bug(o: Bug): Model {
  const limbs = o.second || shade(o.color, 0.8);
  const pieces: Piece[] = [];
  const segments: { y: number; w: number; h: number }[] = [];
  let y = 0;
  for (let i = 0; i + 1 < o.body.length; i += 2) {
    const [w, h] = [o.body[i]!, o.body[i + 1]!];
    if (w <= 0 || h <= 0) break;
    y -= h * 0.44;
    segments.push({ y, w, h });
    y -= h * 0.44;
  }
  const last = segments.at(-1)!;
  const chest = segments.length > 2 ? segments[1]! : last;
  const [count, long] = o.legs as [number, number];
  for (let k = 0; k < Math.min(count, 6); k++) {
    const t = count > 1 ? k / (count - 1) : 0.5;
    const from: Point = [chest.w * 0.34, chest.y + chest.h * (0.36 - 0.72 * t), -0.06];
    const angle = 48 - 96 * t;
    const knee = toward(from, angle, long * 0.52);
    pieces.push(tube('legs', limbs, [from, [knee[0], knee[1] + 0.12, 0.02], toward(knee, angle - 34 + 12 * t, long * 0.62, -0.06)], 0.06, 0.04, { mirror: 'x', weight: 1.4, move: swing(from, 5, (k % 2) / 2) }));
  }
  const head = segments[0]!;
  if (o.claws !== 'none') {
    const big = o.claws === 'crab' ? 1 : 0.6;
    const elbow = toward([chest.w * 0.4, chest.y + chest.h * 0.36], 34, 0.62 * big);
    pieces.push(tube('arms', limbs, [[chest.w * 0.36, chest.y + chest.h * 0.3], elbow, toward(elbow, 84, 0.42 * big)], 0.09 * big, 0.09 * big, { mirror: 'x', weight: 1.3 }));
    const c = toward(elbow, 84, 0.72 * big);
    pieces.push(ball('claws', o.color, c, [0.62 * big, 0.66 * big, 0.3], -14, { mirror: 'x', weight: 1.3 }), panel('pincers', o.color, [toward(c, 118, 0.2 * big), toward(c, 108, 0.76 * big), toward(c, 86, 0.42 * big), toward(c, 58, 0.78 * big), toward(c, 38, 0.2 * big)], { mirror: 'x', weight: 1.4 }));
  }
  if (o.feelers > 0) pieces.push(tube('feelers', limbs, [[head.w * 0.2, head.y + head.h * 0.42], [head.w * 0.42, head.y + head.h * 0.5 + o.feelers * 0.5], [head.w * 0.9, head.y + head.h * 0.5 + o.feelers]], 0, 0, { mirror: 'x', weight: 1.8 }));
  if (o.tail === 'sting') {
    const root: Point = [0, last.y - last.h * 0.42];
    pieces.push(tube('tail', o.color, [root, [0.5, root[1] - 0.5], [1.15, root[1] - 0.3], [1.35, root[1] + 0.55], [1.0, root[1] + 1.05]], 0.2, 0.13, { weight: 1.3 }), cone('sting', o.accent, [1.0, root[1] + 1.02], [0.58, root[1] + 1.02], 0.14, { weight: 2 }));
  }
  if (o.tail === 'fan') pieces.push(...[-34, 0, 34].map((a) => ball('tail fan', o.color, toward([0, last.y - last.h * 0.5], a - 90, 0.32), [0.62, 0.32, 0.12], a - 90, { weight: 1.3 })));
  segments.forEach((s, i) => pieces.push(ball(i === 0 ? 'head' : 'body', i === 0 && segments.length > 1 ? limbs : o.color, [0, s.y], [s.w, s.h, Math.min(s.w, s.h) * 0.6], 0, { weight: 1.15 })));
  if (o.coat === 'spots') for (const [x, dy, r] of [[-0.24, 0.2, 1], [0.24, 0.2, 1], [-0.28, -0.12, 1], [0.28, -0.12, 1], [-0.13, -0.33, 0.8], [0.13, -0.33, 0.8]] as const) pieces.push(ball('spot', o.accent, [x * last.w, last.y + dy * last.h, last.w * 0.27], [last.w * 0.19 * r, last.w * 0.19 * r, 0.06], 0, { weight: 1.7 }));
  if (o.coat === 'spots' || o.coat === 'split') pieces.push(tube('wing line', o.accent, [[0, last.y + last.h * 0.46, last.w * 0.29], [0, last.y - last.h * 0.46, last.w * 0.29]], 0, 0, { weight: 2 }));
  if (o.coat === 'stripes') for (const k of [0.26, 0, -0.26]) pieces.push(ball('stripe', o.accent, [0, last.y + k * last.h, 0.06], [last.w * 1.02 * Math.sqrt(1 - (k * 1.8) ** 2), last.h * 0.12, last.w * 0.64], 0, { weight: 1.4 }));
  pieces.push(ball('eyes', 'white', [head.w * 0.26, head.y + head.h * 0.26, 0.2], [head.w * 0.24, head.w * 0.24, 0.1], 0, { mirror: 'x', weight: 2.4 }));
  return { pieces, head: { at: [0, head.y, 0], size: head.w }, back: [0, last.y, 0.4], hand: [0, head.y + head.h, 0], ground: y };
}

export const octopusDefaults = {
  head: [1.5, 1.7], // width and height
  arms: [8, 1.5, 0.15], // number, length, radius
  spread: 1.2, // how far the arms reach to the sides, compared with the head
  curl: 0.35, // how much their tips curl, 0 for straight ones
  form: 'round', // bell, arrow
  eyes: 'big', // small, none
  color: 'purple',
  second: '', // arms
  accent: 'white',
};
export type Octopus = typeof octopusDefaults;

export function octopus(o: Octopus): Model {
  const [w, h] = o.head as [number, number];
  const [count, long, thick] = o.arms as [number, number, number];
  const arms = o.second || o.color;
  const pieces: Piece[] = [];
  const base = -h * 0.36;
  for (let k = 0; k < Math.min(count, 12); k++) {
    const t = count > 1 ? (2 * k) / (count - 1) - 1 : 0;
    const x = t * w * 0.38;
    const tip = t * w * 0.5 * o.spread * 1.5;
    const side = Math.sign(t) || 1;
    const line: Point[] = [[x, base + 0.1], [x + (tip - x) * 0.55, base - long * 0.42], [tip, base - long * 0.85]];
    if (o.curl > 0) line.push([tip + side * o.curl, base - long * 0.92], [tip + side * o.curl * 1.1, base - long * 0.92 + o.curl * 0.9]);
    else line.push([tip + (k % 2 ? 0.1 : -0.1), base - long * 1.15]);
    pieces.push(tube('arm', k % 2 ? shade(arms, 0.82) : arms, line.map(([a, b]) => [a, b, k % 2 ? -0.22 : 0.12]), thick, thick * 0.5, { weight: 1.15, move: swing([x, base, 0], 5, (k % 4) / 4) }));
  }
  if (o.form === 'bell') pieces.push(panel('bell', o.color, [[-w * 0.5, base + h * 0.12], [-w * 0.46, h * 0.1], [-w * 0.26, h * 0.42], [0, h * 0.5], [w * 0.26, h * 0.42], [w * 0.46, h * 0.1], [w * 0.5, base + h * 0.12], [w * 0.25, base + h * 0.02], [0, base + h * 0.1], [-w * 0.25, base + h * 0.02]], { smooth: true }), tube('rim', o.accent, [[-w * 0.48, base + h * 0.16, 0.06], [-w * 0.22, base + h * 0.08, 0.06], [0, base + h * 0.15, 0.06], [w * 0.22, base + h * 0.08, 0.06], [w * 0.48, base + h * 0.16, 0.06]], 0, 0, { weight: 2 }));
  else if (o.form === 'arrow') pieces.push(ball('head', o.color, [0, 0], [w * 0.72, h, w * 0.6]), panel('fins', shade(o.color, 0.85), [[0, h * 0.72], [-w * 0.62, h * 0.22], [-w * 0.24, h * 0.06], [w * 0.24, h * 0.06], [w * 0.62, h * 0.22]], { weight: 1.1 }));
  else pieces.push(ball('head', o.color, [0, h * 0.02], [w, h, w * 0.85]));
  if (o.eyes !== 'none') {
    const r = o.eyes === 'big' ? 0.24 : 0.15;
    pieces.push(ball('eyes', o.accent, [w * 0.21, base + h * 0.3, w * 0.4], [w * r, w * r, 0.1], 0, { mirror: 'x', weight: 2.2 }), ball('pupils', 'blue', [w * 0.21, base + h * 0.29, w * 0.46], [w * r * 0.5, w * r * 0.55, 0.08], 0, { mirror: 'x', weight: 2.4 }));
  }
  return { pieces, head: { at: [0, h * 0.18, 0], size: w * 0.95 }, back: [0, h * 0.5, 0], hand: [w * 0.8 * o.spread, base - long * 0.6, 0], ground: base - long };
}

export const bipedDefaults = {
  body: [1.9, 1.05, 24], // length, height, angle
  legs: [1.3, 0.24],
  arms: [0.5, 0.1],
  neck: [0.6, 52, 0.28],
  head: 0.72,
  snout: [0.72, 0.24, -4],
  mouth: 'open', // closed
  tail: [2.1, -6], // length and angle
  extra: 'none', // spikes, sail, pouch, crest, ears
  color: 'green',
  second: '', // belly, spikes
  accent: 'white', // teeth and eye
};
export type Biped = typeof bipedDefaults;

export function biped(o: Biped): Model {
  const [w, h, tilt] = o.body as [number, number, number];
  const [long, girth] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const [jaw, thick, droop] = o.snout as [number, number, number];
  const [tail, sink] = o.tail as [number, number];
  const belly = o.second || o.color;
  const pieces: Piece[] = [];
  const hip = toward([0, 0], 180 + tilt, w * 0.2);
  const ground = -h * 0.3 - long;
  const leg = (name: string, color: string, z: number, dx: number) => {
    const root: Point = [hip[0] + dx, hip[1] - h * 0.08, z];
    const knee: Point = [root[0] + long * 0.3, root[1] - long * 0.42, z];
    const heel: Point = [root[0] - long * 0.12, ground + long * 0.3, z];
    pieces.push(ball(`${name} thigh`, color, [root[0] + long * 0.1, root[1] - long * 0.14, z], [girth * 2.6, long * 0.78, girth * 1.8], 26), tube(name, color, [knee, heel, [root[0] + long * 0.04, ground + 0.06, z]], girth * 0.72, girth * 0.5), tube(`${name} foot`, color, [[root[0], ground + 0.05, z], [root[0] + long * 0.34, ground + 0.04, z]], girth * 0.42, girth * 0.3));
  };
  leg('far leg', shade(o.color), -h * 0.34, 0.26);
  const end = toward(hip, 180 + sink, tail);
  pieces.push(tube('tail', o.color, [toward([0, 0], 180 + tilt, w * 0.22), toward(hip, 180 + sink * 0.6, tail * 0.52), end], h * 0.36, 0.05, { move: swing([hip[0], hip[1], 0], 5) }));
  pieces.push(ball('body', o.color, [0, 0], [w, h, h * 0.8], tilt));
  if (o.second) pieces.push(ball('belly', belly, toward([0, 0], tilt - 90, h * 0.17, h * 0.14), [w * 0.72, h * 0.6, h * 0.62], tilt));
  const root = toward([0, 0], tilt + 16, w * 0.36);
  const nape = toward(root, lift, reach);
  const head = toward(nape, lift * 0.3, o.head * 0.3);
  pieces.push(tube('neck', o.color, [toward(root, 180 + lift, 0.1), nape], Math.min(h * 0.42, slim * 1.5), slim, { weight: 1.1 }));
  if (o.extra === 'spikes' || o.extra === 'sail') {
    const spine: Vec3[] = [toward(nape, 120, slim * 0.9), toward(root, 112, h * 0.34), toward([0, 0], tilt + 90, h * 0.48), toward(hip, 100, h * 0.4), toward(hip, 172, tail * 0.36)];
    if (o.extra === 'sail') pieces.push(panel('sail', belly, [spine[1]!, toward(spine[1]!, 108, 0.7), toward(spine[2]!, 104, 1.15), toward(spine[3]!, 110, 0.8), spine[3]!], { smooth: true, weight: 1.2 }));
    else spine.forEach((p, i) => pieces.push(cone('spike', belly, p, toward(p, 100 + i * 12, 0.34), 0.12, { weight: 1.5 })));
  }
  const at = (ahead: number, up: number, z = 0) => toward(toward(head, droop, ahead), droop + 90, up, z);
  pieces.push(ball('head', o.color, head, [o.head * 1.1, o.head * 0.96, o.head * 0.8], droop, { weight: 1.4 }));
  const open = o.mouth === 'open' ? 15 : 3;
  pieces.push(tube('upper jaw', o.color, [at(o.head * 0.16, o.head * 0.08), toward(at(o.head * 0.16, o.head * 0.08), droop + 3, o.head * 0.3 + jaw)], thick, thick * 0.74, { weight: 1.4 }));
  pieces.push(tube('lower jaw', o.color, [at(o.head * 0.1, -o.head * 0.26), toward(at(o.head * 0.1, -o.head * 0.26), droop - open, o.head * 0.26 + jaw * 0.86)], thick * 0.6, thick * 0.46, { weight: 1.4 }));
  if (o.mouth === 'open') for (let k = 0; k < 4; k++) pieces.push(cone('tooth', o.accent, at(o.head * 0.42 + k * jaw * 0.26, -thick * 0.62, thick * 0.5), at(o.head * 0.42 + k * jaw * 0.26, -thick * 0.62 - 0.15, thick * 0.5), 0.05, { weight: 2 }));
  pieces.push(ball('eye', 'yellow', at(o.head * 0.14, o.head * 0.24, o.head * 0.38), [o.head * 0.2, o.head * 0.2, 0.08], 0, { weight: 3 }));
  if (o.extra === 'crest') pieces.push(tube('crest', belly, [at(-0.05, o.head * 0.36), at(-o.head * 0.7, o.head * 0.8), at(-o.head * 1.35, o.head * 0.86)], 0.15, 0.1, { weight: 1.5 }));
  if (o.extra === 'ears' || o.extra === 'pouch') pieces.push(ball('ears', o.color, at(-o.head * 0.2, o.head * 0.76, 0.12), [o.head * 0.26, o.head * 0.8, 0.12], 12, { mirror: 'z', weight: 1.5 }));
  if (o.extra === 'pouch') pieces.push(ball('joey', shade(o.color, 0.85), toward([0, 0], tilt - 62, h * 0.36, h * 0.42), [0.4, 0.42, 0.3], 0, { weight: 1.6 }), ball('joey ears', shade(o.color, 0.85), toward([0, 0], tilt - 34, h * 0.56, h * 0.42), [0.12, 0.3, 0.1], 0, { weight: 1.8 }));
  leg('near leg', o.color, h * 0.34, 0);
  const [reachArm, armThick] = o.arms as [number, number];
  const shoulder = toward([0, 0], tilt - 8, w * 0.34, h * 0.36);
  if (reachArm > 0.05) pieces.push(tube('arm', o.color, [shoulder, toward(shoulder, -78, reachArm * 0.5), toward(toward(shoulder, -78, reachArm * 0.5), 4, reachArm * 0.55)], armThick * 1.3, armThick, { weight: 1.5 }));
  return { pieces, head: { at: toward(head, 90, o.head * 0.1), size: o.head }, back: toward([0, 0], 96, h * 0.46), hand: at(o.head * 0.3 + jaw, 0), ground };
}

export const cubDefaults = {
  ears: 'round', // pointed, long, big, floppy, small, side, none
  coat: 'belly', // plain, patches, stripes
  nose: 'muzzle', // dot, pig, big, beak, none
  tail: 'none', // thin, bushy, curl
  pose: 'sit', // wave, hug, stand, cheer
  mood: 'happy', // sad, angry, sleepy, surprised
  head: [1.9, 1.7], // width and height
  color: 'brown',
  second: 'tan', // belly, muzzle, inner ears. With patches also ears, arms and legs
  accent: 'black', // eyes, nose
};
export type Cub = typeof cubDefaults;

/** An animal that sits or stands and looks at the audience, like a teddy bear or a panda. */
export function cub(o: Cub): Model {
  const [w, h] = o.head as [number, number];
  const limbs = o.coat === 'patches' ? o.second : o.color;
  const light = o.coat === 'patches' ? o.color : o.second;
  const pieces: Piece[] = [];
  const both = { mirror: 'x' as const };
  const y = 0.62 + h / 2; // the middle of the head
  if (o.tail === 'bushy') pieces.push(tube('tail', o.color, [[0.7, -1.3, -0.3], [1.6, -1.1, -0.3], [1.75, -0.2, -0.3], [1.4, 0.5, -0.3]], 0.2, 0.34, { move: swing([0.7, -1.3], 6) }), ball('tail tip', o.second, [1.32, 0.72, -0.3], [0.62, 0.6], 0, { move: swing([0.7, -1.3], 6) }));
  if (o.tail === 'thin' || o.tail === 'curl') pieces.push(tube('tail', o.color, [[0.6, -1.35, -0.3], [1.5, -1.3, -0.3], [1.72, -0.5, -0.3], [1.5, 0.1, -0.3], ...(o.tail === 'curl' ? [[1.75, 0.45, -0.3], [2.05, 0.2, -0.3]] as Point[] : [])], 0.11, 0.1, { move: swing([0.6, -1.35], 6) }));
  const inner = (at: Point, size: Point, turn = 0) => ball('inner ears', light === o.color ? shade(o.color, 0.8) : light, [at[0], at[1], 0.3], size, turn, { ...both, weight: 1.6 });
  switch (o.ears) {
    case 'round': pieces.push(ball('ears', limbs, [w * 0.37, y + h * 0.42], [w * 0.36, w * 0.36, 0.4], 0, { ...both, weight: 1.2 }), ...(o.coat === 'patches' ? [] : [inner([w * 0.37, y + h * 0.42], [w * 0.2, w * 0.2, 0.2])])); break;
    case 'small': pieces.push(ball('ears', limbs, [w * 0.36, y + h * 0.42], [w * 0.22, w * 0.24, 0.3], -20, { ...both, weight: 1.3 })); break;
    case 'side': pieces.push(ball('ears', o.color, [w * 0.52, y], [w * 0.3, w * 0.34, 0.3], 0, { ...both, weight: 1.2 }), inner([w * 0.52, y], [w * 0.17, w * 0.2, 0.2])); break;
    case 'big': pieces.push(ball('ears', o.color, [w * 0.56, y + h * 0.28], [w * 0.52, w * 0.52, 0.36], 0, { ...both, weight: 1.1 }), inner([w * 0.56, y + h * 0.26], [w * 0.32, w * 0.32, 0.2])); break;
    case 'pointed': pieces.push(panel('ears', o.color, [[w * 0.1, y + h * 0.42], [w * 0.4, y + h * 0.98], [w * 0.48, y + h * 0.18]], { ...both, weight: 1.3 }), panel('inner ears', light, [[w * 0.21, y + h * 0.48, 0.12], [w * 0.37, y + h * 0.8, 0.12], [w * 0.41, y + h * 0.34, 0.12]], { ...both, weight: 1.6 })); break;
    case 'long': pieces.push(ball('ears', o.color, [w * 0.24, y + h * 0.98], [w * 0.24, h * 1.1, 0.24], -8, { ...both, weight: 1.2 }), inner([w * 0.24, y + h * 0.98], [w * 0.12, h * 0.8, 0.14], -8)); break;
    case 'floppy': pieces.push(ball('ears', shade(o.second, 0.9), [w * 0.52, y - h * 0.02, 0.1], [w * 0.28, h * 0.78, 0.3], 14, { ...both, weight: 1.3 })); break;
  }
  const stands = o.pose === 'stand' || o.pose === 'hug';
  if (stands) pieces.push(tube('legs', limbs, [[0.46, -1.0], [0.52, -1.9]], 0.34, 0.32, both), ball('feet', limbs, [0.58, -2.0, 0.2], [0.74, 0.42, 0.7], 0, { ...both, weight: 1.2 }));
  pieces.push(ball('body', o.color, [0, -0.5], [2, 2.1, 1.3]));
  if (o.coat === 'belly') pieces.push(ball('belly', o.second, [0, -0.6, 0.46], [1.3, 1.45, 0.5], 0, { weight: 1.2 }));
  if (o.coat === 'stripes') for (const k of [0.25, -0.2, -0.65, -1.1]) pieces.push(tube('stripe', o.second, [[-0.8, k, 0.42], [0, k - 0.1, 0.72], [0.8, k, 0.42]], 0.06, 0.06, { weight: 1.6 }));
  if (!stands) pieces.push(tube('legs', limbs, [[0.62, -1.25, 0.1], [1.0, -1.42, 0.55]], 0.4, 0.4, both), ball('paws', limbs, [1.08, -1.44, 0.62], [0.88, 0.88, 0.3], 0, { ...both, weight: 1.2 }), ball('pads', o.coat === 'patches' ? shade(o.second, 0.75) : light, [1.1, -1.44, 0.8], [0.44, 0.44, 0.1], 0, { ...both, weight: 1.6 }));
  // The arms: hanging, waving, or stretched out for a hug.
  const left: Point[] = o.pose === 'hug' ? [[0.86, 0.1, 0.1], [1.4, 0.16, 0.2], [1.9, 0.5, 0.3]] : [[0.84, 0.1, 0.2], [1.24, -0.3, 0.42], [1.1, -0.72, 0.62]];
  const up: Point[] = [[0.86, 0.12, 0.2], [1.5, 0.3, 0.3], [1.78, 1.0, 0.4]];
  const right: Point[] = o.pose === 'wave' || o.pose === 'cheer' ? up : left;
  if (o.pose === 'cheer') pieces.push(tube('arms', limbs, up, 0.29, 0.25, { ...both, weight: 1.15, move: swing([0.86, 0.12, 0.2], 8) }));
  else if (right === left) pieces.push(tube('arms', limbs, left, 0.29, 0.25, { ...both, weight: 1.15 }));
  else pieces.push(tube('arm', limbs, right, 0.29, 0.25, { weight: 1.15, move: swing([0.86, 0.12, 0.2], 10) }), tube('arm', limbs, left.map(([a, b, c = 0]): Point => [-a, b, c]), 0.29, 0.25, { weight: 1.15 }));
  pieces.push(ball('head', o.color, [0, y], [w, h, 1.3], 0, { weight: 1.15 }));
  // The face
  if (o.coat === 'patches') pieces.push(ball('eye patches', o.second, [w * 0.21, y + h * 0.06, 0.54], [w * 0.25, h * 0.34, 0.14], 28, { ...both, weight: 1.7 }));
  const eyes = o.coat === 'patches' ? 'white' : o.accent;
  if (o.mood === 'sleepy') pieces.push(tube('eyes', eyes, [[w * 0.13, y + h * 0.11, 0.68], [w * 0.2, y + h * 0.06, 0.7], [w * 0.27, y + h * 0.11, 0.68]], 0.045, 0.045, { ...both, weight: 2.4 }));
  else pieces.push(ball('eyes', eyes, [w * 0.2, y + h * 0.1, 0.68], o.mood === 'surprised' ? [w * 0.15, h * 0.21, 0.08] : [w * 0.11, h * 0.15, 0.08], 0, { ...both, weight: 2.4 }));
  if (o.mood === 'angry') pieces.push(tube('brows', eyes, [[w * 0.08, y + h * 0.17, 0.74], [w * 0.3, y + h * 0.29, 0.7]], 0.05, 0.05, { ...both, weight: 2.4 }));
  if (o.mood === 'sad') pieces.push(tube('brows', eyes, [[w * 0.09, y + h * 0.29, 0.74], [w * 0.29, y + h * 0.2, 0.7]], 0.045, 0.045, { ...both, weight: 2.4 }), ball('tear', 'cyan', [w * 0.24, y - h * 0.08, 0.74], [w * 0.08, h * 0.15, 0.06], 0, { weight: 2.4 }));
  const low = y - h * 0.18;
  const nosePieces = pieces.length;
  switch (o.nose) {
    case 'muzzle': pieces.push(ball('muzzle', light, [0, low, 0.6], [w * 0.42, h * 0.36, 0.26], 0, { weight: 1.5 }), ball('nose', o.accent, [0, low + h * 0.09, 0.78], [w * 0.16, h * 0.11, 0.1], 0, { weight: 2.2 }), tube('mouth', 'red', [[-w * 0.1, low - h * 0.05, 0.78], [0, low - h * 0.1, 0.78], [w * 0.1, low - h * 0.05, 0.78]], 0.035, 0.035, { weight: 2.2 })); break;
    case 'dot': pieces.push(ball('nose', o.accent, [0, low + h * 0.1, 0.72], [w * 0.13, h * 0.1, 0.1], 0, { weight: 2.2 }), tube('mouth', 'red', [[-w * 0.13, low - h * 0.03, 0.66], [0, low - h * 0.1, 0.68], [w * 0.13, low - h * 0.03, 0.66]], 0.035, 0.035, { weight: 2.2 })); break;
    case 'big': pieces.push(ball('nose', o.accent, [0, low + h * 0.06, 0.72], [w * 0.22, h * 0.36, 0.2], 0, { weight: 1.9 }), tube('mouth', 'red', [[-w * 0.12, low - h * 0.16, 0.62], [0, low - h * 0.21, 0.62], [w * 0.12, low - h * 0.16, 0.62]], 0.035, 0.035, { weight: 2.2 })); break;
    case 'pig': pieces.push(ball('snout', o.second, [0, low + h * 0.04, 0.66], [w * 0.36, h * 0.27, 0.24], 0, { weight: 1.6 }), ball('nostrils', o.accent, [w * 0.075, low + h * 0.04, 0.82], [w * 0.07, h * 0.1, 0.06], 0, { ...both, weight: 2.4 }), tube('mouth', 'red', [[-w * 0.14, low - h * 0.14, 0.64], [0, low - h * 0.2, 0.64], [w * 0.14, low - h * 0.14, 0.64]], 0.035, 0.035, { weight: 2.2 })); break;
    case 'beak': pieces.push(panel('beak', 'orange', [[-w * 0.15, low + h * 0.1, 0.72], [0, low + h * 0.17, 0.84], [w * 0.15, low + h * 0.1, 0.72], [0, low - h * 0.12, 0.84]], { weight: 2.2 })); break;
  }
  // The corners of the mouth hang down, or it is open.
  if (o.mood === 'sad' || o.mood === 'angry' || o.mood === 'surprised')
    for (let i = nosePieces; i < pieces.length; i++) {
      const piece = pieces[i]!;
      if (piece.name !== 'mouth' || piece.kind !== 'tube') continue;
      const [x0, middle, x1] = [piece.from, piece.via![0]!, piece.to];
      const k = middle[1] - x0[1];
      pieces[i] = o.mood === 'surprised' ? ball('mouth', 'red', [0, x0[1] + k * 0.8, middle[2] + 0.02], [w * 0.1, h * 0.13, 0.08], 0, { weight: 2.2 }) : { ...piece, from: [x0[0], x0[1] + k, x0[2]], via: [[middle[0], middle[1] - k, middle[2]]], to: [x1[0], x1[1] + k, x1[2]] };
    }
  const paw = right.at(-1)!;
  return { pieces, head: { at: [0, y + h * 0.5 - w * 0.36, 0], size: w * 0.8 }, back: [0, 0.4, 0], hand: [paw[0], paw[1], (paw[2] ?? 0) + 0.45] as Vec3, ground: stands ? -2.2 : -1.85 };
}
