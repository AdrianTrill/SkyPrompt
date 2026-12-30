// Animals on four legs, seen from the side and looking right. The body's middle is the origin.
import type { Vec3 } from '../shape.ts';
import { ball, cone, panel, ring, shade, swing, tilted, toward, tube, type Model, type Piece, type Point } from './pen.ts';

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

const pair = (x: number, y: number, z: number): Point => [x, y, z];

function headPieces(o: Beast, at: Vec3, tilt: number): Piece[] {
  const h = o.head;
  const [x, y] = at;
  const [reach, thick, droop] = o.snout as [number, number, number];
  const angle = droop + tilt;
  const out: Piece[] = [];
  const muzzle = o.second || o.color;
  // A point relative to the head: along the way it looks, and up from there.
  const on = (ahead: number, up: number, z = 0): Vec3 => {
    const p = toward([x, y], angle, ahead * h);
    return toward(p, angle + 90, up * h, z * h);
  };
  if (o.mane === 'lion') out.push(ball('mane', o.second || 'rust', on(-0.28, -0.1), [h * 1.95, h * 2.1, h * 0.5], angle));
  out.push(ball('head', o.color, at, [h * 1.12, h * 0.98, h * 0.8], angle, { weight: 1.5 }));
  if (o.extra !== 'trunk' && reach > 0) out.push(tube('snout', muzzle, [on(0.2, -0.08), toward(on(0.2, -0.08), angle, 0.22 * h + reach)], thick * 1.15, thick * 0.92, { weight: 1.4 }));
  if (o.extra !== 'trunk' && reach > 0) out.push(ball('nose', ['magenta', 'pink', 'rose', 'red'].includes(o.accent) ? o.accent : 'black', toward(on(0.2, 0), angle, 0.24 * h + reach), [thick * 1.1, thick * 1.1], 0, { weight: 1.6 }));
  out.push(ball('eye', o.accent, on(0.18, 0.2, 0.36), [h * 0.17, h * 0.17, h * 0.1], 0, { weight: 3 }));
  switch (o.ears) {
    // The far ear stands a little ahead, or one couldn't see that there are two.
    case 'pointed': out.push(cone('far ear', shade(o.color, 0.8), on(0.08, 0.36, -0.2), on(0.12, 1.0, -0.26), h * 0.18, { weight: 1.4 }), cone('ear', o.color, on(-0.3, 0.32, 0.24), on(-0.44, 0.98, 0.3), h * 0.2, { weight: 1.5 })); break;
    case 'round': out.push(ball('far ear', shade(o.color, 0.8), on(0.1, 0.54, -0.2), [h * 0.38, h * 0.38, h * 0.16], 0, { weight: 1.4 }), ball('ear', o.color, on(-0.34, 0.46, 0.26), [h * 0.44, h * 0.44, h * 0.16], 0, { weight: 1.5 })); break;
    case 'small': out.push(ball('far ear', shade(o.color, 0.8), on(0.02, 0.56, -0.2), [h * 0.2, h * 0.32, h * 0.14], 10, { weight: 1.4 }), ball('ear', o.color, on(-0.36, 0.48, 0.3), [h * 0.38, h * 0.2, h * 0.14], 35, { weight: 1.5 })); break;
    case 'floppy': out.push(tube('ear', shade(o.second || o.color, 0.8), [on(-0.2, 0.34, 0.42), on(-0.42, 0.0, 0.52), on(-0.36, -0.5, 0.5)], h * 0.15, h * 0.17, { weight: 1.5 })); break;
    case 'long': out.push(tube('far ear', shade(o.color, 0.8), [on(0.08, 0.38, -0.14), on(0.1, 1.06, -0.2), on(0.02, 1.66, -0.26)], h * 0.12, h * 0.11, { weight: 1.4 }), tube('ear', o.color, [on(-0.24, 0.34, 0.16), on(-0.5, 0.96, 0.22), on(-0.86, 1.48, 0.28)], h * 0.13, h * 0.12, { weight: 1.5 })); break;
    case 'big': out.push(panel('ear', o.second || shade(o.color, 0.85), [on(-0.02, 0.42, 0.5), on(-0.5, 0.62, 0.6), on(-0.98, 0.3, 0.66), on(-0.9, -0.42, 0.62), on(-0.42, -0.78, 0.56), on(-0.1, -0.24, 0.5)], { smooth: true, weight: 1.3 })); break;
  }
  switch (o.horns) {
    case 'cow': out.push(tube('horns', o.accent, [on(-0.1, 0.44, 0.24), on(0.0, 0.8, 0.52), on(0.16, 1.06, 0.46)], h * 0.1, h * 0.04, { mirror: 'z', weight: 1.6 })); break;
    case 'goat': out.push(tube('horns', o.accent, [on(0, 0.44, 0.16), on(-0.22, 1.0, 0.2), on(-0.74, 1.22, 0.24)], h * 0.12, h * 0.04, { mirror: 'z', weight: 1.6 })); break;
    case 'ram': out.push(ring('horn', o.accent, on(-0.22, 0.12, 0.5), h * 0.36, h * 0.2, { arc: [20, 330], weight: 1.8 })); break;
    case 'spear': out.push(tube('horns', o.accent, [on(-0.06, 0.44, 0.14), on(-0.3, 1.2, 0.2), on(-0.36, 2.0, 0.2)], h * 0.08, h * 0.03, { mirror: 'z', weight: 1.6 })); break;
    case 'unicorn': out.push(cone('horn', 'gold', on(0.16, 0.42), on(0.62, 1.75), h * 0.12, { weight: 2 })); break;
    case 'rhino': out.push(cone('horn', o.accent, toward(on(0.3, 0.1), angle, reach * 0.75), toward(toward(on(0.3, 0.1), angle, reach * 0.95), 82 + angle * 0.3, h * 0.85), h * 0.16, { weight: 1.8 }), cone('small horn', o.accent, on(0.42, 0.28), on(0.52, 0.72), h * 0.12, { weight: 1.6 })); break;
    case 'antlers':
      for (const z of [0.18, -0.5]) {
        const color = z > 0 ? o.accent : shade(o.accent);
        out.push(tube('antler', color, [on(-0.08, 0.44, z), on(-0.5, 1.15, z * 1.6), on(-0.2, 2.1, z * 2)], h * 0.1, h * 0.05, { weight: 1.5 }));
        out.push(tube('tine', color, [on(-0.42, 1.0, z * 1.5), on(0.1, 1.42, z * 1.7), on(0.3, 1.86, z * 1.8)], h * 0.08, h * 0.04, { weight: 1.5 }));
        out.push(tube('tine', color, [on(-0.42, 1.5, z * 1.7), on(-0.9, 1.72, z * 1.8), on(-1.0, 2.14, z * 1.9)], h * 0.08, h * 0.04, { weight: 1.5 }));
      }
  }
  if (o.extra === 'trunk') {
    const t = [on(0.36, -0.1), on(0.92, -0.62), on(1.0, -1.45), on(1.3, -2.05), on(1.72, -1.95)];
    out.push(tube('trunk', o.color, t, h * 0.26, h * 0.11, { weight: 1.3 }));
    out.push(tube('tusk', o.accent, [on(0.36, -0.42, 0.3), on(0.8, -0.86, 0.34), on(1.22, -0.72, 0.34)], h * 0.09, h * 0.04, { weight: 1.8 }));
  }
  return out;
}

