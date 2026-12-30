// The alphabet of the object kit: simple forms like "bottle" or "dome", and details like "wheels" or "steam" that
// adapt to what they are attached to. object.ts puts them together.
import { letters } from './letters.ts';
import { HATS, PROPS, SKETCHED_PROPS } from './people.ts';
import { ball, box, cone, hex, panel, place, ring, shade, spin, swing, toward, tube, type Extra, type Model, type Piece, type Point } from './pen.ts';
import { star } from './places.ts';
import { bounds, sketch } from './sketch.ts';

export type Corner = readonly [number, number];
/** Middle and size of a part, and how near it is. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}
export interface Look {
  color: string; // empty if nobody said it
  second: string;
  count: number; // 0 if nobody said it
}
export type Place = 'top' | 'bottom' | 'left' | 'right' | 'sides' | 'front' | 'back' | 'inside' | 'around';

/** What a detail knows about the part that it belongs to. */
export interface Parent {
  box: Box;
  color: string;
  /** How near its surface is to the audience at a point. */
  front(x: number, y: number): number;
  /** From where to where the part reaches at this height, or at this width. */
  across(y: number): Corner;
  along(x: number): Corner;
}

export interface Form {
  size: readonly [w: number, h: number]; // proportions, with the longer side 1
  color: string; // if nobody says one
  fit: number; // how large it is compared with what it belongs to
  at: Place; // where it goes if nobody says it
  outline: string;
  draw(box: Box, look: Look): Piece[];
}
export interface Detail {
  color: string;
  at: Place;
  /** Size 1 is normal, and `side` is -1 for left and 1 for right. */
  draw(parent: Parent, look: Look, size: number, where: Place, side: number, reach: number): Piece[];
}

/** Half an outline from the top to the bottom, in percent, or a whole one that starts with "=". "~" makes it smooth. */
export function corners(outline: string): { smooth: boolean; points: Corner[] } {
  const smooth = outline.includes('~');
  const whole = outline.includes('=');
  const points = outline.replace(/^[~=]+/, '').split(' ').map((p) => p.split(',').map(Number) as unknown as Corner);
  if (whole) return { smooth, points };
  return { smooth, points: [...points, ...points.filter(([x]) => x > 0).reverse().map(([x, y]) => [-x, y] as const)] };
}
const inBox = ({ x, y, w, h }: Box, points: readonly Corner[]): Corner[] => points.map(([a, b]) => [x + (a / 100) * w, y + (b / 100 - 0.5) * h]);
export const outlineOf = (form: Form, at: Box): Corner[] => inBox(at, corners(form.outline).points);

const flat = (points: readonly Corner[], z: number): Point[] => points.map(([x, y]) => [x, y, z]);
const filled = (name: string, color: string, at: Box, outline: string, extra: Extra = {}, dz = 0): Piece => {
  const { smooth, points } = corners(outline);
  return panel(name, color, flat(inBox(at, points), at.z + dz), { ...extra, smooth });
};
/** A smaller box inside another one, in shares of its size. */
const inner = (b: Box, x: number, y: number, w: number, h: number, dz = 0.06): Box => ({ x: b.x + x * b.w, y: b.y + y * b.h, w: b.w * w, h: b.h * h, z: b.z + dz });
const line = (name: string, color: string, points: readonly Corner[], z: number, radius = 0, extra: Extra = {}): Piece => tube(name, color, flat(points, z), radius, radius, { weight: 1.8, ...extra });

const RECT = '50,100 50,0';
const ROUND = '0,100 20,96 36,85 46,69 50,50 46,31 36,15 20,4 0,0';

const forms: Record<string, Form> = {};
/** A form that is one filled outline, perhaps with something in it. */
const form = (name: string, size: readonly [number, number], outline: string, { color = 'silver', fit = 0.5, at = 'front' as Place, more }: { color?: string; fit?: number; at?: Place; more?: (b: Box, look: Look) => Piece[] } = {}) => {
  forms[name] = { size, color, fit, at, outline, draw: (b, look) => [filled(name, look.color, b, outline), ...(more?.(b, look) ?? [])] };
};
const drawn = (name: string, size: readonly [number, number], draw: Form['draw'], { color = 'silver', fit = 0.5, at = 'front' as Place, outline = RECT } = {}) => {
  forms[name] = { size, color, fit, at, outline, draw };
};
const dark = (color: string) => shade(color, 0.7);

// Plain forms
form('box', [1, 0.7], RECT);
form('block', [1, 1], RECT);
form('pillow', [1, 0.62], '32,100 45,95 50,82 50,18 45,5 32,0');
form('triangle', [1, 0.87], '0,100 50,0');
form('roof', [1, 0.42], '0,100 50,0', { color: 'red', at: 'top', fit: 1.12 });
form('wedge', [1, 0.6], '=-50,0 50,100 50,0');
form('kite', [0.72, 1], '0,100 50,62 0,0', { color: 'red', more: (b, l) => [line('cross', l.second || 'white', [[b.x, b.y + b.h / 2], [b.x, b.y - b.h / 2]], b.z + 0.06), line('cross', l.second || 'white', [[b.x - b.w / 2, b.y + 0.12 * b.h], [b.x + b.w / 2, b.y + 0.12 * b.h]], b.z + 0.06)] });
form('gem', [1, 0.84], '28,100 50,68 0,0', { color: 'cyan', more: (b, l) => [line('facet', l.second || 'white', inBox(b, [[-50, 68], [50, 68]]), b.z + 0.06), line('facet', l.second || 'white', inBox(b, [[-14, 68], [0, 2], [14, 68]]), b.z + 0.06), line('facet', l.second || 'white', inBox(b, [[-28, 100], [-14, 68], [0, 100], [14, 68], [28, 100]]), b.z + 0.06)] });
form('hexagon', [1, 0.87], '25,100 50,50 25,0');
form('dome', [1, 0.5], '0,100 20,93 36,74 46,44 50,14 50,0', { at: 'top', fit: 0.8 });
form('bowl', [1, 0.5], '50,100 48,68 40,34 27,10 12,0', { color: 'sky' });
form('bucket', [0.86, 1], '50,100 36,0');
form('lampshade', [1, 0.72], '26,100 50,0', { color: 'yellow', at: 'top' });
form('barrel', [0.78, 1], '38,100 48,72 50,50 48,28 38,0', { color: 'brown', more: (b) => [0.3, -0.3].map((k) => line('hoop', 'silver', inBox(b, [[-47, 50 + k * 100], [47, 50 + k * 100]]), b.z + 0.06, 0.03)) });
form('bell', [0.94, 1], '8,100 22,92 30,72 33,42 40,20 50,8 50,0', { color: 'gold', more: (b) => [ball('clapper', 'amber', [b.x, b.y - b.h * 0.54, b.z - 0.04], [b.w * 0.2, b.w * 0.2], 0, { weight: 1.6 })] });
form('hourglass', [0.62, 1], '48,94 6,50 48,6', { color: 'cyan', more: (b) => [filled('plate', 'gold', inner(b, 0, 0.47, 1.1, 0.07), RECT, { weight: 1.5 }), filled('plate', 'gold', inner(b, 0, -0.47, 1.1, 0.07), RECT, { weight: 1.5 }), filled('sand', 'amber', inner(b, 0, -0.33, 0.66, 0.2), '0,100 50,0', { weight: 1.6 }), filled('sand', 'amber', inner(b, 0, 0.16, 0.42, 0.22), '50,100 0,0', { weight: 1.6 })] });
form('drop', [0.66, 1], '~0,100 12,74 40,44 46,22 26,2', { color: 'cyan', fit: 0.3, at: 'bottom' });
form('egg', [0.76, 1], '~0,100 26,88 44,60 48,34 34,8 10,0', { color: 'cream' });
form('heart', [1, 0.94], '~0,78 23,100 48,89 50,56 0,0', { color: 'red' });
form('moon', [0.84, 1], '=~30,97 -12,98 -42,78 -50,50 -42,22 -12,2 30,3 50,13 14,16 -8,32 -14,52 -8,70 14,86 48,88', { color: 'gold' });
form('leaf', [0.5, 1], '~0,100 32,70 50,40 32,12 0,0', { color: 'green', at: 'top', fit: 0.4, more: (b, l) => [line('rib', shade(l.color, 0.6), [[b.x, b.y - b.h * 0.5], [b.x, b.y + b.h * 0.36]], b.z + 0.06)] });
form('bolt', [0.62, 1], '=14,100 -46,42 -6,42 -22,0 46,62 6,62 40,100', { color: 'yellow' });
form('plus', [1, 1], '18,100 18,68 50,68 50,32 18,32 18,0', { color: 'white' });
form('arrow', [1, 0.66], '=-50,70 6,70 6,100 50,50 6,0 6,30 -50,30', { color: 'red' });
form('shield', [0.84, 1], '0,100 24,91 48,91 50,50 34,20 0,0', { color: 'blue' });
form('crown', [1, 0.7], '=-42,0 -50,84 -25,44 0,100 25,44 50,84 42,0', { color: 'gold', at: 'top', fit: 0.6, more: (b) => [ball('jewels', 'red', [b.x - b.w * 0.24, b.y - b.h * 0.34, b.z + 0.08], [b.w * 0.12, b.w * 0.12], 0, { copies: { count: 3, step: [b.w * 0.24, 0, 0] }, weight: 2 })] });
form('mountain', [1, 0.66], '=-50,0 -20,64 -8,54 12,100 28,60 34,66 50,0', { color: 'indigo', at: 'back', fit: 1.4, more: (b) => [filled('snow', 'white', b, '=-1,71 12,100 23,73 15,64 8,72 3,62', { weight: 1.5 }, 0.06)] });
form('hill', [1, 0.3], '0,100 20,92 38,60 50,0', { color: 'green', at: 'bottom', fit: 1.5 });
form('rock', [1, 0.62], '=-50,0 -44,50 -20,90 10,100 38,70 50,24 46,0', { color: 'grey', at: 'bottom', fit: 0.8, more: (b, l) => [line('crack', shade(l.color, 0.55), inBox(b, [[-20, 90], [-8, 56], [-22, 30]]), b.z + 0.06), line('crack', shade(l.color, 0.55), inBox(b, [[-8, 56], [24, 44], [38, 68]]), b.z + 0.06)] });

