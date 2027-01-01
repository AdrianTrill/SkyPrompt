// Finds a shape for what somebody types. Names, typos, colors, poses and simple sentences such as "a red cat with a
// crown on a skateboard" need no language model: known pieces are put together, right here in the browser.
import { COLORS, isColor } from '../kits/pen.ts';
import { HATS, PROPS, SKETCHED_PROPS } from '../kits/people.ts';
import { cook } from '../kits/recipe.ts';
import { RIDES } from '../kits/rides.ts';
import { DOING, inPose, inRide, onRide, recolor, withOption } from '../kits/variants.ts';
import { isPhrases } from '../kits/lines.ts';
import { plain, plainWords, plural } from './words.ts';

export interface Entry {
  index: number;
  names: readonly string[]; // the first one is shown
  category: string;
  recipe: string;
}
/** A shape for the drones, and what it shows in words. */
export interface Answer {
  recipe: string;
  title: string;
  exact: boolean; // everything that was asked for is there
  unsure?: boolean; // who or what it is about is only a guess
  looks?: readonly string[]; // all that is missing, if that is only about somebody's looks: "a pink beard"
}

type Part = 'wears' | 'holds' | 'on' | 'in';
/** What people call things that the drones can wear, hold, ride or sit in. */
const CALLED: Readonly<Record<Part, Readonly<Record<string, string>>>> = {
  wears: {
    hat: 'top hat', cap: 'baseball cap', 'woolly hat': 'beanie', 'bobble hat': 'beanie', 'winter hat': 'beanie', 'birthday hat': 'party hat',
    'christmas hat': 'santa hat', 'magic hat': 'wizard hat', 'magician hat': 'top hat', 'cook hat': 'chef hat', 'straw hat': 'sombrero', tiara: 'crown',
    'mortarboard': 'graduation cap', 'sun glasses': 'sunglasses', shades: 'sunglasses', glasses: 'sunglasses', earphones: 'headphones', 'hard hat': 'helmet',
    'cowboy': 'cowboy hat', stetson: 'cowboy hat', 'crown of flowers': 'flower crown', flowers: 'flower crown', 'knight helmet': 'helmet',
    spacesuit: 'space helmet', 'space suit': 'space helmet', 'astronaut suit': 'space helmet', 'astronaut helmet': 'space helmet',
  },
  holds: {
    present: 'gift', stick: 'staff', 'walking stick': 'staff', rod: 'fishing rod', parasol: 'umbrella', cone: 'ice cream', mic: 'microphone', candy: 'lollipop',
    coffee: 'cup', tea: 'cup', mug: 'cup', 'cup of coffee': 'cup', 'cup of tea': 'cup', 'coffee cup': 'cup', roses: 'bouquet', flowers: 'bouquet', rose: 'flower',
    tulip: 'flower', sunflower: 'flower', paintbrush: 'brush', computer: 'laptop', loupe: 'magnifying glass', 'tennis racket': 'racket', sign: 'banner', weights: 'barbell',
    'pizza slice': 'pizza', 'slice of pizza': 'pizza', 'electric guitar': 'guitar', fiddle: 'violin', pan: 'frying pan', 'bow and arrow': 'bow', 'magic wand': 'wand',
    'red heart': 'heart', 'golden key': 'key', 'photo camera': 'camera', 'balloon bunch': 'balloons',
  },
  on: {
    'skate board': 'skateboard', board: 'skateboard', 'surf board': 'surfboard', ski: 'skis', sledge: 'sled', sleigh: 'sled', 'flying carpet': 'magic carpet',
    carpet: 'magic carpet', broomstick: 'broom', mower: 'lawn mower', 'crescent moon': 'moon', 'beach ball': 'ball', waves: 'wave', clouds: 'cloud',
  },
  in: {
    balloon: 'hot air balloon', 'air balloon': 'hot air balloon', bath: 'bathtub', tub: 'bathtub', cup: 'teacup', 'tea cup': 'teacup', 'cup of tea': 'teacup',
    mug: 'teacup', ship: 'boat', 'rowing boat': 'boat', trolley: 'shopping cart', cart: 'shopping cart', 'cardboard box': 'box', pail: 'bucket',
  },
}; // prettier-ignore
/** What belongs to somebody, and is nothing that stands next to them: "a girl with a yellow dress". */
const LOOKS = new Set(
  'dress gown shirt tshirt blouse sweater jacket coat skirt shorts trouser trousers pants jeans shoe boot sock suit uniform armor cape robe glove hair beard mustache moustache eye face nose mouth ear tooth fang wing tail horn mane fur leg arm hand foot paw stripe spot belly body skin head neck'.split(' '),
);
const LIVING = /^(?:beast|cub|biped|bird|flyer|fish|bug|octopus|person|animal)\b/;
const LISTS: Readonly<Record<Part, Record<string, unknown>>> = {
  wears: HATS,
  holds: { ...PROPS, ...SKETCHED_PROPS },
  on: RIDES,
  in: Object.fromEntries(['hot air balloon', 'bathtub', 'teacup', 'boat', 'shopping cart', 'box', 'bucket'].map((name) => [name, RIDES[name]])),
};
const STANDING = new Set(['skateboard', 'surfboard', 'skis', 'snowboard', 'ball', 'iceberg', 'wave']);