function tailPiece(o: Beast, x: number, y: number, size: number, ground: number): Piece[] {
  const wag = { move: swing([x, y, 0], 9) };
  const color = o.color;
  switch (o.tail) {
    case 'thin': return [tube('tail', color, [[x, y], [x - 0.32, y - 0.1], [x - 0.42, y - 0.55 - size * 0.3]], 0.07, 0.05, wag)];
    case 'bushy': return [tube('tail', color, [[x + 0.05, y - 0.05], [x - 0.5, y - 0.02], [x - 1.1, y - 0.42]], 0.12, 0.22, { ...wag, weight: 1.2 }), ball('tail tip', o.second || 'white', [x - 1.2, y - 0.5], [0.42, 0.34], 32, wag)];
    case 'plume': return [tube('tail', color, [[x + 0.1, y - 0.25], [x - 0.42, y - 0.12], [x - 0.62, y + 0.62], [x - 0.34, y + 1.25], [x - 0.72, y + 1.62]], 0.16, 0.24, { ...wag, weight: 1.3 }), ball('tail tip', o.second || color, [x - 0.84, y + 1.66], [0.46, 0.4], 0, wag)];
    case 'horse': return [tube('tail', o.second || color, [[x, y], [x - 0.36, y + 0.02], [x - 0.5, y - 0.5], [x - 0.56, Math.max(ground + 0.25, y - 1.25)]], 0.1, 0.17, { ...wag, weight: 1.2 })];
    case 'tuft': return [tube('tail', color, [[x, y], [x - 0.4, y - 0.05], [x - 0.5, y - 0.75]], 0.06, 0.05, wag), ball('tuft', o.second || color, [x - 0.51, y - 0.92], [0.2, 0.4], 0, { ...wag, weight: 1.4 })];
    case 'curly': return [ring('tail', color, [x - 0.17, y + 0.08], 0.17, 0.09, { arc: [-60, 260], weight: 1.4 })];
    case 'stub': return [ball('tail', o.second || color, [x - 0.1, y + 0.05], [0.32, 0.3], 0, { weight: 1.3 })];
    case 'up': return [tube('tail', color, [[x, y], [x - 0.42, y + 0.18], [x - 0.5, y + 0.75], [x - 0.24, y + 1.2]], 0.1, 0.09, { ...wag, weight: 1.2 })];
    case 'long': return [tube('tail', color, [[x + 0.15, y - 0.08], [x - 0.6, y - 0.16], [x - 1.3, Math.max(ground + 0.08, y - 0.4)], [x - 2, Math.max(ground + 0.05, y - 0.32)]], size * 0.3, 0.05, { move: swing([x, y, 0], 5) })];
    case 'flat': return [ball('tail', shade(o.second || color, 0.8), [x - 0.5, y - 0.35], [1.15, 0.24, 0.6], 16)];
  }
  return [];
}

