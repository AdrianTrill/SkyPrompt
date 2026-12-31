// Buildings, trees and flowers, seen from the front.
import { rotor } from './craft.ts';
import { ball, blob, box, cone, isColor, panel, ring, shade, smooth, strip, swing, toward, tube, type Model, type Piece, type Point } from './pen.ts';
import { RecipeError } from './sketch.ts';

const flat = (points: readonly (readonly [number, number])[], z = 0): Point[] => points.map(([x, y]) => [x, y, z]);

export const buildingDefaults = {
  // Every block: middle, width, height, roof, color, and if wanted how many windows across and up, and its foot height.
  // Roofs: gable, flat, hip, cone, dome, onion, spire, crenel, steps, pagoda, none
  block: [['0', '2.4', '1.6', 'gable', 'cream', '2', '1']],
  door: [0, 0.5, 0.85], // middle, width, height. Height 0 for none
  extra: 'none', // chimney, cross, redcross, moon, star, flag, clock, rotor, bell, columns, awning
  roof: 'red',
  second: 'cyan', // windows
  accent: 'blue', // door, extra
};
export type Building = typeof buildingDefaults;

export function building(o: Building): Model {
  const pieces: Piece[] = [];
  let peak: Point = [0, 0];
  for (const words of o.block as string[][]) {
    const [x, w, h] = words.slice(0, 3).map(Number) as [number, number, number];
    const [roof = 'flat', color = 'cream', across = '0', up = '0', foot = '0'] = words.slice(3);
    if (![x, w, h, Number(across), Number(up), Number(foot)].every(Number.isFinite) || !isColor(color) || w <= 0 || h <= 0 || w > 20 || h > 20) throw new RecipeError('a block needs middle, width, height, roof and color');
    const base = Number(foot);
    const top = base + h;
    let tip = top;
    // A long wall gets a second one behind it, so that it looks solid when the camera moves.
    pieces.push(panel('wall', color, flat([[x - w / 2, base], [x - w / 2, top], [x + w / 2, top], [x + w / 2, base]])));
    switch (roof) {
      case 'gable': tip = top + w * 0.42; pieces.push(panel('roof', o.roof, flat([[x - w * 0.58, top], [x, tip], [x + w * 0.58, top]], 0.05))); break;
      case 'hip': tip = top + w * 0.28; pieces.push(panel('roof', o.roof, flat([[x - w * 0.58, top], [x - w * 0.34, tip], [x + w * 0.34, tip], [x + w * 0.58, top]], 0.05))); break;
      case 'cone': tip = top + w * 1.15; pieces.push(cone('roof', o.roof, [x, top], [x, tip], w * 0.64, { weight: 1.1 })); break;
      case 'spire': tip = top + w * 2.4; pieces.push(panel('spire', o.roof, flat([[x - w * 0.5, top], [x, tip], [x + w * 0.5, top]], 0.05), { weight: 1.1 })); break;
      case 'dome': tip = top + w * 0.5; pieces.push(panel('dome', o.roof, flat([[x - w * 0.5, top], [x - w * 0.46, top + w * 0.22], [x - w * 0.25, top + w * 0.43], [x, top + w * 0.5], [x + w * 0.25, top + w * 0.43], [x + w * 0.46, top + w * 0.22], [x + w * 0.5, top]], 0.05))); break;
      case 'onion': tip = top + w * 1.05; pieces.push(panel('dome', o.roof, flat([[x - w * 0.36, top], [x - w * 0.58, top + w * 0.3], [x - w * 0.36, top + w * 0.62], [x, tip], [x + w * 0.36, top + w * 0.62], [x + w * 0.58, top + w * 0.3], [x + w * 0.36, top]], 0.05), { smooth: true })); break;
      case 'crenel': {
        const count = Math.max(2, Math.round(w / 0.42));
        const step = w / (count - 0.45);
        tip = top + 0.26;
        pieces.push(panel('battlements', color, flat([[x - w / 2, top], [x - w / 2, tip], [x - w / 2 + step * 0.55, tip], [x - w / 2 + step * 0.55, top]]), { copies: { count, step: [step, 0, 0] }, weight: 1.2 }));
        break;
      }
      case 'steps': for (let k = 0; k < 3; k++) pieces.push(panel('step', color, flat([[x - w * (0.4 - k * 0.12), tip], [x - w * (0.4 - k * 0.12), tip + h * 0.16], [x + w * (0.4 - k * 0.12), tip + h * 0.16], [x + w * (0.4 - k * 0.12), tip]]))), (tip += h * 0.16); break;
      case 'pagoda': tip = top + w * 0.3; pieces.push(panel('roof', o.roof, flat([[x - w * 0.82, top + w * 0.1], [x - w * 0.6, top - w * 0.02], [x + w * 0.6, top - w * 0.02], [x + w * 0.82, top + w * 0.1], [x + w * 0.42, top + w * 0.14], [x + w * 0.2, tip], [x - w * 0.2, tip], [x - w * 0.42, top + w * 0.14]], 0.05), { weight: 1.2 })); break;
      case 'flat': case 'none': break;
      default: throw new RecipeError(`a roof can't be "${roof}"`);
    }
    if (tip >= (peak[1] || 0)) peak = [x, tip];
    const [cols, rows] = [Math.min(8, Number(across)), Math.min(10, Number(up))];
    if (cols > 0 && rows > 0) {
      const door = o.door[2]! > 0 && base === 0 && Math.abs(o.door[0]! - x) < w / 2 ? Math.min(h * 0.6, o.door[2]!) : 0;
      const [dx, dy] = [w / cols, (h - door * 0.75) / rows];
      const [ww, wh] = [Math.min(0.42, dx * 0.5), Math.min(0.5, dy * 0.52)];
      for (let r = 0; r < rows; r++) {
        const [cx, cy] = [x - w / 2 + dx / 2, base + door * 0.75 + dy * (r + 0.5)];
        pieces.push(panel('windows', o.second, flat([[cx - ww / 2, cy - wh / 2], [cx - ww / 2, cy + wh / 2], [cx + ww / 2, cy + wh / 2], [cx + ww / 2, cy - wh / 2]], 0.08), { ...(cols > 1 && { copies: { count: cols, step: [dx, 0, 0] } }), weight: 1.4 }));
      }
    }
  }
  const [dx, dw, dh] = o.door as [number, number, number];
  if (dh > 0) pieces.push(panel('door', o.accent, flat([[dx - dw / 2, 0], [dx - dw / 2, dh * 0.72], [dx - dw * 0.3, dh * 0.94], [dx, dh], [dx + dw * 0.3, dh * 0.94], [dx + dw / 2, dh * 0.72], [dx + dw / 2, 0]], 0.1), { weight: 1.3 }));
  const [px, py] = peak;
  switch (o.extra) {
    case 'chimney': {
      const [x, w, h] = (o.block as string[][])[0]!.map(Number) as [number, number, number];
      pieces.unshift(panel('chimney', 'rust', flat([[x + w * 0.22, h + w * 0.02], [x + w * 0.22, h + w * 0.5], [x + w * 0.36, h + w * 0.5], [x + w * 0.36, h + w * 0.02]], -0.2), {}));
      pieces.push( ...[0, 1, 2].map((k) => ball('smoke', 'silver', [x + w * (0.31 + k * 0.07), h + w * (0.62 + k * 0.15)], [0.26 + k * 0.12, 0.22 + k * 0.09, 0.2], 0, { weight: 1, move: { type: 'pulse', growth: 0.14, start: k / 3 } })));
      break;
    }
    case 'cross': pieces.push(box('cross', 'gold', [px, py + 0.3], [0.1, 0.62, 0.08], 0, { weight: 2 }), box('cross bar', 'gold', [px, py + 0.4], [0.4, 0.1, 0.08], 0, { weight: 2 })); break;
    case 'moon': pieces.push(ring('crescent', 'gold', [px, py + 0.26], 0.2, 0.1, { arc: [70, 340], weight: 2 })); break;
    case 'star': pieces.push(star('star', 'gold', [px, py + 0.24, 0.05], 0.3)); break;
    case 'flag': pieces.push(tube('flag pole', 'white', [[px, py], [px, py + 0.95]], 0, 0, { weight: 2 }), panel('flag', o.accent, flat([[px, py + 0.95], [px + 0.62, py + 0.78], [px, py + 0.56]]), { weight: 1.7, move: swing([px, py + 0.76], 7) })); break;
    case 'clock': {
      const [x, , h, , , , , foot = 0] = (o.block as string[][]).at(-1)!.map(Number) as number[];
      const y = foot + h! - 0.42;
      pieces.push(ball('clock', 'white', [x!, y, 0.1], [0.6, 0.6, 0.06], 0, { weight: 1.6 }), tube('hour hand', 'black', [[x!, y, 0.16], [x! + 0.13, y + 0.06, 0.16]], 0.03, 0.03, { weight: 2.4 }), tube('minute hand', 'black', [[x!, y, 0.16], [x!, y + 0.22, 0.16]], 0.03, 0.03, { weight: 2.4 }));
      break;
    }
    case 'rotor': pieces.push(rotor(o.accent, [px, py - 0.35, 0.35], 1.7, 4, 0.2), ball('hub', 'gold', [px, py - 0.35, 0.4], [0.3, 0.3, 0.14], 0, { weight: 1.7 })); break;
    case 'columns': {
      const [x, w, h] = (o.block as string[][])[0]!.map(Number) as [number, number, number];
      pieces.push(panel('columns', o.accent, flat([[x - w * 0.45, 0], [x - w * 0.45, h], [x - w * 0.37, h], [x - w * 0.37, 0]], 0.12), { copies: { count: 6, step: [w * 0.164, 0, 0] }, weight: 1.6 }), panel('stairs', o.accent, flat([[x - w * 0.62, -0.26], [x - w * 0.56, 0], [x + w * 0.56, 0], [x + w * 0.62, -0.26]]), { weight: 1.2 }));
      break;
    }
    case 'redcross': {
      const [x, , h] = (o.block as string[][])[0]!.map(Number) as [number, number, number];
      const y = h - 0.42;
      pieces.push(ball('sign', 'white', [x, y, 0.12], [0.86, 0.86, 0.06], 0, { weight: 1.5 }), box('cross', 'red', [x, y, 0.2], [0.2, 0.62, 0.06], 0, { weight: 2 }), box('cross bar', 'red', [x, y, 0.2], [0.62, 0.2, 0.06], 0, { weight: 2 }));
      break;
    }
    case 'bell': {
      const [x, w, h, , , , , foot = 0] = (o.block as string[][]).at(-1)!.map(Number) as number[];
      const y = foot! + h! * 0.5;
      const s = Math.min(w!, h!) * 0.36;
      pieces.push(panel('opening', 'navy', flat([[x! - s, y - s], [x! - s, y + s * 0.7], [x!, y + s * 1.3], [x! + s, y + s * 0.7], [x! + s, y - s]], 0.08), { weight: 1.2 }), panel('bell', 'gold', flat([[x! - s * 0.7, y - s * 0.6], [x! - s * 0.4, y + s * 0.6], [x! + s * 0.4, y + s * 0.6], [x! + s * 0.7, y - s * 0.6]], 0.16), { weight: 2, move: swing([x!, y + s * 0.8], 14) }));
      break;
    }
    case 'awning': {
      const [x, w, h] = (o.block as string[][])[0]!.map(Number) as [number, number, number];
      const step = (w * 1.16) / 7;
      for (const [k, color] of [[0, o.roof], [1, 'white']] as const) {
        const left = x - w * 0.58 + k * step;
        pieces.push(panel('awning', color, flat([[left, h * 0.62], [left + step * 0.08, h * 0.82], [left + step * 0.92, h * 0.82], [left + step, h * 0.62], [left + step / 2, h * 0.55]], 0.2), { copies: { count: 4 - k, step: [2 * step, 0, 0] }, weight: 1.5 }));
      }
      break;
    }
  }
  pieces.push(tube('ground', 'forest', [[-1.9, -0.03], [1.9, -0.03]], 0, 0, { weight: 1.2 }));
  return { pieces, head: { at: [px, py - 0.2, 0], size: 1 }, back: [px, py, 0], hand: [1.4, 0.8, 0], ground: 0 };
}

