import { describe, expect, it } from 'vitest';
import { breakLines, brighten, crop, removeBackground, type Raster } from '../src/picture';

type Color = readonly [number, number, number, number];
const WHITE: Color = [255, 255, 255, 255];
const BLACK: Color = [10, 10, 10, 255];
const NAVY: Color = [0, 20, 80, 255];
const CLEAR: Color = [0, 0, 0, 0];

/** Draws letters as pixels, e.g. ['.#.', '###']. */
function paint(rows: readonly string[], colors: Record<string, Color>): Raster {
  return { width: rows[0]!.length, height: rows.length, data: new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((c) => colors[c]!))) };
}
const visible = ({ width, height, data }: Raster) =>
  Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (data[4 * (y * width + x) + 3]! > 127 ? '#' : '.')).join(''));
const pixel = ({ width, data }: Raster, x: number, y: number) => [...data.slice(4 * (y * width + x), 4 * (y * width + x) + 4)];

describe('removeBackground', () => {
  it('removes a plain background, also inside holes', () => {
    const logo = paint(['.......', '.#####.', '.#...#.', '.#####.', '.......'], { '.': WHITE, '#': NAVY });
    removeBackground(logo);
    expect(visible(logo)).toEqual(['.......', '.#####.', '.#...#.', '.#####.', '.......']);
  });
  it('keeps pictures that are already transparent, and photos', () => {
    const icon = paint(['.w.', 'www'], { '.': CLEAR, w: WHITE });
    removeBackground(icon);
    expect(visible(icon)).toEqual(['.#.', '###']);
    const photo = paint(['abc', 'cab', 'bca'], { a: [200, 30, 30, 255], b: [30, 200, 30, 255], c: [30, 30, 200, 255] });
    removeBackground(photo);
    expect(visible(photo)).toEqual(['###', '###', '###']);
  });
});

describe('brighten', () => {
  it('turns black into white and dark blue into bright blue', () => {
    const logo = paint(['kn'], { k: BLACK, n: NAVY });
    brighten(logo);
    expect(pixel(logo, 0, 0)).toEqual([235, 235, 235, 255]);
    const [red, , blue] = pixel(logo, 1, 0);
    expect(blue).toBeGreaterThan(200);
    expect(red).toBeLessThan(40);
  });
  it('switches black off when it sits next to white', () => {
    const panda = paint(['wwk'], { w: WHITE, k: BLACK });
    brighten(panda);
    expect(visible(panda)).toEqual(['##.']);
  });
});

describe('crop', () => {
  it('leaves one empty pixel around the picture', () => {
    const picture = paint(['.....', '...#.', '..##.', '.....'], { '.': CLEAR, '#': WHITE });
    expect(visible(crop(picture))).toEqual(['....', '..#.', '.##.', '....']);
  });
  it('refuses an empty picture', () => {
    expect(() => crop(paint(['..'], { '.': CLEAR }))).toThrow('nothing to see');
  });
});

describe('breakLines', () => {
  const width = (line: string) => line.length;
  it('fills wide and tall screens', () => {
    const words = 'one two three four'.split(' ');
    expect(breakLines(words, width, 1, 30)).toEqual(['one two three four']);
    expect(breakLines(words, width, 1, 4)).toEqual(['one two', 'three four']);
    expect(breakLines(words, width, 1, 0.5)).toEqual(['one', 'two', 'three', 'four']);
  });
  it('leaves no word alone on the last line', () => {
    const lines = breakLines('happy new year 2027 from all of us'.split(' '), (line) => line.length / 1.9, 1.08, 2.47);
    expect(lines.join(' ')).toBe('happy new year 2027 from all of us');
    expect(Math.min(...lines.map((line) => line.length))).toBeGreaterThan(8);
  });
});