// Vessels
form('bottle', [0.36, 1], '16,100 16,75 44,58 50,48 50,0', { color: 'green', more: (b, l) => [filled('cork', 'tan', inner(b, 0, 0.51, 0.38, 0.07), RECT, { weight: 1.6 }), filled('label', l.second || 'cream', inner(b, 0, -0.24, 0.86, 0.24), RECT, { weight: 1.3 })] });
form('vase', [0.6, 1], '30,100 20,86 28,70 48,46 44,20 26,0', { color: 'sky' });
form('jar', [0.74, 1], '50,86 50,8 44,0', { color: 'cyan', more: (b, l) => [filled('lid', l.second || 'amber', inner(b, 0, 0.45, 0.86, 0.13), RECT, { weight: 1.4 })] });
form('pot', [1, 0.74], '48,100 48,90 42,88 50,56 46,20 32,0', { color: 'silver' });
form('mug', [0.86, 0.9], '=-50,100 26,100 26,6 20,0 -44,0 -50,6', { color: 'red', more: (b, l) => [ring('handle', l.color, [b.x + b.w * 0.27, b.y, b.z], b.h * 0.24, b.h * 0.1, { arc: [-90, 90], weight: 1.4 })] });
form('glass', [0.56, 1], '50,100 38,0', { color: 'white', more: (b, l) => [filled('drink', l.second || 'orange', inner(b, 0, -0.08, 0.84, 0.72), '50,100 42,0', { weight: 1.4 })] });
form('goblet', [0.56, 1], '46,100 50,78 36,54 8,44 7,8 40,4 40,0', { color: 'white', more: (b, l) => /^(gold|silver|amber)$/.test(l.color) && !l.second ? [] : [filled('drink', l.second || 'crimson', inner(b, 0, 0.26, 0.84, 0.32), '54,100 40,30 14,0', { weight: 1.5 })] });
form('can', [0.6, 1], '44,100 50,95 50,5 44,0', { color: 'red', more: (b) => [filled('top', 'silver', inner(b, 0, 0.46, 0.9, 0.07), RECT, { weight: 1.5 })] });
form('funnel', [0.9, 1], '50,100 50,90 10,44 7,0');
form('jug', [0.9, 1], '=-34,100 -46,92 -30,80 -42,50 -40,14 -26,0 14,0 28,14 30,50 20,80 24,100', { color: 'sky', more: (b, l) => [ring('handle', l.color, [b.x + b.w * 0.26, b.y + b.h * 0.08, b.z], b.h * 0.24, b.h * 0.09, { arc: [-80, 90], weight: 1.4 })] });

// Clothes
form('shirt', [1, 0.92], '0,86 13,100 26,97 50,68 38,52 28,62 28,0', { color: 'blue' });
form('trousers', [0.64, 1], '42,100 50,0 13,0 0,66', { color: 'navy' });
form('dress', [0.8, 1], '0,90 13,100 21,78 13,58 50,0', { color: 'magenta' });
form('boot', [0.84, 1], '=-34,100 18,100 18,42 50,26 50,0 -34,0', { color: 'brown', more: (b) => [filled('sole', 'black', inner(b, 0.08, -0.47, 0.88, 0.09), RECT, { weight: 1.4 })] });
form('shoe', [1, 0.5], '=-50,100 -16,86 6,58 38,44 50,20 50,0 -50,0', { color: 'red', more: (b) => [filled('sole', 'white', inner(b, 0, -0.42, 1.02, 0.18), RECT, { weight: 1.5 })] });
form('sock', [0.8, 1], '=-34,100 12,100 12,48 48,28 44,4 12,0 -26,20 -34,40', { color: 'red', more: (b, l) => [filled('cuff', l.second || 'white', inner(b, -0.11, 0.44, 0.5, 0.14), RECT, { weight: 1.5 })] });
form('hat', [1, 0.62], '24,100 29,26 50,18 50,0', { color: 'indigo', at: 'top', fit: 0.7, more: (b, l) => [filled('band', l.second || 'red', inner(b, 0, -0.16, 0.6, 0.16), RECT, { weight: 1.6 })] });
form('tie', [0.36, 1], '26,100 36,90 18,80 50,18 0,0', { color: 'red' });
form('ribbon', [1, 0.56], '=-50,96 -50,34 -10,54 -22,0 0,42 22,0 10,54 50,34 50,96 0,66', { color: 'red', at: 'top', fit: 0.45 });
form('glove', [0.86, 1], '=-24,0 -26,34 -50,54 -42,68 -24,58 -24,88 -11,90 -7,66 -3,100 9,100 11,66 19,92 30,88 28,38 22,0', { color: 'skin' });

// Things with one clear outline
form('toast', [1, 0.96], '36,100 49,90 50,74 42,60 42,0', { color: 'amber', at: 'top', fit: 0.4, more: (b, l) => [filled('crumb', l.second || 'cream', inner(b, 0, 0, 0.72, 0.76), '36,100 49,90 50,74 44,60 44,0', { weight: 1.2 })] });
form('loaf', [1, 0.52], '38,100 49,84 50,40 44,0', { color: 'amber', more: (b) => [-0.22, 0, 0.22].map((k) => line('cut', 'cream', inBox(b, [[k * 100 - 5, 90], [k * 100 + 5, 60]]), b.z + 0.06)) });
form('tooth', [0.8, 1], '~0,88 26,100 48,84 48,52 36,10 25,2 14,34 0,40', { color: 'white' });
form('fin', [0.8, 1], '=-50,0 0,70 24,100 26,50 50,0', { color: 'blue', at: 'top', fit: 0.5 });
form('blade', [0.14, 1], '0,100 50,84 50,0', { at: 'top', fit: 0.9 });
form('sail', [0.72, 1], '=-50,100 0,60 34,24 50,0 -50,0', { color: 'white', at: 'top', fit: 1 });
form('hull', [1, 0.32], '=-50,100 50,100 36,0 -32,0', { color: 'red', at: 'bottom', fit: 1.4 });
form('pear', [0.72, 1], '~0,100 14,90 20,64 46,34 40,8 16,0', { color: 'lime' });
form('gourd', [0.72, 1], '~0,100 30,94 36,76 24,58 48,34 42,8 16,0', { color: 'amber' });
form('fan', [1, 0.6], '0,100 26,94 44,76 50,56 5,0', { color: 'red', more: (b, l) => [-60, -30, 0, 30, 60].map((a) => line('rib', l.second || 'gold', [[b.x, b.y - b.h / 2], [b.x + Math.sin((a * Math.PI) / 180) * b.w * 0.5, b.y - b.h / 2 + Math.cos((a * Math.PI) / 180) * b.h * 0.94]], b.z + 0.06)) });
form('tent', [1, 0.72], '0,100 50,0', { color: 'orange', more: (b, l) => [filled('opening', l.second || 'indigo', inner(b, 0, -0.18, 0.34, 0.62), '0,100 50,0', { weight: 1.2 })] });
form('canopy', [1, 0.42], '0,100 20,90 40,56 50,4 33,18 17,2 0,18', { color: 'magenta', at: 'top', fit: 1.4 });
form('magnet', [0.86, 1], '=-50,0 -50,60 -36,90 0,100 36,90 50,60 50,0 22,0 22,56 0,70 -22,56 -22,0', { color: 'red', more: (b) => [-0.36, 0.36].map((k) => filled('tip', 'white', inner(b, k, -0.4, 0.29, 0.2), RECT, { weight: 1.6 })) });
form('scarf', [1, 0.7], '=-50,100 50,100 50,72 -8,72 -8,0 -34,0 -34,72 -50,72', { color: 'red', more: (b, l) => [0.12, 0.3].map((k) => line('stripe', l.second || 'white', inBox(b, [[-33, k * 100], [-9, k * 100]]), b.z + 0.06, 0.03)) });
form('chair', [0.66, 1], '=-50,100 -34,100 -34,54 50,54 50,0 36,0 36,40 -36,40 -36,0 -50,0', { color: 'brown' });
form('axe', [0.6, 1], '=-10,100 -10,92 -50,100 -50,58 -10,68 -10,0 8,0 8,100', { color: 'silver' });
form('puzzle', [1, 1], '=-50,0 -50,80 -14,80 -16,94 0,100 16,94 14,80 34,80 34,52 46,54 50,40 46,26 34,28 34,0', { color: 'green' });
form('sword', [0.3, 1], '0,100 14,90 14,30 50,30 50,22 14,22 14,0', { color: 'silver', at: 'right', fit: 1 });

