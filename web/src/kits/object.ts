// The kit for everything that has no kit of its own. It is built from phrases, the way people describe things:
//
//   object, wide silver box, two amber toast top, small black pole right, two black feet
//   object, green cactus, orange bucket bottom, two white eyes, smile
//
// The first phrase is the main part. Every other one is attached to it, or with "of pole" to another part. The words
// of a phrase can have any order: how many, how large, the color or two, the form, and where: top, bottom, left,
// right, sides, front, back, inside or around, and then upper, lower, left or right.
import { BORROWED, DETAILS, FORMS, borrowed, into, outlineOf, proportions, written, type Box, type Corner, type Look, type Parent, type Place } from './forms.ts';
import { LONGEST_WORDS, writable } from './letters.ts';
import { isColor, mirrored, shade, turnAround, type Model, type Piece } from './pen.ts';
import { RecipeError, bounds } from './sketch.ts';

export const COUNTS: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
export const SIZES: Readonly<Record<string, number>> = { tiny: 0.36, small: 0.62, big: 1.45, huge: 2 };
/** How much wider and higher an adjective makes a part. L and S stand for its longer and its shorter side. */
const SHAPES: Readonly<Record<string, Partial<Record<'w' | 'h' | 'L' | 'S', number>>>> = {
  wide: { w: 1.5 }, narrow: { w: 0.6 }, tall: { h: 1.5 }, low: { h: 0.6 }, flat: { h: 0.4 },
  long: { L: 1.6 }, short: { L: 0.6 }, thin: { S: 0.55 }, thick: { S: 1.8 },
}; // prettier-ignore
export const ADJECTIVES = Object.keys(SHAPES);
export const PLACES: readonly Place[] = ['top', 'bottom', 'left', 'right', 'sides', 'front', 'back', 'inside', 'around'];
export const CORNERS = ['upper', 'lower', 'left', 'right'] as const;
export const STATES = ['lying', 'upside-down', 'spinning', 'swinging', 'glowing', 'floating'] as const;

/** Other words for the same form, because people have many. */
export const OTHER_WORDS: Readonly<Record<string, string>> = {
  sphere: 'ball', globe: 'ball', circle: 'disc', coin: 'disc', lens: 'disc', button: 'buttons', dot: 'dots', spots: 'dots', spot: 'dots',
  rectangle: 'box', square: 'block', cube: 'block', brick: 'box', cylinder: 'can', tin: 'can', stick: 'pole', rod: 'pole', tube: 'pole', pipe: 'pole',
  lever: 'pole', leg: 'legs', foot: 'feet', wheel: 'wheel', cushion: 'pillow', diamond: 'gem', crystal: 'gem', pyramid: 'triangle', cup: 'mug',
  bucketful: 'bucket', eyeball: 'eye', mouth: 'smile', stripe: 'stripes', line: 'stripes', lines: 'stripes', belt: 'band', window: 'windows',
  cloth: 'box', board: 'box', panel: 'box', tray: 'plate', dish: 'plate', saucer: 'plate', rope: 'rope', string: 'rope', cord: 'rope', wire: 'rope',
  fire: 'flame', bow: 'ribbon', teardrop: 'drop', wave: 'water', waves: 'water', antennas: 'antenna', antennae: 'antenna', arm: 'arms',
  'light bulb': 'pear', bulb: 'pear', bread: 'toast', note: 'paper', page: 'paper', letter: 'envelope', trunk: 'pole', branch: 'pole', needle: 'pole',
  cylinderical: 'can', cap: 'dome', basket: 'bucket', crate: 'block', chest: 'box', ears: 'ears', ear: 'ears', beam: 'pole', post: 'pole', column: 'pole',
}; // prettier-ignore

export interface Phrase {
  count: number; // 0 if nobody said it
  size: number;
  shapes: string[];
  colors: string[];
  form: string;
  text: string; // for "text HELLO", and for "the cat" the name
  place: Place | '';
  corners: string[];
  states: string[];
  tilt: number; // degrees, to the left is positive
  of: string;
}