function coatPieces(o: Beast, w: number, h: number, d: number): Piece[] {
  const color = o.second || 'black';
  const near = (x: number, y: number) => 0.5 * d * Math.sqrt(Math.max(0.02, 1 - (x / (w / 2)) ** 2 - (y / (h / 2)) ** 2));
  if (o.coat === 'stripes')
    return [-0.8, -0.58, -0.36, -0.14, 0.08, 0.3, 0.52, 0.74].map((k) => {
      const r = 0.5 * h * Math.sqrt(1 - (k * 0.82) ** 2);
      return tube('stripe', color, [[k * w * 0.5 + 0.03, r * 0.98, near(k * w * 0.5, r * 0.9) + 0.06], [k * w * 0.5 - 0.02, 0.15 * h, d * 0.54], [k * w * 0.5 + 0.07, -r * 0.55, near(k * w * 0.5, -r * 0.55) + 0.06]], 0.05, 0.03, { weight: 1.7 });
    });
  if (o.coat === 'spots' || o.coat === 'patches') {
    const big = o.coat === 'patches';
    const spots = big ? [[-0.55, 0.2, 1.4], [0.08, -0.1, 1.2], [0.55, 0.28, 1]] : [[-0.7, 0.1, 1], [-0.45, 0.45, 0.8], [-0.4, -0.25, 1], [-0.12, 0.2, 1], [0.05, -0.4, 0.8], [0.2, 0.45, 0.9], [0.38, -0.05, 1], [0.66, 0.3, 0.9]];
    return spots.map(([x, y, s]) => ball(big ? 'patch' : 'spot', color, [x! * w * 0.5, y! * h * 0.5, near(x! * w * 0.5, y! * h * 0.5) + 0.02], big ? [h * 0.62 * s!, h * 0.5 * s!, 0.1] : [h * 0.25 * s!, h * 0.22 * s!, 0.08], 20, { weight: 1.5 }));
  }
  return [];
}