drawn('ladder', [0.36, 1], (b, l) => [...[-1, 1].map((s) => tube('rail', l.color, [[b.x + s * b.w * 0.42, b.y - b.h / 2, b.z], [b.x + s * b.w * 0.42, b.y + b.h / 2, b.z]], b.w * 0.08, b.w * 0.08, { weight: 1.3 })), tube('rung', l.color, [[b.x - b.w * 0.4, b.y - b.h * 0.4, b.z], [b.x + b.w * 0.4, b.y - b.h * 0.4, b.z]], b.w * 0.06, b.w * 0.06, { copies: { count: 6, step: [0, b.h * 0.16, 0] }, weight: 1.4 })], { color: 'tan', at: 'right', fit: 1.2 });

// Solid forms
drawn('ball', [1, 1], (b, l) => [ball('ball', l.color, [b.x, b.y, b.z], [b.w, b.h, Math.min(b.w, b.h) * 0.8])], { color: 'red', outline: ROUND });
drawn('disc', [1, 1], (b, l) => [ball('disc', l.color, [b.x, b.y, b.z], [b.w, b.h, 0.08])], { outline: ROUND });
drawn('oval', [1, 0.62], (b, l) => [ball('oval', l.color, [b.x, b.y, b.z], [b.w, b.h, Math.min(b.w, b.h) * 0.8])], { outline: ROUND });
drawn('plate', [1, 0.14], (b, l) => [ball('plate', l.color, [b.x, b.y, b.z], [b.w, b.h, b.w * 0.4])], { color: 'white', at: 'bottom', fit: 1.3 });
drawn('pole', [0.08, 1], (b, l) => (b.w > b.h ? [tube('pole', l.color, [[b.x - b.w / 2, b.y, b.z], [b.x + b.w / 2, b.y, b.z]], b.h / 2, b.h / 2, { weight: 1.3 })] : [tube('pole', l.color, [[b.x, b.y - b.h / 2, b.z], [b.x, b.y + b.h / 2, b.z]], b.w / 2, b.w / 2, { weight: 1.3 })]), { at: 'bottom', fit: 1 });
drawn('bar', [1, 0.12], (b, l) => [filled('bar', l.color, b, RECT, { weight: 1.2 })], { at: 'top', fit: 1 });
drawn('cone', [0.8, 1], (b, l) => [cone('cone', l.color, [b.x, b.y - b.h / 2, b.z], [b.x, b.y + b.h / 2, b.z], b.w / 2)], { color: 'orange', at: 'top', fit: 0.7, outline: '0,100 50,0' });
drawn('star', [1, 0.96], (b, l) => [star('star', l.color, [b.x, b.y - b.h * 0.04, b.z], b.w * 0.52)], { color: 'gold', fit: 0.4, outline: '0,100 12,66 50,62 19,40 31,0 0,22' });
drawn('cloud', [1, 0.56], (b, l) => [[-0.29, -0.12, 0.42, 0.66], [0.29, -0.1, 0.42, 0.62], [0.0, 0.12, 0.5, 0.8], [0.0, -0.22, 0.6, 0.54]].map(([x, y, w, h]) => ball('puff', l.color, [b.x + x! * b.w, b.y + y! * b.h, b.z], [b.w * w!, b.h * h!, b.h * 0.5])), { color: 'white', at: 'top', fit: 0.8 });
drawn('flame', [0.62, 1], (b, l) => [{ ...filled('flame', l.color, b, '=~-22,4 -46,28 -34,58 -20,48 -6,100 22,68 28,52 40,60 46,30 24,4', { weight: 1.3 }), move: { type: 'pulse', growth: 0.08 } } as Piece, ball('inner flame', l.second || 'yellow', [b.x, b.y - b.h * 0.24, b.z + 0.07], [b.w * 0.42, b.h * 0.42, 0.08], 0, { weight: 1.7 })], { color: 'orange', at: 'top', fit: 0.5 });
drawn('ring', [1, 1], (b, l) => [ring('ring', l.color, [b.x, b.y, b.z], b.w * 0.44, b.w * 0.12, { weight: 1.3 })], { color: 'gold', outline: ROUND });
drawn('hoop', [1, 0.2], (b, l) => [ring('hoop', l.color, [b.x, b.y, b.z], b.w * 0.48, 0.05, { axis: [0, 1, 0.24], weight: 1.8 })], { color: 'gold', at: 'around', fit: 1.4 });
drawn('frame', [1, 1], (b, l) => [[0, 0.46, 1, 0.09], [0, -0.46, 1, 0.09], [-0.46, 0, 0.09, 0.84], [0.46, 0, 0.09, 0.84]].map(([x, y, w, h]) => filled('frame', l.color, inner(b, x!, y!, w!, h!, 0), RECT, { weight: 1.3 })), { color: 'brown' });
drawn('arch', [1, 0.9], (b, l) => [tube('arch', l.color, [[b.x - b.w * 0.42, b.y - b.h / 2, b.z], [b.x - b.w * 0.42, b.y + b.h * 0.1, b.z], [b.x, b.y + b.h * 0.42, b.z], [b.x + b.w * 0.42, b.y + b.h * 0.1, b.z], [b.x + b.w * 0.42, b.y - b.h / 2, b.z]], b.w * 0.075, b.w * 0.075)], { at: 'top', fit: 1, outline: '0,100 34,82 50,56 50,0' });
drawn('spiral', [1, 1], (b, l) => [tube('spiral', l.color, Array.from({ length: 9 }, (_, k) => toward([b.x, b.y, b.z], k * 80, (0.06 + 0.052 * k) * b.w)), 0.05, 0.05, { weight: 1.5 })], { color: 'magenta', outline: ROUND });
drawn('spring', [0.4, 1], (b, l) => [tube('spring', l.color, Array.from({ length: 10 }, (_, k): Point => [b.x + (k === 0 || k === 9 ? 0 : k % 2 ? 0.5 : -0.5) * b.w, b.y + (k / 9 - 0.5) * b.h, b.z]), 0.03, 0.03, { weight: 1.6 })], { at: 'bottom' });
drawn('gear', [1, 1], (b, l) => [ball('gear', l.color, [b.x, b.y, b.z], [b.w * 0.76, b.h * 0.76, 0.1], 0, { move: spin([b.x, b.y, b.z]) }), box('teeth', l.color, [b.x, b.y + b.h * 0.42, b.z], [b.w * 0.17, b.h * 0.17, 0.1], 0, { copies: { count: 8, center: [b.x, b.y, b.z], angle: 360 }, move: spin([b.x, b.y, b.z]), weight: 1.3 }), ball('hole', l.second || 'black', [b.x, b.y, b.z + 0.08], [b.w * 0.26, b.h * 0.26, 0.06], 0, { weight: 1.5 })], { outline: ROUND });
drawn('wheel', [1, 1], (b, l) => [ring('tyre', l.color, [b.x, b.y, b.z], b.w * 0.43, b.w * 0.14, { weight: 1.2, move: spin([b.x, b.y, b.z], -1) }), line('spokes', l.second || 'white', [[b.x, b.y], [b.x, b.y + b.h * 0.37]], b.z, 0, { copies: { count: 8, center: [b.x, b.y, b.z], angle: 360 }, move: spin([b.x, b.y, b.z], -1), weight: 1.5 }), ball('hub', l.second || 'white', [b.x, b.y, b.z + 0.05], [b.w * 0.18, b.h * 0.18, 0.08], 0, { weight: 1.6 })], { at: 'bottom', fit: 0.4, outline: ROUND });
drawn('propeller', [1, 1], (b, l) => [ball('blades', l.color, [b.x, b.y + b.h * 0.27, b.z], [b.w * 0.18, b.h * 0.48, 0.06], 0, { copies: { count: 3, center: [b.x, b.y, b.z], angle: 360 }, move: spin([b.x, b.y, b.z]), weight: 1.4 }), ball('hub', l.second || 'red', [b.x, b.y, b.z + 0.06], [b.w * 0.16, b.h * 0.16, 0.1], 0, { weight: 1.6 })], { fit: 0.7, outline: ROUND });
drawn('chain', [0.24, 1], (b, l) => { const n = Math.min(8, Math.max(3, Math.round(b.h / (b.w * 1.15)))); return [ring('links', l.color, [b.x, b.y - b.h / 2 + b.h / n / 2, b.z], (b.h / n) * 0.46, 0.04, { copies: { count: n, step: [0, b.h / n, 0] }, weight: 1.5 })]; }, { color: 'gold', at: 'top' });
drawn('bone', [1, 0.36], (b, l) => [tube('shaft', l.color, [[b.x - b.w * 0.36, b.y, b.z], [b.x + b.w * 0.36, b.y, b.z]], b.h * 0.2, b.h * 0.2), ...[[-0.41, 0.25], [-0.41, -0.25], [0.41, 0.25], [0.41, -0.25]].map(([x, y]) => ball('knuckle', l.color, [b.x + x! * b.w, b.y + y! * b.h, b.z], [b.h * 0.52, b.h * 0.52, b.h * 0.4]))], { color: 'cream' });
drawn('skull', [0.84, 1], (b, l) => [ball('skull', l.color, [b.x, b.y + b.h * 0.12, b.z], [b.w, b.h * 0.76, b.w * 0.6]), filled('jaw', l.color, inner(b, 0, -0.34, 0.56, 0.32, 0.02), '50,100 40,0'), ball('sockets', 'black', [b.x + b.w * 0.2, b.y + b.h * 0.08, b.z + b.w * 0.34], [b.w * 0.24, b.h * 0.22, 0.06], 0, { copies: { count: 2, step: [-b.w * 0.4, 0, 0] }, weight: 2 }), filled('nose', 'black', { ...inner(b, 0, -0.1, 0.12, 0.1), z: b.z + b.w * 0.34 }, '0,100 50,0', { weight: 2 }), line('teeth', 'black', inBox(b, [[-20, 16], [20, 16]]), b.z + 0.14, 0, { weight: 2 })], { color: 'white', outline: ROUND });
drawn('eye', [1, 0.6], (b, l) => [filled('eye', 'white', b, '~0,100 30,82 50,50 30,18 0,0'), ball('iris', l.color, [b.x, b.y, b.z + 0.07], [b.h * 0.8, b.h * 0.8, 0.06], 0, { weight: 1.5 }), ball('pupil', 'black', [b.x, b.y, b.z + 0.14], [b.h * 0.36, b.h * 0.36, 0.06], 0, { weight: 2 })], { color: 'sky', outline: ROUND });
drawn('lips', [1, 0.5], (b, l) => [filled('lips', l.color, b, '~0,84 16,100 34,84 50,54 28,14 0,0'), line('mouth', shade(l.color, 0.5), inBox(b, [[-44, 54], [-16, 58], [0, 52], [16, 58], [44, 54]]), b.z + 0.07)], { color: 'red' });
drawn('paper', [0.76, 1], (b, l) => [filled('paper', l.color, b, RECT), ...[0.28, 0.1, -0.08, -0.26].map((k) => line('lines', l.second || 'blue', [[b.x - b.w * 0.34, b.y + k * b.h], [b.x + b.w * (k < -0.2 ? 0.05 : 0.34), b.y + k * b.h]], b.z + 0.07))], { color: 'white' });
drawn('envelope', [1, 0.66], (b, l) => [filled('envelope', l.color, b, RECT), line('flap', l.second || 'red', inBox(b, [[-49, 98], [0, 40], [49, 98]]), b.z + 0.07, 0.02)], { color: 'white' });
drawn('book', [0.78, 1], (b, l) => [filled('pages', 'white', inner(b, 0.05, -0.02, 0.98, 0.96, -0.05), RECT), filled('cover', l.color, inner(b, -0.03, 0.01, 0.94, 0.98, 0), RECT), filled('spine', l.second || 'gold', inner(b, -0.44, 0.01, 0.1, 0.98), RECT, { weight: 1.5 }), filled('title', l.second || 'gold', inner(b, 0.02, 0.22, 0.5, 0.1), RECT, { weight: 1.7 })], { color: 'red' });
drawn('spoon', [0.28, 1], (b, l) => [tube('handle', l.color, [[b.x, b.y - b.h / 2, b.z], [b.x, b.y + b.h * 0.2, b.z]], b.w * 0.12, b.w * 0.12, { weight: 1.5 }), ball('bowl', l.color, [b.x, b.y + b.h * 0.34, b.z], [b.w, b.h * 0.34, 0.1], 0, { weight: 1.4 })]);
drawn('fork', [0.28, 1], (b, l) => [tube('handle', l.color, [[b.x, b.y - b.h / 2, b.z], [b.x, b.y + b.h * 0.12, b.z]], b.w * 0.12, b.w * 0.12, { weight: 1.5 }), filled('root', l.color, inner(b, 0, 0.17, 0.9, 0.12, 0), '50,100 30,0', { weight: 1.5 }), line('prongs', l.color, [[b.x - b.w * 0.38, b.y + b.h * 0.2], [b.x - b.w * 0.38, b.y + b.h * 0.5]], b.z, b.w * 0.07, { copies: { count: 4, step: [b.w * 0.25, 0, 0] } })]);
drawn('knife', [0.2, 1], (b, l) => [filled('blade', l.color, inner(b, 0, 0.2, 1, 0.6, 0), '=-40,0 -40,96 0,100 50,60 50,0', { weight: 1.3 }), filled('handle', l.second || 'brown', inner(b, -0.06, -0.3, 0.6, 0.4, 0), RECT, { weight: 1.4 })]);
drawn('anchor', [0.8, 1], (b, l) => [ring('ring', l.color, [b.x, b.y + b.h * 0.42, b.z], b.h * 0.07, 0.05, { weight: 1.6 }), tube('stem', l.color, [[b.x, b.y + b.h * 0.34, b.z], [b.x, b.y - b.h * 0.46, b.z]], b.h * 0.035, b.h * 0.035, { weight: 1.4 }), tube('stock', l.color, [[b.x - b.w * 0.26, b.y + b.h * 0.24, b.z], [b.x + b.w * 0.26, b.y + b.h * 0.24, b.z]], b.h * 0.03, b.h * 0.03, { weight: 1.5 }), tube('arms', l.color, [[b.x - b.w * 0.48, b.y - b.h * 0.1, b.z], [b.x - b.w * 0.34, b.y - b.h * 0.36, b.z], [b.x, b.y - b.h * 0.46, b.z], [b.x + b.w * 0.34, b.y - b.h * 0.36, b.z], [b.x + b.w * 0.48, b.y - b.h * 0.1, b.z]], b.h * 0.04, b.h * 0.04, { weight: 1.4 }), ...[-1, 1].map((s) => filled('fluke', l.color, { x: b.x + s * b.w * 0.45, y: b.y - b.h * 0.1, w: b.w * 0.22, h: b.h * 0.16, z: b.z }, '0,100 50,0', { weight: 1.5 }))], { color: 'sky' });
drawn('hook', [0.6, 1], (b, l) => [tube('hook', l.color, [[b.x, b.y + b.h * 0.5, b.z], [b.x, b.y, b.z], [b.x + b.w * 0.36, b.y - b.h * 0.3, b.z], [b.x, b.y - b.h * 0.46, b.z], [b.x - b.w * 0.36, b.y - b.h * 0.22, b.z]], 0.06, 0.05, { weight: 1.5 })], { at: 'bottom', fit: 0.4 });
drawn('horn', [1, 0.8], (b, l) => [tube('horn', l.color, [[b.x - b.w * 0.48, b.y - b.h * 0.2, b.z], [b.x - b.w * 0.1, b.y - b.h * 0.24, b.z], [b.x + b.w * 0.26, b.y + b.h * 0.16, b.z]], b.h * 0.06, b.h * 0.3, { weight: 1.2 })], { color: 'gold', at: 'top' });
drawn('comb', [1, 0.44], (b, l) => [filled('back', l.color, inner(b, 0, 0.3, 1, 0.4, 0), RECT, { weight: 1.3 }), line('teeth', l.color, [[b.x - b.w * 0.45, b.y + b.h * 0.1], [b.x - b.w * 0.45, b.y - b.h * 0.5]], b.z, 0.02, { copies: { count: 10, step: [b.w * 0.1, 0, 0] } })], { color: 'magenta' });
drawn('rope', [0.1, 1], (b, l) => [line('rope', l.color, b.w > b.h ? [[b.x - b.w / 2, b.y], [b.x + b.w / 2, b.y]] : [[b.x, b.y + b.h / 2], [b.x, b.y - b.h / 2]], b.z)], { color: 'tan', at: 'top', fit: 0.8 });
drawn('curve', [1, 0.6], (b, l) => [tube('curve', l.color, [[b.x - b.w / 2, b.y - b.h * 0.4, b.z], [b.x - b.w * 0.2, b.y + b.h * 0.2, b.z], [b.x + b.w * 0.2, b.y - b.h * 0.1, b.z], [b.x + b.w / 2, b.y + b.h * 0.45, b.z]], 0.05, 0.05, { weight: 1.5 })], { fit: 0.7, at: 'right' });
drawn('rainbow', [1, 0.52], (b) => ['red', 'orange', 'yellow', 'green', 'blue', 'purple'].map((c, k) => ring('rainbow', c, [b.x, b.y - b.h / 2, b.z], b.w * (0.48 - 0.045 * k), 0.05, { arc: [0, 180], weight: 1.5 })), { at: 'top', fit: 1.2 });
drawn('mushroom', [0.9, 1], (b, l) => [filled('stem', 'cream', inner(b, 0, -0.26, 0.34, 0.5, 0), '40,100 50,0'), filled('cap', l.color, inner(b, 0, 0.2, 1, 0.6, 0.04), forms.dome!.outline), ...[[-0.22, 0.2], [0.06, 0.32], [0.26, 0.12]].map(([x, y]) => ball('dots', l.second || 'white', [b.x + x! * b.w, b.y + y! * b.h, b.z + 0.1], [b.w * 0.15, b.w * 0.15, 0.06], 0, { weight: 1.7 }))], { color: 'red' });
drawn('cactus', [0.8, 1], (b, l) => [tube('trunk', l.color, [[b.x, b.y - b.h / 2, b.z], [b.x, b.y + b.h * 0.4, b.z]], b.w * 0.15), ball('tip', l.color, [b.x, b.y + b.h * 0.4, b.z], [b.w * 0.3, b.w * 0.3]), tube('arm', l.color, [[b.x, b.y - b.h * 0.08, b.z], [b.x - b.w * 0.34, b.y - b.h * 0.06, b.z], [b.x - b.w * 0.38, b.y + b.h * 0.24, b.z]], b.w * 0.09), tube('arm', l.color, [[b.x, b.y - b.h * 0.2, b.z], [b.x + b.w * 0.34, b.y - b.h * 0.16, b.z], [b.x + b.w * 0.38, b.y + b.h * 0.1, b.z]], b.w * 0.09)], { color: 'green', outline: '16,100 18,0' });
drawn('hand', [0.86, 1], (b, l) => [filled('hand', l.color, b, forms.glove!.outline)], { color: 'skin' });
drawn('shell', [1, 0.86], (b, l) => [filled('shell', l.color, b, '0,100 22,94 40,76 50,50 14,8 12,0'), ...[-50, -25, 0, 25, 50].map((a) => line('rib', l.second || 'white', [[b.x, b.y - b.h * 0.42], [b.x + Math.sin((a * Math.PI) / 180) * b.w * 0.52, b.y - b.h * 0.42 + Math.cos((a * Math.PI) / 180) * b.h * 0.86]], b.z + 0.07))], { color: 'peach' });
drawn('scissors', [0.7, 1], (b, l) => [-1, 1].flatMap((s) => [filled('blade', 'silver', { ...b }, s > 0 ? '=30,100 22,96 -6,34 4,32' : '=-30,100 -22,96 6,34 -4,32', { weight: 1.5 }), ring('handle', l.color, [b.x + s * b.w * 0.26, b.y - b.h * 0.34, b.z], b.w * 0.2, 0.09, { weight: 1.5 })]), { color: 'red' });
drawn('wing', [1, 0.66], (b, l) => [filled('wing', l.color, b, '=-50,52 -20,92 10,100 50,68 44,44 34,42 26,22 14,24 4,6 -10,12 -22,0 -50,10', { move: swing([b.x - b.w / 2, b.y], 10) })], { color: 'white', at: 'sides', fit: 0.9 });
drawn('firework', [1, 1], (b, l) => {
  const grow: Extra = { copies: { count: 12, center: [b.x, b.y, b.z], angle: 360 }, move: { type: 'pulse', growth: 0.1 } };
  const inside: Extra = { ...grow, copies: { ...grow.copies!, count: 8 } };
  return [line('trail', l.color, [[b.x, b.y + 0.2 * b.h], [b.x, b.y + 0.4 * b.h]], b.z, 0, grow), ball('spark', l.second || 'white', [b.x, b.y + 0.46 * b.h, b.z], [0.09 * b.w, 0.09 * b.w], 0, { ...grow, weight: 1.6 }), ball('inner spark', l.second || l.color, [b.x, b.y + 0.12 * b.h, b.z], [0.07 * b.w, 0.07 * b.w], 0, { ...inside, weight: 1.6 })];
}, { color: 'gold', at: 'top', fit: 0.8, outline: ROUND });
form('thumb', [0.86, 1], '=-26,100 -8,94 2,58 40,58 50,48 48,2 38,-0 -22,0 -28,8 -50,8 -50,50 -28,50 -34,76', { color: 'skin', more: (b) => [14, 27, 42].map((y) => line('finger', 'peach', inBox(b, [[12, y], [46, y]]), b.z + 0.07)) });
form('fist', [1, 0.9], '=-44,96 -20,100 4,98 28,100 46,90 50,40 40,24 30,0 -26,0 -30,22 -50,40', { color: 'skin', more: (b) => [...[-22, 2, 26].map((x) => line('finger', 'peach', inBox(b, [[x, 94], [x, 56]]), b.z + 0.07)), line('thumb', 'peach', inBox(b, [[-44, 50], [10, 50], [26, 40]]), b.z + 0.08, 0.05)] });
drawn('text', [1, 0.5], () => [], { color: 'white', fit: 0.7 });

