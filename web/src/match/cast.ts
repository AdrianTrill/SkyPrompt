// The small model is the director, and the library has the actors. A model this small knows that a lion can read a newspaper, but it
// forgets the mane. So whoever the library draws well plays the part, in the pose, with the hat and with everybody else that the model
// thought of. This also checks that nothing of the wish got lost: the pink of a beard, or the snowman that two children build.
import { COLORS } from '../kits/pen.ts';
import { SHARED, isPose, readLines, writeLines, type Line } from '../kits/lines.ts';
import { SAID } from '../kits/phrases.ts';
import { cook } from '../kits/recipe.ts';
import { readable, spelledOut } from './change.ts';
import type { Answer, Entry, Library } from './library.ts';
import { knownIn, plainName } from './question.ts';
import { simply } from './simply.ts';
import { plain, plainWords } from './words.ts';

const ASKS = /^(?:(?:please|can|could|you|i|want|would|like|to|see|draw|show|make|create|paint|me|us|give|a picture of) )*(?:(?:an?|the|my|our|your|his|her|their|one|this) )?/;
/** What can come after somebody in a wish: "a lion reading a newspaper", but not "a lion king". */
const GOES_ON = /^(?:with|without|in|inside|on|at|and|who|that|which|under|over|above|behind|near|next|by|as|from|into|through|to|against|during|for|is|has|had|wants|loves|likes|hates|eats|drinks|plays|reads|rides|drives|flies|sits|sleeps|runs|jumps|dances|sings|goes|gets)$|^[a-z]{2,}ing$/;
/** These say nothing about how somebody is built. */
const ANY = /^(?:big|small|little|tiny|giant|huge|cute|funny|happy|sad|angry|grumpy|sleepy|tired|surprised|brave|clever|crazy|silly|lazy|lonely|friendly|lovely|magic|famous)$/;
/** People who can look like anything. What the model makes of them is at least as good. */
const ANYBODY = /^(?:man|woman|boy|girl|child|baby|person|couple|family|friend|mother|father|grandfather|grandmother|dancer|runner|singer|superhero)$/;
const ACTORS = new Set(['Animals', 'Birds', 'Sea animals', 'Insects and small animals', 'Dinosaurs and legends', 'People']);
const LIVING = /^(?:animal|cub|biped|bird|flyer|fish|octopus|bug|object)$/;
const MOVES = /\b(?:walk|run|rac(?:e|ing)|chas|march|stroll|hik|hunt|follow|escap|flee|rush|hurr|gallop|trot|jog|sneak|steal|stampede|pull|parade)/;
const FEELS = /\b(?:sad|happy|angry|mad|furious|grumpy|tired|bored|lonely|proud|jealous|sick|annoyed|sleep|asleep|nap|cry|tears?|laugh|love|kiss|scared|afraid|fear|surpris|shock|lost|losing|broke|miss|evil|mean)/;
const CARRIES = /\b(?:carr|back|transport|deliver|load|bring|shell)/;
const HUE = Object.keys(COLORS).join('|');

const tidy = (wish: string) => wish.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Who a wish is about, if the library knows them and if the wish says nothing special about their looks. */
export function hero(wish: string, library: Library): Entry | undefined {
  const words = tidy(wish).replace(ASKS, '').split(' ');
  while (words.length > 1 && ANY.test(words[0]!)) words.shift();
  for (let count = Math.min(3, words.length); count > 0; count--) {
    if (words[count] !== undefined && !GOES_ON.test(words[count]!)) continue;
    const entry = library.named(words.slice(0, count).join(' '));
    const name = plainName(library, entry);
    const actor = name === undefined ? undefined : library.named(name);
    if (actor && ACTORS.has(actor.category) && !ANYBODY.test(plain(name!))) return actor;
  }
  return undefined;
}

