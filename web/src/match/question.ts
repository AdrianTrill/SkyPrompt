// What the small trained model is asked: the wish, and which known shapes could help. It may use those by their name
// ("the cat"), and it designs everything else itself. The training data is made with this too.
import { COLORS, isColor } from '../kits/pen.ts';
import { DOING } from '../kits/variants.ts';
import type { Entry, Library } from './library.ts';
import { plain } from './words.ts';

const MOST = 6;
/** Categories of whole scenes. They are no help for a new one, because only single things can be used by their name. */
const SCENES = new Set(['Odd combinations', 'Animals with feelings', 'Funny animals', 'Things with a face', 'People doing things', 'Everyday life', 'Love and family', 'Stories', 'Space stories', 'Holidays', 'Landscapes', 'Feelings', 'Ideas and sayings', 'Seasons and hobbies', 'Messages']);
const VARIANT = new RegExp(`^(?:${[...Object.values(DOING), ...Object.keys(COLORS)].join('|')}) `);
const tidy = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}\s'’!?&+.-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
const SKIPPED = new Set('a an the of and or with without in on at to for from by is are be my your his her its our their this that i you he she it we they me him them no not'.split(' '));

/** The name of the plain thing: "cat" for a "walking cat". Nothing for whole scenes. */
export function plainName(library: Library, entry: Entry | undefined): string | undefined {
  if (!entry || SCENES.has(entry.category)) return undefined;
  const name = entry.names[0]!;
  if (!/[a-z]/i.test(name)) return undefined; // an emoji
  const base = name.replace(VARIANT, '');
  return base !== name && library.named(base) ? library.named(base)!.names[0]! : name;
}

/** The known shapes that a wish names, as the library calls them. Longer names win: a "teddy bear" is no bear. */
export function knownIn(library: Library, wish: string): string[] {
  const words = tidy(wish).split(' ');
  const found: string[] = [];
  for (let at = 0; at < words.length; at++)
    for (let count = Math.min(4, words.length - at); count > 0; count--) {
      const part = words.slice(at, at + count);
      if (SKIPPED.has(part[0]!) || SKIPPED.has(part.at(-1)!)) continue;
      if (!plain(part.join(' '))) continue; // "looks like a mop" is no thumbs up, although that is called "like" too
      // The orange of "an orange cat" is no fruit.
      if (count === 1 && isColor(part[0]!) && at + 1 < words.length) continue;
      const name = plainName(library, library.named(part.join(' ')));
      if (!name) continue;
      if (!found.includes(name)) found.push(name);
      at += count - 1;
      break;
    }
  return found.slice(0, MOST);
}

/** `near` are shapes whose names mean something similar to the whole wish. */
export function question(wish: string, known: readonly string[], near: readonly string[] = []): string {
  const names = [...new Set([...known, ...near])].slice(0, MOST);
  return names.length > 0 ? `${tidy(wish)}\nknown: ${names.join(', ')}` : tidy(wish);
}

/** What is in the sky while somebody asks. The model has to see by itself if the wish is about that, or about something new. */
export const beside = (question: string, title: string, recipe: string): string => `${question}\nbefore: ${tidy(title)}\n${recipe}`;