/** Everything that people hold or wear can also be a part of an object. */
export function borrowed(name: string, b: Box, color: string): Piece[] | undefined {
  let pieces: readonly Piece[];
  if (Object.hasOwn(PROPS, name)) pieces = PROPS[name]!(color);
  else if (Object.hasOwn(HATS, name)) pieces = HATS[name]!(color);
  else if (Object.hasOwn(SKETCHED_PROPS, name)) {
    pieces = sketch(SKETCHED_PROPS[name]!.split(';')).pieces;
    const main = pieces[0]!.color;
    if (color) pieces = pieces.map((piece) => (piece.color === main ? { ...piece, color: hex(color) } : piece));
  } else return undefined;
  return into(pieces, b);
}
/** Scales finished pieces so that they fill a box. */
export function into(pieces: readonly Piece[], b: Box): Piece[] {
  const { left, right, low, high } = bounds(pieces);
  const scale = Math.min(b.w / (right - left || 1), b.h / (high - low || 1));
  return place(pieces, scale, b.x - ((left + right) / 2) * scale, b.y - ((low + high) / 2) * scale, b.z);
}
export function proportions(pieces: readonly Piece[]): [number, number] {
  const { left, right, low, high } = bounds(pieces);
  const longer = Math.max(right - left, high - low);
  return [(right - left) / longer, (high - low) / longer];
}
export const written = (text: string, color: string): Model => letters(text, color);