function backPieces(o: Beast, w: number, h: number): Piece[] {
  const color = o.second || o.color;
  switch (o.extra) {
    case 'hump': return [ball('hump', o.color, [-0.05, h * 0.5], [w * 0.42, h * 0.95, h * 0.5])];
    case 'humps': return [ball('hump', o.color, [-w * 0.2, h * 0.48], [w * 0.3, h * 0.85, h * 0.5]), ball('hump', o.color, [w * 0.18, h * 0.48], [w * 0.3, h * 0.85, h * 0.5])];
    case 'shell': return [ball('shell', o.accent, [0, h * 0.18], [w * 1.12, h * 1.7, h * 1.2]), ...[-0.3, 0, 0.3].map((k) => ring('plate', color, [k * w, h * 0.5, h * 0.52], h * 0.26, 0, { weight: 1.6 }))];
    case 'spikes': return Array.from({ length: 13 }, (_, k) => {
      const a = 12 + k * 13;
      const root: Point = [w * 0.46 * Math.cos((a * Math.PI) / 180), h * 0.46 * Math.sin((a * Math.PI) / 180)];
      return cone('spike', color, root, toward(root, a * 0.8 + 26, h * 0.42), 0.08, { weight: 1.4 });
    });
    case 'plates': return [-0.62, -0.36, -0.1, 0.16, 0.42].map((k, i) => {
      const [x, y, s] = [k * w * 0.62, h * 0.42 * Math.sqrt(1 - (k * 0.8) ** 2), [0.36, 0.52, 0.62, 0.52, 0.36][i]!];
      return panel('plate', color, [[x - s * 0.42, y], [x - s * 0.36, y + s * 0.6], [x, y + s * 1.15], [x + s * 0.36, y + s * 0.6], [x + s * 0.42, y]], { weight: 1.3 });
    });
    case 'wings': {
      const root: Point = [w * 0.12, h * 0.36, h * 0.3];
      const wing = [[0, 0], [-0.1, 0.9], [-0.55, 1.75], [-1.5, 2.1], [-1.35, 1.55], [-1.7, 1.35], [-1.3, 1.0], [-1.45, 0.72], [-0.9, 0.35]].map(([x, y]) => pair(root[0] + x!, root[1] + y!, root[2]! + 0.12));
      return [panel('wing', color, wing, { move: swing(root, 12), weight: 1.2 }), panel('far wing', shade(color), wing.map((p) => pair(p[0] + 0.42, p[1] - 0.04, -root[2]! - 0.12)), { move: swing([root[0] + 0.42, root[1], -root[2]!], 12), weight: 0.8 })];
    }
  }
  return [];
}

// Angles of the upper and the lower half of near front, far front, near hind and far hind leg. 0 hangs down.
const STEPS: Record<string, readonly (readonly [number, number])[]> = {
  stand: [[6, 0], [-14, -12], [2, -20], [30, 4]],
  walk: [[26, 10], [-14, -36], [-6, -36], [32, 2]],
  run: [[62, 30], [36, 74], [-34, -64], [-12, -82]],
  jump: [[66, 48], [46, 80], [-52, -70], [-34, -86]],
  rear: [[62, -34], [34, -64], [-44, -30], [-22, -10]],
};