/** The name of a form with one or two words at the start of `words`, or nothing. */
function formAt(words: readonly string[]): [form: string, used: number] | undefined {
  const known = (name: string) => Object.hasOwn(FORMS, name) || Object.hasOwn(DETAILS, name) || BORROWED.includes(name);
  for (const used of [2, 1]) {
    const name = words.slice(0, used).join(' ');
    if (words.length < used) continue;
    if (known(name)) return [name, used];
    if (Object.hasOwn(OTHER_WORDS, name)) return [OTHER_WORDS[name]!, used];
  }
  return undefined;
}

export function readPhrase(phrase: string): Phrase {
  const words = phrase.trim().split(/\s+/);
  const out: Phrase = { count: 0, size: 1, shapes: [], colors: [], form: '', text: '', place: '', corners: [], states: [], tilt: 0, of: '' };
  while (words.length > 0) {
    const word = words[0]!;
    const form = out.form ? undefined : formAt(words);
    if (word === 'the' && !out.form) {
      words.shift();
      const end = words.findIndex((w, i) => (PLACES as readonly string[]).includes(w) || w === 'of' || (w === 'tilted' && i > 0 && ['left', 'right'].includes(words[i + 1]!)));
      out.form = 'the';
      out.text = words.splice(0, end < 0 ? words.length : end).join(' ');
      if (!out.text) throw new RecipeError('"the" needs a name');
      continue;
    }
    if (form) {
      out.form = form[0];
      words.splice(0, form[1]);
      if (out.form === 'text') {
        const letters: string[] = [];
        while (words.length > 0 && /^[A-Z0-9!?&'.:+-]+$/.test(words[0]!)) letters.push(words.shift()!);
        out.text = writable(letters.join(' ')).slice(0, LONGEST_WORDS);
        if (!out.text) throw new RecipeError('"text" needs capital letters');
      }
      continue;
    }
    words.shift();
    if (Object.hasOwn(COUNTS, word)) out.count = COUNTS[word]!;
    else if (Object.hasOwn(SIZES, word)) out.size = SIZES[word]!;
    else if (Object.hasOwn(SHAPES, word)) out.shapes.push(word);
    else if (isColor(word) && out.colors.length < 2) out.colors.push(word);
    else if (word === 'tilted') {
      const side = words[0] === 'left' || words[0] === 'right' ? words.shift() : 'right';
      out.tilt = side === 'left' ? 24 : -24;
    } else if ((STATES as readonly string[]).includes(word)) out.states.push(word);
    else if (!out.place && (PLACES as readonly string[]).includes(word)) out.place = word as Place;
    else if ((CORNERS as readonly string[]).includes(word)) out.corners.push(word);
    else if (word === 'of') {
      const part = words[0] === 'the' ? undefined : formAt(words);
      const name = words.splice(0, part?.[1] ?? words.length).join(' ');
      out.of = part?.[0] ?? OTHER_WORDS[name] ?? name;
    } else throw new RecipeError(`"${word}" is not a word for a part`);
  }
  if (!out.form) throw new RecipeError(`"${phrase.trim()}" doesn't name a form`);
  return out;
}

interface Part extends Parent {
  form: string;
  pieces: Piece[];
  behind: boolean;
}

const RECT: Corner[] = [[-50, 100], [50, 100], [50, 0], [-50, 0]];
const STICKS: ReadonlySet<string> = new Set(['pole', 'rope', 'blade', 'spoon', 'fork', 'knife']);
const HALF_DEPTH: Readonly<Record<string, number>> = { ball: 0.4, oval: 0.4, cone: 0.28, cactus: 0.12, skull: 0.3 };

/** The part of an outline between two edges, at a height or at a width. */
function cut(outline: readonly Corner[], at: number, axis: 0 | 1, otherwise: Corner): Corner {
  const hits: number[] = [];
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const [a, b] = [p[1 - axis]!, q[1 - axis]!];
    if (a === b || at < Math.min(a, b) || at > Math.max(a, b)) return;
    hits.push(p[axis]! + ((at - a) / (b - a)) * (q[axis]! - p[axis]!));
  });
  return hits.length > 1 ? [Math.min(...hits), Math.max(...hits)] : otherwise;
}