// Details. They know the part that they belong to and follow its outline.
const details: Record<string, Detail> = {};
const detail = (name: string, at: Place, color: string, draw: Detail['draw']) => {
  details[name] = { at, color, draw };
};
const spread = (count: number, wide: number): number[] => Array.from({ length: count }, (_, k) => (count === 1 ? 0 : (k / (count - 1) - 0.5) * wide));
const large = (p: Parent) => Math.max(p.box.w, p.box.h);
const bottom = (p: Parent, x: number) => p.along(x)[0];
const top = (p: Parent, x: number) => p.along(x)[1];
const FRONT = 0.07;

/** A line across a surface, which follows it if it is round. */
const acrossTube = (name: string, color: string, p: Parent, y: number, from: number, to: number, radius: number): Piece =>
  tube(name, color, [0, 0.25, 0.5, 0.75, 1].map((k): Point => { const x = from + k * (to - from); return [x, y, p.front(x, y) + FRONT + 0.02]; }), radius, radius, { weight: 1.5 });
const upTube = (name: string, color: string, p: Parent, x: number, from: number, to: number, radius: number): Piece =>
  tube(name, color, [0, 0.25, 0.5, 0.75, 1].map((k): Point => { const y = from + k * (to - from); return [x, y, p.front(x, y) + FRONT + 0.02]; }), radius, radius, { weight: 1.5 });

