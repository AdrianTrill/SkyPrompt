// Animals on four legs, seen from the side and looking right. The body's middle is the origin. They are drawn like in a
// picture book: every part is one smooth outline, and the near ones lie on top of the far ones.
import type { Vec3 } from '../shape.ts';
import { blob as ellipse, panel, ring, shade, smooth as outlined, swing, toward, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';

export const beastDefaults = {
  body: [2.2, 0.85], // length and height
  legs: [1.1, 0.13], // length and radius
  neck: [0.6, 45, 0.22], // length, angle, radius at the head
  head: 0.62,
  snout: [0.42, 0.17, -12], // length, radius, angle
  ears: 'pointed', // round, floppy, long, big, small, none
  tail: 'thin', // bushy, plume, horse, curly, tuft, stub, up, long, flat, none
  horns: 'none', // cow, goat, ram, antlers, unicorn, rhino, spear
  mane: 'none', // horse, lion
  coat: 'plain', // stripes, spots, patches
  extra: 'none', // hump, humps, trunk, shell, spikes, plates, wings
  color: 'brown',
  second: '', // muzzle, markings, mane
  accent: 'white', // horns, eye, shell
  pose: 'stand', // walk, run, jump, sit, lie, sleep, rear, graze, howl
};
export type Beast = typeof beastDefaults;


type Spot = readonly [x: number, y: number];
const mix = (a: Spot, b: Spot, k: number): Spot => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const smooth = (name: string, color: string, spots: readonly Spot[], z: number, extra: Extra = {}): Piece => outlined(name, color, spots.map(([x, y]): Point => [x, y, z]), extra);
const blob = (name: string, color: string, [x, y]: Spot, size: Spot, z: number, turn = 0, extra: Extra = {}, bumps = 0): Piece => ellipse(name, color, [x, y, z], size, turn, extra, bumps);

/** A leg as one outline that gets thinner towards the foot. `widths` belong to the joints, and the last one stands on a paw. */
export function limb(name: string, color: string, joints: readonly Spot[], widths: readonly number[], paw: Spot, z: number, extra: Extra = {}): Piece {
  const way = joints.slice(1).map((p, i) => Math.atan2(p[1] - joints[i]![1], p[0] - joints[i]![0]));
  const side = (i: number): Spot => { const a = ((way[Math.max(0, i - 1)]! + way[Math.min(way.length - 1, i)]!) / 2) + Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
  const at = (i: number, k: number): Spot => { const [x, y] = joints[i]!, [u, v] = side(i); return [x + (u * k * widths[i]!) / 2, y + (v * k * widths[i]!) / 2]; };
  const last = joints.length - 1;
  const [fx, fy] = joints[last]!;
  const front = joints.slice(0, last).flatMap((_, i) => (i === 0 ? [at(0, 1), mix(at(0, 1), at(1, 1), 0.55)] : [at(i, 1)]));
  const back = joints.slice(0, last).flatMap((_, i) => (i === 0 ? [at(0, -1), mix(at(0, -1), at(1, -1), 0.5)] : [at(i, -1)])).reverse();
  const g = widths[last]!;
  const foot: Spot[] = [[fx + g * 0.5, fy + paw[1] * 1.15], [fx + g * 0.5 + paw[0], fy + paw[1] * 0.62], [fx + g * 0.5 + paw[0] * 0.92, fy], [fx - g * 0.5, fy], [fx - g * 0.52, fy + paw[1] * 1.1]];
  return smooth(name, color, [...front, ...foot, ...back], z, extra);
}

// Where two parts lie in the same plane, the later one is painted over the other, and no drone is wasted behind it. Only what moves
// needs a plane of its own.
const Z = { neck: 0, apart: 0.16 };

function headPieces(o: Beast, at: Vec3, tilt: number): Piece[] {
  const h = o.head * 1.12;
  const [reach, thick, droop] = o.snout as [number, number, number];
  const angle = droop + tilt;
  const out: Piece[] = [];
  // On a coat with stripes or spots, the second color is taken.
  const muzzle = o.coat === 'plain' || (o.coat === 'stripes' && ['white', 'silver'].includes(o.color)) ? o.second || o.color : o.horns !== 'none' ? 'rose' : 'white';
  // A point relative to the head: along the way it looks, and up from there.
  const on = (ahead: number, up: number): Spot => {
    const p = toward(toward(at, angle, ahead * h), angle + 90, up * h);
    return [p[0], p[1]];
  };
  const shape = (name: string, color: string, spots: readonly Spot[], z: number, extra: Extra = {}) => smooth(name, color, spots.map(([a, u]) => on(a, u)), z, extra);
  const r = reach / h;
  const k = Math.min(0.42, (thick * 1.1) / h);
  const trunk = o.extra === 'trunk';
  const inner = ['orange', 'white', 'grey', 'silver', 'cream', 'pink'].includes(o.color) ? 'rose' : shade(o.color, 0.6);
  if (o.mane === 'lion') out.push(blob('mane', o.second || 'rust', on(-0.16, -0.08), [h * 1.95, h * 2.1], Z.neck, angle, { weight: 1.1 }, 0.08));
  // What is on the far side of the head shows a little beside it.
  const tall = o.tail === 'curly' ? 0.84 : 1.04;
  const ears = (far: boolean): Piece[] => {
    const dx = far ? (o.ears === 'pointed' ? 0.27 : 0.34) : 0;
    const z = Z.neck;
    const color = far ? shade(o.color, 0.75) : o.color;
    const name = far ? 'far ear' : 'ear';
    switch (o.ears) {
      case 'pointed': return [panel(name, color, ([[-0.42 + dx, 0.24], [-0.36 + dx, tall], [0.1 + dx, 0.46]] as Spot[]).map((p): Point => [...on(...p), z]), { weight: 1.3 }), ...(far ? [] : [panel('inner ear', inner, ([[-0.3, 0.4], [-0.3, tall - 0.22], [-0.02, 0.48]] as Spot[]).map((p): Point => [...on(...p), z]), { weight: 1.3 })])];
      case 'round': return [blob(name, color, on(-0.3 + dx * 1.2, 0.5), [h * 0.46, h * 0.46], z, 0, { weight: 1.2 }), ...(far ? [] : [blob('inner ear', inner, on(-0.3, 0.5), [h * 0.24, h * 0.24], z, 0, { weight: 1.2 })])];
      case 'small': return [blob(name, color, on(-0.3 + dx * 1.1, 0.5), [h * 0.24, h * 0.36], z, far ? 5 : 25, { weight: 1.3 })];
      case 'floppy': return far ? [] : [shape(name, shade(o.second && o.second !== 'white' ? o.second : o.color, 0.78), [[-0.12, 0.44], [-0.44, 0.36], [-0.66, -0.06], [-0.6, -0.5], [-0.36, -0.62], [-0.2, -0.3], [-0.08, 0.1]], z, { weight: 1.2 })];
      case 'long': return [shape(name, color, [[-0.3 + dx, 0.34], [-0.52 + dx * 0.9, 0.9], [-0.5 + dx * 0.7, 1.6], [-0.3 + dx * 0.7, 1.78], [-0.12 + dx * 0.8, 1.5], [-0.02 + dx, 0.9], [-0.02 + dx, 0.42]], z, { weight: 1.2 }), ...(far ? [] : [shape('inner ear', inner, [[-0.24, 0.6], [-0.38, 1.0], [-0.34, 1.48], [-0.2, 1.4], [-0.12, 0.9]], z, { weight: 1.2 })])];
      case 'big': return far ? [] : [shape(name, shade(o.second || o.color, 0.88), [[0.02, 0.46], [-0.42, 0.72], [-0.96, 0.5], [-1.12, -0.06], [-0.9, -0.62], [-0.5, -0.86], [-0.26, -0.5], [-0.04, 0]], z, { weight: 1.1 })];
    }
    return [];
  };
  const horn = (name: string, spots: readonly Spot[], wide: number, far = false, color = o.accent): Piece => tube(name, far ? shade(color, 0.7) : color, spots.map((p): Point => [...on(...p), Z.neck]), h * wide, h * wide * 0.4, { weight: 1.5 });
  switch (o.horns) {
    case 'cow': out.push(horn('far horn', [[0.12, 0.42], [0.36, 0.72], [0.34, 1.06]], 0.1, true), horn('horn', [[-0.12, 0.42], [-0.4, 0.7], [-0.36, 1.08]], 0.11)); break;
    case 'goat': out.push(horn('far horn', [[0.14, 0.42], [0.02, 0.98], [-0.46, 1.28]], 0.1, true), horn('horn', [[-0.04, 0.42], [-0.2, 0.98], [-0.74, 1.22]], 0.12)); break;
    case 'ram': out.push(ring('horn', o.accent, [...on(-0.24, 0.1), Z.neck + 0.12], h * 0.38, h * 0.2, { arc: [20, 330], weight: 1.6 })); break;
    case 'spear': out.push(horn('far horn', [[0.1, 0.42], [0.02, 1.2], [-0.02, 2.0]], 0.07, true), horn('horn', [[-0.06, 0.42], [-0.24, 1.2], [-0.4, 2.0]], 0.08)); break;
    case 'unicorn': out.push(panel('horn', 'gold', ([[0.02, 0.42], [0.6, 1.72], [0.3, 0.34]] as Spot[]).map((p): Point => [...on(...p), Z.neck]), { weight: 1.8 })); break;
    case 'rhino': out.push(panel('horn', o.accent, ([[0.34 + r * 0.5, k * 0.7], [0.56 + r * 1.1, k + 0.92], [0.44 + r, k * 0.7]] as Spot[]).map((p): Point => [...on(...p), Z.neck]), { weight: 1.7 }), panel('small horn', o.accent, ([[0.28, 0.34], [0.52, 0.78], [0.5, 0.2]] as Spot[]).map((p): Point => [...on(...p), Z.neck]), { weight: 1.6 })); break;
    case 'antlers':
      for (const far of [true, false]) {
        const d = far ? 0.3 : 0;
        out.push(horn('antler', [[-0.12 + d, 0.42], [-0.56 + d, 1.15], [-0.26 + d * 1.6, 2.15]], 0.1, far), horn('tine', [[-0.46 + d, 0.98], [0.06 + d, 1.4], [0.24 + d, 1.86]], 0.08, far), horn('tine', [[-0.48 + d, 1.5], [-0.94 + d, 1.72], [-1.04 + d, 2.14]], 0.08, far));
      }
  }
  out.push(...ears(true));
  // Skull and snout are one outline, with a dent between the eyes and the snout.
  const long = trunk || reach <= 0 ? 0.04 : r;
  const skull: Spot[] = [[-0.5, 0.08], [-0.3, 0.44], [0.04, 0.52], [0.32, 0.36], [0.46, Math.max(0.1, k * 0.9)], [0.46 + long * 0.72, k * 0.82], [0.52 + long, k * 0.2], [0.48 + long * 0.96, -k * 0.75], [0.4 + long * 0.55, -k * 1.15], [0.16, -0.46], [-0.24, -0.5], [-0.46, -0.26]];
  out.push(shape('head', o.color, skull, Z.neck, { weight: 1.35 }));
  if (muzzle !== o.color && !trunk && reach > 0) out.push(shape('snout', muzzle, [[0.2, -0.04], [0.44, k * 0.35], [0.48 + long * 0.7, k * 0.6], [0.5 + long, k * 0.08], [0.46 + long * 0.95, -k * 0.7], [0.38 + long * 0.55, -k * 1.08], [0.14, -0.42], [-0.06, -0.34]], Z.neck, { weight: 1.3 }));
  if (!trunk && reach > 0) out.push(blob('nose', ['magenta', 'pink', 'rose', 'red'].includes(o.accent) ? o.accent : ['black', 'grey', 'silver'].includes(o.color) ? 'rose' : shade('black', 0.7), on(0.47 + long * 0.98, k * 0.36), [Math.max(0.1, h * 0.2), Math.max(0.09, h * 0.17)], Z.neck, angle, { weight: 1.6 }));
  if (trunk) {
    out.push(shape('trunk', o.color, [[0.1, 0.3], [0.56, 0.24], [0.94, -0.2], [1.06, -0.9], [1.12, -1.5], [1.42, -1.86], [1.8, -1.72], [1.76, -2.02], [1.36, -2.22], [0.92, -1.9], [0.76, -1.3], [0.7, -0.7], [0.4, -0.5]], Z.neck, { weight: 1.2 }));
    out.push(shape('tusk', o.accent, [[0.36, -0.44], [0.72, -0.94], [1.3, -0.86], [0.86, -0.72], [0.56, -0.36]], Z.neck, { weight: 1.8 }));
  }
  const eye = o.accent === o.color || ['black', 'brown', 'magenta', 'pink', 'rose', 'red'].includes(o.accent) || (o.horns !== 'none' && o.accent === 'gold') ? 'white' : o.accent;
  if (o.pose === 'sleep') out.push(tube('closed eye', 'black', [[0.02, 0.16], [0.16, 0.06], [0.3, 0.14]].map(([a, u]): Point => [...on(a!, u!), Z.neck]), h * 0.05, h * 0.05, { weight: 2 }));
  else out.push(blob('eye', eye, on(0.16, 0.14), [h * 0.27, h * 0.31], Z.neck, 0, { weight: 1.6 }), blob('pupil', 'black', on(0.19, 0.13), [h * 0.11, h * 0.18], Z.neck, 0, { weight: 1.6 }));
  out.push(...ears(false));
  return out;
}

function tailPiece(o: Beast, x: number, y: number, size: number, ground: number): Piece[] {
  const z = Z.neck;
  const wag = { move: swing([x, y, 0], 9) };
  const color = o.color;
  const line = (name: string, tint: string, spots: readonly Spot[], from: number, to: number, extra: Extra = wag) => tube(name, tint, spots.map(([u, v]): Point => [u, v, z]), from, to, extra);
  switch (o.tail) {
    case 'thin': return [line('tail', color, [[x, y], [x - 0.32, y - 0.1], [x - 0.42, y - 0.55 - size * 0.3]], 0.07, 0.05)];
    case 'bushy': return [
      smooth('tail', color, [[x + 0.1, y + 0.02], [x - 0.3, y + 0.16], [x - 0.8, y + 0.1], [x - 1.24, y - 0.22], [x - 1.3, y - 0.5], [x - 0.96, y - 0.56], [x - 0.5, y - 0.38], [x - 0.12, y - 0.2]], z, { ...wag, weight: 1.1 }),
      smooth('tail tip', o.second || 'white', [[x - 1.0, y - 0.08], [x - 1.34, y - 0.3], [x - 1.52, y - 0.72], [x - 1.2, y - 0.66], [x - 0.96, y - 0.5]], z, { ...wag, weight: 1.2 }),
    ];
    case 'plume': return [
      smooth('tail', color, [[x + 0.12, y - 0.3], [x - 0.3, y - 0.42], [x - 0.76, y - 0.06], [x - 0.94, y + 0.6], [x - 0.82, y + 1.3], [x - 0.96, y + 1.7], [x - 0.6, y + 1.86], [x - 0.24, y + 1.5], [x - 0.26, y + 0.9], [x - 0.42, y + 0.34], [x - 0.2, y + 0.02]], z, { ...wag, weight: 1.2 }),
      blob('tail tip', o.second || color, [x - 0.84, y + 1.68], [0.44, 0.38], z, 0, wag),
    ];
    case 'horse': return [smooth('tail', o.second || color, [[x + 0.06, y + 0.06], [x - 0.3, y + 0.1], [x - 0.58, y - 0.3], [x - 0.74, y - 0.9], [x - 0.8, Math.max(ground + 0.1, y - 1.45)], [x - 0.52, Math.max(ground + 0.2, y - 1.3)], [x - 0.36, y - 0.8], [x - 0.22, y - 0.3]], z, { ...wag, weight: 1.1 })];
    case 'tuft': return [line('tail', color, [[x, y], [x - 0.4, y - 0.05], [x - 0.5, y - 0.75]], 0.06, 0.05), blob('tuft', o.second || color, [x - 0.52, y - 0.92], [0.26, 0.46], z, 0, { ...wag, weight: 1.3 })];
    case 'curly': return [ring('tail', color, [x - 0.17, y + 0.08, z], 0.17, 0.09, { arc: [-60, 260], weight: 1.4 })];
    case 'stub': return [blob('tail', o.second || color, [x - 0.08, y + 0.06], [0.34, 0.32], z, 0, { weight: 1.2 })];
    case 'up': return [smooth('tail', color, [[x + 0.12, y - 0.16], [x - 0.34, y - 0.08], [x - 0.68, y + 0.34], [x - 0.66, y + 0.86], [x - 0.4, y + 1.3], [x - 0.16, y + 1.34], [x - 0.24, y + 1.12], [x - 0.44, y + 0.78], [x - 0.42, y + 0.42], [x - 0.18, y + 0.16]], z, { ...wag, weight: 1.1 })];
    case 'long': return [smooth('tail', color, [[x + 0.2, y + size * 0.2], [x - 0.5, y + size * 0.06], [x - 1.2, Math.max(ground + 0.2, y - 0.22)], [x - 2.1, Math.max(ground + 0.08, y - 0.26)], [x - 1.2, Math.max(ground + 0.02, y - 0.5)], [x - 0.5, y - size * 0.34], [x + 0.2, y - size * 0.36]], z, { move: swing([x, y, 0], 5) })];
    case 'flat': return [blob('tail', shade(o.second || color, 0.8), [x - 0.56, y - 0.32], [1.25, 0.42], z, 16)];
  }
  return [];
}

/** What is on the coat. `on` puts a point of the plain body, from -1 to 1, where it is now. */
function coatPieces(o: Beast, on: (x: number, y: number) => Spot, h: number): Piece[] {
  const color = o.second || 'black';
  const shape = (name: string, spots: readonly Spot[]) => smooth(name, color, spots.map(([x, y]) => on(x, y)), Z.neck, { weight: 1.2 });
  if (o.coat === 'stripes') return [-0.74, -0.5, -0.26, -0.02, 0.22, 0.46].map((x, i) => shape('stripe', [[x - 0.05, 0.6], [x + 0.07, 0.62], [x + 0.06, 0.1], [x + (i % 2 ? 0.05 : 0), -0.5], [x - 0.02, 0.1]]));
  if (o.coat === 'spots' || o.coat === 'patches') {
    const big = o.coat === 'patches';
    const spots = big ? [[-0.6, 0.3, 1.25], [0.02, -0.1, 1.15], [0.5, 0.4, 0.95]] : [[-0.76, 0.2, 1], [-0.5, 0.56, 0.8], [-0.46, -0.16, 1], [-0.18, 0.28, 1], [0.0, -0.36, 0.8], [0.12, 0.56, 0.9], [0.34, 0.02, 1], [0.6, 0.44, 0.9]];
    return spots.map(([x, y, s], i) => blob(big ? 'patch' : 'spot', color, on(x!, y!), big ? [h * 0.66 * s!, h * 0.5 * s!] : [h * 0.27 * s!, h * 0.24 * s!], Z.neck, 20 + 40 * i, { weight: 1.2 }, big ? 0.05 : 0));
  }
  return [];
}

function backPieces(o: Beast, on: (x: number, y: number) => Spot, w: number, h: number, turn: number): Piece[] {
  const color = o.second || o.color;
  const shape = (name: string, tint: string, spots: readonly Spot[], z: number, extra: Extra = {}) => smooth(name, tint, spots.map(([x, y]) => on(x, y)), z, extra);
  const hump = (x: number, wide: number, high: number) => shape('hump', o.color, [[x - wide, 0.5], [x - wide * 0.6, 0.9 + high * 0.5], [x, 0.9 + high], [x + wide * 0.6, 0.9 + high * 0.5], [x + wide, 0.5], [x, 0.2]], 0);
  switch (o.extra) {
    case 'hump': return [hump(-0.08, 0.42, 0.75)];
    case 'humps': return [hump(-0.42, 0.28, 0.7), hump(0.26, 0.28, 0.7)];
    case 'shell': return [
      shape('shell', o.accent, [[-1.1, -0.3], [-0.98, 0.5], [-0.6, 1.22], [0, 1.5], [0.6, 1.22], [0.96, 0.5], [1.08, -0.3], [0.5, -0.5], [-0.5, -0.5]], Z.neck),
      ...[-0.56, 0, 0.56].map((x) => blob('plate', color, on(x, x ? 0.42 : 0.62), [w * 0.2, h * 0.5], Z.neck, turn, { weight: 1.2 })),
    ];
    case 'spikes': {
      const tips = Array.from({ length: 27 }, (_, k): Spot => {
        const a = ((8 + k * 6.6) * Math.PI) / 180;
        const r = k % 2 ? 1.3 : 0.98;
        return on(r * Math.cos(a) - (k % 2 ? 0.07 : 0), (k % 2 ? 1.5 : 1.02) * Math.sin(a) + 0.04);
      });
      return [panel('spikes', color, [...tips, on(-0.86, -0.3), on(-0.2, -0.16), on(0.5, -0.12)].map(([x, y]): Point => [x, y, 0]), { weight: 1.2 })];
    }
    case 'plates': return [-0.7, -0.4, -0.1, 0.2, 0.5].map((x, i) => {
      const s = [0.36, 0.52, 0.62, 0.52, 0.36][i]!;
      const [px, py] = on(x, 0.8);
      return panel('plate', color, ([[-0.42, 0], [-0.36, 0.6], [0, 1.15], [0.36, 0.6], [0.42, 0]] as Spot[]).map(([u, v]): Point => [px + u * s, py + v * s, 0]), { weight: 1.2 });
    });
    case 'wings': {
      const [rx, ry] = on(0.24, 0.6);
      const wing: Spot[] = [[0, 0], [-0.1, 0.9], [-0.55, 1.75], [-1.5, 2.1], [-1.35, 1.55], [-1.7, 1.35], [-1.3, 1.0], [-1.45, 0.72], [-0.9, 0.35]];
      const at = (dx: number, z: number) => wing.map(([x, y]): Point => [rx + x + dx, ry + y, z]);
      return [panel('far wing', shade(color), at(0.42, -0.36), { move: swing([rx + 0.42, ry, 0], 12), weight: 0.8 }), panel('wing', color, at(0, 0.34), { move: swing([rx, ry, 0], 12), weight: 1.1 })];
    }
  }
  return [];
}

// Angles of the upper and the lower half of near front, far front, near hind and far hind leg. 0 hangs down.
const STEPS: Record<string, readonly (readonly [number, number])[]> = {
  stand: [[4, 0], [-16, -10], [8, -12], [26, 6]],
  walk: [[26, 10], [-14, -36], [-6, -30], [32, 6]],
  run: [[62, 30], [36, 74], [-30, -58], [-8, -76]],
  jump: [[66, 48], [46, 80], [-48, -64], [-30, -80]],
  rear: [[62, -34], [34, -64], [-40, -28], [-20, -10]],
};

/** Body and neck in one outline. */
function torso(o: Beast, at: (x: number, y: number) => Spot, root: Spot, nape: Spot, slim: number): Piece {
  const [w, h] = o.body as [number, number];
  const round = w / h <= 1.9;
  const away = Math.atan2(nape[1] - root[1], nape[0] - root[0]);
  const long = Math.hypot(nape[0] - root[0], nape[1] - root[1]);
  const beside = ([x, y]: Spot, k: number): Spot => [x - Math.sin(away) * k, y + Math.cos(away) * k];
  const thick = Math.min(h * 0.4, slim * 1.7);
  const neck = long > 0.3;
  return smooth('body', o.color, [
    at(-0.52, 0.12), at(-0.41, 0.46), at(-0.06, round ? 0.54 : 0.41), at(0.24, 0.5),
    ...(neck ? [beside(mix(root, nape, 0.55), thick * 0.92)] : []), beside(nape, slim), [nape[0] + Math.cos(away) * slim * 0.7, nape[1] + Math.sin(away) * slim * 0.7], beside(nape, -slim), ...(neck ? [beside(mix(root, nape, 0.45), -thick)] : []),
    at(0.53, -0.04), at(0.42, -0.4), at(0.1, round ? -0.54 : -0.46), at(-0.16, round ? -0.52 : -0.34), at(-0.36, -0.34), at(-0.54, -0.14),
  ], Z.neck);
}

export function beast(o: Beast): Model {
  const [w, h] = o.body as [number, number];
  const [long, thick] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  if (o.pose === 'sit' || o.pose === 'lie' || o.pose === 'sleep') return resting(o);
  if (o.pose === 'howl') return resting({ ...o, pose: 'sit', snout: [o.snout[0]!, o.snout[1]!, 58] });
  const tilt = o.pose === 'jump' ? 14 : o.pose === 'rear' ? 48 : 0;
  const ground = -h / 2 - long;
  const turned = (x: number, y: number): Spot => {
    const a = (tilt * Math.PI) / 180;
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  };
  const at = (x: number, y: number) => turned(x * w, y * h);
  const on = (x: number, y: number) => turned((x * w) / 2, (y * h) / 2);
  const angles = STEPS[o.pose] ?? STEPS.stand!;
  const moving = o.pose === 'walk' || o.pose === 'run';
  const onTop = o.extra === 'shell' || o.extra === 'spikes';
  const paw: Spot = long < 0.9 ? [thick * 1.3, thick * 1.1] : [thick * 0.7, thick * 1.2];
  const standing = o.pose === 'stand' || o.pose === 'graze';
  const leg = (name: string, x: number, hind: boolean, [a, b]: readonly [number, number], far: boolean, start: number): Piece => {
    const root = at(x, -0.12);
    const all = long + h * 0.38;
    const go = (from: Spot, angle: number, length: number): Spot => { const p = toward(from, angle - 90 + tilt, length); return [p[0], p[1]]; };
    // A hind leg bends twice: the knee points ahead, and the heel back.
    const joints: Spot[] = hind ? [root, go(root, a + 14, all * 0.38)] : [root, go(root, a, all * 0.5)];
    if (hind) joints.push(go(joints[1]!, b - 22, all * 0.34));
    joints.push(go(joints.at(-1)!, hind ? b * 0.5 + 4 : b, hind ? all * 0.3 : all * 0.5));
    if (standing) joints[joints.length - 1] = [joints.at(-1)![0], ground];
    const top = hind ? Math.max(h * 0.5, thick * 2.6) : Math.max(h * 0.32, thick * 2.2);
    const widths = hind ? [top, Math.max(thick * 2.1, h * 0.26), thick * 1.7, thick * 1.7] : [top, thick * 2.1, thick * 1.75];
    return limb(name, far ? shade(o.color) : o.color, joints, widths, paw, moving ? (far ? -Z.apart : Z.apart) : Z.neck, { weight: far ? 0.8 : 1, ...(moving && { move: swing([...root, 0], o.pose === 'run' ? 13 : 9, start) }) });
  };
  const root = at(0.37, 0.16);
  const down = o.pose === 'graze';
  const rise = tilt * (o.pose === 'rear' ? 0.5 : 1);
  const nape = down ? toward(root, -52, Math.max(reach, 0.5 * (h / 2 + long))) : toward(root, lift + rise, reach);
  const crown = down ? toward(nape, -60, o.head * 0.22) : toward(nape, lift * 0.4 + rise, o.head * 0.3);
  const pieces: Piece[] = [
    leg('far front leg', 0.31, false, angles[1]!, true, 0.5), leg('far hind leg', -0.33, true, angles[3]!, true, 0),
    ...tailPiece(o, ...at(-0.47, 0.2), h, ground),
    ...(onTop ? [] : backPieces(o, on, w, h, tilt)),
    torso(o, at, root, [nape[0], nape[1]], slim),
    ...coatPieces(o, on, h),
    leg('near hind leg', -0.32, true, angles[2]!, false, 0.5), leg('near front leg', 0.31, false, angles[0]!, false, 0),
    ...(onTop ? backPieces(o, on, w, h, tilt) : []),
  ];
  if (o.mane === 'horse' && !down) {
    const beside = (k: number, out: number): Spot => { const p = toward(toward(root, lift + rise, reach * k), lift + rise + 90, slim + out); return [p[0], p[1]]; };
    const top = toward(crown, 86, o.head * 0.7);
    pieces.push(smooth('mane', o.second || o.color, [beside(0.02, -0.16), beside(0.5, -0.2), beside(1, -0.16), [top[0] + o.head * 0.16, top[1] - o.head * 0.1], [top[0] - o.head * 0.06, top[1] + 0.02], beside(1.08, 0.2), beside(0.6, 0.24), beside(0.08, 0.2)], Z.neck, { weight: 1.2 }));
  }
  pieces.push(...headPieces(down ? { ...o, snout: [o.snout[0]!, o.snout[1]!, Math.min(o.snout[2]!, -30) - 14] } : o, crown, o.pose === 'rear' ? 12 : tilt * 0.5));
  return { pieces, head: { at: toward(crown, 100, o.head * 0.14), size: o.head * 1.08 }, back: [...at(-0.04, 0.44), 0], hand: toward(crown, o.snout[2]!, o.head * 0.6 + o.snout[0]!), ground: o.pose === 'jump' ? ground - 0.3 : o.pose === 'rear' ? -w * 0.33 * Math.sin((48 * Math.PI) / 180) - long - h * 0.3 : ground };
}

/** Sitting like a dog, or lying on the ground. */
function resting(o: Beast): Model {
  const [w, h] = o.body as [number, number];
  const [long, thick] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const paw: Spot = [thick * 1.3, thick * 1.1];
  const onTop = o.extra === 'shell' || o.extra === 'spikes';
  const pieces: Piece[] = [];
  if (o.pose === 'sit') {
    const ground = -h * 0.72;
    const top: Spot = [w * 0.2, ground + long * 0.62 + h * 0.75];
    const hip: Spot = [-w * 0.2, ground + h * 0.42];
    const slope = Math.atan2(top[1] - hip[1], top[0] - hip[0]);
    const size = Math.hypot(top[0] - hip[0], top[1] - hip[1]) + h * 0.95;
    const middle = mix(top, hip, 0.5);
    const on = (x: number, y: number): Spot => { const [u, v] = [(x * size) / 2, (y * h) / 2]; return [middle[0] + u * Math.cos(slope) - v * Math.sin(slope), middle[1] + u * Math.sin(slope) + v * Math.cos(slope)]; };
    const up = Math.max(lift, 55);
    const nape = toward([...top, 0], up, reach + h * 0.2);
    const side = (from: Point, k: number): Spot => { const p = toward(from, up + 90, k); return [p[0], p[1]]; };
    const crown = toward(nape, 40, o.head * 0.26);
    const front = (far: boolean): Piece => limb(far ? 'far front leg' : 'near front leg', far ? shade(o.color) : o.color, [[top[0] + (far ? 0.16 : 0.02), top[1] - h * 0.2], [top[0] + h * (far ? 0.3 : 0.12), ground + (top[1] - ground) * 0.42], [top[0] + h * (far ? 0.34 : 0.14), ground]], [h * 0.34, thick * 2.1, thick * 1.8], paw, Z.neck);
    pieces.push(front(true), ...tailPiece(o, hip[0] - h * 0.36, ground + h * 0.28, h, ground), ...(onTop ? [] : backPieces(o, on, size, h, (slope * 180) / Math.PI)));
    pieces.push(smooth('body', o.color, [
      [hip[0] - h * 0.5, ground + h * 0.1], [hip[0] - h * 0.52, ground + h * 0.46], [mix(hip, top, 0.45)[0] - Math.sin(slope) * h * 0.5, mix(hip, top, 0.45)[1] + Math.cos(slope) * h * 0.5], [top[0] - Math.sin(slope) * h * 0.44, top[1] + Math.cos(slope) * h * 0.36],
      side(nape, slim), [nape[0] + slim * 0.4, nape[1] + slim * 0.6], side(nape, -slim), [top[0] + h * 0.42, top[1] + h * 0.04], [top[0] + h * 0.36, top[1] - h * 0.34], [top[0] + h * 0.02, ground + h * 0.34], [hip[0] + h * 0.4, ground + h * 0.02], [hip[0] - h * 0.2, ground],
    ], Z.neck));
    pieces.push(...coatPieces(o, on, h), front(false));
    pieces.push(smooth('haunch', o.color, [[hip[0] - h * 0.42, ground + h * 0.34], [hip[0] - h * 0.2, ground + h * 0.74], [hip[0] + h * 0.2, ground + h * 0.76], [hip[0] + h * 0.46, ground + h * 0.46], [hip[0] + h * 0.36, ground + thick * 1.5], [hip[0] + h * 0.72, ground + thick * 1.1], [hip[0] + h * 0.76, ground], [hip[0] + h * 0.1, ground], [hip[0] - h * 0.32, ground + h * 0.06]], Z.neck));
    if (onTop) pieces.push(...backPieces(o, on, size, h, (slope * 180) / Math.PI));
    pieces.push(...headPieces(o, crown, 6));
    return { pieces, head: { at: toward(crown, 100, o.head * 0.14), size: o.head * 1.08 }, back: [hip[0], hip[1] + h * 0.6, 0], hand: toward(crown, o.snout[2]!, o.head * 0.6 + o.snout[0]!), ground };
  }
  const ground = -h * 0.5;
  const asleep = o.pose === 'sleep';
  const on = (x: number, y: number): Spot => [(x * w) / 2, (y * h) / 2];
  const at = (x: number, y: number): Spot => [x * w, y * h];
  const root: Vec3 = [w * 0.37, h * 0.14, 0];
  const nape = toward(root, asleep ? -12 : Math.max(lift, 50), Math.max(reach, 0.2));
  const crown: Vec3 = asleep ? [nape[0] + o.head * 0.3, Math.max(ground + o.head * 0.5, nape[1]), 0] : toward(nape, 30, o.head * 0.26);
  const front = (far: boolean): Piece => smooth(far ? 'far front leg' : 'near front leg', far ? shade(o.color) : o.color, [at(0.28, -0.1), at(0.4, -0.12), [w * 0.46, ground + thick * 2.2], [w * 0.46 + long * 0.5 + (far ? 0.14 : 0), ground + thick * 1.7], [w * 0.46 + long * 0.6 + (far ? 0.14 : 0), ground + thick * 0.8], [w * 0.46 + long * 0.55 + (far ? 0.14 : 0), ground], [w * 0.34, ground], at(0.22, -0.36)], Z.neck);
  pieces.push(front(true), ...tailPiece(o, -w * 0.46, -h * 0.1, h, ground), ...(onTop ? [] : backPieces(o, on, w, h, 0)), torso(o, at, [root[0], root[1]], [nape[0], nape[1]], slim), ...coatPieces(o, on, h));
  pieces.push(smooth('haunch', o.color, [at(-0.5, -0.12), at(-0.42, 0.26), at(-0.24, 0.34), at(-0.08, 0.1), [-w * 0.1, ground + thick * 1.6], [w * 0.06, ground + thick * 1.2], [w * 0.08, ground], [-w * 0.3, ground], [-w * 0.48, ground + h * 0.06]], Z.neck));
  if (onTop) pieces.push(...backPieces(o, on, w, h, 0));
  pieces.push(front(false), ...headPieces(o, crown, asleep ? 8 : 4));
  return { pieces, head: { at: toward(crown, 100, o.head * 0.14), size: o.head * 1.08 }, back: [-w * 0.05, h * 0.46, 0], hand: toward(crown, 0, o.head), ground };
}