function parent(form: string, box: Box, color: string): Parent {
  const known = FORMS[form];
  const outline = known ? outlineOf(known, box) : RECT.map(([a, b]): Corner => [box.x + (a / 100) * box.w, box.y + (b / 100 - 0.5) * box.h]);
  const depth = (HALF_DEPTH[form] ?? 0) * Math.min(box.w, box.h);
  const [x0, x1, y0, y1] = [box.x - box.w / 2, box.x + box.w / 2, box.y - box.h / 2, box.y + box.h / 2];
  const inside = (value: number, low: number, high: number) => Math.min(high - 0.02 * (high - low), Math.max(low + 0.02 * (high - low), value));
  return {
    box,
    color,
    front: (x, y) => box.z + depth * Math.sqrt(Math.max(0, 1 - ((x - box.x) / (box.w / 2)) ** 2 - ((y - box.y) / (box.h / 2)) ** 2)),
    across: (y) => cut(outline, inside(y, y0, y1), 0, [x0, x1]),
    along: (x) => cut(outline, inside(x, x0, x1), 1, [y0, y1]),
  };
}

/** Finds a known shape by its name, for "the cat". */
export type Lookup = (name: string) => Model;
const nobody: Lookup = (name) => {
  throw new RecipeError(`nothing is called "${name}"`);
};

function sizeOf(p: Phrase, natural: readonly [number, number], base: number): [number, number] {
  let [w, h] = [natural[0] * base * p.size, natural[1] * base * p.size];
  for (const word of p.shapes) {
    const s = SHAPES[word]!;
    const upright = h >= w;
    w *= (s.w ?? 1) * ((upright ? s.S : s.L) ?? 1);
    h *= (s.h ?? 1) * ((upright ? s.L : s.S) ?? 1);
  }
  return p.states.includes('lying') && h > w ? [h, w] : [w, h];
}

/** Draws one form into a box. */
function draw(p: Phrase, box: Box, look: Look, model: Model | undefined): Piece[] {
  if (model) return into(model.pieces, box);
  if (Object.hasOwn(FORMS, p.form)) return FORMS[p.form]!.draw(box, look);
  return borrowed(p.form, box, p.colors[0] ?? '')!;
}

const share = (pieces: readonly Piece[], factor: number) => pieces.map((piece): Piece => ({ ...piece, share: piece.share * factor }));

