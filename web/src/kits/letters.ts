// Block letters, drawn with a few strokes each, so that words can stand next to other things in the sky.
import { panel, type Model, type Piece, type Point } from './pen.ts';
import { RecipeError } from './sketch.ts';

// Corners as pairs of digits: x from 0 to 4 and y from 0 to 6. A space starts a new stroke.
const STROKES: Readonly<Record<string, string>> = {
  A: '002640 1232', B: '03063645443303 030030414233', C: '4536160501103041', D: '00062644422000', E: '46060040 0333', F: '460600 0333',
  G: '4536160501104043 2343', H: '0006 4046 0343', I: '0006', J: '4641301001', K: '0006 460340', L: '060040', M: '0006234640', N: '00064046',
  O: '1030414536160501 0110', P: '00063645443303', Q: '1030414536160501 0110 2240', R: '00063645443303 2340', S: '4536160504424130 301001',
  T: '0646 2026', U: '060110304146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320', Z: '06460040',
  0: '1030414536160501 0110', 1: '041610', 2: '05163645440040', 3: '05163645443313 334241301001', 4: '30360242', 5: '4606033342413000',
  6: '4536160501103041 41423303', 7: '064610', 8: '1304051636454433 3313020110304142 4233', 9: '0110304145361605 05041343',
  '!': '0602 0100', '?': '051636454422 2120', '-': '0333', '+': '2125 0343', "'": '0605', '.': '0100', ':': '0504 0201', '&': '401415263534 340201102042',
}; // prettier-ignore

export const LETTERS = Object.keys(STROKES).join('');
export const LONGEST_WORDS = 24;
const HALF = 0.46; // of the thickness of a stroke
const GAP = 1.5;

/** The outline of a thick line through the corners. */
function outline(line: readonly (readonly [number, number])[]): [number, number][] {
  const sides = line.map(([x, y], i) => {
    const unit = (a: readonly [number, number], b: readonly [number, number]) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / length, (b[1] - a[1]) / length] as const;
    };
    const before = i > 0 ? unit(line[i - 1]!, line[i]!) : unit(line[0]!, line[1]!);
    const after = i < line.length - 1 ? unit(line[i]!, line[i + 1]!) : before;
    const [mx, my] = [-(before[1] + after[1]), before[0] + after[0]];
    const long = Math.hypot(mx, my) || 1;
    // At a corner the two edges meet farther out, but not endlessly far.
    const stretch = Math.min(1.9, 2 / Math.max(0.6, long));
    const [ex, ey] = i === 0 ? [-before[0], -before[1]] : i === line.length - 1 ? before : [0, 0]; // the ends are square
    return [[x + HALF * ((mx / long) * stretch + ex), y + HALF * ((my / long) * stretch + ey)], [x + HALF * (-(mx / long) * stretch + ex), y + HALF * (-(my / long) * stretch + ey)]] as [[number, number], [number, number]];
  });
  return [...sides.map(([left]) => left), ...sides.map(([, right]) => right).reverse()];
}

const strokesOf = (letter: string) => STROKES[letter]!.split(' ').map((stroke) => stroke.match(/../g)!.map((xy) => [Number(xy[0]), Number(xy[1])] as const));
const widthOf = (letter: string) => (letter === ' ' ? 1.4 : Math.max(...strokesOf(letter).flat().map(([x]) => x)));

/** Breaks words into lines so that they look like a block and not like a ribbon. */
function lines(words: string[]): string[] {
  const all = words.join(' ').length;
  const wide = Math.max(...words.map((word) => word.length), all <= 9 ? all : Math.ceil(Math.sqrt(3.2 * all)));
  const out: string[] = [];
  for (const word of words) {
    if (out.length > 0 && out.at(-1)!.length + 1 + word.length <= wide) out[out.length - 1] += ` ${word}`;
    else out.push(word);
  }
  return out;
}

/** Everything that the drones can write: capital letters, digits and a few signs. */
export const writable = (text: string): string =>
  text.toUpperCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'SS').replace(/[^A-Z0-9!?+'.:& -]/g, ' ').replace(/\s+/g, ' ').trim();

/** In winter "NEWYEAR" is the year that everybody celebrates. */
export const newYear = (today = new Date()): string => String(today.getFullYear() + (today.getMonth() >= 6 ? 1 : 0));

export function letters(text: string, color = 'white'): Model {
  const plain = writable(text.replace(/\bNEWYEAR\b/, newYear()));
  if (!plain) throw new RecipeError('there are no letters to write');
  if (plain.length > LONGEST_WORDS) throw new RecipeError(`a text can have ${LONGEST_WORDS} letters`);
  const pieces: Piece[] = [];
  const rows = lines(plain.split(' '));
  rows.forEach((row, r) => {
    const wide = [...row].reduce((sum, letter) => sum + widthOf(letter) + GAP, -GAP);
    let x = -wide / 2;
    const y = (rows.length - 1 - r) * 7.8;
    for (const letter of row) {
      if (letter !== ' ')
        for (const stroke of strokesOf(letter)) pieces.push(panel(letter, color, outline(stroke).map(([u, v]): Point => [(x + u) / 6, (y + v) / 6, 0]), { weight: 1.25 }));
      x += widthOf(letter) + GAP;
    }
  });
  const high = (rows.length * 7.8 - 1.8) / 6;
  return { pieces, head: { at: [0, high, 0], size: 1 }, back: [0, high, 0], hand: [1, high / 2, 0], ground: 0 };
}