export function beast(o: Beast): Model {
  const [w, h] = o.body as [number, number];
  const [long, thick] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const d = h * 0.74;
  const far = shade(o.color);
  const pieces: Piece[] = [];
  if (o.pose === 'sit' || o.pose === 'lie' || o.pose === 'sleep') return resting(o);
  if (o.pose === 'howl') return resting({ ...o, pose: 'sit', snout: [o.snout[0]!, o.snout[1]!, 58] });
  const tilt = o.pose === 'jump' ? 14 : o.pose === 'rear' ? 48 : 0;
  const ground = -h / 2 - long;
  const at = (x: number, y: number, z = 0): Vec3 => {
    const a = (tilt * Math.PI) / 180;
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
  };
  // Far legs come first, because where two parts touch, the later one wins.
  const angles = STEPS[o.pose] ?? STEPS.stand!;
  const moving = o.pose === 'walk' || o.pose === 'run';
  const leg = (name: string, x: number, z: number, [a, b]: readonly [number, number], color: string, girth: number, start: number) => {
    const root = at(x, -h * 0.16, z);
    const half = (long + h * 0.34) / 2;
    const knee = toward(root, a - 90 + tilt, half);
    const foot = toward(knee, b - 90 + tilt, half);
    return tube(name, color, [root, knee, foot], thick * girth, thick * 0.85, { weight: 1.15, ...(moving && { move: swing(root, o.pose === 'run' ? 13 : 9, start) }) });
  };
  pieces.push(leg('far front leg', w * 0.3, -d * 0.36, angles[1]!, far, 1.35, 0.5), leg('far hind leg', -w * 0.34, -d * 0.36, angles[3]!, far, 1.7, 0));
  pieces.push(...tailPiece(o, ...(at(-w * 0.47, h * 0.18).slice(0, 2) as [number, number]), h, ground));
  // A long body needs a chest and a rump, a round one is a single ball.
  const slender = w / h > 1.9;
  pieces.push(ball('body', o.color, at(0, 0), slender ? [w * 0.98, h * 0.94, d] : [w * 1.06, h * 1.04, d * 1.05], tilt));
  if (slender) pieces.push(ball('chest', o.color, at(w * 0.31, h * 0.03), [h * 1.04, h * 1.04, d * 1.02], tilt), ball('rump', o.color, at(-w * 0.33, h * 0.03), [h * 0.98, h * 0.98, d], tilt));
  pieces.push(...backPieces(o, w, h), ...coatPieces(o, w, h, d));
  pieces.push(leg('near hind leg', -w * 0.33, d * 0.36, angles[2]!, o.color, 1.8, 0.5), leg('near front leg', w * 0.32, d * 0.36, angles[0]!, o.color, 1.4, 0));
  const root = at(w * 0.37, h * 0.16);
  const down = o.pose === 'graze';
  const nape = down ? toward(root, -52, Math.max(reach, 0.5 * (h / 2 + long))) : toward(root, lift + tilt * (o.pose === 'rear' ? 0.5 : 1), reach);
  const crown = down ? toward(nape, -60, o.head * 0.22) : toward(nape, lift * 0.4 + tilt * (o.pose === 'rear' ? 0.5 : 1), o.head * 0.22);
  if (o.mane === 'horse' && !down) {
    const back = (k: number, out: number) => toward(toward(root, lift + tilt, reach * k), lift + tilt + 90, slim + out);
    pieces.push(panel('mane', o.second || o.color, [back(0.02, 0.02), back(0.5, -0.04), back(1.05, -0.02), toward(crown, 80, o.head * 0.62), back(1.1, 0.24), back(0.6, 0.24), back(0.1, 0.2)], { smooth: true, weight: 1.4 }));
  }
  if (reach > 0.05) pieces.push(tube('neck', o.color, [root, nape], Math.min(h * 0.42, slim * 1.75), slim, { weight: 1.1 }));
  pieces.push(...headPieces(down ? { ...o, snout: [o.snout[0]!, o.snout[1]!, Math.min(o.snout[2]!, -30) - 14] } : o, crown, o.pose === 'rear' ? 12 : tilt * 0.5));
  return { pieces, head: { at: toward(crown, 100, o.head * 0.12), size: o.head }, back: at(-w * 0.04, h * 0.44), hand: toward(crown, o.snout[2]!, o.head * 0.5 + o.snout[0]!), ground: o.pose === 'jump' ? ground - 0.3 : o.pose === 'rear' ? -w * 0.33 * Math.sin((48 * Math.PI) / 180) - long - h * 0.3 : ground };
}