/** Words between two things, and what they can mean, the likeliest first. */
const CUES: readonly (readonly [words: string, means: readonly (Part | 'with')[]])[] = [
  ['wearing', ['wears', 'holds']], ['dressed in', ['wears']], ['holding', ['holds', 'with']], ['carrying', ['holds', 'with']], ['playing', ['holds', 'with']],
  ['eating', ['holds', 'with']], ['drinking', ['holds', 'with']], ['building', ['with']], ['feeding', ['with']], ['washing', ['with']], ['repairing', ['with']], ['waving', ['holds']], ['reading', ['holds']], ['sitting on', ['on']], ['standing on', ['on']], ['flying on', ['on']],
  ['balancing on', ['on']], ['riding on', ['on']], ['riding', ['on']], ['driving', ['on']], ['sitting in', ['in']], ['riding in', ['in']], ['flying in', ['in']],
  ['inside of', ['in']], ['inside', ['in']], ['next to', ['with']], ['beside', ['with']], ['in front of', ['with']], ['under', ['with']], ['with', ['wears', 'holds', 'with']],
  ['and', ['with', 'wears', 'holds']], ['on top of', ['on']], ['on', ['on']], ['in', ['in', 'wears']],
]; // prettier-ignore
/** One word that says what somebody rides. */
const RIDING: Readonly<Record<string, string>> = { skateboarding: 'skateboard', surfing: 'surfboard', skiing: 'skis', snowboarding: 'snowboard', sledding: 'sled', cycling: 'bicycle' };
const LOVE = / (?:that are |who are )?in love(?: with (?:each other|one another))? $/;
/** Where nothing needs to be drawn, because the drones are there already. */
const SCENERY = /^(the )?(sky|night|night sky|air|space|dark|evening|background|world)$/;

const HUES: Readonly<Record<string, string>> = { golden: 'gold', turquoise: 'teal', beige: 'cream', gray: 'grey', silvery: 'silver', 'dark blue': 'navy', 'light blue': 'sky', 'dark green': 'forest', 'light green': 'lime', 'hot pink': 'magenta', 'dark red': 'crimson' };
const POSES = new Map(Object.entries(DOING).map(([pose, word]) => [word, pose]));
const POSING: Readonly<Record<string, readonly string[]>> = {
  beast: ['run', 'walk', 'jump', 'sit', 'sleep', 'lie', 'stand'],
  person: ['run', 'walk', 'jump', 'sit', 'stand', 'wave', 'dance', 'cheer', 'swim', 'kick', 'yoga'],
  cub: ['sit', 'stand', 'wave', 'hug'],
  fish: ['swim', 'jump'],
}; // prettier-ignore
const FILLERS = new Set('big small little tiny giant huge large cute funny happy angry beautiful pretty cool amazing old young baby fat nice lovely great fluffy flying glowing shiny colorful magic magical crazy silly fast slow wild scary tall long short new real'.split(' '));
const NUMBERS: Readonly<Record<string, number>> = { two: 2, '2': 2, three: 3, '3': 3, pair: 2, couple: 2 };