export function buildObject(phrases: readonly string[], lookup: Lookup = nobody): Model {
  const all = phrases.map(readPhrase);
  if (all.length === 0) throw new RecipeError('an object needs a main part');
  if (all.length > 16) throw new RecipeError('an object can have up to 16 parts');
  const parts: Part[] = [];
  let mainArea = 1;

  for (const p of all) {
    const detail = DETAILS[p.form];
    const owner = parts.length === 0 ? undefined : p.of ? (parts.findLast((part) => part.form === p.of) ?? parts.at(-1)!) : parts[0]!;
    if (!owner && detail) throw new RecipeError(`"${p.form}" can't be the main part`);
    if (detail && owner) {
      const place = p.place || detail.at;
      const same = !p.colors[0] || p.colors[0] === owner.color;
      const color = p.colors[0] ?? detail.color;
      const thick = p.shapes.includes('thick') ? 1.7 : p.shapes.includes('thin') ? 0.6 : 1;
      const long = p.shapes.includes('long') || p.shapes.includes('tall') ? 1.6 : p.shapes.includes('short') || p.shapes.includes('low') ? 0.6 : 1;
      const wide = p.shapes.includes('wide') ? 1.4 : p.shapes.includes('narrow') ? 0.65 : 1;
      const onIt = place === 'front' || place === 'inside';
      const look: Look = { color: onIt && same && color === owner.color ? shade(color, 0.62) : color, second: p.colors[1] ?? '', count: p.count };
      const pieces = detail.draw(owner, look, p.size * long * (onIt || place === 'around' ? wide * thick : 1), place, 1, thick);
      const { left, right, low, high } = bounds(pieces);
      const box: Box = { x: (left + right) / 2, y: (low + high) / 2, w: right - left, h: high - low, z: owner.box.z + 0.1 };
      parts.push({ ...parent('', box, color), form: p.form, pieces, behind: false });
      continue;
    }
    const model = p.form === 'the' ? lookup(p.text) : p.form === 'text' ? written(p.text, p.colors[0] ?? 'white') : undefined;
    const known = FORMS[p.form];
    const natural = model ? proportions(model.pieces) : known ? known.size : proportions(borrowed(p.form, { x: 0, y: 0, w: 1, h: 1, z: 0 }, '')!);
    const color = p.colors[0] ?? known?.color ?? '';
    const turned = (pieces: Piece[], box: Box) => {
      let out = pieces;
      if (p.states.includes('upside-down')) out = turnAround(out, 180, [box.x, box.y]);
      if (p.tilt) out = turnAround(out, p.tilt, [box.x, box.y]);
      const lazy = out.map((piece): Piece => {
        if (piece.move) return piece;
        if (p.states.includes('spinning')) return { ...piece, move: { type: 'spin', axis: [0, 0, 1], pivot: [box.x, box.y, box.z], turns: 1 } };
        if (p.states.includes('swinging')) return { ...piece, move: { type: 'swing', axis: [0, 0, 1], pivot: [box.x, box.y + box.h / 2, box.z], angle: 14 } };
        if (p.states.includes('glowing')) return { ...piece, move: { type: 'pulse', growth: 0.12 } };
        return piece;
      });
      return lazy;
    };
    if (!owner) {
      const [w, h] = sizeOf(p, natural, 2);
      const box: Box = { x: 0, y: 0, w, h, z: 0 };
      mainArea = w * h;
      const count = Math.min(5, p.count || 1); // "two red ball" stand side by side
      const boxes = Array.from({ length: count }, (_, k): Box => ({ ...box, x: (k - (count - 1) / 2) * w * 1.12 }));
      const pieces = boxes.flatMap((b) => turned(draw(p, b, { color, second: p.colors[1] ?? '', count: 0 }, model), b));
      parts.push({ ...parent(p.form, box, color), form: p.form, pieces, behind: false });
      continue;
    }

    const place = p.place || known?.at || 'front';
    const o = owner.box;
    const [longer, shorter] = [Math.max(o.w, o.h), Math.min(o.w, o.h)];
    const onIt = place === 'front' || place === 'inside';
    // Something on the front of a tall thing is measured by its width too, and something at the end of a stick isn't tiny.
    const reference = onIt ? Math.sqrt(o.w * o.h) : longer > 2.6 * shorter && place !== 'back' ? (place === 'top' || place === 'bottom' ? Math.max(1.1, o.w) : 0.5 * longer + 0.4) : longer;
    const stick = STICKS.has(p.form);
    // Letters have to be as large as what they are on, or nobody can read them.
    const fit = p.form === 'text' && onIt ? 1.4 : place === 'back' ? Math.max(1, known?.fit ?? 1) : stick ? (place === 'bottom' ? 1 : 0.5) : (known?.fit ?? (p.form === 'the' ? 0.6 : 0.55));
    let [w, h] = sizeOf(p, natural, reference * fit);
    // A handle points away from the pan.
    if (stick && (place === 'left' || place === 'right' || place === 'sides') && h > w && !p.shapes.includes('tall')) [w, h] = [h, w];
    if (onIt) {
      // What is on something doesn't stick out of it.
      const [from, to] = owner.across(o.y);
      const k = Math.min(1, (0.94 * (to - from)) / w, (0.94 * o.h) / h) * (p.form === 'text' ? Math.min(1, p.size) : 1);
      [w, h] = [w * k, h * k];
    }
    if (place === 'around' && (p.form === 'hoop' || p.form === 'ring')) {
      // One ring around the middle, like the one of Saturn.
      const box: Box = { x: o.x, y: o.y, w: 1.7 * o.w * p.size * (p.shapes.includes('wide') ? 1.2 : 1), h: 0.3 * o.h, z: o.z };
      const pieces = share(FORMS.hoop!.draw(box, { color, second: '', count: 0 }), 1.4);
      parts.push({ ...parent('', box, color), form: p.form, pieces, behind: false });
      continue;
    }
    const count = place === 'around' ? p.count || 6 : place === 'sides' ? 1 : p.count || 1;
    const has = (word: string) => p.corners.includes(word);
    const aside = has('left') ? -0.29 : has('right') ? 0.29 : 0;
    const upward = has('upper') ? 0.28 : has('lower') ? -0.28 : 0;
    const gap = p.states.includes('floating') ? 0.16 * reference : -0.03 * reference;
    const boxes: (Box & { flip?: boolean })[] = [];
    if (place === 'top' || place === 'bottom') {
      const room = count > 1 ? Math.min((0.96 * o.w) / count / w, 1) : 1;
      if (count > 1 && room < 0.55) [w, h] = [w * Math.max(room, 0.4), h * Math.max(room, 0.4)];
      const step = count > 1 ? Math.max(w * 1.06, (0.78 * o.w) / count) : 0;
      for (let k = 0; k < count; k++) {
        const x = o.x + aside * o.w * 1.2 + (k - (count - 1) / 2) * step;
        const edge = owner.along(x)[place === 'top' ? 1 : 0];
        boxes.push({ x, y: place === 'top' ? edge + h / 2 + gap : edge - h / 2 - gap, w, h, z: o.z + (place === 'top' ? -0.02 : 0.02) });
      }
    } else if (place === 'left' || place === 'right' || place === 'sides') {
      const sides = place === 'sides' ? [-1, 1] : [place === 'left' ? -1 : 1];
      for (const s of sides)
        for (let k = 0; k < count; k++) {
          const y = o.y + upward * o.h + (k - (count - 1) / 2) * h * 1.15;
          const edge = owner.across(y)[s < 0 ? 0 : 1];
          boxes.push({ x: edge + s * (w / 2 + gap), y, w, h, z: o.z - 0.02, flip: s < 0 });
        }
    } else if (place === 'around') {
      for (let k = 0; k < count; k++) {
        const a = Math.PI / 2 + (2 * Math.PI * k) / count;
        boxes.push({ x: o.x + Math.cos(a) * (o.w / 2 + w * 0.75 + gap), y: o.y + Math.sin(a) * (o.h / 2 + h * 0.75 + gap), w, h, z: o.z });
      }
    } else {
      const back = place === 'back';
      const step = count > 1 ? Math.min(w * 1.15, (0.9 * o.w) / count) : 0;
      if (count > 1 && step < w * 0.95) [w, h] = [(w * step) / w / 1.1, (h * step) / w / 1.1];
      for (let k = 0; k < count; k++) {
        const y = o.y + upward * o.h * (back ? 1.5 : 1);
        const [from, to] = owner.across(y);
        const x = (back ? o.x : (from + to) / 2) + aside * (back ? 1.6 * o.w : to - from) + (k - (count - 1) / 2) * step;
        boxes.push({ x, y, w, h, z: back ? o.z - 0.35 : place === 'inside' ? o.z + 0.04 : owner.front(x, y) + 0.08 });
      }
    }
    const small = (w * h * boxes.length) / mainArea;
    const weight = small < 0.03 ? 1.9 : small < 0.08 ? 1.55 : small < 0.2 ? 1.25 : 1;
    const same = (onIt || place === 'back') && color === owner.color;
    const look: Look = { color: same ? shade(color, 0.62) : color, second: p.colors[1] ?? '', count: 0 };
    const pieces = boxes.flatMap(({ flip, ...box }) => {
      const drawn = turned(draw(p, box, look, model), box);
      return share(flip && p.form !== 'text' && p.form !== 'the' ? mirrored(drawn, box.x) : drawn, weight);
    });
    const [first, last] = [boxes[0]!, boxes.at(-1)!];
    const box: Box = boxes.length === 1 ? first : { x: (first.x + last.x) / 2, y: first.y, w: Math.abs(last.x - first.x) + w, h, z: first.z };
    parts.push({ ...parent(boxes.length === 1 ? p.form : '', box, color), form: p.form, pieces, behind: place === 'back' });
  }

  const pieces = [...parts.filter((part) => part.behind), ...parts.filter((part) => !part.behind)].flatMap((part) => part.pieces);
  const main = parts[0]!;
  const { x, y, h } = main.box;
  const [from, to] = main.across(y + 0.36 * h);
  const peak = y + h / 2;
  return {
    pieces,
    head: { at: [x, peak - 0.3 * Math.min(h, to - from), 0.1], size: Math.min(1.1 * (to - from), 1.4 * h) * 0.86 },
    back: [x, peak, 0],
    hand: [main.across(y)[1], y, 0.1],
    ground: bounds(pieces).low,
  };
}

/** All names of forms and details, for the grammar and for the guide. */
export const FORM_NAMES: readonly string[] = [...Object.keys(FORMS), ...Object.keys(DETAILS), ...BORROWED];