/** A star with five points. */
export function star(name: string, color: string, at: Point, radius: number, inner = 0.42): Piece {
  const corners = Array.from({ length: 10 }, (_, k) => toward(at, 90 + k * 36, k % 2 ? radius * inner : radius));
  return panel(name, color, corners, { weight: 1.6 });
}

/** A small wooden house with a ladder, for the crown of a tree. */
const treeHouse = ([x, y, z]: Point, w: number): Piece[] => [
  panel('house', 'tan', flat([[x - w * 0.42, y], [x - w * 0.42, y + w * 0.6], [x + w * 0.42, y + w * 0.6], [x + w * 0.42, y]], z! + 0.1), { weight: 1.6 }),
  panel('roof', 'red', flat([[x - w * 0.56, y + w * 0.58], [x, y + w], [x + w * 0.56, y + w * 0.58]], z! + 0.14), { weight: 1.7 }),
  ball('window', 'yellow', [x + w * 0.18, y + w * 0.34, z! + 0.2], [w * 0.24, w * 0.24, 0.06], 0, { weight: 2 }),
  panel('door', 'brown', flat([[x - w * 0.28, y], [x - w * 0.28, y + w * 0.42], [x - w * 0.04, y + w * 0.42], [x - w * 0.04, y]], z! + 0.2), { weight: 1.9 }),
  tube('ladder', 'yellow', [[x - w * 0.26, y, z! + 0.1], [x - w * 0.3, 0, z! + 0.1]], 0, 0, { copies: { count: 2, step: [w * 0.22, 0, 0] }, weight: 1.8 }),
];