const ROLE = /^(?:on|in|under|behind|above|over|inside|into|from|for|to|without)$|ing$/;
/** The order of the words doesn't matter, except for who does something to whom: a cat chasing a mouse is no mouse chasing a cat. */
function sorted(words: readonly string[]): string {
  const at = words.findIndex((word, i) => i > 0 && i < words.length - 1 && ROLE.test(word));
  const some = (part: readonly string[]) => [...part].sort().join(' ');
  return at < 0 ? some(words) : `${some(words.slice(0, at))} ${words[at]} ${some(words.slice(at + 1))}`;
}
/** A name as somebody types it, without what doesn't matter. */
const asTyped = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(?:an?|the|my|some) /, '');
const withoutArticle = (text: string) => text.trim().replace(/^(an?|the|his|her|its|their|some|my)\s+/, '');
const article = (word: string) => (/^(sunglasses|headphones|balloons|skis)$/.test(word) || /^(two|three|the) /.test(word) ? word : `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`);

/** How many letters have to change to get from one word to the other, up to 3. */
export function typos(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let before = Array.from({ length: b.length + 1 }, (_, j) => j);
  let twoBefore: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? twoBefore[j - 2]! + 1 : Infinity;
      row.push(Math.min(before[j]! + 1, row[j - 1]! + 1, before[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1), swap));
    }
    [twoBefore, before] = [before, row];
  }
  return Math.min(3, before.at(-1)!);
}

interface Found {
  recipe: string;
  name: string;
}

const PLACED = /[;\n](?=(?:wears|holds|on|in|with|right|left|close|leash|above|top|below|behind|front|around|carrying) )/;
/** "Kid on a trampoline", but not "kid on a trampoline with a dog". */
const UPON = /^(.+?) (?:on|in|inside) (?:an? |the |his |her |its )?((?:(?!(?:with|and|on|in|at|of|under|from|to|who|that)\b)[a-z]+ ?){1,3})$/;
/** Names of scenes that say where somebody is, but not on what: "love is in the air", "on the last metres". */
const NOWHERE = new Set('it together top edge date poke sea space sky barrel garbage gym court frozen-lake snowy-wood last-meter air rain snow sun love night dark dream'.split(' ').map((word) => word.replace('-', ' ')));
/** Where one sits. Everywhere else one stands. */
const SITTING = /\b(?:bench|chair|armchair|sofa|couch|stool|throne|hammock|cushion|pillow|bed|branch|wall|pier|cart|boat|bath|bathtub|toilet|horse|pony|dog|bicycle|bike|tandem|trike|scooter|moped|tractor|snail|pool|soup|cup|box|nest)\b/;
/** What somebody sits on or in, from a scene with that name. Nothing if the name isn't about that. */
function seat({ names, recipe }: Entry): [names: string[], recipe: string] | undefined {
  if (!LIVING.test(recipe)) return undefined;
  const blocks = recipe.split(PLACED);
  const [seats, below] = [/^(?:on|in) /, /^below (?:\S+ )?object, /].map((pattern) => blocks.filter((block) => pattern.test(block))) as [string[], string[]];
  const under = seats.length > 0 ? seats : below; // somebody jumps above a trampoline
  const called = names.flatMap((name) => UPON.exec(name)?.[2]?.trim() ?? []);
  return under.length === 1 && called.length > 0 ? [called, under[0]!.replace(/^(?:on|in|below) /, '')] : undefined;
}

export class Library {
  private readonly byName = new Map<string, Entry>();
  private readonly byWords = new Map<string, Entry>();
  private readonly joined = new Map<string, Entry>(); // "firetruck" is a fire truck
  private readonly seats = new Map<string, string>(); // the trampoline of "kid on a trampoline"
  constructor(readonly entries: readonly Entry[]) {
    for (const entry of entries)
      for (const name of entry.names) {
        const typed = asTyped(name);
        if (typed && !this.byName.has(typed)) this.byName.set(typed, entry);
        const words = plainWords(name);
        const key = sorted(words);
        if (key && !this.byWords.has(key)) this.byWords.set(key, entry);
        const joined = words.join('');
        if (joined && !this.joined.has(joined)) this.joined.set(joined, entry);
      }
    for (const entry of entries) {
      const [called, recipe] = seat(entry) ?? [[], ''];
      for (const name of called.map(plain)) if (name && !NOWHERE.has(name) && !this.seats.has(name)) this.seats.set(name, recipe);
    }
  }

