// Reads the text files of the library. One line is one shape:
//
//   horse, stallion, mare = $horse color brown +run +jump *white
//
// The names come first, then the recipe. "+run" adds a running horse, "*white" a white one, and
// "*black:color_black_second_violet" a black one with violet hair. A line that starts with $ is a shortcut for its own
// file, @ starts a category, and # is a comment.
import { DOING, recolor, withOption } from '../src/kits/variants.ts';

export interface Entry {
  names: string[]; // the first one is shown
  category: string;
  recipe: string;
}

function expand(names: string[], recipe: string, category: string): Entry[] {
  const words = recipe.split(' ');
  const variants: string[] = [];
  while (/^(\+[a-z]+|\*[a-z]+(:\w+)?)$/.test(words.at(-1)!)) variants.unshift(words.pop()!);
  const base = words.join(' ');
  return [
    { names, category, recipe: base },
    ...variants.map((variant): Entry => {
      const [word, options] = variant.slice(1).split(':') as [string, string?];
      if (variant[0] === '*') return { names: names.map((name) => `${word} ${name}`), category, recipe: options ? withOption(base, options.replaceAll('_', ' ')) : recolor(base, word) };
      if (!DOING[word]) throw new Error(`${names[0]}: no word for the pose "${word}"`);
      return { names: names.map((name) => `${DOING[word]} ${name}`), category, recipe: withOption(base, `pose ${word}`) };
    }),
  ];
}

export function readLibrary(text: string): Entry[] {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  const shortcuts = new Map(lines.filter((line) => line.startsWith('$')).map((line) => line.split(/ = (.*)/).slice(0, 2) as [string, string]));
  const entries: Entry[] = [];
  let category = '';
  for (const line of lines) {
    if (line.startsWith('$')) continue;
    if (line.startsWith('@')) {
      category = line.slice(1).trim();
      continue;
    }
    const [names, recipe] = line.split(/ = (.*)/);
    if (!recipe) throw new Error(`"${line.slice(0, 60)}" has no recipe`);
    const full = recipe
      .replace(/\$\w+/g, (word) => shortcuts.get(word) ?? word)
      .replace(/\s*;\s*/g, ';')
      .replace(/\s+/g, ' ');
    entries.push(...expand(names!.split(',').map((name) => name.trim()), full, category));
  }
  return entries;
}