/** Whether the library draws this alone, without a place or anybody else. */
const alone = ({ recipe }: Entry): boolean => !/[;\n](?:on|in|with|right|left|close|leash|above|top|below|behind|front|around|carrying) /.test(recipe);

/** This line of a recipe with the actor of the library in it. Nothing if the line is about somebody else, or if the wish says how the actor looks. */
function play(line: Line, actor: Entry, wish: string, library: Library): Line | undefined {
  const person = /^person\b/.test(actor.recipe);
  if (!alone(actor) || (person ? line.kind !== 'person' : !LIVING.test(line.kind))) return undefined;
  const name = new Set(actor.names.flatMap(plainWords));
  const own = new Set((SAID[line.kind]?.slots ?? []).flatMap(({ nouns }) => nouns).flatMap(plainWords));
  if (plainWords(wish).some((word) => own.has(word) && !name.has(word))) return undefined; // the wings of a pig, or a pink beard
  const said = line.phrases.find((phrase) => isPose(line.kind, phrase))?.split(' ') ?? [];
  const doing = said.find((word) => !MOODED.test(word) && !BUILT.test(word));
  const face = FEELS.test(wish) ? (line.phrases.find((phrase) => / face$/.test(phrase)) ?? said.find((word) => MOODED.test(word) && word !== 'smiling')) : undefined;
  const kept = line.phrases.filter((phrase) => SHARED.test(phrase));
  const part: Line = { ...line, kind: `the ${actor.names[0]!}`, phrases: [...(doing ? [doing] : []), ...kept] };
  // A king has a crown already, and a mood is a part of the face. Then the recipe has to say everything.
  const twice = (['wearing', 'holding'] as const).some((verb) => kept.some((phrase) => phrase.startsWith(verb)) && new RegExp(`[;,\\n] ?(?:${verb}|${verb === 'wearing' ? 'wears' : 'holds'}) `).test(actor.recipe));
  if (!face && !twice) return part;
  const spelled = spelledOut(part, library);
  if (spelled?.length !== 1) return face ? undefined : part;
  const [only] = spelled as [Line];
  if (!face) return only;
  if (!person) return { ...only, phrases: [...only.phrases.filter((phrase) => !/ face$/.test(phrase)), face] };
  const at = only.phrases.findIndex((phrase) => isPose(only.kind, phrase));
  const pose = [...(only.phrases[at] ?? '').split(' ').filter((word) => word && !MOODED.test(word)), face].join(' ');
  return { ...only, phrases: [pose, ...only.phrases.filter((_, i) => i !== at)] };
}
const MOODED = /^(?:smiling|sad|angry|surprised|laughing|crying|loving|asleep|tired)$/;
const BUILT = /^(?:child|slim|strong|fat|tall|dwarf|giant|bald)$/;

/** A colored part that the wish names, such as "a pink beard", and that the recipe has in another color. */
function colored(recipe: string, wish: string, library: Library): string {
  const nouns = new Set(readLines(recipe).slice(0, 1).flatMap(({ kind }) => SAID[kind]?.slots ?? []).flatMap((slot) => slot.nouns));
  for (const [, color, noun] of tidy(wish).replaceAll('gray', 'grey').matchAll(new RegExp(`\\b(${HUE}) ([a-z]+)\\b`, 'g')))
    if (nouns.has(noun!) && !new RegExp(`\\b${color}\\b[a-z ]*\\b${noun}\\b`).test(recipe)) recipe = simply(recipe, `make the ${noun} ${color}`, library, wish) ?? recipe;
  return recipe;
}

/** "A wizard with a pink beard" needs no language model: everybody knows wizards, and the beard gets another color. */
export function dressed(answer: Answer | undefined, library: Library): Answer | undefined {
  const said = answer?.looks && readable(answer.title, answer.recipe, library);
  if (!said || !answer.looks!.every((look) => new RegExp(`^(?:an? )?(?:${HUE}) [a-z]+$`).test(look))) return answer;
  const recipe = colored(said, answer.looks!.join(' and '), library);
  const title = `${answer.title} with ${answer.looks!.join(' and ')}`;
  return answer.looks!.every((look) => { const [color, noun] = look.split(' ').slice(-2) as [string, string]; return new RegExp(`\\b${color}\\b[a-z ]*\\b${noun}\\b`).test(recipe); }) ? { recipe, title, exact: true } : answer;
}