export const treeDefaults = {
  crown: 'round', // pine, palm, willow, bare, tall, cloud, umbrella, heart, bush
  size: [2.4, 2.2], // width and height of the crown
  trunk: [1.1, 0.16], // height and radius
  extra: 'none', // fruit, blossom, snow, lights, swing, nest, house, island
  color: 'green',
  second: 'red', // fruit, blossom
  accent: 'brown', // trunk
};
export type Tree = typeof treeDefaults;

export function tree(o: Tree): Model {
  const [w, h] = o.size as [number, number];
  const [tall, thick] = o.trunk as [number, number];
  const pieces: Piece[] = [];
  const middle = o.crown === 'bush' ? h * 0.42 : tall + h * 0.46;
  const trunk = (points: Point[]) => pieces.push(tube('trunk', o.accent, points, thick * 1.35, thick * 0.8, { weight: 1.2 }));
  const spots: Point[] = [[-0.28, 0.16], [0.02, 0.32], [0.29, 0.12], [-0.14, -0.1], [0.16, -0.14], [-0.34, -0.12], [0.36, -0.14], [0.14, 0.18]].map(([x, y]) => [x! * w, middle + y! * h, w * 0.3]);
  switch (o.crown) {
    case 'pine': {
      trunk([[0, 0], [0, tall + h * 0.02]]);
      for (let k = 0; k < 3; k++) {
        const [low, r] = [tall + h * (0.27 * k), w * (0.5 - k * 0.13)];
        pieces.push(panel('branches', k % 2 ? shade(o.color, 0.82) : o.color, flat([[-r, low], [-r * 0.36, low + h * 0.22], [0, low + h * 0.46], [r * 0.36, low + h * 0.22], [r, low], [r * 0.5, low + h * 0.03], [0, low - h * 0.02], [-r * 0.5, low + h * 0.03]], 0.2), {}));
        if (o.extra === 'snow') pieces.push(panel('snow', 'white', flat([[-r * 0.62, low + h * 0.1], [-r * 0.36, low + h * 0.24], [0, low + h * 0.47], [r * 0.36, low + h * 0.24], [r * 0.62, low + h * 0.1], [r * 0.2, low + h * 0.24], [0, low + h * 0.18], [-r * 0.2, low + h * 0.24]], 0.2), { weight: 1.2 }));
      }
      if (o.extra === 'lights') pieces.push(star('star', 'gold', [0, tall + h * 1.06, 0.1], 0.36), ...[[-0.26, 0.1], [0.12, 0.06], [0.34, 0.03], [-0.12, 0.36], [0.17, 0.34], [-0.02, 0.62], [-0.05, 0.16], [0.08, 0.5]].map(([x, y], i) => ball('bauble', ['red', 'gold', 'blue', 'magenta'][i % 4]!, [x! * w, tall + y! * h, 0.3], [0.22, 0.22, 0.14], 0, { weight: 1.8 })));
      break;
    }
    case 'palm': {
      const top: Point = [0.35, tall + h * 0.5];
      trunk([[0, 0], [0.05, tall * 0.7], top]);
      for (const a of [-28, 6, 42, 90, 138, 174, 208]) pieces.push(panel('leaf', a % 4 ? shade(o.color, 0.84) : o.color, [top, toward(toward(top, a + 26, w * 0.26), a + 90, 0.12), toward(top, a - 6 * Math.sign(Math.cos((a * Math.PI) / 180)), w * 0.62), toward(toward(top, a + 6, w * 0.26), a - 90, 0.08)], { smooth: true, weight: 1.2, move: swing(top, 4, (a + 30) / 400) }));
      if (o.extra === 'fruit') pieces.push(...[-0.16, 0.06, 0.22].map((x) => ball('coconut', o.second, [top[0] + x, top[1] - 0.16, 0.2], [0.26, 0.28, 0.2], 0, { weight: 1.7 })));
      if (o.extra === 'island') pieces.push(panel('sand', 'tan', flat([[-1.6, -0.34], [-0.9, 0.02], [0, 0.16], [0.9, 0.02], [1.6, -0.34]], 0.05), { smooth: true }), panel('sea', 'blue', flat([[-2.2, -0.75], [-2.3, -0.36], [2.3, -0.36], [2.2, -0.75]])), tube('waves', 'white', [-2.1, -1.2, -0.4, 0.4, 1.2, 2.1].map((x, i): Point => [x, -0.42 + (i % 2 ? 0.07 : -0.03), 0.1]), 0, 0, { weight: 1.6, move: { type: 'slide', axis: [1, 0, 0], distance: 0.12 } }));
      return { pieces, head: { at: [top[0], top[1] + 0.3, 0], size: 0.8 }, back: [top[0], top[1], 0], hand: [w * 0.5, tall, 0], ground: o.extra === 'island' ? -0.7 : 0 };
    }
    case 'willow':
      trunk([[0, 0], [0.05, tall], [0, tall + h * 0.5]]);
      pieces.push(ball('crown', o.color, [0, tall + h * 0.72], [w, h * 0.62, w * 0.6]));
      for (let k = 0; k < 9; k++) {
        const x = (k / 8 - 0.5) * w * 1.02;
        pieces.push(tube('hanging branch', k % 2 ? shade(o.color, 0.8) : o.color, [[x * 0.92, tall + h * 0.74, 0.1], [x * 1.06, tall + h * 0.4, 0.14], [x * 1.08, tall + h * (0.05 + 0.1 * (k % 3)), 0.14]], 0.07, 0.04, { weight: 1.2, move: swing([x * 0.92, tall + h * 0.74, 0.1], 4, (k % 4) / 4) }));
      }
      break;
    case 'bare':
      trunk([[0, 0], [0.04, tall], [0, tall + h * 0.4]]);
      for (const [y, a, l] of [[0.1, 150, 0.5], [0.2, 36, 0.52], [0.34, 122, 0.55], [0.38, 62, 0.58], [0.3, 172, 0.3], [0.28, 12, 0.34]] as const) {
        const root: Point = [0, tall + h * y];
        const end = toward(root, a, l * h);
        pieces.push(tube('branch', o.accent, [root, toward(root, a - 6, l * h * 0.5), end], thick * 0.7, 0.04, { weight: 1.3 }), tube('twig', o.accent, [toward(root, a, l * h * 0.55), toward(toward(root, a, l * h * 0.55), a + 40, l * h * 0.4)], 0.04, 0.03, { weight: 1.4 }));
      }
      break;
    case 'tall': trunk([[0, 0], [0, tall + 0.2]]), pieces.push(panel('crown', o.color, flat([[-w * 0.24, tall], [-w * 0.32, tall + h * 0.3], [-w * 0.2, tall + h * 0.7], [0, tall + h * 1.1], [w * 0.2, tall + h * 0.7], [w * 0.32, tall + h * 0.3], [w * 0.24, tall]]), { smooth: true })); break;
    case 'umbrella': trunk([[0, 0], [0.08, tall], [-0.05, tall + h * 0.3]]), pieces.push(tube('branch', o.accent, [[0, tall], [w * 0.3, tall + h * 0.4]], thick * 0.6), tube('branch', o.accent, [[0, tall * 0.9], [-w * 0.3, tall + h * 0.4]], thick * 0.6), ball('crown', o.color, [0, tall + h * 0.5], [w * 1.3, h * 0.34, w * 0.7]), ball('crown', shade(o.color, 0.85), [-w * 0.3, tall + h * 0.36], [w * 0.7, h * 0.22, w * 0.5])); break;
    case 'cloud': trunk([[0, 0], [0.4, tall * 0.5], [-0.2, tall], [0.15, tall + h * 0.5]]), pieces.push(tube('branch', o.accent, [[0, tall * 0.85], [-w * 0.36, tall + h * 0.1]], thick * 0.6), ball('leaves', o.color, [0.15, tall + h * 0.62], [w * 0.7, h * 0.34, w * 0.4]), ball('leaves', o.color, [-w * 0.4, tall + h * 0.2], [w * 0.56, h * 0.26, w * 0.36]), ball('leaves', o.color, [w * 0.42, tall + h * 0.26], [w * 0.5, h * 0.24, w * 0.36]), panel('pot', o.second, flat([[-0.7, 0], [-0.55, -0.42], [0.55, -0.42], [0.7, 0]]), { weight: 1.2 })); break;
    case 'heart': trunk([[0, 0], [0, tall + h * 0.2]]), pieces.push(panel('crown', o.color, flat([[0, tall], [-w * 0.42, tall + h * 0.44], [-w * 0.48, tall + h * 0.8], [-w * 0.25, tall + h], [0, tall + h * 0.8], [w * 0.25, tall + h], [w * 0.48, tall + h * 0.8], [w * 0.42, tall + h * 0.44]]), { smooth: true })); break;
    case 'bush': pieces.push(ball('leaves', o.color, [0, h * 0.4], [w, h * 0.9, w * 0.6]), ball('leaves', shade(o.color, 0.85), [-w * 0.4, h * 0.26], [w * 0.6, h * 0.6, w * 0.4]), ball('leaves', shade(o.color, 0.85), [w * 0.4, h * 0.28], [w * 0.62, h * 0.62, w * 0.4])); break;
    default: trunk([[0, 0], [0, tall + h * 0.3]]), pieces.push(tube('branch', o.accent, [[0, tall * 0.8], [w * 0.24, tall + h * 0.2]], thick * 0.6), ball('leaves', shade(o.color, 0.85), [-w * 0.28, tall + h * 0.32], [w * 0.62, h * 0.56, w * 0.5]), ball('leaves', shade(o.color, 0.85), [w * 0.29, tall + h * 0.34], [w * 0.62, h * 0.58, w * 0.5]), ball('leaves', o.color, [0, tall + h * 0.58], [w * 0.8, h * 0.82, w * 0.66]));
  }
  if (o.crown !== 'pine') {
    if (o.extra === 'fruit') for (const p of spots) pieces.push(ball('fruit', o.second, p, [0.24, 0.25, 0.16], 0, { weight: 1.8 }));
    if (o.extra === 'blossom') for (const [x, y] of [...spots, [-0.42 * w, middle + 0.02], [0.44 * w, middle + 0.05], [0, middle + 0.46 * h]] as Point[]) pieces.push(ball('blossom', o.second, [x, y, w * 0.34], [0.42, 0.36, 0.14], 0, { weight: 1.2 }));
  }
  if (o.extra === 'house') pieces.push(...treeHouse([0, tall + h * 0.3, w * 0.4], w * 0.5));
  if (o.extra === 'swing') pieces.push(tube('ropes', 'white', [[w * 0.2, tall + h * 0.12, 0.3], [w * 0.2, 0.42, 0.3]], 0, 0, { copies: { count: 2, step: [w * 0.22, 0, 0] }, weight: 1.8 }), box('seat', o.second, [w * 0.31, 0.4, 0.3], [w * 0.3, 0.09, 0.2], 0, { weight: 1.8 }));
  if (o.extra === 'nest') pieces.push(ball('nest', 'tan', [-w * 0.2, tall + h * 0.3, w * 0.4], [0.6, 0.3, 0.3], 0, { weight: 1.7 }), ball('eggs', 'white', [-w * 0.28, tall + h * 0.4, w * 0.42], [0.16, 0.2, 0.12], 0, { copies: { count: 3, step: [0.17, 0, 0] }, weight: 2 }));
  return { pieces, head: { at: [0, tall + h * 0.85, 0], size: w * 0.7 }, back: [0, tall + h, 0], hand: [w * 0.5, tall + h * 0.3, 0], ground: 0 };
}