detail('legs', 'bottom', '', (p, l, size, _, __, reach) => {
  const n = l.count || 4;
  const long = 0.34 * large(p) * size;
  const r = Math.max(0.035, 0.035 * large(p) * reach);
  return spread(n, 0.78 * p.box.w).map((dx, k) => tube('leg', l.color || dark(p.color), [[p.box.x + dx, bottom(p, p.box.x + dx) + 0.04, p.box.z - 0.02], [p.box.x + dx + (n === 3 || n === 2 ? dx * 0.12 : 0), p.box.y - p.box.h / 2 - long, p.box.z - 0.02]], r, r, { weight: n > 2 && k % 2 && n !== 3 ? 1 : 1.3 }));
});
detail('feet', 'bottom', '', (p, l, size) => spread(l.count || 2, 0.62 * p.box.w).map((dx) => ball('foot', l.color || dark(p.color), [p.box.x + dx, bottom(p, p.box.x + dx), p.box.z + 0.05], [0.24 * large(p) * size, 0.13 * large(p) * size], 0, { weight: 1.4 })));
detail('wheels', 'bottom', 'black', (p, l, size) => {
  const r = 0.17 * large(p) * size;
  return spread(l.count || 2, 0.62 * p.box.w).flatMap((dx) => { const at: Point = [p.box.x + dx, p.box.y - p.box.h / 2 - r * 0.3, p.box.z + 0.08]; return [ring('wheel', l.color, at, r * 0.8, r * 0.4, { weight: 1.4 }), ball('hub', l.second || 'white', at, [r * 0.6, r * 0.6, 0.06], 0, { weight: 1.5 }), line('spoke', l.second || 'white', [[at[0], at[1]], [at[0], at[1] + r * 0.75]], p.box.z + 0.14, 0, { move: spin(at, -1), weight: 1.8 })]; });
});
detail('handle', 'right', '', (p, l, size, where) => {
  const b = p.box;
  const color = l.color || p.color;
  if (where === 'top') return [tube('handle', color, [[b.x - b.w * 0.34, top(p, b.x - b.w * 0.34) - 0.03, b.z], [b.x - b.w * 0.26, b.y + b.h / 2 + 0.24 * large(p) * size, b.z], [b.x + b.w * 0.26, b.y + b.h / 2 + 0.24 * large(p) * size, b.z], [b.x + b.w * 0.34, top(p, b.x + b.w * 0.34) - 0.03, b.z]], 0.045, 0.045, { weight: 1.6 })];
  if (where === 'bottom') return [tube('handle', color, [[b.x, bottom(p, b.x) + 0.04, b.z], [b.x, b.y - b.h / 2 - 0.9 * large(p) * size, b.z]], 0.05 * large(p), 0.05 * large(p), { weight: 1.3 })];
  if (where === 'front') return [line('handle', color === p.color ? dark(color) : color, [[b.x - 0.18 * b.w * size, b.y], [b.x + 0.18 * b.w * size, b.y]], p.front(b.x, b.y) + FRONT, 0.035)];
  const sides = where === 'sides' ? [-1, 1] : [where === 'left' ? -1 : 1];
  const r = 0.21 * b.h * size + 0.02;
  const wide = (k: number) => p.across(b.y + k * b.h)[1] - p.across(b.y + k * b.h)[0];
  // A goblet has its handles at the cup, not at the stem.
  const y = b.y + b.h * [0.22, -0.22].reduce((best, k) => (wide(k) > 1.35 * wide(best) ? k : best), 0);
  return sides.map((s) => { const edge = Math.min(...[-0.6, 0, 0.6].map((k) => Math.abs(p.across(y + k * r)[s < 0 ? 0 : 1] - b.x))); return ring('handle', color, [b.x + s * (edge - 0.02), y, b.z], r, Math.max(0.07, r * 0.32), { arc: s < 0 ? [90, 270] : [-90, 90], weight: 1.5 }); });
});
detail('spout', 'left', '', (p, l, size, where) => {
  const s = where === 'right' ? 1 : -1;
  const b = p.box;
  const edge = p.across(b.y - 0.12 * b.h)[s < 0 ? 0 : 1];
  return [tube('spout', l.color || p.color, [[edge - s * 0.05, b.y - 0.12 * b.h, b.z], [edge + s * 0.2 * large(p) * size, b.y + 0.02 * b.h, b.z], [edge + s * 0.34 * large(p) * size, b.y + 0.36 * b.h, b.z]], 0.09 * large(p), 0.055 * large(p), { weight: 1.3 })];
});
detail('lid', 'top', '', (p, l, size) => { const b = p.box; const w = (p.along(b.x)[1] > 0 ? 1 : 1) * b.w * 0.86 * size; const y = b.y + b.h / 2 + 0.05 * large(p); return [ball('lid', l.color || dark(p.color), [b.x, y, b.z + 0.03], [w, 0.15 * large(p), 0.3], 0, { weight: 1.4 }), ball('knob', l.second || l.color || dark(p.color), [b.x, y + 0.11 * large(p), b.z + 0.03], [0.12 * large(p), 0.1 * large(p)], 0, { weight: 1.7 })]; });
detail('stem', 'top', 'green', (p, l, size) => { const b = p.box; const y = top(p, b.x); return [tube('stem', l.color, [[b.x, y - 0.03, b.z], [b.x + 0.04 * large(p), y + 0.14 * large(p) * size, b.z], [b.x + 0.12 * large(p) * size, y + 0.24 * large(p) * size, b.z]], 0.04, 0.035, { weight: 1.7 })]; });
detail('screen', 'front', 'cyan', (p, l, size) => [filled('screen', l.color, { ...inner(p.box, 0, 0.02, Math.min(0.92, 0.78 * size), Math.min(0.9, 0.7 * size)), z: p.front(p.box.x, p.box.y) + FRONT }, RECT, { weight: 1.2 })]);
detail('buttons', 'front', 'red', (p, l, size) => { const n = l.count || 3; const r = 0.1 * Math.min(p.box.w, p.box.h) * size + 0.03; return spread(n, Math.min(0.72 * p.box.w, n * r * 2.6)).map((dx) => ball('button', l.color, [p.box.x + dx, p.box.y, p.front(p.box.x + dx, p.box.y) + FRONT], [r * 1.6, r * 1.6, 0.06], 0, { weight: 1.9 })); });
detail('keys', 'front', 'white', (p, l, size) => { const b = p.box; const n = l.count || 7; return [filled('keys', l.color, { x: b.x - b.w * 0.43 + (b.w * 0.86) / n / 2, y: b.y, w: ((b.w * 0.86) / n) * 0.72, h: b.h * 0.5 * size, z: p.front(b.x, b.y) + FRONT }, RECT, { copies: { count: n, step: [(b.w * 0.86) / n, 0, 0] }, weight: 1.4 })]; });
detail('dots', 'front', 'white', (p, l, size) => { const b = p.box; const r = 0.14 * Math.min(b.w, b.h) * size; return ([[-0.26, 0.22], [0.12, 0.28], [0.3, 0.02], [-0.06, -0.02], [-0.3, -0.18], [0.1, -0.28]] as const).slice(0, l.count || 6).map(([x, y]) => { const yy = b.y + y * b.h; const [from, to] = p.across(yy); const xx = (from + to) / 2 + x * (to - from) * 0.95; return ball('dot', l.color, [xx, yy, p.front(xx, yy) + FRONT], [r, r, 0.06], 0, { weight: 1.6 }); }); });
detail('stripes', 'front', 'white', (p, l, size) => { const b = p.box; const n = l.count || 3; return Array.from({ length: n }, (_, k) => b.y + ((k + 0.5) / n - 0.5) * b.h * (n > 1 ? 0.92 : 0)).map((y) => { const [from, to] = p.across(y); return acrossTube('stripe', l.color, p, y, from + 0.03, to - 0.03, 0.035 * large(p) * size); }); });
detail('bars', 'front', 'white', (p, l, size) => { const b = p.box; const n = l.count || 4; return Array.from({ length: n }, (_, k) => b.x + ((k + 0.5) / n - 0.5) * b.w * 0.92).map((x) => { const [from, to] = p.along(x); return upTube('bar', l.color, p, x, from + 0.03, to - 0.03, 0.03 * large(p) * size); }); });
detail('strings', 'inside', 'white', (p, l) => { const b = p.box; const n = l.count || 6; return Array.from({ length: n }, (_, k) => b.x + ((k + 0.5) / n - 0.5) * b.w * 0.84).map((x) => { const [from, to] = p.along(x); return line('string', l.color, [[x, from + 0.05], [x, to - 0.05]], b.z + 0.03, 0, { weight: 1.5 }); }); });
detail('grid', 'front', 'white', (p, l) => { const b = p.box; const rows = [-0.25, 0, 0.25]; return [...rows.map((k) => { const y = b.y + k * b.h; const [from, to] = p.across(y); return acrossTube('grid', l.color, p, y, from + 0.03, to - 0.03, 0); }), ...rows.map((k) => { const x = b.x + k * b.w; const [from, to] = p.along(x); return upTube('grid', l.color, p, x, from + 0.03, to - 0.03, 0); })]; });
detail('band', 'front', 'gold', (p, l, size, where) => { const b = p.box; const y = b.y + (where === 'top' ? 0.38 : where === 'bottom' ? -0.38 : 0) * b.h; const h = 0.13 * b.h * size; const [a, c] = [p.across(y + h / 2), p.across(y - h / 2)]; return [panel('band', l.color, flat([[a[0], y + h / 2], [a[1], y + h / 2], [c[1], y - h / 2], [c[0], y - h / 2]], p.front(b.x, y) + FRONT), { weight: 1.5 })]; });
detail('windows', 'front', 'yellow', (p, l, size) => { const b = p.box; const n = l.count || 3; const w = Math.min((0.8 * b.w) / n / 1.5, 0.4 * b.h) * size; return [filled('windows', l.color, { x: b.x - (w * 1.5 * (n - 1)) / 2, y: b.y + 0.1 * b.h, w, h: w * 1.1, z: p.front(b.x, b.y) + FRONT }, RECT, n > 1 ? { copies: { count: n, step: [w * 1.5, 0, 0] }, weight: 1.6 } : { weight: 1.6 })]; });
detail('door', 'front', 'brown', (p, l, size) => { const b = p.box; const h = 0.46 * b.h * size; return [filled('door', l.color, { x: b.x, y: b.y - b.h / 2 + h / 2, w: h * 0.56, h, z: p.front(b.x, b.y) + FRONT }, RECT, { weight: 1.5 })]; });
detail('label', 'front', 'cream', (p, l, size) => { const b = p.box; const at: Box = { x: b.x, y: b.y - 0.04 * b.h, w: Math.min(0.72 * b.w, (p.across(b.y)[1] - p.across(b.y)[0]) * 0.86) * size, h: 0.32 * b.h * size, z: p.front(b.x, b.y) + FRONT }; return [filled('label', l.color, at, RECT, { weight: 1.4 }), line('writing', l.second || 'red', [[at.x - at.w * 0.3, at.y], [at.x + at.w * 0.3, at.y]], at.z + 0.06, 0.03)]; });
detail('clock', 'front', 'white', (p, l, size) => {
  // Dark with bright hands, because dark hands on a bright dial would disappear in the glow.
  const r = 0.42 * Math.min(p.box.w, p.box.h) * size;
  const at: Point = [p.box.x, p.box.y, p.front(p.box.x, p.box.y) + FRONT];
  return [
    ball('dial', shade('navy', 0.4), at, [2 * r, 2 * r, 0.06], 0, { weight: 0.9 }),
    ring('rim', l.color, [at[0], at[1], at[2]! + 0.05], r, 0.14 * r, { weight: 1.5 }),
    line('hours', l.color, [[at[0], at[1] + 0.7 * r], [at[0], at[1] + 0.86 * r]], at[2]! + 0.08, 0.03, { copies: { count: 12, center: [at[0], at[1], at[2]! + 0.08], angle: 360 }, weight: 1.6 }),
    line('hour hand', l.second || 'yellow', [[at[0], at[1]], [at[0] + 0.42 * r, at[1] + 0.26 * r]], at[2]! + 0.1, 0.06 * r, { weight: 1.9 }),
    line('minute hand', l.second || 'yellow', [[at[0], at[1]], [at[0], at[1] + 0.62 * r]], at[2]! + 0.1, 0.05 * r, { weight: 1.9, move: spin([at[0], at[1], at[2]! + 0.1], -1) }),
  ];
});
detail('eyes', 'front', 'white', (p, l, size) => { const b = p.box; const y = b.y + 0.12 * b.h; const [from, to] = p.across(y); const n = l.count || 2; const r = Math.min(0.13 * Math.min(b.w, b.h) * size + 0.05, (0.42 * (to - from)) / n / 0.85); return spread(n, n === 1 ? 0 : Math.min(0.42 * (to - from) * (n > 2 ? 1.5 : 1), n * r * 2.6)).flatMap((dx) => { const x = (from + to) / 2 + dx; const z = p.front(x, y) + FRONT; return [ball('eye', l.color, [x, y, z], [r * 1.7, r * 1.9, 0.08], 0, { weight: 1.9 }), ball('pupil', l.second || 'black', [x, y - 0.02, z + 0.08], [r * 0.8, r * 0.95, 0.06], 0, { weight: 2.2 })]; }); });
const mouthAt = (p: Parent, y: number, w: number, bend: number, color: string) => line('mouth', color, [[p.box.x - w, y], [p.box.x - w * 0.5, y - bend * 0.8], [p.box.x, y - bend], [p.box.x + w * 0.5, y - bend * 0.8], [p.box.x + w, y]], p.front(p.box.x + w * 0.6, y) + FRONT, 0.035, { weight: 1.9 });
detail('smile', 'front', 'red', (p, l, size) => [mouthAt(p, p.box.y - 0.14 * p.box.h, 0.2 * p.box.w * size, 0.12 * p.box.h, l.color)]);
detail('frown', 'front', 'red', (p, l, size) => [mouthAt(p, p.box.y - 0.26 * p.box.h, 0.2 * p.box.w * size, -0.12 * p.box.h, l.color)]);
detail('teeth', 'front', 'white', (p, l, size) => { const b = p.box; const n = l.count || 6; const w = (0.6 * b.w * size) / n; return [filled('teeth', l.color, { x: b.x - (w * (n - 1)) / 2, y: b.y - 0.2 * b.h, w: w * 0.9, h: 0.14 * b.h * size, z: p.front(b.x, b.y - 0.2 * b.h) + FRONT }, '50,100 0,0', { copies: { count: n, step: [w, 0, 0] }, weight: 2 })]; });
detail('steam', 'top', 'white', (p, l, size) => { const b = p.box; const n = l.count || 3; const y = b.y + b.h / 2 + 0.06; const t = 0.42 * large(p) * size; return spread(n, 0.4 * b.w).map((dx, k) => line('steam', l.color, [[b.x + dx, y], [b.x + dx + 0.1 * t, y + 0.33 * t], [b.x + dx - 0.1 * t, y + 0.66 * t], [b.x + dx + 0.08 * t, y + t]], b.z, 0, { move: { type: 'slide', axis: [0, 1, 0], distance: 0.07 * (k % 2 ? 1 : -1) }, weight: 1.5 })); });
detail('smoke', 'top', 'silver', (p, l, size) => { const b = p.box; const s = 0.3 * large(p) * size; const y = b.y + b.h / 2; return ([[0.1, 0.5, 0.7], [0.5, 1.2, 0.95], [0.2, 2.0, 1.25]] as const).map(([x, up, r]) => ball('smoke', l.color, [b.x + x * s, y + up * s, b.z - 0.04], [r * s * 1.2, r * s * 0.9], 0, { move: { type: 'slide', axis: [0.4, 1, 0], distance: 0.08 } })); });
detail('flames', 'bottom', 'orange', (p, l, size, where) => { const b = p.box; const n = l.count || 3; const s = 0.42 * large(p) * size; const up = where === 'top' ? 1 : where === 'bottom' ? -1 : 0; if (!up) { const d = where === 'left' ? -1 : 1; return [ball('flame', l.color, [b.x + d * (b.w / 2 + s * 0.6), b.y, b.z], [s * 1.4, s * 0.6, 0.2], 0, { move: { type: 'pulse', growth: 0.12 } }), ball('flame', l.second || 'yellow', [b.x + d * (b.w / 2 + s * 0.36), b.y, b.z + 0.1], [s * 0.7, s * 0.32, 0.12], 0, { weight: 1.7 })]; } return spread(n, 0.62 * b.w).flatMap((dx, k) => {
    const long = s * (n > 1 && k % 2 === 0 ? 0.85 : 1.2);
    const w = Math.min((0.9 * b.w) / n, s * 0.66);
    const root = up > 0 ? top(p, b.x + dx) : bottom(p, b.x + dx);
    const outline = up > 0 ? '~0,100 14,66 44,40 46,16 24,0' : '~24,100 46,84 44,60 14,34 0,0';
    return [
      filled('flame', l.color, { x: b.x + dx, y: root + up * (long * 0.44), w, h: long, z: b.z }, outline, { move: { type: 'pulse', growth: 0.1 }, weight: 1.2 }),
      filled('flame', l.second || 'yellow', { x: b.x + dx, y: root + up * (long * 0.24), w: w * 0.5, h: long * 0.52, z: b.z + 0.08 }, outline, { weight: 1.6 }),
    ];
  });
});
detail('sparks', 'top', 'yellow', (p, l, size) => { const b = p.box; const y = b.y + b.h / 2; const s = 0.34 * large(p) * size; return [28, 59, 90, 121, 152].map((a) => line('spark', l.color, [toward([b.x, y], a, s * 0.4), toward([b.x, y], a, s)].map(([x, yy]) => [x, yy] as const), b.z, 0.02, { move: { type: 'pulse', growth: 0.12 } })); });
detail('rays', 'around', 'yellow', (p, l, size) => { const b = p.box; const n = l.count || 12; const r = 0.54 * large(p); return [filled('rays', l.color, { x: b.x, y: b.y + r + 0.15 * large(p) * size, w: 0.12 * large(p), h: 0.26 * large(p) * size, z: b.z }, '0,100 50,0', { copies: { count: n, center: [b.x, b.y, b.z], angle: 360 }, move: spin([b.x, b.y, b.z], 1 / n > 0.2 ? 1 : 1), weight: 1.5 })]; });
detail('bubbles', 'top', 'cyan', (p, l, size, where) => { const b = p.box; const into = where === 'inside' || where === 'front'; const s = (into ? 0.22 : 0.2) * large(p) * size; const y = into ? b.y - 0.3 * b.h : b.y + b.h / 2; return ([[-0.8, 0.7, 0.8], [0.2, 1.3, 1.1], [1.0, 0.6, 0.7], [-0.3, 2.3, 0.7], [0.9, 2.1, 0.9]] as const).slice(0, l.count || 5).map(([x, up, r]) => ring('bubble', l.color, [b.x + x * s, y + up * s, b.z], r * s * 0.42, 0, { move: { type: 'slide', axis: [0, 1, 0], distance: 0.07 }, weight: 1.7 })); });
detail('drops', 'bottom', 'cyan', (p, l, size, where) => { const b = p.box; const n = l.count || 6; const s = 0.13 * large(p) * size; const y = where === 'top' ? b.y + b.h / 2 + s * 2 : b.y - b.h / 2 - s * 1.2; return Array.from({ length: n }, (_, k) => { const row = Math.floor(k / 3); return filled('drop', l.color, { x: b.x + ((k % 3) - 1 + (row % 2 ? 0.4 : 0)) * 0.3 * b.w, y: y - row * s * 2.4, w: s * 0.7, h: s * 1.3, z: b.z }, '~0,100 12,74 40,44 46,22 26,2', { move: { type: 'slide', axis: [0, -1, 0], distance: 0.08 }, weight: 1.6 }); }); });
detail('water', 'bottom', 'cyan', (p, l, size) => { const b = p.box; const w = 1.35 * b.w * size; const y = b.y - b.h / 2 - 0.05; return [0, 1].map((k) => line('water', k ? l.second || shade(l.color, 0.75) : l.color, Array.from({ length: 9 }, (_, i) => [b.x + (i / 8 - 0.5) * w + k * 0.06 * w, y - k * 0.13 * large(p) + (i % 2 ? 0.05 : -0.05) * large(p)] as const), b.z + 0.03, 0, { move: { type: 'slide', axis: [1, 0, 0], distance: k ? -0.1 : 0.1 }, weight: 1.5 })); });
detail('snow', 'around', 'white', (p, l, size, where) => { const k = where === 'inside' || where === 'front' ? 0.52 : 1; const b = { ...p.box, w: p.box.w * k, h: p.box.h * k }; return ([[-0.6, 0.62], [-0.2, 0.86], [0.3, 0.74], [0.68, 0.5], [-0.74, 0.1], [0.78, 0.0], [-0.58, -0.36], [0.6, -0.42]] as const).slice(0, l.count || 8).map(([x, y]) => ball('snow', l.color, [b.x + x * b.w * 1.05, b.y + y * b.h, b.z + 0.05], [0.08 * large(p) * size, 0.08 * large(p) * size], 0, { move: { type: 'slide', axis: [0, -1, 0], distance: 0.1 }, weight: 1.7 })); });
detail('antenna', 'top', 'silver', (p, l, size) => { const b = p.box; const n = l.count || 1; const y = top(p, b.x); const t = 0.36 * large(p) * size; return (n === 1 ? [0.0] : spread(n, 0.36 * b.w)).flatMap((dx) => [line('antenna', l.color, [[b.x + dx, y - 0.04], [b.x + dx * 1.7, y + t]], b.z, 0), ball('tip', l.second || 'red', [b.x + dx * 1.7, y + t, b.z], [0.09 * large(p), 0.09 * large(p)], 0, { weight: 2 })]); });
detail('horns', 'top', 'cream', (p, l, size) => { const b = p.box; const t = 0.34 * large(p) * size; return [-1, 1].map((s) => { const x = b.x + s * 0.27 * b.w; const y = top(p, x); return tube('horn', l.color, [[x, y - 0.06, b.z], [x + s * 0.4 * t, y + 0.42 * t, b.z], [x + s * 0.24 * t, y + t, b.z]], 0.07 * large(p), 0.02, { weight: 1.5 }); }); });
detail('ears', 'top', '', (p, l, size) => { const b = p.box; const t = 0.3 * large(p) * size; return [-1, 1].map((s) => { const x = b.x + s * 0.3 * b.w; const y = top(p, x); return filled('ear', l.color || p.color, { x: x + s * 0.02, y: y + 0.36 * t, w: 0.72 * t, h: t, z: b.z - 0.03 }, '0,100 50,0', { weight: 1.3 }); }); });
detail('arms', 'sides', '', (p, l, size, where) => { const b = p.box; const t = 0.34 * large(p) * size; const sides = where === 'left' ? [-1] : where === 'right' ? [1] : [-1, 1]; return sides.flatMap((s) => { const y = b.y + 0.06 * b.h; const x = p.across(y)[s < 0 ? 0 : 1]; const hand: Point = [x + s * t, y + (s > 0 ? 0.55 : -0.5) * t, b.z + 0.04]; return [tube('arm', l.color || dark(p.color), [[x - s * 0.05, y, b.z], [x + s * 0.6 * t, y - 0.12 * t, b.z], hand], 0.05 * large(p), 0.045 * large(p), { weight: 1.4, move: swing([x, y, b.z], s > 0 ? 8 : 4) }), ball('hand', l.second || l.color || dark(p.color), hand, [0.15 * large(p), 0.15 * large(p)], 0, { weight: 1.5 })]; }); });
detail('tail', 'left', '', (p, l, size, where) => { const b = p.box; const s = where === 'right' ? 1 : -1; const y = b.y - 0.1 * b.h; const x = p.across(y)[s < 0 ? 0 : 1]; const t = 0.5 * large(p) * size; return [tube('tail', l.color || p.color, [[x - s * 0.06, y, b.z - 0.03], [x + s * 0.5 * t, y - 0.12 * t, b.z - 0.03], [x + s * 0.86 * t, y + 0.3 * t, b.z - 0.03], [x + s * 0.8 * t, y + 0.75 * t, b.z - 0.03]], 0.06 * large(p), 0.035 * large(p), { weight: 1.3, move: swing([x, y, b.z], 7) })]; });
detail('wings', 'sides', 'white', (p, l, size) => { const b = p.box; const w = 0.78 * large(p) * size; const y = b.y + 0.12 * b.h; const [from, to] = p.across(y); return [-1, 1].map((s) => { const root = s < 0 ? from : to; const at: Box = { x: root + s * (w / 2 - 0.06), y: y + 0.1 * w, w, h: 0.66 * w, z: b.z - 0.05 }; const outline = '-50,52 -20,92 10,100 50,68 44,44 34,42 26,22 14,24 4,6 -10,12 -22,0 -50,10'; return filled('wing', l.color, at, `=${s > 0 ? outline : outline.split(' ').map((c) => { const [x, yy] = c.split(',').map(Number); return `${-x!},${yy}`; }).reverse().join(' ')}`, { move: swing([root, y], s * 12) }); }); });
detail('spikes', 'around', '', (p, l, size, where) => { const b = p.box; if (where === 'top' || where === 'bottom') { const up = where === 'top' ? 1 : -1; const n = l.count || 5; const w = (0.86 * b.w) / n; return spread(n, 0.86 * b.w - w).map((dx) => { const x = b.x + dx; const y = p.along(x)[up > 0 ? 1 : 0]; const high = Math.min(0.3 * large(p), 1.6 * w) * size; return filled('spike', l.color || p.color, { x, y: y + up * 0.42 * high, w: w * 0.96, h: high, z: b.z }, up > 0 ? '0,100 50,0' : '50,100 0,0', { weight: 1.3 }); }); } const n = l.count || 10; return Array.from({ length: n }, (_, k) => { const a = (k * 360) / n + 90; const c = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)] as const; const root: Point = [b.x + c[0] * b.w * 0.45, b.y + c[1] * b.h * 0.45, b.z]; return cone('spike', l.color || dark(p.color), root, toward(root, a, 0.3 * large(p) * size), 0.07 * large(p), { weight: 1.4 }); }); });
detail('leaves', 'top', 'green', (p, l, size) => { const b = p.box; const n = l.count || 3; const t = 0.36 * large(p) * size; const y = top(p, b.x) - 0.04; return spread(n, n > 3 ? 130 : 86).map((a) => { const at = toward([b.x, y], 90 - a, t * 0.52); return ball('leaf', l.color, [at[0], at[1], b.z - 0.02], [t, t * 0.34, 0.08], 90 - a, { weight: 1.4 }); }); });
detail('petals', 'around', 'pink', (p, l, size) => { const b = p.box; const n = l.count || 8; const r = 0.5 * large(p); return [ball('petals', l.color, [b.x, b.y + r + 0.2 * large(p) * size, b.z - 0.04], [Math.min(0.4, 3.4 / n) * large(p), 0.52 * large(p) * size, 0.12], 0, { copies: { count: n, center: [b.x, b.y, b.z - 0.04], angle: 360 }, weight: 1.1 })]; });
detail('hair', 'top', 'brown', (p, l, size) => { const b = p.box; return [-0.36, -0.18, 0, 0.18, 0.36].map((k) => { const x = b.x + k * b.w; const y = top(p, x); return tube('hair', l.color, [[x, y - 0.08, b.z + 0.03], [x + k * 0.12 * b.w, y + 0.2 * large(p) * size, b.z + 0.03]], 0.05 * large(p), 0.03, { weight: 1.4 }); }); });
detail('fringe', 'bottom', 'gold', (p, l, size) => { const b = p.box; const n = l.count || 9; const w = 0.92 * b.w; return Array.from({ length: n }, (_, k) => b.x + (k / (n - 1) - 0.5) * w).map((x) => { const y = bottom(p, x); return line('fringe', l.color, [[x, y + 0.02], [x, y - 0.2 * large(p) * size]], b.z, 0, { weight: 1.5 }); }); });
detail('strap', 'top', '', (p, l, size) => { const b = p.box; const t = 0.5 * large(p) * size; return [tube('strap', l.color || dark(p.color), [[b.x - b.w * 0.42, top(p, b.x - b.w * 0.42) - 0.05, b.z - 0.04], [b.x - b.w * 0.2, b.y + b.h / 2 + t, b.z - 0.04], [b.x + b.w * 0.2, b.y + b.h / 2 + t, b.z - 0.04], [b.x + b.w * 0.42, top(p, b.x + b.w * 0.42) - 0.05, b.z - 0.04]], 0.035, 0.035, { weight: 1.4 })]; });
detail('roots', 'bottom', 'brown', (p, l, size) => { const b = p.box; const t = 0.3 * large(p) * size; return [-0.34, -0.12, 0.12, 0.34].map((k) => { const x = b.x + k * b.w; const y = bottom(p, x); return tube('root', l.color, [[x, y + 0.04, b.z], [x + k * t, y - 0.5 * t, b.z], [x + k * 2.4 * t, y - t, b.z]], 0.04, 0.02, { weight: 1.5 }); }); });
detail('hands', 'front', 'black', (p, l, size) => { const r = 0.42 * Math.min(p.box.w, p.box.h) * size; const at: Point = [p.box.x, p.box.y, p.front(p.box.x, p.box.y) + FRONT + 0.05]; return [line('hour hand', l.color, [[at[0], at[1]], [at[0] + 0.42 * r, at[1] + 0.3 * r]], at[2]!, 0.045, { weight: 1.9 }), line('minute hand', l.color, [[at[0], at[1]], [at[0], at[1] + 0.82 * r]], at[2]!, 0.035, { weight: 1.9, move: spin([at[0], at[1], at[2]!], -1) })]; });
detail('zigzag', 'front', 'yellow', (p, l, size) => { const b = p.box; const [from, to] = p.across(b.y); return [line('zigzag', l.color, Array.from({ length: 9 }, (_, k) => [from + 0.04 + ((to - from - 0.08) * k) / 8, b.y + (k % 2 ? 0.1 : -0.1) * b.h * size] as const), p.front(b.x, b.y) + FRONT + 0.03, 0.035, { weight: 1.6 })]; });
detail('icing', 'top', 'pink', (p, l, size) => { const b = p.box; const y = b.y + b.h / 2; const h = 0.24 * b.h * size; const [from, to] = p.across(y - 0.04 * b.h); return [panel('icing', l.color, flat([[from, y], [to, y], [to, y - h], ...[0.82, 0.66, 0.5, 0.34, 0.18].map((k, i): Corner => [from + k * (to - from), y - h * (i % 2 ? 1.25 : 0.55)]), [from, y - h]], p.front(b.x, y - h) + FRONT), { weight: 1.3 })]; });
detail('sprinkles', 'front', 'white', (p, l) => { const b = p.box; return ['red', 'yellow', 'cyan', 'white', 'lime', 'magenta', 'orange', 'white'].slice(0, l.count || 8).map((c, k) => { const y = b.y + [0.3, 0.22, 0.32, 0.02, -0.06, -0.24, -0.3, -0.2][k]! * b.h; const [from, to] = p.across(y); const x = (from + to) / 2 + [-0.24, 0.06, 0.3, -0.34, 0.3, -0.1, 0.18, -0.36][k]! * (to - from); return ball('sprinkle', l.color === 'white' ? c : l.color, [x, y, p.front(x, y) + FRONT], [0.09 * large(p), 0.07 * large(p), 0.05], k * 40, { weight: 1.8 }); }); });

export const FORMS: Readonly<Record<string, Form>> = forms;
export const DETAILS: Readonly<Record<string, Detail>> = details;
/** Things that people hold and wear, which can also be parts, unless there is a simpler form with the same name. */
export const BORROWED: readonly string[] = [...Object.keys(PROPS), ...Object.keys(SKETCHED_PROPS), ...Object.keys(HATS)].filter((name) => !Object.hasOwn(forms, name) && !Object.hasOwn(details, name));
