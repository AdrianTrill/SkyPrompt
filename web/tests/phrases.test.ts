import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readLibrary } from '../library/read';
import { makesUpNames, readAnswer, repeats, unfinished } from '../src/designer/answer';
import { grammar } from '../src/kits/grammar';
import { bounds } from '../src/kits/sketch';
import { cook, inPhrases, mend } from '../src/kits/recipe';
import { Library } from '../src/match/library';
import { readExamples } from '../../training/read';

const folder = new URL('../library/', import.meta.url);
const written = readdirSync(folder).filter((file) => file.endsWith('.txt')).flatMap((file) => readLibrary(readFileSync(new URL(file, folder), 'utf8')));
const { known } = Library.from(written.map(({ names, category, recipe }) => [names, category, recipe]));

/** The outer edges of all parts with this name. */
const where = (recipe: string, name: string) => bounds(cook('x', recipe, known).parts.filter((part) => part.name === name));
const middle = ({ left, right, low, high }: ReturnType<typeof bounds>) => [(left + right) / 2, (low + high) / 2] as const;

describe('phrases', () => {
  it('say everything that the library says in numbers', () => {
    const said = written.flatMap(({ names, recipe }) => {
      const words = inPhrases(recipe.split(';')[0]!);
      return words ? [{ name: names[0]!, words }] : [];
    });
    expect(said.length).toBeGreaterThan(800);
    for (const { name, words } of said) expect(() => cook('x', words), `${name}: ${words}`).not.toThrow();
  });

  it('mean what they say', () => {
    const size = (recipe: string, name: string) => { const { left, right, low, high } = where(recipe, name); return [right - left, high - low] as const; };
    const [short, long] = [size('animal, short legs', 'near front leg')[1] / size('animal, short legs', 'body')[1], size('animal, towering legs', 'near front leg')[1] / size('animal, towering legs', 'body')[1]];
    expect(long).toBeGreaterThan(2 * short);
    // Stripes on the body, and on the near legs.
    const tiger = cook('x', 'animal, orange body, black stripes').parts;
    expect(tiger.some((part) => part.name === 'stripes')).toBe(true);
    expect(tiger.filter((part) => part.name === 'leg stripe').length).toBeGreaterThan(4);
    expect(cook('x', 'person, green shirt, long red hair').parts.find((part) => part.name === 'hair')!.color).toBe('#ff3b30');
  });

  it.each([
    ['animal, twelve legs', /says nothing/],
    ['object', /needs a main part/],
    ['object, wheels', /can't be the main part/],
    ['object, red ball, green gizmo top', /not a word/],
    ['object, red', /doesn't name a form/],
    ['the unicorn cow', /nothing is called/],
    ['wolf, long legs', /no kit/],
    ['object, red box, text hello top', /capital/],
    ['text ABCDEFGHIJKLMNOPQRSTUVWXYZ', /24 letters/],
  ])('says what is wrong with "%s"', (recipe, problem) => expect(() => cook('x', recipe, () => undefined)).toThrow(problem));
});

describe('objects', () => {
  it('attach their parts where they belong', () => {
    const [, y] = middle(where('object, blue box, red ball top', 'box'));
    expect(middle(where('object, blue box, red ball top', 'ball'))[1]).toBeGreaterThan(y);
    expect(middle(where('object, blue box, red ball bottom', 'ball'))[1]).toBeLessThan(y);
    expect(middle(where('object, blue box, red ball left', 'ball'))[0]).toBeLessThan(0);
    expect(middle(where('object, blue box, red ball right upper', 'ball'))[1]).toBeGreaterThan(y);
    // A flame of a candle is on the candle, not on the cake.
    const cake = 'object, wide cream box, red pole top, yellow flame top of pole';
    expect(where(cake, 'flame').low).toBeGreaterThan(where(cake, 'pole').low + 0.5 * (where(cake, 'pole').high - where(cake, 'pole').low));
  });

  it('keep what is on something inside of it, and make it visible', () => {
    const sign = 'object, red block, huge white star front';
    expect(where(sign, 'star').right).toBeLessThanOrEqual(where(sign, 'block').right);
    const [block, disc] = cook('x', 'object, red block, red disc front').parts;
    expect(disc!.color).not.toBe(block!.color);
  });
});

describe('scenes', () => {
  it('put things where the words say', () => {
    const scene = 'the cat\nright small object, red ball\nleft object, blue box\nabove object, gold star\nbelow object, green heart';
    const [cat, ball, box, star, heart] = ['body', 'ball', 'box', 'star', 'heart'].map((name) => middle(where(scene, name))) as [readonly [number, number], ...(readonly [number, number])[]];
    expect(box![0]).toBeLessThan(cat[0]);
    expect(cat[0]).toBeLessThan(ball![0]);
    expect(star![1]).toBeGreaterThan(cat[1]);
    expect(heart![1]).toBeLessThan(cat[1]);
  });

  it('let the ground span everything, and the feet stand on it', () => {
    const scene = 'person\nright tree\nbelow grass';
    const [grass, trunk] = [where(scene, 'grass'), where(scene, 'trunk')];
    expect(grass.right).toBeGreaterThan(trunk.right);
    expect(Math.abs(grass.high - trunk.low)).toBeLessThan(0.2);
  });

  it('never get more parts than a shape can have', () => {
    const crowd = cook('x', 'five animal, black stripes, white antlers\nright three person, blue suit\naround twelve tiny object, red heart', known);
    expect(crowd.parts.length).toBeLessThanOrEqual(64);
  });

  it('keep what works when a small model makes something up', () => {
    expect(mend('animal, blue body, seven tails, long legs, wearing tinfoil\non the moon rover of doom\nright small the dog', known)).toBe('animal, blue body, long legs\nright small the dog');
    expect(readAnswer('a blue cat\n\nthe cat, blue, barking\nabove sauce', known)).toEqual({ idea: 'a blue cat', recipe: 'the cat, blue' });
    expect(() => readAnswer('only words', known)).toThrow();
  });

  it('can be drawn while they are still being written', () => {
    const drawn = (text: string) => unfinished(text, known).shape?.parts.length ?? 0;
    expect(unfinished('a red bal', known)).toEqual({ idea: 'a red bal', shape: null });
    expect(drawn('a robot\nobject, silver bl')).toBe(0);
    expect(drawn('a robot\nobject, silver block, big')).toBe(1);
    expect(drawn('a robot\nobject, silver block, big silver block top, ')).toBe(2);
  });

  it('gives words next to a large figure enough drones to be read', () => {
    const share = cook('x', 'animal, brown body;above gold text HI', known).parts.filter(({ name }) => name === 'H').reduce((sum, part) => sum + part.share, 0);
    expect(share).toBeGreaterThan(3); // percent of the drones for one letter
  });

  it.each(['on moon', 'on small moon', 'on small swing'])('seats somebody "%s" and not above it', (seat) => {
    const recipe = `person, sitting, red dress;${seat}`;
    expect(where(recipe, 'body').low).toBeLessThan(where(recipe, seat.endsWith('moon') ? 'moon' : 'ropes').high - 0.5);
  });

  it('reads what comes after "of ball"', () => {
    const fang = 'object, amber ball, white triangle bottom of ball';
    expect(cook('x', `${fang} upside-down`)).not.toEqual(cook('x', fang));
    expect(cook('x', `${fang} upside-down`)).toEqual(cook('x', fang.replace('bottom', 'upside-down bottom')));
  });
});

describe('names that a small model makes up', () => {
  it.each([
    ['the samovar in my head', false], // still the idea
    ['a samovar\nthe samo', false], // it may still become a known name
    ['a samovar\nthe samovar,', true],
    ['a samovar\nthe cat, running\nright small the samovar\n', true],
    ['a samovar\nobject, red ball, big the samovar top', true],
    ['a cat\nthe cat, running\nright two the dogs, facing left', false],
    ['a cat\nobject, red ball, big the cat top right', false],
    ['a cat\nobject, red ball, tiny gold star top of the', false],
  ])('%s: %s', (text, made) => expect(makesUpNames(text, known)).toBe(made));
});

describe('an answer that goes round in circles', () => {
  it('is noticed, and drawn without the repetition', () => {
    const start = 'a toaster\nobject, silver block, red disc front, black bar top';
    expect([start, `${start}, red disc front`, `${start}, red disc front, `].map(repeats)).toEqual([false, false, true]);
    expect(repeats('a pair\nperson, red shirt\nright person, red shirt, blue trousers')).toBe(false);
    // The second roof belongs to the second tower. But a stack of plates has to end.
    const towers = 'two towers\nobject, grey bar, tan block top left, red cone top of block, tan block top right, red cone top of block, ';
    const plates = (count: number) => `plates\nobject, white plate, ${'white plate top of plate, '.repeat(count)}`;
    expect([towers, plates(4), plates(5)].map(repeats)).toEqual([false, false, true]);
    expect(readAnswer(`${start}, red disc front, red disc fr`, known).recipe).toBe('object, silver block, red disc front, black bar top');
  });
});

/** Reads the simple kind of EBNF that grammar() writes: text, [letters], names, ( ), |, *, + and ?. */
function acceptor(source: string): (text: string) => boolean {
  type Node = { ends(text: string, at: number): number[] };
  const rules = new Map(source.split('\n').map((line) => line.split(/ ::= (.*)/).slice(0, 2) as [string, string]));
  const ready = new Map<string, Node>();
  let memo = new Map<string, number[]>();
  const union = (lists: number[][]) => [...new Set(lists.flat())];
  const parse = (body: string): Node => {
    const tokens = body.match(/"(?:[^"\\]|\\.)*"|\[(?:[^\]\\]|\\.)*\]|[a-z][a-z0-9-]*|[()|*+?]/g)!;
    const either = (): Node => {
      const ways = [sequence()];
      while (tokens[0] === '|') tokens.shift(), ways.push(sequence());
      return ways.length === 1 ? ways[0]! : { ends: (text, at) => union(ways.map((way) => way.ends(text, at))) };
    };
    const sequence = (): Node => {
      const steps: Node[] = [];
      while (tokens.length > 0 && tokens[0] !== '|' && tokens[0] !== ')') steps.push(repeated());
      return { ends: (text, at) => steps.reduce((places, step) => union(places.map((place) => step.ends(text, place))), [at]) };
    };
    const repeated = (): Node => {
      const one = atom();
      const sign = tokens[0] && '*+?'.includes(tokens[0]) ? tokens.shift() : '';
      if (!sign) return one;
      return {
        ends: (text, at) => {
          const all = new Set(sign === '+' ? [] : [at]);
          let places = [at];
          while (places.length > 0) {
            places = union(places.map((place) => one.ends(text, place))).filter((place) => !all.has(place));
            for (const place of places) all.add(place);
            if (sign === '?') break;
          }
          return [...all];
        },
      };
    };
    const atom = (): Node => {
      const token = tokens.shift()!;
      if (token === '(') { const inside = either(); tokens.shift(); return inside; }
      if (token[0] === '"') { const words = JSON.parse(token) as string; return { ends: (text, at) => (text.startsWith(words, at) ? [at + words.length] : []) }; }
      if (token[0] === '[') { const letters = new RegExp(`^${token}$`); return { ends: (text, at) => (at < text.length && letters.test(text[at]!) ? [at + 1] : []) }; }
      return {
        ends: (text, at) => {
          const key = `${token}@${at}`;
          if (!memo.has(key)) memo.set(key, (ready.get(token) ?? ready.set(token, parse(rules.get(token)!)).get(token)!).ends(text, at));
          return memo.get(key)!;
        },
      };
    };
    return either();
  };
  const root = parse('root');
  return (text) => ((memo = new Map()), root.ends(text, 0).includes(text.length));
}

describe('the grammar', () => {
  const accepts = acceptor(grammar());
  const data = new URL('../../training/data/', import.meta.url);
  const examples = readdirSync(data).filter((file) => file.endsWith('.txt')).flatMap((file) => readExamples(readFileSync(new URL(file, data), 'utf8')).map((example) => ({ ...example, file })));

  it('allows everything that the small model has learned', () => {
    const refused = examples.filter(({ idea, recipe }) => !accepts(`${idea}\n${recipe}`)).map(({ file, line, recipe }) => `${file}:${line} ${recipe}`);
    expect(refused).toEqual([]);
  }, 120_000);

  it('and nothing of that gets lost when an answer is mended', () => {
    const drawn = examples.filter(({ recipe }) => { try { return cook('x', recipe, known); } catch { return false; } }); // a few use shapes that the library makes later
    expect(drawn.length).toBeGreaterThan(0.99 * examples.length);
    expect(drawn.filter(({ recipe }) => mend(recipe, known) !== recipe).map(({ file, line, recipe }) => `${file}:${line} ${recipe}`)).toEqual([]);
  }, 120_000);

  it('can forbid the shapes of the library, for things that it doesn\'t have', () => {
    const drawn = acceptor(grammar({ names: false, now: false }));
    for (const recipe of ['the snail', 'object, the snail top', 'person, holding the snail', 'object, red ball\nright the snail']) expect([accepts(`a snail\n${recipe}`), drawn(`a snail\n${recipe}`)], recipe).toEqual([true, false]);
    expect(drawn('a snail\nobject, brown spiral, long tan oval bottom, two tan antenna right')).toBe(true);
  });

  it('can make the answer say what is different now', () => {
    const changed = acceptor(grammar({ names: true, now: true }));
    expect(['now he looks sad\nperson, sad', 'a sad knight\nperson, sad', 'nowhere\nperson, sad'].map(changed)).toEqual([true, false, false]);
  });

  it('leaves out the words that the small model has never seen', () => {
    const dancer = 'person, pirouetting, pink tutu';
    expect(() => cook('x', dancer)).not.toThrow();
    expect(accepts(`a ballerina\n${dancer}`)).toBe(false);
    // But it can repeat what is in the sky.
    expect(acceptor(grammar(undefined, `she looks too happy\nbefore: ballerina\n${dancer}`))(`now she is sad\n${dancer}, sad`)).toBe(true);
  });

  it.each(['a dog\nthe', 'a dog\nanimal, seven legs', 'a dog\nobject, red', 'a dog', 'a dog\nperson, wearing tinfoil', 'a dog\nalert(1)'])('forbids "%s"', (answer) => expect(accepts(answer)).toBe(false));
});
