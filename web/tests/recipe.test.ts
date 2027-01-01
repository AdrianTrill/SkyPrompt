import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mashups } from '../library/mashups';
import { readLibrary } from '../library/read';
import { newYear } from '../src/kits/letters';
import { COLORS, area, ball, place, swing, type Piece } from '../src/kits/pen';
import { cook, mend, shortest } from '../src/kits/recipe';
import { bounds } from '../src/kits/sketch';
import { recolor } from '../src/kits/variants';
import { Library } from '../src/match/library';

const folder = new URL('../library/', import.meta.url);
const written = readdirSync(folder).filter((file) => file.endsWith('.txt')).flatMap((file) => readLibrary(readFileSync(new URL(file, folder), 'utf8')));
const library = [...written, ...mashups(written)];
const { known } = Library.from(library.map(({ names, category, recipe }) => [names, category, recipe]));

describe('recipes', () => {
  it('makes a shape from every entry of the library, also in its shortest form', () => {
    expect(library.length).toBeGreaterThan(2000);
    for (const { names, recipe } of library) expect(cook('x', shortest(recipe), known), names[0]).toEqual(cook('x', recipe, known));
  }, 60_000);

  it.each([
    ['', /starts with/],
    ['dog', /no kit called "dog"/],
    ['beast wings 3', /not an option/],
    ['beast ears purple', /can't be "purple"/],
    ['beast color #zzz', /can't be/],
    ['beast body 1e9 1', /needs numbers/],
    ['beast body 0 -5', /above 0/],
    ['constructor', /no kit/],
    ['beast __proto__ 1', /not an option/],
    ['ball eye red: 1,2', /size/],
    ['ball eye red: 1,NaN 2,2', /number/],
    ['tube x red x999+1,0: 0,0 1,1', /./],
    ['cub;wears tinfoil', /no hat/],
    ['cub;holds __proto__', /thing to hold/],
    ['cub;on cub;on cub;on cub;on cub;on cub;on cub', /up to 6/],
  ])('says what is wrong with "%s"', (recipe, problem) => expect(() => cook('x', recipe)).toThrow(problem));

  it.each([
    // These really came from the small model.
    ['person pose hold outfit apron color barber second black\nwears beanie red\nholds balloon red', 'person pose hold outfit apron second black\nwears beanie red\nholds balloon red'],
    ['person outfit suit color navy\nwears sombrero\nholds cake', 'person outfit suit color navy\nwears sombrero'],
    ['car style mop wheels .5', 'car wheels .5'],
    ['cub wings big color tan;on ball eye;on skateboard', 'cub color tan\non skateboard'],
    ['ball body red: 0,0 2,2\nball eye what: 1\nball nose blue: 1,0 .5,.5', 'ball body red: 0,0 2,2\nball nose blue: 1,0 .5,.5'],
    ['cub', 'cub'],
  ])('mends "%s"', (recipe, mended) => expect(mend(recipe)).toBe(mended));

  it.each(['', 'dragon', 'a nice cat', 'wears crown', 'ball', 'constructor', 'holds __proto__'])('cannot save "%s"', (recipe) => expect(() => mend(recipe)).toThrow());

  it('puts a hat on the head and a rider on the back', () => {
    const height = (recipe: string, name: string) => { const { low, high } = bounds(cook('x', recipe).parts.filter((part) => part.name === name)); return (low + high) / 2; };
    expect(height('cub;wears top hat', 'brim')).toBeGreaterThan(height('cub;wears top hat', 'pupils'));
    expect(height('cub;on skateboard', 'wheel')).toBeLessThan(height('cub;on skateboard', 'body'));
  });

  it('switches lights off for what is black on something bright, and only there', () => {
    const color = (recipe: string) => cook('x', recipe).parts.at(-1)!.color;
    expect(color('ball face yellow: 0,0 4,4;ball eye black: 1,1,1 .5,.5,.1')).toBe('#000000');
    expect(color('ball face yellow: 0,0 4,4;ball hat black: 1.8,1.8,1 .5,.5,.1')).toBe(COLORS.black);
    expect(color('panel wall white: -2,-2 -2,2 2,2 2,-2;panel door black: 0,0 0,2 1,2 1,0')).toMatch(/^#0[1-9a-f]/); // it touches the edge
    expect(color('ball cat black: 0,0 4,4')).toBe(COLORS.black);
  });

  it('sends no drones to what is painted over', () => {
    const square = (name: string, half: number) => `panel ${name} red: -${half},-${half} -${half},${half} ${half},${half} ${half},-${half}`;
    expect(cook('x', `${square('small', 1)};${square('large', 1.2)}`).parts.map(({ name }) => name)).toEqual(['large']);
    const [large, small] = cook('x', `${square('large', 2)};${square('small', Math.SQRT2)}`).parts;
    expect(large!.share / small!.share).toBeCloseTo(1, 0); // half of the large one is hidden
  });

  it('takes the mirror image along when something moves aside', () => {
    const wing = ball('wing', 'red', [1, 0], [1, 0.4], 30, { mirror: 'x', move: swing([0.5, 0], 20) });
    const [right, left] = place([wing], 1, 10) as (Piece & { at: number[]; turn: number[]; mirror?: string })[];
    expect([right!.at[0], left!.at[0]]).toEqual([11, 9]);
    expect([right!.turn[2], left!.turn[2]]).toEqual([30, -30]);
    expect([right!.mirror, left!.mirror]).toEqual([undefined, undefined]);
    // The other wing beats against it, around its own shoulder.
    expect([right!.move, left!.move]).toMatchObject([{ pivot: [10.5, 0, 0], axis: [0, 0, 1] }, { pivot: [9.5, 0, 0], axis: [0, 0, -1] }]);
  });

  it('gives a shape another color and keeps its shading', () => {
    expect(recolor('beast legs 1 color brown', 'red')).toContain('color red');
    expect(recolor('panel a red: 0,0 1,1 2,0;ball b crimson: 0,0 1,1;ball c yellow: 0,0 1,1', 'blue')).toBe('panel a blue: 0,0 1,1 2,0;ball b navy: 0,0 1,1;ball c yellow: 0,0 1,1');
  });
});

describe('the library', () => {
  it('gives every shape its own names', () => {
    const names = library.flatMap((entry) => entry.names);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });
});

describe('drawings', () => {
  const parts = (recipe: string) => cook('x', recipe, known).parts;
  const edge = (recipe: string, ...names: string[]) => bounds(parts(recipe).filter((part) => names.includes(part.name ?? '')));

  it('hold an umbrella above the head and the hat', () => {
    for (const recipe of ['person, holding red umbrella', 'person, wearing black top hat, holding red umbrella', 'animal, holding red umbrella', 'cub, waving, holding red umbrella'])
      expect(edge(recipe, 'umbrella').low, recipe).toBeGreaterThan(edge(recipe, 'head').high - 0.05);
  });

  it('let nobody sit deeper than the bottom of a boat', () => {
    const boat = 'person, sitting\nin boat';
    expect(edge(boat, 'foot').low).toBeGreaterThan(edge(boat, 'hull').low);
    expect(edge(boat, 'head').low).toBeGreaterThan(edge(boat, 'hull').high - 0.1);
  });

  it('show the whole head of whoever flies in a hot air balloon', () => {
    for (const who of ['person, sitting', 'cub, brown body', 'animal, sitting']) {
      const balloon = `${who}\nin hot air balloon`;
      expect(edge(balloon, 'head').high, who).toBeLessThan(edge(balloon, 'balloon').low + 0.05);
      expect(edge(balloon, 'head').high, who).toBeGreaterThan(edge(balloon, 'basket').high);
    }
  });

  it('give small people eyes that a drone can show, and no brows over them', () => {
    const [alone, small] = ['person, angry', 'tiny person, angry\nright huge object, red box'].map((recipe) => {
      const all = parts(recipe);
      const { left, right } = bounds([all.find((part) => part.name === 'eye')!]);
      const apart = Math.sqrt((0.87 * all.reduce((sum, part) => sum + area(part), 0)) / 2000); // how far the drones are from each other
      return { brows: all.some((part) => part.name === 'brow'), drones: (right - left) / apart };
    });
    expect(alone!.brows).toBe(true);
    expect(small!.brows).toBe(false);
    expect(small!.drones).toBeGreaterThan(1.3);
  });

  it('celebrate the right year', () => {
    expect(newYear(new Date(2026, 11, 31))).toBe('2027');
    expect(newYear(new Date(2027, 0, 1))).toBe('2027');
    const digits = parts('gold text NEWYEAR').map((part) => part.name);
    for (const digit of newYear()) expect(digits).toContain(digit);
  });
});

it('puts somebody on a broom that lies in the air, also if the small model says "the broom"', () => {
  const known = (name: string) => (name === 'broom' ? 'object, long brown pole, gold cone bottom' : undefined);
  expect(mend('person, sitting, black gown\non the broom', known)).toBe('person, sitting, black gown\non broom');
  expect(mend('person, standing, black gown\nright the broom', known)).toBe('person, standing, black gown\nright the broom');
});

it('shows how an animal feels, from the side and from the front', () => {
  for (const animal of ['animal, walking, brown body', 'animal, brown body']) {
    const faces = ['sad', 'angry', 'happy', 'surprised', 'sleepy'].map((mood) => JSON.stringify(cook('x', `${animal}, ${mood} face`).parts));
    expect(new Set(faces).size, animal).toBe(5);
  }
});

it('turns whoever stands or sits to the audience, unless somebody rides on it or its neck says what it is', () => {
  const known = (name: string) => ({ pig: 'beast ears pointed tail curly color pink', giraffe: 'beast neck 2.3 66 .17 coat spots' })[name];
  const eyes = (recipe: string) => cook('x', recipe, known).parts.reduce((sum, part) => sum + (part.name === 'pupils' ? (part.mirror ? 2 : 1) : 0), 0);
  expect(['the pig', 'the pig, sitting', 'animal, white body, pink belly', 'person\nleft the pig'].map(eyes)).toEqual([2, 2, 2, 2]);
  expect(['the pig, running', 'the giraffe', 'person, riding\non the pig', 'person pose sit;on beast color pink'].map(eyes)).toEqual([0, 0, 0, 0]);
});
