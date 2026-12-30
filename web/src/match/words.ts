// Turns what somebody types into plain words that can be compared: "The CATS, on skateboards!" becomes
// "cat on skateboard".

const SAME: Readonly<Record<string, string>> = {
  bike: 'bicycle', bicycles: 'bicycle', motorbike: 'motorcycle', aeroplane: 'airplane', plane: 'airplane', kitty: 'cat', kitten: 'cat',
  puppy: 'dog', bunny: 'rabbit', auto: 'car', automobile: 'car', gray: 'grey', colour: 'color', t: '', men: 'man', women: 'woman',
  children: 'child', mice: 'mouse', geese: 'goose', wolves: 'wolf', leaves: 'leaf', knives: 'knife', feet: 'foot', teeth: 'tooth',
  fishes: 'fish', people: 'person', butterflies: 'butterfly', xmas: 'christmas', dino: 'dinosaur', hippopotamus: 'hippo',
  rhinoceros: 'rhino', tv: 'television', santa: 'santa', cookies: 'cookie', movie: 'film',
}; // prettier-ignore
/** Words that end in s without being more than one. */
const SINGLE = new Set('bus glass dress chess cactus octopus walrus swiss cross moss grass pegasus tyrannosaurus triceratops stegosaurus brontosaurus spinosaurus allosaurus diplodocus parasaurolophus ankylosaurus hibiscus lotus glasses sunglasses headphones jeans trousers pants scissors pliers circus venus uranus mars paris christmas compass bass canvas virus gas lens iris this his its is was yes princess wheelchairless goddess waitress business wireless atlas cosmos'.split(' '));

const MANY: Readonly<Record<string, string>> = { man: 'men', woman: 'women', child: 'children', mouse: 'mice', goose: 'geese', wolf: 'wolves', leaf: 'leaves', knife: 'knives', foot: 'feet', tooth: 'teeth', fish: 'fish', sheep: 'sheep', deer: 'deer', person: 'people', reindeer: 'reindeer', elf: 'elves', dwarf: 'dwarves' };

/** "red fox" becomes "red foxes". */
export function plural(name: string): string {
  const [, before, word] = /^(.*?)([^ ]*)$/.exec(name)!;
  const many = MANY[word!] ?? (/[^aeiou]y$/.test(word!) ? `${word!.slice(0, -1)}ies` : /(s|x|z|ch|sh)$/.test(word!) ? `${word}es` : `${word}s`);
  return before + many;
}

function singular(word: string): string {
  if (word.length < 4 || !word.endsWith('s') || word.endsWith('ss') || SINGLE.has(word)) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ch|sh|x|ss|zz|oes)es$/.test(word) || word.endsWith('oes')) return word.slice(0, -2);
  return word.slice(0, -1);
}

const EMPTY = new Set('a an the of some my your his her its their this that is are please draw show make me create fly drone drones shape picture image like very really'.split(' '));

/** The words that matter, in their simplest form. */
export function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]s\b/g, '')
    .split(/[^a-z0-9]+/)
    .map((word) => (Object.hasOwn(SAME, word) ? SAME[word]! : singular(word)))
    .map((word) => (Object.hasOwn(SAME, word) ? SAME[word]! : word))
    .filter((word) => word && !EMPTY.has(word));
}
export const plain = (text: string): string => plainWords(text).join(' ');

const ELSEWHERE = new Set('un une ein eine einen einem einer der das dem den und mit im auf für ist les des du et avec dans sur qui el los las una con y que il lo gli che di della nel cu pe si care de la le o ce'.split(' '));
const HERE = new Set('a an the of with and on is my'.split(' '));
/** If a wish is in another language than English, as far as its small words and accents tell. A single word tells little. */
export function isForeign(text: string): boolean {
  const words = text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  if (words.some((word) => HERE.has(word))) return false;
  return /[^\x00-\x7f’]/.test(text) || words.some((word) => ELSEWHERE.has(word));
}
