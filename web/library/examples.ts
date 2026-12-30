// The handwritten examples of the small model are also shapes for the library, so that everybody gets them at once, also
// without the model. Single things can be used in other scenes by their name, like everything in the library.
import { readFileSync, readdirSync } from 'node:fs';
import { cook, type Known } from '../src/kits/recipe.ts';
import { readExamples } from '../../training/read.ts';
import type { Entry } from './read.ts';

const folder = new URL('../../training/data/', import.meta.url);
/** Which category of the gallery a file belongs to. The first ones are single things. */
const THINGS: Readonly<Record<string, string>> = {
  food: 'Food and drinks', kitchen: 'Kitchen', home: 'At home', garden: 'Garden and camping', tools: 'Tools', tech: 'School and technology', office: 'School and technology',
  history: 'History and magic', play: 'Toys and games', sport: 'Sport', wear: 'Clothes', music: 'Music', party: 'Love and celebrations', mammals: 'Animals', reptiles: 'Dinosaurs and legends',
  birds: 'Birds', sea: 'Sea animals', bugs: 'Insects and small animals', myth: 'Dinosaurs and legends', vehicles: 'On wheels', buildings: 'Buildings', nature: 'Nature', sky: 'Sky and space',
  signs: 'Signs and symbols', faces: 'Faces', flags2: 'Flags', jobs: 'People', folk: 'People',
}; // prettier-ignore
export const SCENES: Readonly<Record<string, string>> = {
  'animal-moods': 'Animals with feelings', 'animals-act': 'Funny animals', 'animals-meet': 'Funny animals', 'odd-things': 'Things with a face', moves: 'People doing things', daily: 'Everyday life',
  'love-family': 'Love and family', 'people-animals': 'Stories', adventure: 'Stories', scifi: 'Space stories', holidays: 'Holidays', landscapes: 'Landscapes', feelings: 'Feelings', concepts: 'Ideas and sayings',
  seasons: 'Seasons and hobbies', messages: 'Messages', letters: 'Messages', vague: 'Ideas and sayings', example: 'Stories', extra: 'Stories',
  'more-things': 'All kinds of things', 'more-scenes': 'Stories', 'more-ideas': 'Ideas and sayings',
}; // prettier-ignore

export interface Written extends Entry {
  idea: string;
  file: string;
}

/** All examples that can be drawn with the shapes that are known already. */
export function handwritten(known: Known): Written[] {
  const files = readdirSync(folder).filter((file) => file.endsWith('.txt')).sort();
  return files.flatMap((file) => {
    const name = file.slice(0, -4);
    const category = THINGS[name] ?? SCENES[name.replace(/-(\d+|romanian|german|french|spanish|italian)$/, '')];
    if (!category) throw new Error(`training/data/${file} has no category`);
    return readExamples(readFileSync(new URL(file, folder), 'utf8')).flatMap(({ prompts, idea, recipe }) => {
      try {
        cook(prompts[0]!.slice(0, 40), recipe, known);
      } catch {
        return []; // it needs a shape that is kept out of the library
      }
      return [{ names: prompts, category, recipe, idea, file: name }];
    });
  });
}

const NAMES = 2; // of every example. More names would only make the file larger that every visitor needs
/** As entries of the library, without names that are taken. */
export function asEntries(examples: readonly Written[], taken: Iterable<string>): Entry[] {
  const seen = new Set([...taken].map((name) => name.toLowerCase()));
  return examples.flatMap(({ names, category, recipe }) => {
    const free = names.map((name) => name.toLowerCase().replace(/^(an?|the) /, '')).filter((name) => !seen.has(name) && name.length <= 60).slice(0, NAMES);
    for (const name of free) seen.add(name);
    return free.length > 0 ? [{ names: free, category, recipe }] : [];
  });
}