  static from(rows: readonly (readonly [string[], string, string])[]): Library {
    return new Library(rows.map(([names, category, recipe], index) => ({ index, names, category, recipe })));
  }

  /** The shape with this name, or with the same words in another order or number. */
  named(text: string): Entry | undefined {
    const words = plainWords(text);
    return this.byName.get(asTyped(text)) ?? this.byWords.get(sorted(words)) ?? this.joined.get(words.join(''));
  }

  /** The recipe behind "the cat". A small language model may also say "the old lighthouse", which is a lighthouse. */
  readonly known = (name: string): string | undefined => {
    const words = name.trim().split(' ');
    for (let from = 0; from < words.length; from++) {
      const entry = this.named(words.slice(from).join(' '));
      if (entry) return entry.recipe;
    }
    return undefined;
  };

  /** The same, but a letter or two may be wrong. The first letter hardly ever is, and short words are other words. */
  private misspelled(words: readonly string[]): Entry | undefined {
    const key = sorted(words);
    if (key.length < 5) return undefined;
    let best: Entry | undefined;
    let least = key.length > 7 ? 3 : 2;
    for (const [other, entry] of this.byWords) {
      if (other[0] !== key[0]) continue;
      const wrong = typos(key, other);
      if (wrong < least) [least, best] = [wrong, entry];
    }
    return best;
  }

  /** One thing, which may have a color, a pose or a number: "two red cats", "a running wolf". */
  private thing(text: string): (Found & { exact: boolean; unsure?: boolean }) | undefined {
    const phrase = Object.entries(HUES).reduce((t, [from, to]) => t.replace(new RegExp(`\\b${from}\\b`, 'g'), to), withoutArticle(text));
    const known = this.named(phrase);
    if (known) return { recipe: known.recipe, name: known.names[0]!, exact: true };

    let words = plainWords(phrase);
    const take = (is: (word: string) => boolean) => {
      const found = words.find(is);
      if (found !== undefined && words.length > 1) words = words.filter((word) => word !== found);
      else return undefined;
      return found;
    };
    const count = NUMBERS[take((word) => Object.hasOwn(NUMBERS, word)) ?? ''] ?? 1;
    const find = () => this.byWords.get(sorted(words));
    let [color, pose]: [string | undefined, string | undefined] = [undefined, undefined];
    let entry = find();
    let exact = true;
    if (!entry) {
      pose = POSES.get(take((word) => POSES.has(word)) ?? '');
      entry = find();
    }
    if (!entry) {
      color = take((word) => isColor(word));
      entry = find();
    }
    if (!entry && words.some((word) => FILLERS.has(word)) && words.some((word) => !FILLERS.has(word))) {
      words = words.filter((word) => !FILLERS.has(word));
      entry = find();
    }
    let unsure = false;
    if (!entry) {
      exact = false;
      // "a dragon flapping its wings" is a dragon.
      const doing = words.findIndex((word, i) => i > 0 && word.endsWith('ing'));
      if (doing > 0) entry = this.byWords.get(sorted(words.slice(0, doing)));
    }
    if (!entry) {
      // A typo, or something like "a grumpy dwarf", where the last word says what it is.
      entry = this.misspelled(words) ?? this.byWords.get(words.at(-1) ?? '');
      unsure = true;
    }
    if (!entry) return undefined;
    let { recipe } = entry;
    let name = entry.names[0]!;
    const kit = recipe.split(/[ ;]/)[0]!;
    if (pose) {
      const changed = isPhrases(recipe.split(/[;\n]/)[0]!) || POSING[kit]?.includes(pose) ? inPose(recipe, pose) : recipe;
      if (changed !== recipe) [recipe, name] = [changed, `${DOING[pose]} ${name}`];
      else exact = false;
    }
    if (color) [recipe, name] = [recolor(recipe, color), `${color} ${name}`];
    if (count > 1) {
      const several = [recipe, ...Array.from({ length: count - 1 }, () => `with ${recipe}`)].join(';');
      if (/;(wears|holds|on|in|with) /.test(recipe)) exact = false;
      else [recipe, name] = [several, `${count === 2 ? 'two' : 'three'} ${plural(name)}`];
    }
    return { recipe, name, exact, ...(unsure && { unsure }) };
  }