export const flowerDefaults = {
  petals: [8, 0.95, 0.42], // number, length, width
  layers: 1, // up to 3
  form: 'open', // cup, bell, spiral, puff, spike
  center: 0.5, // size
  stem: 1.8,
  leaves: 'wide', // long, none, pads
  color: 'red',
  second: 'yellow', // center
  accent: 'green', // stem and leaves
};
export type Flower = typeof flowerDefaults;

export function flower(o: Flower): Model {
  const [count, long, wide] = o.petals as [number, number, number];
  const n = Math.max(3, Math.min(20, Math.round(count)));
  const pieces: Piece[] = [];
  const at: Point = [0, 0, 0.15];
  if (o.stem > 0) pieces.push(strip('stem', o.accent, [[0, -0.1], [0.06, -o.stem * 0.6], [0, -o.stem - long * 0.6]], [0.16, 0.18, 0.2], {}));
  const y = -o.stem * 0.55 - long * 0.5;
  if (o.leaves === 'wide' && o.stem > 0) pieces.push(panel('leaf', o.accent, flat([[0.03, y], [0.45, y + 0.4], [1.0, y + 0.42], [0.62, y + 0.06]], 0.05), { smooth: true }), panel('leaf', shade(o.accent, 0.85), flat([[0, y - 0.3], [-0.42, y + 0.08], [-0.98, y + 0.12], [-0.6, y - 0.26]], 0.05), { smooth: true }));
  if (o.leaves === 'long' && o.stem > 0) for (const [s, h] of [[1, 1.1], [-1, 0.9]] as const) pieces.push(panel('leaf', s > 0 ? o.accent : shade(o.accent, 0.85), flat([[0, -o.stem - long * 0.6], [s * 0.42, -o.stem * 0.9 + h * 0.3], [s * 0.62, -o.stem - long * 0.6 + h * o.stem * 0.7], [s * 0.2, -o.stem * 0.9 + h * 0.12]], 0.05), { smooth: true }));
  if (o.leaves === 'pads') pieces.push(ball('leaf', o.accent, [0, -long * 0.6, -0.2], [long * 3.4, long * 0.44, 0.1]), tube('water', 'cyan', [-1.8, -1.1, -0.4, 0.4, 1.1, 1.8].map((x, i): Point => [x, -long * 0.9 + (i % 2 ? 0.05 : -0.05)]), 0, 0, { weight: 1.5 }));
  switch (o.form) {
    case 'cup':
      pieces.push(panel('back petal', shade(o.color, 0.72), flat([[-wide * 1.0, 0.2], [-wide * 0.9, long * 1.05], [0, long * 1.35], [wide * 0.9, long * 1.05], [wide * 1.0, 0.2]], -0.08), { weight: 1.1 }), panel('petals', o.color, flat([[-0.05, -0.12], [-wide * 1.25, 0.18], [-wide * 1.3, long * 0.8], [-wide * 0.9, long * 1.2], [-wide * 0.34, long * 0.62]], 0.02), { mirror: 'x', smooth: true }), panel('front petal', shade(o.color, 0.88), flat([[0, -0.16], [-wide * 0.72, 0.24], [-wide * 0.5, long * 0.72], [0, long * 1.05], [wide * 0.5, long * 0.72], [wide * 0.72, 0.24]], 0.1), { smooth: true, weight: 1.1 }));
      break;
    case 'bell':
      for (const [x, s, k] of [[-0.75, 0.9, 0], [-0.3, 1, 1], [0.2, 1, 2], [0.68, 0.9, 3]] as const) pieces.push(tube('stalk', o.accent, [[x * 0.6, 0.3 - k * 0.02], [x, 0.24], [x, 0.02]], 0.04, 0.04, { weight: 1.3 }), panel('bell', o.color, flat([[x - 0.1, 0.05], [x - wide * 0.55 * s, -long * 0.42 * s], [x - wide * 0.8 * s, -long * 0.8 * s], [x, -long * 0.66 * s], [x + wide * 0.8 * s, -long * 0.8 * s], [x + wide * 0.55 * s, -long * 0.42 * s], [x + 0.1, 0.05]], 0.1), { smooth: true, weight: 1.2, move: swing([x, 0.05, 0.1], 6, k / 4) }));
      break;
    case 'spiral':
      // A rose: every ring of petals is smaller, and turned a little.
      for (const [s, from, light] of [[1, 90, 0.85], [0.74, 126, 1], [0.5, 95, 0.85]] as const)
        for (let k = 0; k < 5; k++) pieces.push(blob('petal', shade(o.color, light - (k % 2) * 0.1), toward([0, 0], from + k * 72, long * 0.62 * s), [long * 1.02 * s, long * 1.12 * s], from + k * 72));
      pieces.push(blob('middle', o.color, [0, 0], [long * 0.66, long * 0.64]), ring('fold', o.second, [0, 0, 0.06], long * 0.18, 0, { arc: [40, 330], weight: 1.6 }));
      break;
    case 'puff':
      for (let k = 0; k < 22; k++) {
        const [a, r] = [k * 137.5, 0.35 + 0.65 * Math.sqrt((k + 0.5) / 22)];
        const end = toward(at, a, long * r, 0.1);
        pieces.push(tube('seed', o.color, [at, end], 0, 0, { weight: 1.2 }), ball('tuft', o.color, end, [0.24, 0.24, 0.1], 0, { weight: 1.4 }));
      }
      break;
    case 'spike':
      for (let k = 0; k < 9; k++) pieces.push(ball('blossom', k % 2 ? o.color : shade(o.color, 0.8), [k % 2 ? 0.16 : -0.16, k * long * 0.24 - 0.2, 0.05], [wide * (1.25 - k * 0.09), long * 0.36, 0.3], k % 2 ? 24 : -24, { weight: 1.1 }));
      break;
    default:
      for (let layer = Math.max(1, Math.min(3, o.layers)) - 1; layer >= 0; layer--) {
        const s = 1 - (Math.max(1, o.layers) - 1 - layer) * 0.32;
        const [root, end] = [o.center * 0.34, o.center * 0.34 + long * s];
        const turn = (layer % 2) * (180 / n);
        const petal = ([[0.14, 0], [0.42, 0.42], [0.46, 0.72], [0.24, 0.96], [0, 1], [-0.24, 0.96], [-0.46, 0.72], [-0.42, 0.42], [-0.14, 0]] as const).map(([x, y]): Point => toward(toward([0, 0], 90 + turn, root + (end - root) * y), turn, x * wide * s));
        pieces.push(smooth('petals', layer % 2 ? shade(o.color, 0.78) : o.color, petal, { copies: { count: n, center: [0, 0, 0], angle: 360 } }));
      }
      if (o.center > 0) pieces.push(blob('center', o.second, [0, 0], [o.center, o.center], 0, { weight: 1.2 }));
  }
  return { pieces, head: { at: [0, 0.2, 0], size: long }, back: [0, long, 0], hand: [long, 0, 0], ground: -o.stem - long * 0.6 };
}