/** Sitting like a dog, or lying on the ground. */
function resting(o: Beast): Model {
  const [w, h] = o.body as [number, number];
  const [long, thick] = o.legs as [number, number];
  const [reach, lift, slim] = o.neck as [number, number, number];
  const far = shade(o.color);
  const d = h * 0.74;
  const pieces: Piece[] = [];
  if (o.pose === 'sit') {
    const ground = -h * 0.72;
    const top: Vec3 = [w * 0.2, ground + long * 0.62 + h * 0.75, 0];
    const hip: Vec3 = [-w * 0.2, ground + h * 0.42, 0];
    const slope = (Math.atan2(top[1] - hip[1], top[0] - hip[0]) * 180) / Math.PI;
    const size = Math.hypot(top[0] - hip[0], top[1] - hip[1]);
    pieces.push(...tailPiece({ ...o, tail: o.tail === 'long' ? 'long' : o.tail }, hip[0] - h * 0.32, ground + 0.3, h, ground));
    pieces.push(tube('far front leg', far, [[top[0] + 0.06, top[1] - 0.2, -d * 0.34], [top[0] + 0.2, ground + 0.6, -d * 0.34], [top[0] + 0.24, ground + 0.05, -d * 0.34]], thick * 1.3, thick * 0.9));
    pieces.push(ball('body', o.color, [(top[0] + hip[0]) / 2, (top[1] + hip[1]) / 2], [size + h * 0.95, h * 0.96, d], slope));
    const middle: Point = [(top[0] + hip[0]) / 2, (top[1] + hip[1]) / 2];
    pieces.push(...tilted([...backPieces(o, size + h * 0.95, h * 0.96), ...coatPieces(o, size + h * 0.95, h * 0.96, d)], slope, middle));
    pieces.push(ball('haunch', shade(o.color, 0.85), [hip[0] + 0.08, ground + h * 0.4, d * 0.3], [h * 0.95, h * 0.78, d * 0.6], 12));
    pieces.push(tube('hind foot', o.color, [[hip[0] + 0.1, ground + 0.08, d * 0.5], [hip[0] + 0.62, ground + 0.07, d * 0.5]], thick * 0.9));
    pieces.push(tube('near front leg', o.color, [[top[0] + 0.02, top[1] - 0.22, d * 0.36], [top[0] + 0.1, ground + 0.6, d * 0.36], [top[0] + 0.12, ground + 0.05, d * 0.36]], thick * 1.4, thick * 0.95, { weight: 1.1 }));
    const nape = toward(top, Math.max(lift, 55), reach + h * 0.2);
    pieces.push(tube('neck', o.color, [toward(top, 180, 0.05), nape], Math.min(h * 0.42, slim * 1.8), slim * 1.05));
    const crown = toward(nape, 40, o.head * 0.2);
    pieces.push(...headPieces(o, crown, 6));
    return { pieces, head: { at: toward(crown, 100, o.head * 0.12), size: o.head }, back: [hip[0], hip[1] + h * 0.6, 0], hand: toward(crown, o.snout[2]!, o.head * 0.5 + o.snout[0]!), ground };
  }
  const ground = -h * 0.5;
  const asleep = o.pose === 'sleep';
  pieces.push(...tailPiece(o, -w * 0.46, -h * 0.1, h, ground));
  pieces.push(tube('far front leg', far, [[w * 0.3, -h * 0.2, -d * 0.4], [w * 0.52, ground + 0.12, -d * 0.4], [w * 0.52 + long * 0.55, ground + 0.1, -d * 0.4]], thick * 1.3, thick));
  pieces.push(ball('body', o.color, [0, 0], [w * 1.02, h, d]), ball('chest', o.color, [w * 0.3, h * 0.04], [h, h * 1.04, d]));
  pieces.push(...backPieces(o, w, h), ...coatPieces(o, w, h, d), ball('haunch', shade(o.color, 0.85), [-w * 0.3, -h * 0.12, d * 0.34], [h * 0.98, h * 0.72, d * 0.5], 10));
  pieces.push(tube('hind foot', o.color, [[-w * 0.24, ground + 0.08, d * 0.55], [-w * 0.24 + 0.55, ground + 0.07, d * 0.55]], thick * 0.9));
  pieces.push(tube('near front leg', o.color, [[w * 0.3, -h * 0.2, d * 0.42], [w * 0.44, ground + 0.12, d * 0.46], [w * 0.44 + long * 0.55, ground + 0.1, d * 0.46]], thick * 1.4, thick, { weight: 1.1 }));
  const root: Vec3 = [w * 0.37, h * 0.14, 0];
  const nape = toward(root, asleep ? -12 : Math.max(lift, 50), Math.max(reach, 0.2));
  pieces.push(tube('neck', o.color, [root, nape], Math.min(h * 0.4, slim * 1.7), slim));
  const crown: Vec3 = asleep ? [nape[0] + o.head * 0.2, Math.max(ground + o.head * 0.48, nape[1]), d * 0.2] : toward(nape, 30, o.head * 0.2);
  pieces.push(...headPieces(asleep ? { ...o, accent: shade(o.color, 0.7) } : o, crown, asleep ? 8 : 4));
  return { pieces, head: { at: toward(crown, 100, o.head * 0.12), size: o.head }, back: [-w * 0.05, h * 0.46, 0], hand: toward(crown, 0, o.head), ground };
}