/** What the model didn't think of, although the wish names it and the library knows it. */
function missing(recipe: string, idea: string, wish: string, library: Library): string[] {
  const said = new Set(plainWords(`${idea} ${recipe}`));
  return knownIn(library, wish).filter((name) => {
    const { names } = library.named(name)!;
    // "Building a snowman", but not "football" in "a football player", and not a place: whoever sleeps in a tree may lie on a branch.
    const there = names.some((other) => new RegExp(`(?<!\\b(?:in|on|under|inside|into|onto|near|by|over|behind|from|through|across|around|at)) (?:an?|the|some) (?:[a-z]+ )?${other.replace(/[^a-z0-9 ]/gi, '.')}(?= (?:and|with|in|on|at|under|for)\\b|$)`).test(` ${tidy(wish)}`));
    return there && !names.some((other) => plainWords(other).every((word) => said.has(word)));
  });
}

/** The answer of the small model, with the actors of the library. It stays as it is if anything about that doesn't work. */
export function cast(recipe: string, idea: string, wish: string, library: Library): string {
  const works = (text: string): boolean => {
    try {
      return cook('cast', text, library.known).parts.length > 0;
    } catch {
      return false;
    }
  };
  const text = tidy(wish);
  const lines = readLines(recipe);
  const [first, ...others] = lines as [Line, ...Line[]];
  const moves = MOVES.test(text), carries = CARRIES.test(text);
  // Whoever stands looks at the audience and has a paw free, so walking is only for those who go somewhere. And nobody reads a
  // newspaper on their back.
  const living = first.kind !== 'object' && (first.kind === 'person' || LIVING.test(first.kind));
  const load = carries || !living ? undefined : others.find(({ where, many, kind, phrases }) => where === 'carrying' && !many && /^(?:the )?[a-z' ]+$/.test(kind) && phrases.length === 0);
  const still: Line = { ...first, phrases: [...first.phrases.filter((phrase) => moves || first.kind === 'person' || !/^(?:walking|running)$/.test(phrase)).map((phrase) => (carries || !living ? phrase : phrase.replace(/^carrying /, 'holding '))), ...(load ? [`holding ${load.kind}`] : [])] };
  const turned = [still, ...others.filter((line) => line !== load)];
  const actor = hero(wish, library);
  // Who else is there? If it is clear who a line is about, they are played by the library too.
  const known = knownIn(library, wish).filter((name) => name !== actor?.names[0] && !recipe.includes(`the ${name}`)).map((name) => library.named(name)!).filter((entry) => ACTORS.has(entry.category) && !ANYBODY.test(plain(entry.names[0]!)));
  const extras = others.filter(({ kind }) => kind !== 'object' && (kind === 'person' || LIVING.test(kind)));
  const together = (option: Line[]): Line[] => option.map((line) => (known.length === 1 && extras.length === 1 && line === extras[0] && play(line, known[0]!, '', library)) || line);
  const starring = [turned, lines].flatMap((option) => {
    const part = actor && play(option[0]!, actor, text, library);
    return part ? [[part, ...option.slice(1)]] : [];
  });
  const options = [...starring.map(together), ...starring, together(turned), turned, lines];
  let best = options.map(writeLines).find(works) ?? recipe;
  best = colored(best, wish, library);
  for (const name of idea ? missing(best, idea, wish, library).slice(0, 1) : []) {
    const more = `${best}\nright the ${name}`;
    if (readLines(best).length < 5 && works(more)) best = more;
  }
  return best;
}
