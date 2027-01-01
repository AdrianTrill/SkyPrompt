// Animals that look at the audience. A face says more than a silhouette, and with depth it looks like a real one.
// The middle of the chest is the origin. Everything that isn't said applies to both sides.
import type { Vec3 } from '../shape.ts';
import { blob, bright, curls, panel, ring, shade, smooth, strip, swing, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

export interface Front {
  seat: 'plush' | 'paws' | 'hooves' | 'stand' | 'ape'; // like a teddy bear, like a cat, on four legs, on two legs, on its fists
  arms: 'down' | 'wave' | 'hug' | 'cheer'; // not with paws and hooves
  mood: string; // happy, sad, angry, sleepy, surprised
  ears: string; // round, pointed, wolf, tufted, tall, spear, long, big, huge, floppy, flap, small, side, leaf, none
  horns: string; // cow, goat, ram, antlers, unicorn, spear, boar, none
  mane: string; // lion, shaggy, bristles, none
  coat: string; // plain, belly, patches, stripes, spots, blotches, wool, mask, band, cheeks, points, pompoms
  nose: string; // dot, muzzle, long, pig, big, wide, beak, trunk, none
  tail: string; // thin, up, bushy, plume, curl, curly, tuft, ringed, flat, none
  head: readonly [width: number, height: number];
  neck: number; // how much higher the head is than usual
  bulk: number; // width of the body, 1 is normal
  eyes: string; // the color around the pupil, or '' if the whole eye is dark
  whiskers: boolean;
  tongue: boolean; // like a dog
  color: string;
  second: string; // markings and mane
  light: string; // belly, muzzle, inner ears
  accent: string; // nose, horns
}

const both = { mirror: 'x' as const };
/** The whole outline, from its right half. */
const flip = (spots: readonly Point[]): Point[] => [...spots, ...[...spots].reverse().filter(([x]) => x !== 0).map(([x, y]): Point => [-x, y])];

export function front(o: Front): Model {
  const [w, h] = o.head;
  const y = (o.seat === 'ape' ? 0.42 : 0.6) + o.neck + h / 2; // the middle of the head
  const pieces: Piece[] = [];
  const add = (...more: Piece[]) => pieces.push(...more);
  const at = ([a, b]: Point, z?: number): Point => (z === undefined ? [a * w, y + b * h] : [a * w, y + b * h, z]);
  /** A flat ellipse on the head, in shares of its size. */
  const dot = (name: string, color: string, spot: Point, [a, b]: Point, extra: Extra = {}, turn = 0, z?: number) => add(blob(name, color, at(spot, z), [a * w, b * h], turn, { weight: 1.3, ...extra }));
  const form = (name: string, color: string, spots: readonly Point[], extra: Extra = {}, z?: number) => add(smooth(name, color, spots.map((p) => at(p, z)), extra));
  const line = (name: string, color: string, spots: readonly Point[], extra: Extra = {}, thick = 0.04, z?: number) => add(tube(name, color, spots.map((p) => at(p, z)), thick, thick, { weight: 1.6, ...extra }));

  const patched = o.coat === 'patches';
  const limbs = patched ? o.second : o.color;
  const light = patched ? o.color : o.light;
  const inner = light === o.color || o.coat === 'points' ? shade(o.color, 0.62) : light;
  const tips = o.coat === 'points' ? o.second : ''; // dark ears, paws and tail
  const wool = o.coat === 'wool';
  const fleece = wool ? o.color : '';
  const skin = wool ? o.second : o.color; // of the face and the legs

  // The tail shows beside the body.
  const wag = swing([0.7, -1.3], 6);
  const side = 1.02 * o.bulk;
  if (o.tail === 'bushy') add(strip('tail', o.color, [[0.7, -1.35, -0.2], [side + 0.5, -1.25, -0.2], [side + 0.86, -0.4, -0.2], [side + 0.62, 0.42, -0.2]], [0.36, 0.66, 0.78, 0.42], { move: wag }), blob('tail tip', light, [side + 0.55, 0.54, -0.2], [0.52, 0.62], 24, { move: wag }));
  if (o.tail === 'plume') add(
    smooth('tail', o.color, [[0.6, -1.5, -0.2], [side + 0.5, -1.5, -0.2], [side + 0.98, -0.7, -0.2], [side + 0.9, 0.3, -0.2], [side + 1.1, 1.0, -0.2], [side + 1.34, 0.6, -0.2], [side + 1.6, 1.1, -0.2], [side + 1.3, 1.8, -0.2], [side + 0.56, 1.72, -0.2], [side + 0.14, 0.8, -0.2], [side + 0.1, -0.3, -0.2], [0.6, -0.9, -0.2]], { move: wag }),
    strip('tail middle', o.coat === 'band' ? light : shade(o.color, 0.66), [[side + 0.3, -1.1, -0.2], [side + 0.56, -0.4, -0.2], [side + 0.5, 0.5, -0.2], [side + 0.82, 1.3, -0.2]], [0.16, 0.3, 0.32, 0.2], { move: wag, weight: 1.1 }),
  );
  const thin: Point[] = [[0.6, -1.4, -0.2], [side + 0.42, -1.4, -0.2], [side + 0.78, -0.7, -0.2], [side + 0.6, 0.1, -0.2], [side + 0.82, 0.56, -0.2]];
  if (['thin', 'up', 'ringed', 'curl'].includes(o.tail)) {
    const wide = o.tail === 'ringed' ? 0.48 : o.seat === 'plush' ? 0.26 : 0.34;
    const end: Point[] = o.tail === 'curl' ? [[side + 0.84, 0.5, -0.2], [side + 1.12, 0.24, -0.2]] : [];
    const way = o.tail === 'curl' ? [...thin.slice(0, 4), ...end] : thin;
    add(strip('tail', tips || o.color, way, way.map((_, i) => wide * (1 - 0.05 * i)), { move: wag }));
    if (o.tail === 'ringed') for (const [a, b, turn] of [[side + 0.66, -1.08, 40], [side + 0.77, -0.52, 92], [side + 0.63, 0.06, 104], [side + 0.8, 0.5, 60]] as const) add(strip('tail ring', o.second, [[a - 0.26 * Math.sin((turn * Math.PI) / 180), b + 0.26 * Math.cos((turn * Math.PI) / 180), -0.2], [a + 0.26 * Math.sin((turn * Math.PI) / 180), b - 0.26 * Math.cos((turn * Math.PI) / 180), -0.2]], [0.2, 0.2], { move: wag, weight: 1.1 }));
  }
  if (o.tail === 'tuft') add(strip('tail', o.color, [[0.6, -1.3, -0.2], [side + 0.5, -1.2, -0.2], [side + 0.72, -0.5, -0.2], [side + 0.58, 0, -0.2]], [0.2, 0.2, 0.18, 0.16], { move: wag }), blob('tail tuft', bright(o.second) > bright(o.color) ? shade(o.color, 0.7) : o.second, [side + 0.6, 0.22, -0.2], [0.42, 0.62], 8, { move: wag }));
  if (o.tail === 'curly') add(ring('tail', o.color, [side + 0.18, -0.5, -0.2], 0.2, 0.13));
  if (o.tail === 'flat') add(smooth('tail', shade(o.second, 0.8), [[0.6, -1.5, -0.2], [side + 0.4, -1.72, -0.2], [side + 1.1, -1.5, -0.2], [side + 1.2, -1.14, -0.2], [side + 0.7, -0.98, -0.2], [0.7, -1.2, -0.2]], { move: wag }));

  // What is behind the head.
  if (o.mane === 'lion') add(curls('mane', o.second, [0, y - 0.04 * h], [w * 1.66, h * 1.8], 4, 10, { weight: 1.05 }));
  if (o.mane === 'shaggy') add(curls('mane', o.second, [0, y - 0.14 * h], [w * 1.34, h * 1.42], 8, 9, { weight: 1.05 }));
  if (o.mane === 'bristles') form('bristles', shade(o.second, 0.9), [[-0.3, 0.34], [-0.34, 0.66], [-0.18, 0.6], [-0.1, 0.84], [0, 0.66], [0.1, 0.84], [0.18, 0.6], [0.34, 0.66], [0.3, 0.34]], { weight: 1.2 });
  const horn = (name: string, color: string, spots: readonly Point[], wide: number) => add(strip(name, color, spots.map((p) => at(p)), spots.map((_, i) => wide * w * (1 - (0.68 * i) / (spots.length - 1))), { ...both, weight: 1.5 }));
  if (o.horns === 'cow') horn('horns', o.accent, [[0.3, 0.4], [0.62, 0.52], [0.66, 0.94]], 0.15);
  if (o.horns === 'goat') horn('horns', o.accent, [[0.15, 0.42], [0.26, 0.86], [0.56, 1.12]], 0.15);
  if (o.horns === 'spear') horn('horns', o.accent, [[0.14, 0.42], [0.22, 1.0], [0.32, 1.66]], 0.1);
  if (o.horns === 'unicorn') add(panel('horn', 'gold', ([[-0.09, 0.44], [0, 1.3], [0.09, 0.44]] as Point[]).map((p) => at(p)), { weight: 1.7 }));
  if (o.horns === 'antlers') horn('antlers', o.accent, [[0.16, 0.42], [0.42, 0.82], [0.52, 1.36]], 0.1), horn('tines', o.accent, [[0.38, 0.72], [0.74, 0.86], [0.86, 1.18]], 0.085), horn('tines', o.accent, [[0.3, 0.64], [0.2, 0.94], [0.24, 1.2]], 0.08);

  // Ears that stand up, or hang beside the head.
  const ear = (spot: Point, size: Point, hole: number, turn = 0, color = limbs) => add(blob('ears', color, at(spot), [size[0] * w, size[1] * w], turn, both), ...(hole ? [blob('inner ears', inner, at(spot), [size[0] * w * hole, size[1] * w * hole], turn, { ...both, weight: 1.2 })] : []));
  if (o.ears === 'tufted') line('ear tufts', shade(o.color, 0.8), [[0.4, 0.9], [0.46, 1.16]], both, 0.05);
  const earColor = tips || (wool ? skin : o.coat === 'mask' ? o.second : limbs);
  switch (o.ears) {
    case 'round': ear([0.38, 0.4], [0.38, 0.38], patched ? 0 : 0.56, 0, earColor); break;
    case 'small': ear([0.36, 0.42], [0.24, 0.26], 0, -20, earColor); break;
    case 'side': ear([0.52, 0], [0.32, 0.36], 0.56, 0, o.color); break;
    case 'big': ear([0.56, 0.28], [0.54, 0.54], 0.62, 0, o.color); break;
    case 'huge': add(smooth('ears', shade(o.color, 0.86), ([[0.34, 0.36], [0.72, 0.62], [1.12, 0.42], [1.2, -0.06], [1.0, -0.52], [0.68, -0.6], [0.42, -0.24]] as Point[]).map((p) => at(p)), both), smooth('inner ears', shade(inner === o.color ? o.color : o.second, 0.6), ([[0.5, 0.26], [0.76, 0.44], [1.0, 0.28], [1.05, -0.06], [0.9, -0.38], [0.7, -0.42], [0.54, -0.12]] as Point[]).map((p) => at(p)), { ...both, weight: 1.05 })); break;
    case 'leaf': form('ears', earColor, [[0.4, 0.3], [0.6, 0.42], [0.86, 0.34], [0.92, 0.2], [0.72, 0.1], [0.44, 0.1]], both), form('inner ears', wool || inner === o.color ? shade(skin, 0.6) : inner, [[0.52, 0.26], [0.66, 0.32], [0.82, 0.26], [0.7, 0.18]], { ...both, weight: 1.2 }); break;
    case 'tufted':
    case 'wolf': add(panel('ears', earColor, ([[0.12, 0.42], [0.5, 0.84], [0.54, 0.08]] as Point[]).map((p) => at(p)), both), panel('inner ears', inner, ([[0.25, 0.44], [0.45, 0.68], [0.465, 0.24]] as Point[]).map((p) => at(p)), { ...both, weight: 1.2 })); break;
    case 'pointed': add(panel('ears', earColor, ([[0.06, 0.42], [0.4, 0.97], [0.49, 0.12]] as Point[]).map((p) => at(p)), both), panel('inner ears', inner, ([[0.2, 0.49], [0.37, 0.8], [0.415, 0.34]] as Point[]).map((p) => at(p)), { ...both, weight: 1.2 })); break;
    case 'flap': form('ears', shade(earColor, 0.84), [[0.18, 0.44], [0.3, 0.62], [0.58, 0.68], [0.56, 0.44], [0.46, 0.24]], both); break;
    case 'tall': add(panel('ears', earColor, ([[0.06, 0.42], [0.6, 1.3], [0.5, 0.06]] as Point[]).map((p) => at(p)), both), panel('inner ears', inner, ([[0.2, 0.52], [0.53, 1.06], [0.43, 0.3]] as Point[]).map((p) => at(p)), { ...both, weight: 1.2 })); break;
    case 'spear': ear([0.3, 0.66], [0.2, 0.5], 0.5, -16, earColor); break;
    case 'long': ear([0.23, 0.94], [0.27, 0.98], 0, -8, earColor), add(blob('inner ears', inner, at([0.23, 0.94]), [0.14 * w, 0.74 * w], -8, { ...both, weight: 1.2 })); break;
  }

  // The body
  const b = o.bulk;
  const standing = o.seat === 'stand';
  const four = o.seat === 'paws' || o.seat === 'hooves';
  const coatOn = (sx: number) => { // the markings of the body
    if (o.coat === 'stripes') for (const k of four ? [-0.5, -0.9] : [0.16, -0.24, -0.64, -1.04]) add(smooth('stripe', o.second, [[sx * 0.98, k + 0.06], [sx * 0.56, k - 0.12], [sx * 0.94, k - 0.18]], { ...both, weight: 1.2 }));
    if (o.coat === 'spots') for (const [a, c, s] of [[0.72, -0.34, 0.22], [0.9, -0.78, 0.26], [0.66, -1.06, 0.2], [0.98, -1.2, 0.18]] as const) add(blob('spot', o.second, [sx * a, c], [s, s * 0.9], 0, { ...both, weight: 1.2 }));
    if (o.coat === 'blotches') add(blob('patch', o.second, [-sx * 0.78, -0.5], [0.66, 0.8], 20, { weight: 1.05 }), blob('patch', o.second, [sx * 0.86, -1.0], [0.56, 0.76], -14, { weight: 1.05 }));
  };
  const neck = () => { if (o.neck > 0.1) add(wool ? curls('neck', fleece, [0, 0.5 + o.neck / 2], [0.76 * w, o.neck + 1.0], 0, 9) : strip('neck', o.color, [[0, 0.1], [0, 0.6 + o.neck + 0.2 * h]], [0.72 * w, 0.52 * w])); };
  if (o.seat === 'paws') {
    // Like a cat sits: on its hind legs, with the front legs straight.
    if (wool) add(curls('wool', fleece, [0, -0.5], [2.5 * b, 2.5], 0, 10));
    else add(smooth('body', o.color, flip([[0, 0.72], [0.56, 0.6], [0.84 * b, 0], [1.1 * b, -0.72], [1.18 * b, -1.3], [0.84 * b, -1.66], [0, -1.7]])));
    add(blob('hind paws', tips || limbs, [0.98 * b, -1.68], [0.86, 0.42], 0, both));
    neck();
    coatOn(1.12 * b);
    add(strip('legs', skin === o.color ? limbs : skin, [[0.34, -0.3], [0.36, -1.66]], [0.56, 0.46], both));
    if (o.coat !== 'plain' && o.coat !== 'wool' && o.coat !== 'points' && !patched) add(smooth('chest', light, flip([[0, 0.3], [0.42, 0.26], [0.5, -0.2], [0.3, -0.66], [0, -0.86]]), { weight: 1.05 }));
    add(blob('paws', tips || (o.coat === 'cheeks' ? shade(o.color, 0.62) : o.coat === 'plain' ? skin : light), [0.38, -1.74], [0.6, 0.36], 0, { ...both, weight: 1.1 }));
  } else if (o.seat === 'hooves') {
    // On four legs: the hind ones show beside the front ones.
    const feet = -2.1;
    add(strip('hind legs', shade(skin, 0.72), [[0.84 * b, -1.0], [0.84 * b, feet + 0.1]], [0.5, 0.42], both));
    if (wool) add(curls('wool', fleece, [0, -0.44], [2.66 * b, 2.3], 0, 10));
    else add(smooth('body', o.color, flip([[0, 0.7], [0.66 * b, 0.56], [1.08 * b, 0], [1.2 * b, -0.6], [1.0 * b, -1.2], [0.5 * b, -1.42], [0, -1.46]])));
    neck();
    coatOn(1.14 * b);
    add(strip('legs', limbs === o.color ? skin : o.color, [[0.44 * b, -0.7], [0.44 * b, feet + 0.1]], [0.6 * Math.sqrt(b), 0.48 * Math.sqrt(b)], both));
    add(blob('hooves', o.horns === 'none' && !wool ? shade(o.second, 0.8) : 'black', [0.44 * b, feet + 0.06], [0.56 * Math.sqrt(b), 0.3], 0, { ...both, weight: 1.1 }));
    if (o.coat === 'belly' || o.coat === 'spots' || o.coat === 'stripes') add(smooth('chest', light, flip([[0, 0.2], [0.4, 0.16], [0.46, -0.3], [0.26, -0.78], [0, -0.92]]), { weight: 1.05 }));
  } else if (o.seat === 'ape') {
    add(blob('feet', limbs, [0.62, -1.76], [0.8, 0.4], 0, both), strip('legs', limbs, [[0.5, -1.0], [0.62, -1.68]], [0.86, 0.7], both), smooth('body', o.color, flip([[0, 1.0], [0.8, 0.96], [1.36, 0.5], [1.3, -0.1], [0.98, -0.8], [0.72, -1.3], [0, -1.42]])), smooth('chest', o.second, [[0, 0.3], [0.7, 0.42], [0.92, 0.02], [0.5, -0.36], [0, -0.44], [-0.5, -0.36], [-0.92, 0.02], [-0.7, 0.42]]));
  } else {
    if (standing) add(blob('feet', limbs, [0.6, -2.02], [0.86, 0.44], 0, both), strip('legs', limbs, [[0.46, -1.0], [0.52, -1.92]], [0.76, 0.68], both));
    add(smooth('body', o.color, flip([[0, 0.7], [0.6, 0.5], [0.94 * b, -0.1], [1.04 * b, -0.76], [0.8 * b, -1.4], [0, -1.62]])));
    if (!patched) { if (o.coat !== 'plain') add(blob('belly', light, [0, -0.66], [1.32 * b, 1.5], 0, { weight: 1.05 })); coatOn(0.92 * b); }
    if (!standing) add(blob('legs', limbs, [0.78 * b, -1.2], [1.0, 0.86], -24, both), blob('soles', limbs, [1.08 * b, -1.46], [0.9, 0.9], 0, both), blob('pads', patched ? shade(o.second, 0.65) : light === o.color ? shade(o.color, 0.66) : light, [1.1 * b, -1.5], [0.46, 0.42], 0, { ...both, weight: 1.2 }));
  }

  // The arms: hanging, waving, or stretched out for a hug.
  const ape = o.seat === 'ape';
  const up: Point[] = [[0.76, 0.16, 0.2], [1.5, 0.34, 0.2], [1.84, 1.06, 0.2]];
  let hand: Point = [0.4, -1.5];
  if (!four) {
    const down: Point[] = ape ? [[1.02, 0.42], [1.72, -0.5], [1.6, -1.66]] : o.arms === 'hug' ? [[0.76, 0.16], [1.4, 0.16], [1.96, 0.5]] : [[0.74 * b, 0.16], [1.2 * b, -0.3], [1.02 * b, -0.8]];
    const wide = ape ? [0.86, 0.78, 0.66] : [0.56, 0.56, 0.5];
    if (ape) add(blob('fists', shade(o.second, 0.8), [1.54, -1.76], [0.84, 0.46], 0, both));
    if (o.arms === 'cheer') add(strip('arms', limbs, up, wide, { ...both, move: swing([0.8, 0.16, 0], 8) }));
    else if (o.arms === 'wave') add(strip('arm', limbs, down.map(([a, c]): Point => [-a, c]), wide), strip('arm', limbs, up, wide, { move: swing([0.8, 0.16, 0], 10) }));
    else add(strip('arms', limbs, down, wide, both));
    hand = o.arms === 'wave' || o.arms === 'cheer' ? up.at(-1)! : down.at(-1)!;
  } else hand = [1.2 * b, -0.2];

  // The head, and everything on it
  const long = o.nose === 'long' || o.nose === 'wide';
  const cheeky = o.coat === 'cheeks';
  form('head', wool ? skin : o.color, cheeky ? flip([[0, 0.46], [0.28, 0.44], [0.47, 0.2], [0.58, -0.14], [0.42, -0.26], [0.24, -0.46], [0, -0.54]]) : long ? flip([[0, 0.5], [0.3, 0.44], [0.48, 0.16], [0.44, -0.14], [0.3, -0.44], [0, -0.56]]) : flip([[0, 0.5], [0.3, 0.43], [0.49, 0.14], [0.5, -0.16], [0.3, -0.44], [0, -0.5]]));
  if (o.ears === 'floppy') form('ears', shade(o.second === o.color || bright(o.second) > bright(o.color) + 0.05 ? o.color : o.second, 0.84), [[0.28, 0.45], [0.48, 0.42], [0.66, 0.04], [0.64, -0.36], [0.5, -0.44], [0.42, -0.1]], both);
  if (wool) add(curls('curls', fleece, at([0, 0.44]), [0.92 * w, 0.46 * h], 0, 8, { weight: 1.1 }));
  if (cheeky) form('cheeks', light, [[0.57, -0.14], [0.32, 0.0], [0.13, -0.06], [0, -0.3], [-0.13, -0.06], [-0.32, 0.0], [-0.57, -0.14], [-0.42, -0.26], [-0.24, -0.45], [0, -0.53], [0.24, -0.45], [0.42, -0.26]], { weight: 1.05 });
  if (o.coat === 'mask') form('mask', o.second, [[0, 0.16], [0.2, 0.27], [0.44, 0.16], [0.5, -0.06], [0.3, -0.1], [0.1, -0.02], [-0.1, -0.02], [-0.3, -0.1], [-0.5, -0.06], [-0.44, 0.16], [-0.2, 0.27]], { weight: 1.05 }), line('brows', 'white', [[0.08, 0.3], [0.26, 0.35], [0.44, 0.24]], both, 0.06);
  if (o.coat === 'points') dot('mask', o.second, [0, -0.1], [0.56, 0.62], { weight: 1.05 });
  if (o.coat === 'band') form('band', o.second, [[-0.09, -0.06], [-0.17, 0.48], [0.17, 0.48], [0.09, -0.06]], { weight: 1.1 });
  if (patched) dot('eye patches', o.second, [0.21, 0.06], [0.27, 0.36], both, 28);
  if (o.coat === 'blotches') dot('face patch', o.second, [0.25, 0.14], [0.44, 0.56], { weight: 1.05 }, 14);
  if (o.coat === 'stripes') {
    for (const [a, c] of [[0, 0.24], [0.14, 0.2], [-0.14, 0.2]] as const) add(panel('stripe', o.second, [at([a - 0.04, 0.44]), at([a + 0.04, 0.44]), at([a * 0.8, 0.44 - c])], { weight: 1.4 }));
    form('cheek stripe', o.second, [[0.49, 0.06], [0.31, 0], [0.47, -0.05]], { ...both, weight: 1.4 }), form('cheek stripe', o.second, [[0.47, -0.14], [0.3, -0.15], [0.42, -0.25]], { ...both, weight: 1.4 });
  }
  if (o.coat === 'spots') for (const [a, c, s] of [[0.1, 0.36, 0.1], [0.27, 0.33, 0.1], [0.42, 0.1, 0.1], [0.42, -0.12, 0.09]] as const) dot('spot', o.second, [a, c], [s, s * 1.05], both);
  if (o.coat === 'pompoms') add(curls('curls', o.color, at([0, 0.5]), [0.86 * w, 0.6 * h], 0, 8, { weight: 1.1 }));

  // Snout and mouth
  const low = o.nose === 'long' ? -0.22 : o.nose === 'wide' ? -0.3 : -0.18;
  const dark = o.accent === 'white' || o.accent === o.color || o.horns !== 'none' ? 'black' : o.accent;
  const nose = ['black', 'brown', 'rose', 'pink', 'magenta', 'red', 'rust'].includes(dark) ? dark : 'black';
  const snouty = wool ? skin : o.coat === 'points' || light === o.color ? shade(o.coat === 'points' ? o.second : o.color, 0.76) : light;
  // A snout sticks out of the face, and whatever is on it lies on it.
  const OUT = 0.14, ON = 0.28;
  const sticks = ['muzzle', 'long', 'wide', 'pig'].includes(o.nose);
  const near = sticks ? ON : undefined;
  if (o.nose === 'muzzle') dot('muzzle', snouty, [0, low], [0.44, 0.38], {}, 0, OUT);
  if (o.nose === 'long') form('muzzle', snouty, flip([[0, 0.04], [0.11, 0.0], [0.17, -0.16], [0.24, -0.32], [0.2, -0.48], [0, -0.55]]), { weight: 1.3 }, OUT);
  if (o.nose === 'wide') dot('muzzle', o.coat === 'blotches' ? 'rose' : snouty, [0, low], [0.8, 0.44], {}, 0, OUT), dot('nostrils', 'black', [0.17, low + 0.05], [0.09, 0.1], both, 0, ON);
  if (o.nose === 'pig') dot('snout', o.second === o.color ? shade(o.color, 0.7) : o.second, [0, low + 0.04], [0.4, 0.3], {}, 0, OUT), dot('nostrils', nose, [0.08, low + 0.04], [0.08, 0.13], both, 0, ON);
  if (o.nose === 'big') dot('nose', nose, [0, low + 0.06], [0.24, 0.38]);
  if (o.nose === 'muzzle' || o.nose === 'dot' || o.nose === 'long') {
    const top = o.nose === 'long' ? low - 0.02 : low + 0.14, size = o.nose === 'long' ? 0.12 : 0.08;
    form('nose', nose, [[-size, top], [0, top + 0.02], [size, top], [0, top - 0.12]], { weight: 1.4 }, near);
  }
  if (o.nose === 'beak') add(panel('beak', 'orange', [at([-0.17, low + 0.08]), at([0, low + 0.19]), at([0.17, low + 0.08]), at([0, low - 0.12])], { weight: 1.4 }));
  const happy = o.mood !== 'sad' && o.mood !== 'angry' && o.mood !== 'surprised';
  if (o.nose === 'trunk') {
    add(blob('tusks', o.accent, at([0.25, -0.5]), [0.16 * w, 0.36 * h], 16, { ...both, weight: 1.5 }));
    add(strip('trunk', shade(o.color, 1), [at([0, 0.02]), at([0, -0.5]), at([0.04, -0.96]), at([0.3, -1.1])], [0.34 * w, 0.28 * w, 0.22 * w, 0.17 * w], { weight: 1.1, move: swing(at([0, 0]), 4) }));
    for (const k of [-0.22, -0.42, -0.62]) line('wrinkle', shade(o.color, 0.6), [[-0.1, k], [0.1, k]], { move: swing(at([0, 0]), 4) }, 0);
    if (happy) line('smile', 'red', [[0.2, -0.36], [0.3, -0.34], [0.38, -0.26]], both);
  } else if (o.nose !== 'none' && o.nose !== 'beak') {
    const m = o.nose === 'big' ? low - 0.18 : o.nose === 'pig' ? low - 0.17 : o.nose === 'wide' ? low - 0.1 : o.nose === 'long' ? low - 0.19 : low - 0.05;
    const wide = o.nose === 'wide' ? 1.5 : 1;
    if (o.mood === 'surprised') dot('mouth', 'red', [0, m - 0.05], [0.12, 0.15], {}, 0, near);
    else if (!happy) line('mouth', 'red', [[-0.1 * wide, m - 0.07], [0, m - 0.01], [0.1 * wide, m - 0.07]], {}, 0.04, near);
    else line('mouth', 'red', [[-0.13 * wide, m + 0.01], [0, m - 0.06], [0.13 * wide, m + 0.01]], {}, 0.04, near);
  }
  if (happy && o.tongue) dot('tongue', 'pink', [0.03, low - (o.nose === 'long' ? 0.3 : 0.18)], [0.14, 0.16], { weight: 1.4 }, 0, near);
  if (happy && !four && (o.tail === 'flat' || o.ears === 'long')) add(panel('teeth', 'white', [at([-0.065, low - 0.1], near), at([0.065, low - 0.1], near), at([0.055, low - 0.22], near), at([-0.055, low - 0.22], near)], { weight: 1.5 }));
  if (o.horns === 'boar') horn('tusks', 'white', [[0.2, low - 0.1], [0.3, low - 0.04], [0.3, low + 0.16]], 0.09);
  if (o.horns === 'ram') add(ring('horns', o.accent, at([0.52, 0.12]), w * 0.2, w * 0.13, { ...both, arc: [-150, 150], weight: 1.5 }));
  if (o.horns === 'goat' && !wool) form('beard', light === o.color ? shade(o.color, 0.75) : light, [[-0.12, -0.5], [0.12, -0.5], [0.06, -0.72], [0, -0.86], [-0.06, -0.72]], { weight: 1.2 });
  if (o.whiskers) for (const [a, c] of [[0.02, 0.05], [-0.08, -0.03]] as const) line('whiskers', 'white', [[0.24, low + a * 0.5], [0.66, low + 0.06 + c]], { ...both, weight: 1.1 }, 0);

  // Large eyes with a spark in them
  const high = 0.1, apart = 0.21;
  const eye = patched ? 'white' : 'black';
  if (o.mood === 'sleepy') line('eyes', patched ? 'white' : 'black', [[apart - 0.08, high + 0.02], [apart, high - 0.05], [apart + 0.08, high + 0.02]], both, 0.05);
  else {
    const wide = o.mood === 'surprised' ? 1.2 : 1;
    if (o.eyes && !patched) dot('iris', o.eyes, [apart, high], [0.2 * wide, 0.27 * wide], both), dot('pupils', 'black', [apart, high], [0.1 * wide, 0.22 * wide], both);
    else dot('pupils', eye, [apart, high], patched ? [0.1, 0.12] : [0.155 * wide, 0.22 * wide], both);
    if (!patched) dot('shine', 'white', [apart + 0.02, high + 0.05], [0.055, 0.065], { ...both, weight: 1.6 });
  }
  // Long hair hangs over the eyes.
  if (o.mane === 'shaggy' && o.nose !== 'trunk') for (const [x, tint] of [[0.33, 0.8], [0.12, 1]] as const) add(strip('fringe', shade(o.second, tint), [at([x * 0.5, 0.5]), at([x, 0.26]), at([x * 1.15, -0.02])], [0.2 * w, 0.24 * w, 0.1 * w], { ...both, weight: 1.1 }));
  if (o.mood === 'angry') line('brows', 'black', [[0.08, high + 0.1], [0.32, high + 0.22]], both, 0.05);
  if (o.mood === 'sad') line('brows', 'black', [[0.1, high + 0.22], [0.3, high + 0.13]], both, 0.05), dot('tear', 'cyan', [apart + 0.05, -0.1], [0.09, 0.15]);

  return {
    pieces,
    head: { at: [0, y + h * 0.5 - w * 0.36, 0], size: w * 0.8 },
    back: [0, 0.4, 0],
    hand: [hand[0], hand[1], hand[2] ?? 0] as Vec3,
    ground: standing ? -2.24 : ape ? -1.98 : o.seat === 'hooves' ? -2.19 : -1.92,
  };
}