  /** Something from one of the short lists, perhaps in a color: "red top hat". */
  private listed(part: Part, text: string): string | undefined {
    const words = plainWords(withoutArticle(text));
    const color = words.length > 1 && isColor(words[0]!) && Object.hasOwn(COLORS, words[0]!) ? words[0]! : '';
    for (const [start, hue] of [[0, ''], [1, color]] as const) {
      if (start === 1 && !color) break;
      const wanted = words.slice(start).join(' ');
      const name = Object.keys(LISTS[part]).find((known) => plain(known) === wanted) ?? Object.entries(CALLED[part]).find(([called]) => plain(called) === wanted)?.[1];
      if (name) return hue && part !== 'on' && part !== 'in' ? `${name} ${hue}` : name;
    }
    return undefined;
  }

  /** Puts together what a sentence asks for. Undefined if it isn't clear who or what it is about. */
  answer(prompt: string): Answer | undefined {
    const text = ` ${prompt.toLowerCase().replace(/[^a-z0-9'’\s-]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
    const whole = this.named(text);
    if (whole) return { recipe: whole.recipe, title: whole.names[0]!, exact: true };

    if (LOVE.test(text)) {
      const pair = this.answer(text.replace(LOVE, ''));
      return pair && !/[;\n]above /.test(pair.recipe) ? { ...pair, recipe: `${pair.recipe};above small object, red heart`, title: `${pair.title} in love` } : undefined;
    }

    // Cut the sentence at its cues: "a cat | with a crown | on a skateboard".
    const cuts: { at: number; end: number; means: readonly (Part | 'with')[] }[] = [];
    for (let at = 1; at < text.length; at++) {
      if (text[at - 1] !== ' ') continue;
      const cue = CUES.find(([words]) => text.startsWith(`${words} `, at));
      if (!cue || at === 1) continue;
      cuts.push({ at, end: at + cue[0].length, means: cue[1] });
      at += cue[0].length;
    }
    let subject = text.slice(0, cuts[0]?.at ?? text.length);
    const wishes = cuts.map((cut, i) => ({ means: cut.means, cue: text.slice(cut.at, cut.end), what: text.slice(cut.end, cuts[i + 1]?.at ?? text.length).trim() }));
    const verb = plainWords(subject).find((word) => Object.hasOwn(RIDING, word));
    if (verb) {
      subject = subject.replace(new RegExp(`\\b${verb}\\b`), ' ');
      wishes.push({ means: ['on'], cue: verb, what: RIDING[verb]! });
    }

    const main = this.thing(subject);
    if (!main) return undefined;
    let { recipe, name: title, exact } = main;
    const unsure = main.unsure && { unsure: true };
    const [first, ...worn] = recipe.split(/;(?=(?:wears|holds|on|in|with) )/) as [string, ...string[]];
    const blocks: Partial<Record<Part | 'with', string>> = {};
    let body = first;
    const looks: string[] = [];
    for (const { means, what, cue } of wishes) {
      if (!what || SCENERY.test(what)) continue;
      if (means.includes('with') && LIVING.test(body) && LOOKS.has(plainWords(what).at(-1) ?? '')) {
        looks.push(what);
        continue;
      }
      // What is on a list is meant before anything that only sounds like it: "in a spacesuit" is in no spaceship.
      const meant = [...means].sort((a, b) => Number(b !== 'with' && !!this.listed(b, what)) - Number(a !== 'with' && !!this.listed(a, what)));
      const done = meant.some((meaning) => {
        if (blocks[meaning]) return false;
        const listed = meaning === 'with' ? undefined : this.listed(meaning, what);
        if (listed === 'space helmet' && body.startsWith('person')) return false; // people have a whole suit
        if (listed) {
          blocks[meaning] = `${meaning} ${listed}`;
          const said = listed.split(' ').at(-1)!;
          const thing = Object.hasOwn(COLORS, said) && listed !== 'ice cream' ? `${said} ${listed.slice(0, -said.length - 1)}` : listed;
          title += { wears: ` with ${article(thing)}`, holds: ` with ${article(thing)}`, on: listed === 'moon' ? ' on the moon' : ` on ${article(thing)}`, in: ` in ${article(thing)}` }[meaning as Part];
          if (meaning === 'on') body = onRide(body, !STANDING.has(listed));
          if (meaning === 'in') body = inRide(body);
          if (meaning === 'holds' && body.startsWith('person') && !blocks.on && !blocks.in) body = withOption(body, 'pose hold');
          return true;
        }
        if (meaning === 'wears' || meaning === 'holds') return false;
        // "Trampoline" is also a name of "kid on a trampoline". Then it only means what is below the kid.
        const seat = this.seats.get(plain(what));
        const found = this.thing(what);
        const scene = found?.exact ? this.named(what) : undefined;
        if (seat && (!scene || (LIVING.test(scene.recipe) && plain(scene.names[0]!) !== plain(what)))) {
          blocks[meaning] = `${meaning} ${seat}`;
          title += `${meaning === 'with' ? ' and' : ` ${meaning}`} ${article(withoutArticle(what))}`;
          if (meaning === 'on') body = onRide(body, SITTING.test(what));
          if (meaning === 'in') body = inRide(body);
          return true;
        }
        const other = found;
        const [second] = other?.recipe.split(/;(?=(?:wears|holds|on|in|with) )/) ?? [];
        if (!other || !second) return false;
        // An animal carries things on its back.
        const loaded = cue === 'carrying' && body.startsWith('beast ');
        // What somebody plays with or drinks is smaller than they are.
        const small = ['playing', 'eating', 'drinking', 'feeding'].includes(cue) && other.exact && this.named(other.name);
        blocks[meaning] = small ? `right small the ${other.name}` : `${loaded ? 'carrying' : meaning} ${second}`;
        title += `${loaded ? ' carrying' : meaning === 'with' ? ' and' : ` ${meaning}`} ${article(other.name)}`;
        if (meaning === 'on') body = onRide(body, true);
        if (meaning === 'in') body = inRide(body);
        exact &&= other.exact;
        return true;
      });
      if (!done) exact = false;
    }
    // "Two boys" are a boy with another boy. If a dog comes along, the other boy moves to the left.
    const own = worn.map((block) => (blocks.with ? block.replace(/^with /, 'left ') : block)).filter((block) => !blocks[block.split(' ')[0] as Part]);
    const all = [body, ...own, ...(['wears', 'holds', 'on', 'in', 'with'] as const).flatMap((part) => blocks[part] ?? [])];
    // More than three things at once don't fit. The last ones stay on the ground.
    recipe = all.slice(0, 4).join(';');
    if (all.length > 4) exact = false;
    try {
      cook(title.slice(0, 60), recipe, this.known);
    } catch {
      return { recipe: main.recipe, title: main.name, exact: false, ...unsure };
    }
    return { recipe, title, exact: exact && looks.length === 0, ...unsure, ...(exact && !unsure && looks.length > 0 && { looks }) };
  }

  /** Names that fit what has been typed so far. */
  suggest(text: string, most: number): Entry[] {
    const typed = plainWords(text);
    if (typed.length === 0) return [];
    const last = typed.at(-1)!;
    const scored: [number, Entry][] = [];
    for (const entry of this.entries) {
      let best = Infinity;
      for (const name of entry.names) {
        const words = plainWords(name);
        if (!typed.slice(0, -1).every((word) => words.includes(word))) continue;
        const at = words.findIndex((word) => word.startsWith(last));
        if (at >= 0) best = Math.min(best, at + words.length + (words[at] === last ? 0 : 0.5) + name.length / 100);
      }
      if (best < Infinity) scored.push([best, entry]);
    }
    return scored.sort((a, b) => a[0] - b[0]).slice(0, most).map(([, entry]) => entry);
  }
}
