// Birds that stand or swim, seen from the side, and everything that spreads its wings towards the audience.
import { blob, panel, place, shade, smooth, strip, swing, toward, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

export const birdDefaults = {
  body: [1.5, 1.0, 22], // length, height, angle
  neck: [0.3, 60, 0.2], // length, angle, radius. A long one bends like an S
  head: 0.56,
  beak: 'cone', // hook, long, flat, huge, pouch, down
  bill: 0.42, // length of the beak
  tail: 'short', // long, fan, rooster, fork, none
  legs: 0.6, // 0 for swimming
  crest: 'none', // comb, plume, tuft
  color: 'sky',
  second: '', // wing
  accent: 'orange', // beak and legs
  third: '', // belly, tail
};
export type Bird = typeof birdDefaults;

export function bird(o: Bird): Model {
  const [w, h, tilt] = o.body as [number, number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const wing = o.second || shade(o.color, 0.8);
  const rear = o.third || wing;
  const pieces: Piece[] = [];
  const ground = -h * 0.5 - o.legs;
  const tail = toward([0, 0], 180 + tilt, w * 0.44);
  // A point of the body, whose length and height are 1.
  const on = (x: number, y: number): Point => toward(toward([0, 0], tilt, x * w), tilt + 90, y * h);
  const wag: Extra = { move: swing(tail, 5) };
  const feathers = (name: string, colors: readonly string[], from: number, step: number, long: number, wide: number) =>
    colors.forEach((color, k) => pieces.push(strip(name, color, [toward(tail, tilt, 0.1), toward(tail, from + k * step, long * 0.55), toward(tail, from + k * step, long)], [wide * 0.6, wide, wide * 0.8], wag)));
  switch (o.tail) {
    case 'fan':
      for (let k = 0; k < 11; k++) {
        const a = 14 + k * 15.2;
        pieces.push(strip('tail feather', k % 2 ? rear : wing, [toward([-0.1, 0], a, h * 0.5), toward([-0.1, 0], a, h * 1.3), toward([-0.1, 0], a, h * 1.85)], [h * 0.12, h * 0.36, h * 0.42]), blob('eye spot', 'gold', toward([-0.1, 0], a, h * 1.72), [h * 0.22, h * 0.2], a, { weight: 1.3 }));
      }
      break;
    // Birds that swim have a short one that points up.
    case 'short': o.legs < 0.5 ? feathers('tail', [shade(rear, 0.8), rear], 178 + tilt, -16, w * 0.3, h * 0.26) : feathers('tail', [shade(rear, 0.8), rear, shade(rear, 0.8)], 188 + tilt, -9, w * 0.52, h * 0.24); break;
    case 'long': feathers('tail', [shade(rear, 0.8), rear], 193 + tilt * 0.8, -7, 1.55, 0.2); break;
    case 'fork': feathers('tail', [rear, rear], 199 + tilt, -26, 1.1, 0.2); break;
    case 'rooster':
      ['teal', 'green', rear, 'red'].forEach((color, k) => pieces.push(strip('tail feather', color, [tail, toward(tail, 112 + k * 13, 0.72 + k * 0.05), toward(tail, 146 + k * 12, 1.2), toward(tail, 178 + k * 10, 1.4 - k * 0.1)], [0.2, 0.26, 0.24, 0.12], wag)));
  }
  if (o.legs > 0.02)
    for (const near of [false, true]) {
      const x = near ? -0.02 : 0.2;
      const color = near ? o.accent : shade(o.accent);
      pieces.push(strip(near ? 'near leg' : 'far leg', color, [[x, -h * 0.34], [x - 0.02, (ground - h * 0.4) / 2], [x + 0.02, ground]], [0.13, 0.09, 0.08]), strip('foot', color, [[x - 0.12, ground], [x + 0.1, ground + 0.02], [x + 0.32, ground - 0.02]], [0.07, 0.09, 0.07]));
    }
  const root = toward([0, 0], tilt + 24, w * 0.34);
  const long = reach > 0.75;
  const nape = toward(root, lift, reach);
  const head = toward(nape, long ? 20 : lift, o.head * 0.3);
  if (long) pieces.push(strip('neck', o.color, [toward(root, 215, 0.1), toward(root, lift - 34, reach * 0.36), toward(root, lift + 14, reach * 0.66), nape, head], [slim * 3, slim * 2.3, slim * 1.9, slim * 1.9, slim * 1.7]));
  const away = (k: number, side: number): Point => toward(toward(root, lift, reach * k), lift + side, slim * (side > 0 ? 1.15 : 1.25));
  pieces.push(smooth('body', o.color, [
    on(-0.54, 0.0), on(-0.4, 0.28), on(-0.1, 0.47), on(0.2, 0.46),
    ...(long || reach < 0.05 ? [on(0.42, 0.3), on(0.51, 0.04)] : [away(0.6, 90), away(1.1, 90), away(1.1, -90), away(0.4, -90), on(0.5, -0.02)]),
    on(0.42, -0.3), on(0.12, -0.5), on(-0.22, -0.4),
  ]));
  if (o.third) pieces.push(smooth('belly', o.third, [on(0.44, 0.06), on(0.46, -0.14), on(0.38, -0.33), on(0.12, -0.46), on(-0.2, -0.36), on(-0.04, -0.22), on(0.2, -0.1), on(0.34, 0.06)]));
  // The wing: long feathers, with the small ones of the shoulder on top.
  const shoulder = on(0.2, 0.12);
  [[tilt + 170, 0.5], [tilt + 180, 0.68], [tilt + 190, 0.8]].forEach(([a, k], i) => pieces.push(strip('feather', shade(wing, 0.72 + 0.09 * i), [shoulder, toward(shoulder, a!, w * k! * 0.6), toward(shoulder, a!, w * k!)].reverse(), [h * 0.12, h * 0.27, h * 0.24])));
  pieces.push(smooth('wing', wing, [on(0.32, 0.08), on(0.2, 0.3), on(-0.06, 0.33), on(-0.3, 0.14), on(-0.18, -0.02), on(-0.12, -0.18), on(0.02, -0.12), on(0.1, -0.22), on(0.26, -0.12)]));

  // The head looks to the right.
  const r = o.head;
  const face = (x: number, y: number): Point => [head[0] + x * r, head[1] + y * r];
  const mouth = face(0.4, -0.04);
  const b = o.bill;
  const bill = (name: string, color: string, spots: readonly (readonly [number, number])[], extra: Extra = {}) => smooth(name, color, spots.map(([x, y]): Point => [mouth[0] + x * b, mouth[1] + y * r]), { weight: 1.3, ...extra });
  if (o.crest === 'comb') pieces.push(smooth('comb', 'red', [face(-0.42, 0.3), face(-0.46, 0.66), face(-0.26, 0.6), face(-0.12, 0.88), face(0.02, 0.66), face(0.2, 0.84), face(0.26, 0.56), face(0.42, 0.56), face(0.34, 0.26)], { weight: 1.3 }));
  if (o.crest === 'plume') for (const a of [62, 90, 118]) pieces.push(tube('plume', wing, [toward(head, a, r * 0.42), toward(head, a, r * 0.95)], 0, 0, { weight: 1.6 }), blob('plume tip', o.accent, toward(head, a, r * 1.05), [0.15, 0.15], 0, { weight: 1.6 }));
  if (o.crest === 'tuft') pieces.push(panel('crest', o.accent, [face(0.34, 0.3), face(0.2, 0.96), face(0.02, 0.7), face(-0.26, 1.16), face(-0.3, 0.72), face(-0.68, 0.98), face(-0.44, 0.2)], { weight: 1.3 }));
  switch (o.beak) {
    case 'hook': pieces.push(bill('beak', o.accent, [[-0.06, 0.24], [0.4, 0.28], [0.82, 0.12], [0.96, -0.2], [0.84, -0.46], [0.68, -0.22], [0.4, -0.16], [-0.06, -0.24]])); break;
    case 'long': pieces.push(panel('beak', o.accent, [[mouth[0] - 0.04, mouth[1] + r * 0.17], [mouth[0] + b, mouth[1] - b * 0.2], [mouth[0] - 0.04, mouth[1] - r * 0.17]], { weight: 1.4 })); break;
    case 'down': pieces.push(strip('beak', o.accent, [mouth, [mouth[0] + b * 0.55, mouth[1] - b * 0.04], [mouth[0] + b * 0.86, mouth[1] - b * 0.4]], [r * 0.36, r * 0.32, r * 0.22], { weight: 1.3 }), strip('beak tip', 'black', [[mouth[0] + b * 0.8, mouth[1] - b * 0.3], [mouth[0] + b * 0.9, mouth[1] - b * 0.72]], [r * 0.24, r * 0.12], { weight: 1.3 })); break;
    case 'flat': pieces.push(bill('beak', o.accent, [[-0.08, 0.18], [0.4, 0.1], [0.84, 0.1], [1.04, 0], [0.84, -0.14], [0.36, -0.2], [-0.08, -0.2]])); break;
    case 'huge': pieces.push(bill('beak', o.accent, [[-0.04, 0.34], [0.4, 0.46], [0.8, 0.28], [1.04, -0.12], [0.96, -0.36], [0.56, -0.2], [0.2, -0.24], [-0.04, -0.28]]), bill('beak tip', 'black', [[0.86, 0.18], [1.05, -0.14], [0.97, -0.38], [0.82, -0.28]])); break;
    case 'pouch': pieces.push(bill('pouch', 'amber', [[-0.04, -0.06], [0.4, -0.2], [0.96, -0.34], [0.66, -0.74], [0.3, -0.84], [0.04, -0.5]]), panel('beak', o.accent, [[mouth[0] - 0.04, mouth[1] + r * 0.18], [mouth[0] + b, mouth[1] - b * 0.2], [mouth[0] - 0.04, mouth[1] - r * 0.08]], { weight: 1.4 })); break;
    default: pieces.push(panel('beak', o.accent, [[mouth[0] - 0.05, mouth[1] + r * 0.24], [mouth[0] + b * 0.95, mouth[1] - b * 0.08], [mouth[0] - 0.05, mouth[1] - r * 0.24]], { weight: 1.4 }));
  }
  pieces.push(blob('head', o.color, head, [r * 1.08, r * 1.0], 0, { weight: 1.25 }));
  if (o.crest === 'comb') pieces.push(blob('wattle', 'red', [mouth[0] + 0.02, mouth[1] - r * 0.4], [r * 0.24, r * 0.42], 0, { weight: 1.3 }));
  pieces.push(...eye(face(0.16, 0.12), r * 0.3, o.color === 'white'));
  return { pieces, head: { at: [head[0], head[1], 0], size: o.head }, back: [-w * 0.05, h * 0.46, 0], hand: [mouth[0] + b * 0.6, mouth[1], 0], ground: o.legs > 0.02 ? ground : -h * 0.4 };
}

/** A dark pupil in a white eye. On something white only the pupil shows. */
export const eye = ([x, y, z = 0]: Point, size: number, plain = false, extra: Extra = {}): Piece[] => [
  ...(plain ? [] : [blob('eye', 'white', [x, y, z], [size, size * 1.1], 0, { weight: 1.5, ...extra })]),
  blob('pupil', 'black', [x + size * 0.08, y, z], plain ? [size * 0.55, size * 0.7] : [size * 0.42, size * 0.52], 0, { weight: 1.5, ...extra }),
];

export const flyerDefaults = {
  wings: 'feather', // bat, dragon, butterfly, moth, bee, dragonfly, angel
  span: 2.4, // of one wing
  body: [0.55, 1.3],
  head: 0.5,
  face: 'beak', // bird, ears, horns, feelers, none
  tail: 'fan', // none, long, spade, fork
  flap: 12, // degrees
  coat: 'plain', // stripes, spots
  color: 'brown',
  second: '', // wings
  accent: 'gold',
};
export type Flyer = typeof flyerDefaults;

export const WINGS: Record<string, readonly (readonly [number, number])[]> = {
  feather: [[0.08, 0.36], [0.36, 0.62], [0.62, 0.66], [1, 0.34], [0.95, 0.14], [0.86, 0.12], [0.8, -0.06], [0.68, -0.05], [0.6, -0.22], [0.44, -0.18], [0.34, -0.32], [0.08, -0.34]],
  angel: [[0.08, 0.2], [0.3, 0.95], [0.62, 1.2], [0.98, 0.98], [0.9, 0.62], [0.94, 0.3], [0.76, 0.16], [0.76, -0.14], [0.56, -0.2], [0.5, -0.46], [0.28, -0.4], [0.1, -0.3]],
  bat: [[0.08, 0.3], [0.28, 0.52], [0.5, 0.92], [1, 0.5], [0.96, -0.3], [0.76, 0], [0.6, -0.44], [0.44, -0.1], [0.28, -0.5], [0.08, -0.24]],
  // The arm goes up to the wrist, which has a claw. From there four bones go to the tips.
  dragon: [[0.08, 0.3], [0.2, 0.82], [0.36, 1.26], [0.4, 1.5], [0.46, 1.28], [0.78, 1.24], [1.08, 1.02], [0.98, 0.6], [1.15, 0.22], [0.9, 0.08], [0.92, -0.4], [0.66, -0.14], [0.5, -0.52], [0.3, -0.2], [0.08, -0.26]],
};

export function flyer(o: Flyer): Model {
  const [w, h] = o.body as [number, number];
  const s = o.span;
  const wing = o.second || shade(o.color, 0.85);
  const pieces: Piece[] = [];
  const root: Point = [w * 0.2, h * 0.12];
  const flap = o.flap > 0 ? { move: swing(root, o.flap), mirror: 'x' as const } : { mirror: 'x' as const };
  const at = (list: readonly (readonly [number, number])[]): Point[] => list.map(([x, y]) => [x * s, h * 0.1 + y * s * 0.5]);
  const feathered = o.wings === 'feather' || o.wings === 'angel';
  if (o.tail === 'fan') for (const k of [-2, 2, -1, 1, 0]) pieces.push(strip('tail', k % 2 ? shade(wing, 0.8) : wing, [[k * w * 0.05, -h * 0.34], toward([0, -h * 0.3], -90 + k * 13, h * 0.46), toward([0, -h * 0.3], -90 + k * 13, h * 0.82 - Math.abs(k) * 0.05)], [w * 0.22, w * 0.34, w * 0.3]));
  if (o.tail === 'fork') for (const k of [-1, 1]) pieces.push(strip('tail', wing, [[k * w * 0.1, -h * 0.3], [k * w * 0.2, -h * 0.74], [k * w * 0.62, -h * 1.24]], [w * 0.3, w * 0.34, w * 0.12]));
  const dragon = o.wings === 'dragon';
  if (dragon && (o.tail === 'long' || o.tail === 'spade')) {
    const wag: Extra = { move: swing([0, -h * 0.4], 4) };
    pieces.push(strip('tail', o.color, [[0, -h * 0.3], [w * 0.3, -h * 0.78], [w * 0.12, -h * 1.16], [-w * 0.62, -h * 1.32], [-w * 1.3, -h * 1.1], [-w * 1.62, -h * 0.74]], [w * 0.7, w * 0.5, w * 0.38, w * 0.3, w * 0.22, w * 0.12], wag));
    if (o.tail === 'spade') pieces.push(panel('tail tip', o.accent, ([[-1.56, -0.76], [-1.28, -0.62], [-1.74, -0.24], [-2.06, -0.66], [-1.7, -0.72]] as const).map(([x, y]): Point => [x * w, y * h]), { ...wag, weight: 1.3 }));
  } else if (o.tail === 'long' || o.tail === 'spade') pieces.push(strip('tail', o.color, [[0, -h * 0.34], [0.12, -h * 0.85], [-0.12, -h * 1.25], [0.12, -h * 1.62]], [w * 0.56, w * 0.34, w * 0.24, 0.12]));
  if (o.tail === 'spade' && !dragon) pieces.push(panel('tail tip', o.accent, [[0.12, -h * 1.5], [-0.16, -h * 1.7], [0.2, -h * 2.0], [0.44, -h * 1.66]], { weight: 1.3 }));
  switch (o.wings) {
    case 'butterfly':
    case 'moth': {
      const wide = (list: readonly (readonly [number, number])[]): Point[] => list.map(([x, y]) => [x * s * 0.62, y * s * 0.6]);
      const lower = [[0.08, -0.05], [0.7, -0.02], [1.2, -0.42], [1.12, -1.0], [0.72, -1.32], [0.36, -0.92]] as const, upper = [[0.08, 0.1], [0.32, 1.0], [0.95, 1.55], [1.5, 1.32], [1.42, 0.72], [0.95, 0.16], [0.3, -0.04]] as const;
      const inside = (list: readonly (readonly [number, number])[], [cx, cy]: readonly [number, number], k: number) => list.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const);
      pieces.push(smooth('lower wings', o.wings === 'moth' ? wing : shade(wing, 0.8), wide(lower), flap), smooth('upper wings', wing, wide(upper), flap));
      pieces.push(smooth('lower pattern', shade(wing, 0.55), wide(inside(lower, [0.74, -0.6], 0.62)), flap), smooth('upper pattern', shade(wing, 0.55), wide(inside(upper, [0.86, 0.8], 0.62)), flap));
      for (const [x, y, r] of [[0.95, 0.96, 0.4], [0.76, -0.62, 0.32], [1.28, 1.26, 0.18]] as const) pieces.push(blob('wing spots', o.accent, [x * s * 0.62, y * s * 0.6], [r * s * 0.62, r * s * 0.62], 0, { ...flap, weight: 1.3 }));
      break;
    }
    case 'bee':
      pieces.push(blob('small wings', shade(wing, 0.85), [s * 0.42, h * 0.02], [s * 0.72, s * 0.34], -8, flap), blob('wings', wing, [s * 0.52, h * 0.34], [s, s * 0.46], 26, flap));
      break;
    case 'dragonfly':
      pieces.push(blob('lower wings', shade(wing, 0.85), [s * 0.5, h * 0.12], [s * 0.94, s * 0.2], -12, flap), blob('upper wings', wing, [s * 0.54, h * 0.34], [s, s * 0.2], 10, flap));
      break;
    case 'bat':
    case 'dragon': {
      const outline = at(WINGS[o.wings]!);
      pieces.push(panel('wings', wing, outline, flap));
      if (dragon) pieces.push(...[6, 8, 10, 12].map((k) => tube('wing bones', o.accent, [outline[2]!, outline[k]!], 0, 0, { ...flap, weight: 1.6 })), strip('wing arm', o.color, [outline[0]!, outline[1]!, outline[2]!], [0.3, 0.2, 0.14], flap));
      else for (const k of [4, 6]) pieces.push(tube('wing bones', o.accent, [outline[0]!, [outline[2]![0], outline[2]![1] * 0.98], outline[k]!], 0, 0, { ...flap, weight: 1.6 }));
      break;
    }
    default: {
      // The long feathers spread from the wrist, the shorter ones hang from the arm, and small ones cover where they grow.
      const up = o.wings === 'angel' ? 0.52 : 0.26;
      const wrist: Point = [s * 0.44, h * 0.12 + s * up];
      const arm: Point = [w * 0.3, h * 0.14];
      for (let k = 5; k >= 0; k--) {
        const a = (o.wings === 'angel' ? 34 : 12) - k * 17;
        const long = s * [0.58, 0.62, 0.6, 0.54, 0.48, 0.44][k]!;
        pieces.push(strip('long feathers', k % 2 ? shade(wing, 0.8) : wing, [wrist, toward(wrist, a, long * 0.55), toward(wrist, a - 4, long)], [s * 0.09, s * 0.14, s * 0.07], flap));
      }
      for (let k = 0; k < 4; k++) {
        const from: Point = [wrist[0] + ((arm[0] - wrist[0]) * (k + 0.5)) / 4, wrist[1] + ((arm[1] - wrist[1]) * (k + 0.5)) / 4];
        pieces.push(strip('feathers', k % 2 ? wing : shade(wing, 0.8), [from, toward(from, -84 - k * 3, s * 0.22), toward(from, -86 - k * 3, s * (0.42 - k * 0.03))], [s * 0.12, s * 0.14, s * 0.09], flap));
      }
      const dy = (p: Point, k: number): Point => [p[0], p[1] + s * k];
      pieces.push(smooth('shoulder feathers', o.color, [dy(arm, 0.1), dy([(arm[0] + wrist[0]) / 2, (arm[1] + wrist[1]) / 2], 0.09), dy(wrist, 0.08), toward(wrist, 0, s * 0.2), dy(wrist, -0.1), dy([(arm[0] + wrist[0]) / 2, (arm[1] + wrist[1]) / 2], -0.12), dy(arm, -0.12)], flap));
    }
  }
  const wings = pieces.splice(0);
  const claws = (name: string, x: number, y: number): Piece => panel(name, 'white', ([[-0.17, 0.05], [-0.19, -0.16], [-0.08, -0.04], [-0.01, -0.2], [0.06, -0.04], [0.17, -0.16], [0.17, 0.05]] as const).map(([u, v]): Point => [x + u, y + v]), { mirror: 'x', weight: 1.5 });
  const alive = dragon && o.face !== 'none'; // without a face it only lends its wings to somebody else
  if (alive) pieces.push(claws('claws', w * 0.74, -h * 0.74), smooth('legs', o.color, [[w * 0.2, -h * 0.2], [w * 0.62, -h * 0.18], [w * 0.92, -h * 0.4], [w * 0.8, -h * 0.58], [w * 0.98, -h * 0.68], [w * 0.92, -h * 0.76], [w * 0.52, -h * 0.76], [w * 0.5, -h * 0.6], [w * 0.2, -h * 0.5]], { mirror: 'x', weight: 1.1 }));
  pieces.push(alive ? smooth('body', o.color, [[0, h * 0.5], [w * 0.42, h * 0.42], [w * 0.6, h * 0.14], [w * 0.5, -h * 0.2], [w * 0.36, -h * 0.44], [0, -h * 0.52], [-w * 0.36, -h * 0.44], [-w * 0.5, -h * 0.2], [-w * 0.6, h * 0.14], [-w * 0.42, h * 0.42]], { weight: 1.1 }) : feathered || dragon ? smooth('body', o.color, [[0, h * 0.5], [w * 0.36, h * 0.36], [w * 0.5, h * 0.08], [w * 0.36, -h * 0.28], [0, -h * 0.5], [-w * 0.36, -h * 0.28], [-w * 0.5, h * 0.08], [-w * 0.36, h * 0.36]], { weight: 1.1 }) : blob('body', o.color, [0, 0], [w, h], 0, { weight: 1.1 }));
  if (dragon) pieces.push(smooth('belly', o.accent, [[0, h * 0.34], [w * 0.28, h * 0.2], [w * 0.32, -h * 0.1], [w * 0.2, -h * 0.4], [0, -h * 0.46], [-w * 0.2, -h * 0.4], [-w * 0.32, -h * 0.1], [-w * 0.28, h * 0.2]], { weight: 1.1 }), ...[-0.28, -0.12, 0.04].map((y) => tube('belly line', shade(o.accent, 0.5), [[-w * 0.26, y * h], [0, y * h - 0.05], [w * 0.26, y * h]], 0, 0, { weight: 1.4 })));
  if (alive) pieces.push(claws('front claws', w * 0.62, -h * 0.12), strip('arms', o.color, [[w * 0.44, h * 0.26], [w * 0.86, h * 0.1], [w * 0.64, -h * 0.1]], [0.3, 0.26, 0.22], { mirror: 'x', weight: 1.1 }));
  if (o.coat === 'stripes')
    for (const k of [0.24, 0, -0.24]) {
      const half = (v: number) => (w / 2) * 0.88 * Math.sqrt(1 - (2 * v) ** 2);
      const [top, low] = [k, k - 0.1];
      pieces.push(smooth('stripe', o.accent, [[-half(top), top * h], [0, (top - 0.05) * h], [half(top), top * h], [half(low), low * h], [0, (low - 0.05) * h], [-half(low), low * h]], { weight: 1.2 }));
    }
  if (o.coat === 'spots') for (const [x, y] of [[-0.2, 0.2], [0.22, 0.04], [-0.16, -0.2]] as const) pieces.push(blob('spot', o.accent, [x * w, y * h], [w * 0.26, w * 0.26], 0, { weight: 1.3 }));
  const r = o.head;
  const y = h * 0.5 + r * 0.3;
  const face = (x: number, v: number): Point => [x * r, y + v * r];
  if (o.face === 'ears') pieces.push(panel('ears', o.color, [face(0.08, 0.36), face(0.44, 1.05), face(0.5, 0.14)], { mirror: 'x', weight: 1.2 }), panel('inner ears', shade(o.color, 0.6), [face(0.2, 0.42), face(0.4, 0.82), face(0.43, 0.3)], { mirror: 'x', weight: 1.3 }));
  if (o.face === 'horns') pieces.push(panel('ear fins', shade(o.color, 0.72), [face(0.36, 0.16), face(0.98, 0.5), face(0.82, 0.12), face(1.0, -0.12), face(0.66, -0.12), face(0.36, -0.22)], { mirror: 'x', weight: 1.2 }), strip('horns', o.accent, [face(0.24, 0.3), face(0.5, 0.74), face(0.4, 1.26)], [r * 0.32, r * 0.25, r * 0.06], { mirror: 'x', weight: 1.3 }), panel('crest', o.accent, [face(-0.12, 0.4), face(0, 0.82), face(0.12, 0.4)], { weight: 1.4 }));
  if (o.face === 'feelers') pieces.push(tube('feelers', o.accent, [face(0.14, 0.35), face(0.5, 1.0), face(0.95, 1.3)], 0, 0, { mirror: 'x', weight: 1.8 }), blob('feeler tips', o.accent, face(0.98, 1.33), [0.14, 0.14], 0, { mirror: 'x', weight: 1.6 }));
  if (o.face === 'beak' || o.face === 'bird') {
    // The head of a flying bird is turned to the side, or nobody would see its beak.
    pieces.push(smooth('beak', 'gold', [face(0.3, 0.24), face(0.62, 0.26), face(0.92, 0.06), face(0.96, -0.24), face(0.72, -0.1), face(0.3, -0.18)], { weight: 1.4 }), smooth('head', o.face === 'bird' ? o.accent : o.color, [face(-0.38, -0.5), face(-0.5, 0.06), face(-0.3, 0.46), face(0.1, 0.52), face(0.44, 0.26), face(0.42, -0.12), face(0.38, -0.5), face(0, -0.62)], { weight: 1.25 }), ...eye(face(0.12, 0.14), r * 0.28, (o.face === 'bird' ? o.accent : o.color) === 'white'));
  } else if (o.face === 'horns') pieces.push(smooth('head', o.color, [face(0, 0.5), face(0.28, 0.5), face(0.48, 0.32), face(0.5, 0.04), face(0.36, -0.18), face(0.38, -0.44), face(0.3, -0.66), face(0, -0.72), face(-0.3, -0.66), face(-0.38, -0.44), face(-0.36, -0.18), face(-0.5, 0.04), face(-0.48, 0.32), face(-0.28, 0.5)], { weight: 1.25 }));
  else pieces.push(blob('head', o.color, [0, y], [r, r * 0.94], 0, { weight: 1.25 }));
  if (o.face === 'ears') pieces.push(...eye(face(0.21, 0.08), r * 0.26, false, { mirror: 'x' }), smooth('mouth', 'red', [face(-0.18, -0.16), face(0, -0.22), face(0.18, -0.16), face(0, -0.32)], { weight: 1.4 }));
  if (o.face === 'feelers' || (o.face === 'none' && ['bee', 'dragonfly', 'butterfly', 'moth'].includes(o.wings))) pieces.push(...eye(face(0.22, 0.1), r * 0.3, o.color === 'white', { mirror: 'x' }), tube('mouth', 'red', [face(-0.18, -0.18), face(0, -0.26), face(0.18, -0.18)], 0, 0, { weight: 1.6 }));
  if (o.face === 'horns') pieces.push(
    blob('snout', shade(o.color, 0.8), face(0, -0.38), [r * 0.76, r * 0.6], 0, { weight: 1.2 }),
    blob('nostrils', 'black', face(0.13, -0.2), [r * 0.08, r * 0.06], 30, { mirror: 'x', weight: 1.3 }),
    strip('mouth', o.color === 'red' || o.color === 'crimson' ? 'amber' : 'red', [face(-0.33, -0.34), face(-0.18, -0.46), face(0, -0.5), face(0.18, -0.46), face(0.33, -0.34)], [r * 0.05, r * 0.08, r * 0.09, r * 0.08, r * 0.05], { weight: 1.4 }),
    panel('fangs', 'white', [face(0.13, -0.5), face(0.2, -0.72), face(0.27, -0.42)], { mirror: 'x', weight: 1.7 }),
    smooth('eyes', 'white', [face(0.06, 0.0), face(0.1, 0.2), face(0.26, 0.32), face(0.45, 0.36), face(0.45, 0.12), face(0.3, -0.04)], { mirror: 'x', weight: 1.6 }), blob('pupils', 'black', face(0.25, 0.14), [r * 0.1, r * 0.16], 0, { mirror: 'x', weight: 1.4 }),
    strip('brows', shade(o.color, 0.8), [face(0.02, 0.14), face(0.24, 0.4), face(0.5, 0.48)], [r * 0.1, r * 0.12, r * 0.08], { mirror: 'x', weight: 1.3 }));
  // The wings beat behind the body.
  return { pieces: [...wings, ...place(pieces, 1, 0, 0, 0.2)], head: { at: [0, y, 0.2], size: o.head }, back: [0, h * 0.4, 0.2], hand: [0, -h * 0.5, 0.2], ground: -h * 0.55 };
}
