// How people talk about a shape without asking for anything: "he just heard bad news", "mine has a green roof", "the wind blew
// her hat away". changes.ts makes the change, and this says it in the way somebody would who expects to be understood.
import { a } from './describe.ts';

export interface It {
  him: string;
  his: string;
  he: string;
  is: string;
  has: string;
  s: string; // now it dance-S
}
/** "He goes", but "they go". */
const verb = ({ s }: It) => (word: string) => (!s ? word : /(s|x|z|ch|sh|o)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`);

export const inColor = (tint: string, { he, him, is }: It): string[] => [
  `mine is ${tint}`, `hers is ${tint}`, `ours is ${tint}`, `the real one is ${tint}`, `i like ${tint} more`, `${tint} is my favourite color`, `my son loves ${tint}`, `why ${is}n't ${he} ${tint}`, `${he} ${is} ${tint} in the book`,
  `${he} would look better in ${tint}`, `i imagined ${him} ${tint}`, `i had ${tint} in mind`, `not my color, i prefer ${tint}`, `${he} ${is} usually ${tint}`, `i don't like the color, ${tint} is nicer`, `everything at our party is ${tint}`, `${he} ${is} supposed to be ${tint}`,
]; // prettier-ignore

/** `one` is "a red hat", but "red wings". */
export const partInColor = (noun: string, tint: string, are: string, one: (words: string) => string, { he, him, his, has }: It): string[] => [
  `mine has ${one(`${tint} ${noun}`)}`, `hers has ${one(`${tint} ${noun}`)}`, `ours has ${one(`${tint} ${noun}`)}`, `${his} ${noun} ${are} ${tint}`, `i remember ${him} with ${one(`${tint} ${noun}`)}`, `the ${noun} ${are} ${tint} in reality`,
  `i don't like the ${noun}, ${tint} would be nicer`, `${one(`${tint} ${noun}`)} would be nicer`, `shouldn't ${his} ${noun} be ${tint}`, `i thought the ${noun} would be ${tint}`, `${he} ${has} ${one(`${tint} ${noun}`)}`, `wrong color, the ${noun} ${are} ${tint}`,
  ...(noun === 'hair' ? [`i have ${tint} hair`, `my hair is ${tint}`, `${he} dyed ${his} hair ${tint}`, `${tint} hair runs in the family`] : []),
  ...(/shirt|sweater|top|jacket/.test(noun) ? [`we always play in ${tint}`, `our uniform is ${tint}`, `the team color is ${tint}`] : []),
  ...(/dress|gown|coat|robe|suit/.test(noun) ? [`${he} bought ${one(`${tint} ${noun}`)}`, `${he} always wore ${tint}`] : []),
]; // prettier-ignore

type Said = (it: It, does: (word: string) => string) => string[];
const HATS: Readonly<Record<string, Said>> = {
  crown: ({ he, him, is }, does) => [`${he} ${is} the boss here`, `${he} ${does('rule')} the whole country`, `treat ${him} like royalty`, `${he} ${is} the king of the party`],
  'top hat': ({ he, is }, does) => [`${he} ${is} a gentleman`, `${he} ${does('go')} to the opera`, `${he} ${is} very elegant tonight`],
  'party hat': ({ he, his, is }) => [`it's ${his} birthday`, `${he} ${is} celebrating`, `time to party`],
  'santa hat': ({ he }, does) => [`christmas is coming`, `${he} ${does('help')} santa this year`, `it's almost christmas`],
  'wizard hat': ({ he, is }, does) => [`${he} can do magic`, `${he} ${does('study')} magic`, `${he} ${is} a great magician`],
  'witch hat': ({ he }, does) => [`it's halloween`, `${he} ${does('brew')} magic potions`],
  'cowboy hat': ({ he, is }, does) => [`${he} ${is} from texas`, `${he} ${does('live')} in the wild west`, `yeehaw`],
  'chef hat': ({ he, is }, does) => [`${he} ${is} a great cook`, `${he} ${does('work')} in a restaurant`, `${he} ${does('love')} cooking`],
  'graduation cap': ({ he }) => [`${he} just graduated`, `${he} passed the exam`, `${he} finished school today`],
  helmet: ({ he }, does) => [`safety first`, `that's dangerous without protection`, `${he} ${does('work')} on a building site`],
  beanie: ({ he, his, is }) => [`${he} ${is} cold`, `it's freezing outside`, `${his} ears are cold`, `${his} head must be cold`],
  'pirate hat': ({ he, is }, does) => [`${he} ${does('want')} to be a pirate`, `${he} ${is} the captain`, `arrr`],
  'flower crown': ({ he, is }, does) => [`${he} ${is} a hippie`, `${he} ${does('dance')} at the midsummer party`],
  'baseball cap': ({ he }, does) => [`${he} ${does('play')} baseball`, `${he} ${does('listen')} to hip hop`],
  sombrero: ({ he, is }) => [`${he} ${is} from mexico`],
  beret: ({ he, is }) => [`${he} ${is} from paris`, `${he} ${is} an artist`],
  'viking helmet': ({ he, is }) => [`${he} ${is} a viking`, `${he} ${is} from the far north`],
  'straw hat': ({ he }, does) => [`it's a hot day in the fields`, `${he} ${does('work')} in the garden`],
  'fur hat': ({ he }, does) => [`${he} ${does('live')} in siberia`, `the winters are hard there`],
  headphones: ({ he, is }, does) => [`${he} ${does('listen')} to music all day`, `${he} ${is} a dj`, `${he} ${does('love')} music`],
  halo: ({ he, is }) => [`${he} ${is} an angel`, `${he} ${is} completely innocent`, `${he} went to heaven`],
  sunglasses: ({ he, him, is }) => [`the sun is too bright for ${him}`, `${he} ${is} so cool`, `${he} ${is} famous and wants no photos`],
}; // prettier-ignore
const PROPS: Readonly<Record<string, Said>> = {
  balloon: ({ he, is }) => [`${he} ${is} at the fair`],
  balloons: ({ he, is }) => [`${he} ${is} on the way to a children's party`],
  umbrella: ({ he, him, is }) => [`it could start to rain`, `${he} ${is} afraid of getting wet`, `the rain won't bother ${him}`],
  sword: ({ he, is }) => [`${he} ${is} ready to fight`, `a fight begins`, `${he} ${is} going to war`],
  flag: ({ he, is }) => [`${he} ${is} a big fan`, `${he} reached the top of the mountain`],
  flower: ({ he, his }, does) => [`${he} ${does('want')} to say sorry`, `${he} ${does('meet')} ${his} girlfriend`],
  bouquet: ({ he, is }) => [`${he} ${is} invited to a wedding`, `it's mother's day`],
  wand: ({ he }, does) => [`${he} ${does('do')} some magic`],
  staff: ({ he, is }) => [`${he} ${is} old and needs something to lean on`],
  trident: ({ he }, does) => [`${he} ${does('rule')} the sea`],
  spear: ({ he, is }) => [`${he} ${is} out hunting`],
  'fishing rod': ({ he }, does) => [`${he} ${does('go')} fishing`, `${he} ${does('hope')} to catch something`],
  'ice cream': ({ he }, does) => [`it's so hot today`, `${he} ${does('need')} to cool down`, `${he} ${does('want')} something sweet`],
  torch: ({ he }, does) => [`it's dark in there`, `${he} ${does('carry')} the olympic fire`],
  lantern: ({ he }) => [`${he} can't see anything in the dark`],
  axe: ({ he, is }) => [`${he} ${is} a lumberjack`, `${he} ${is} cutting wood`],
  hammer: ({ he, has }) => [`${he} ${has} something to repair`],
  book: ({ he, has, is }, does) => [`${he} ${does('love')} reading`, `${he} ${is} a student`, `${he} ${has} an exam tomorrow`],
  gift: ({ he, has }) => [`${he} ${has} a surprise for you`, `${he} didn't come with empty hands`],
  heart: ({ he, is }, does) => [`${he} ${is} in love with you`, `${he} ${does('want')} to say i love you`],
  star: ({ he }) => [`${he} caught a star`],
  carrot: ({ he }, does) => [`${he} ${does('love')} vegetables`],
  shield: ({ he }, does) => [`${he} ${does('need')} protection`],
  bow: ({ he, is }) => [`${he} ${is} an archer`],
  microphone: ({ he, is }, does) => [`${he} ${is} on stage`, `${he} ${does('sing')} karaoke`],
  ball: ({ he, is }, does) => [`${he} ${is} bored`, `${he} ${does('want')} to play`],
  spoon: ({ he }, does) => [`${he} ${does('eat')} soup`],
  'frying pan': ({ he }, does) => [`${he} ${does('make')} breakfast`],
  cup: ({ he, is }, does) => [`${he} ${is} thirsty`, `${he} ${does('need')} a coffee`, `${he} ${is} not awake yet`],
  key: ({ he }) => [`${he} bought a house`, `${he} finally found it, the door can be opened`],
  lollipop: ({ he }, does) => [`${he} ${does('love')} candy`],
  brush: ({ he }, does) => [`${he} ${does('paint')} pictures`],
  camera: ({ he, is }, does) => [`${he} ${does('take')} photos`, `${he} ${is} a tourist`],
  laptop: ({ he, is }, does) => [`${he} ${does('work')} from home`, `${he} ${is} a programmer`],
  pizza: ({ he, is }, does) => [`${he} ${is} hungry`, `${he} ${does('love')} italian food`],
  banana: ({ he }, does) => [`${he} ${does('need')} a healthy snack`],
  candle: () => [`the lights went out`],
  guitar: ({ he, is }, does) => [`${he} ${does('play')} in a band`, `${he} ${is} a rock star`],
  trumpet: ({ he }, does) => [`${he} ${does('play')} jazz`],
  violin: ({ he }, does) => [`${he} ${does('play')} in an orchestra`],
  racket: ({ he }, does) => [`${he} ${does('play')} tennis`],
  'magnifying glass': ({ he, is }) => [`${he} ${is} a detective`, `${he} ${is} looking for something tiny`],
  broom: ({ he, has }) => [`it's so dirty in here`, `${he} ${has} to clean up`],
  barbell: ({ he }, does) => [`${he} ${does('go')} to the gym`],
  banner: ({ he, is }) => [`${he} ${is} at a demonstration`],
}; // prettier-ignore
export const wearing = (hat: string, it: It): string[] => HATS[hat]?.(it, verb(it)) ?? [];
export const holding = (prop: string, it: It): string[] => PROPS[prop]?.(it, verb(it)) ?? [];

export const without = (noun: string, worn: boolean, { he, his }: It): string[] => [
  `i don't like the ${noun}`, `the ${noun} is ugly`, `the ${noun} is too much`, `somebody stole ${his} ${noun}`, `what is the ${noun} for`, `${he} sold ${his} ${noun}`, `the ${noun} has to go`, `nobody needs ${a(noun)} here`, `the ${noun} is gone`, `${he} lost ${his} ${noun}`, `${he} left ${his} ${noun} at home`,
  ...(worn ? [`the wind blew ${his} ${noun} away`, `${he} took off ${his} ${noun}`, `${his} ${noun} fell into the water`, `nobody wears ${a(noun)} any more`] : [`${he} put the ${noun} away`, `${he} gave the ${noun} to a friend`, `${his} hands should be empty`, `the ${noun} fell down and broke`]),
]; // prettier-ignore
/** `are` belongs to what is not wanted any more. */
export const gone = (thing: string, are: string, last: boolean, it: It): string[] => [
  `the ${thing} ${are} gone`, `i don't like the ${thing}`, `the ${thing} ${are} too much`, `what ${are} the ${thing} for`, `the ${thing} went home`, `nobody asked for the ${thing}`, `the ${thing} ${are} in the way`, ...(last ? [`${it.he} ${it.is} alone now`, `${it.he} ${verb(it)('want')} to be alone`] : []),
]; // prettier-ignore

/** `some` is "a red fox", and `place` "next to him". */
export const joined = (some: string, name: string, place: string, where: string, living: boolean, it: It): string[] => {
  const { he, his, has, is } = it;
  const verbs = verb(it);
  return [
    `there should be ${some} ${place}`, `i think ${some} is missing ${place}`, `${some} ${place} would be nice`, `there is always ${some} ${place}`, `what if there was ${some} ${place}`, `i see ${some} ${place} in my head`, `but where is the ${name}`, `you forgot ${some}`, `what about ${some}`,
    ...(where === 'behind' ? [`${he} ${is} afraid of ${some} ${place}`, `${he} ${verbs('stand')} in front of ${some}`] : []), ...(where === 'above' ? [`${he} ${verbs('dream')} of ${some}`, `${he} ${verbs('look')} up to ${some}`] : []),
    ...(living && (where === 'right' || where === 'left') ? [`${he} ${has} a friend, ${some}`, `${he} ${verbs('live')} together with ${some}`, `${he} met ${some}`, `${his} best friend is ${some}`] : []),
  ]; // prettier-ignore
};

const SEATS: Readonly<Record<string, Said>> = {
  'on skateboard': ({ he, is }) => [`${he} learned to skate`, `${he} ${is} a skater`], 'on surfboard': ({ he, is }) => [`${he} ${is} a surfer`, `the waves are great today`], 'on skis': ({ he, is }) => [`${he} ${is} on a skiing holiday`],
  'on sled': () => [`time for a sled ride`], 'on cloud': ({ he, is }) => [`${he} ${is} on cloud nine`, `${he} ${is} in heaven`], 'on moon': ({ he }) => [`${he} flew to the moon`], 'on swing': ({ he, is }) => [`${he} ${is} on the playground`],
  'on rocket': ({ him }) => [`a rocket would be faster for ${him}`], 'on ball': ({ he }, does) => [`${he} ${does('work')} in a circus`], 'on broom': ({ he }) => [`${he} can fly like a witch`],
  'in hot air balloon': ({ he }, does) => [`${he} ${does('want')} to see the world from above`], 'in bathtub': ({ he, is }, does) => [`${he} ${is} dirty`, `${he} ${does('need')} a bath`, `${he} ${does('smell')} a bit`], 'in teacup': ({ he, is }) => [`${he} ${is} so tiny, a cup is big enough`],
  'in boat': ({ he, is }, does) => [`${he} ${does('love')} sailing`, `${he} ${is} a sailor now`], 'in shopping cart': ({ he }, does) => [`${he} ${does('go')} shopping`], 'in box': ({ he, is }) => [`${he} ${is} moving house`, `${he} came by mail`],
}; // prettier-ignore
export const seated = (seat: string, it: It): string[] => SEATS[seat]?.(it, verb(it)) ?? [];

/** The weather, places and decoration of requests.ts, by the line that they add to a recipe. */
const SETTINGS: Readonly<Record<string, Said>> = {
  'above small object, gold moon': () => [`it's late at night`, `it's midnight`, `it's already dark`, `the scene is at night`],
  'above three tiny object, gold star': () => [`it's a clear night`],
  'around eight tiny object, white star': () => [`not magical enough`, `it should sparkle more`],
  'above huge object, rainbow': () => [`the rain is over and the sun comes out`, `the sky could be more colorful`],
  'above object, grey cloud, cyan drops': () => [`it's raining today`, `the weather is awful`, `typical april weather`],
  'around eight tiny object, white disc': () => [`it's winter`, `it's snowing here`, `it's cold outside and everything is white`],
  'above small object, yellow ball, rays': () => [`it's a beautiful day`, `the weather is great`, `it's summer`],
  'behind object, orange disc': () => [`it's evening`, `the day is almost over`],
  'below sand': ({ he, is }, does) => [`${he} ${is} on holiday at the sea`, `${he} ${does('love')} the beach`],
  'below snow': () => [`it snowed last night`],
  'below grass': ({ he }, does) => [`${he} ${does('live')} on a farm`],
  'below road': ({ he, is }) => [`${he} ${is} on the way home`],
  'below sea': ({ he }, does) => [`${he} ${does('love')} the ocean`, `there was a flood`],
  'behind object, wide mountain': ({ he }, does) => [`${he} ${does('live')} in the alps`, `${he} ${does('go')} hiking`],
  'right tree, green round crown': ({ he }, does) => [`${he} ${does('need')} some shade`],
  'left tree, green pine crown\nright tree, forest pine crown': ({ he }, does) => [`${he} ${does('live')} in the woods`, `${he} got lost in the forest`],
  'around six tiny object, red heart': ({ he, is }) => [`${he} ${is} in love`, `it's valentine's day`, `it's for my girlfriend`],
  'above small object, red heart': ({ him }) => [`i love ${him} so much`],
  'left small object, red balloon\nright small object, blue balloon': () => [`there is a party`, `it's a celebration`],
  'above object, gold firework': () => [`we have something to celebrate`, `it's new year's eve`],
  'right small object, wide cream box, pink icing, three thin red pole top, three tiny yellow flame top of pole': ({ he, his }, does) => [`it's ${his} birthday today`, `${he} ${does('turn')} ten today`],
  'right tree, green pine crown, lights': ({ he }, does) => [`it's december`, `${he} ${does('celebrate')} christmas`],
  'above object, grey cloud, yellow bolt bottom': () => [`a storm is coming`, `the weather gets dangerous`],
}; // prettier-ignore
export const around = (added: string, it: It): string[] => (/^behind building/.test(added) ? [`${it.he} ${verb(it)('live')} in new york`, `${it.he} moved to the city`] : (SETTINGS[added]?.(it, verb(it)) ?? []));

export const counted = (wanted: string, { he, has, is }: It): string[] =>
  ({ two: [`they are twins`, `${he} ${has} a twin`, `one is not enough`, `${he} ${is} lonely`, `${he} would love to have a friend`], three: [`${he} ${has} two brothers`, `all good things come in threes`], four: [`it's a family of four`], five: [`it's a whole group, five at least`], one: [`one is enough`, `${he} ${is} the only one`] })[wanted] ?? [];

const TOO: Readonly<Record<string, string>> = { longer: 'short', shorter: 'long', bigger: 'small', smaller: 'big', thicker: 'thin', thinner: 'thick', taller: 'short', flatter: 'tall', wider: 'narrow', narrower: 'wide', fatter: 'thin' };
export const resized = (noun: string, how: string, are: string, { his }: It): string[] => {
  const wrong = TOO[how];
  return wrong ? [`the ${noun} ${are} too ${wrong}`, `${his} ${noun} ${are} much too ${wrong}`, `why ${are} the ${noun} so ${wrong}`, `the ${noun} ${are} ${how} in reality`, `i can't believe how ${wrong} the ${noun} ${are}`] : [];
};

const POSES: Readonly<Record<string, Said>> = {
  sleeping: ({ he, his, is }) => [`it's bedtime`, `${he} had a long day`, `${he} stayed up all night`, `shh, ${he} ${is} dreaming`, `${he} can't keep ${his} eyes open`], lying: ({ he, is }, does) => [`${he} ${is} lazy today`, `${he} ${does('need')} a rest`, `${he} ${does('relax')}`],
  sitting: ({ he, his }, does) => [`${he} ${does('need')} a break`, `${his} legs hurt`, `${he} ${does('wait')} for the bus`], standing: ({ he, has }) => [`${he} ${has} to get up`, `enough rest, back to work`],
  running: ({ he, him, is }, does) => [`${he} ${is} in a hurry`, `${he} ${is} late`, `somebody is chasing ${him}`, `${he} ${does('train')} for a marathon`], walking: ({ he, is }, does) => [`${he} ${does('go')} for a walk`, `${he} ${is} on the way to school`],
  jumping: ({ he, him, is }) => [`${he} ${is} so excited`, `there is a puddle in front of ${him}`], waving: ({ he }, does) => [`${he} ${does('say')} hello`, `${he} ${does('say')} goodbye to everybody`], dancing: ({ he, is }, does) => [`${he} ${does('love')} this song`, `there is music`, `${he} ${is} at a disco`],
  cheering: ({ he, his }) => [`${he} won the race`, `${his} team scored`], kneeling: ({ he }, does) => [`${he} ${does('ask')} her to marry him`, `${he} ${does('propose')}`], kicking: ({ he }, does) => [`${he} ${does('do')} karate`], meditating: ({ he }, does) => [`${he} ${does('need')} to calm down`, `${he} ${does('do')} yoga`],
  pointing: ({ he }, does) => [`${he} ${does('show')} us the way`], swimming: ({ he }) => [`${he} fell into the water`], flying: ({ he }) => [`${he} can fly`], climbing: ({ he }, does) => [`${he} ${does('go')} up a steep wall`], bowing: ({ he }, does) => [`${he} ${does('thank')} the audience`], saluting: ({ he, is }) => [`${he} ${is} in the army`],
  praying: ({ he, is }) => [`${he} ${is} in church`], thinking: ({ he, has }) => [`${he} ${has} a difficult question`], hugging: ({ he }, does) => [`${he} ${does('want')} to hold you`], howling: ({ he }, does) => [`${he} ${does('see')} the full moon`], rearing: ({ him }) => [`something scared ${him}`],
}; // prettier-ignore
export const posing = (word: string, it: It): string[] => POSES[word]?.(it, verb(it)) ?? [];
const MOODS: Readonly<Record<string, Said>> = {
  smiling: ({ he, him, is }) => [`${he} got good news`, `${he} ${is} in a good mood`, `${he} shouldn't be so serious`, `cheer ${him} up`, `why so serious`], sad: ({ he, his, is }, does) => [`${he} got bad news`, `${he} ${does('miss')} ${his} mother`, `${he} lost the game`, `nobody came to ${his} party`, `${he} ${is} not happy at all`, `${he} ${does('look')} too happy`, `${he} ${does('look')} sad`],
  angry: ({ he, his, is }, does) => [`${he} ${does('look')} too friendly`, `${he} ${is} in a bad mood`, `somebody stole ${his} lunch`, `${he} ${is} the bad guy`, `${he} ${does('look')} harmless, but ${he} ${is} not`], surprised: ({ he, him }) => [`${he} saw a ghost`, `${he} can't believe it`, `what a shock for ${him}`],
  crying: ({ he, his }) => [`${he} cut onions`, `${his} heart is broken`], laughing: ({ him }) => [`somebody told ${him} a joke`, `that was really funny`], loving: ({ he }) => [`${he} fell in love`, `it's love at first sight`], asleep: ({ he, his }) => [`${he} dozed off`, `${he} closed ${his} eyes`],
  tired: ({ he, his, is }, does) => [`${he} ${does('look')} tired`, `${he} ${is} exhausted`, `${he} worked all night`, `${he} hasn't slept for days`, `${he} can hardly keep ${his} eyes open`, `${he} ${does('yawn')} all the time`, `what a long day`],
}; // prettier-ignore
export const feeling = (mood: string, it: It): string[] => MOODS[mood]?.(it, verb(it)) ?? [];

/** What only one phrase can say. */
const ONLY: Readonly<Record<string, Said>> = {
  facing: ({ he }, does) => [`${he} ${does('look')} in the wrong direction`, `i want to see the other side`], 'upside-down': ({ he }, does) => [`${he} ${does('hang')} from the ceiling`, `the world is upside down`], fire: ({ he, him }) => [`${he} ate something very hot`, `it was too spicy for ${him}`],
  wings: ({ he }, does) => [`${he} ${does('want')} to fly`, `${he} can fly now`], fat: ({ he }) => [`${he} ate too much`], strong: ({ he }, does) => [`${he} ${does('train')} every day`], child: ({ he, is }) => [`${he} ${is} only six years old`], slim: ({ he, is }) => [`${he} ${is} on a diet`],
}; // prettier-ignore
export const only = (what: string, it: It): string[] => ONLY[what]?.(it, verb(it)) ?? [];

export const instead = (some: string, old: string | undefined): string[] => [`i prefer ${some}`, `${some} would be funnier`, `i'd rather see ${some}`, `it was ${some}${old ? `, not ${a(old)}` : ''}`, `i meant ${some}`];

/** A name for a text such as HAPPY BIRTHDAY, or for whoever is in the sky. */
export const nameFor = (name: string): string[] => [`it's for ${name}`, `for ${name}`, `her name is ${name}`, `his name is ${name}`, `my friend is called ${name}`, `${name} should read this`, `my sister ${name} would love it`, `it's ${name}'s day`];
export const called = (name: string, { he, him, his, is }: It): string[] => [`${his} name is ${name}`, `${he} ${is} called ${name}`, `this is ${name}`, `we call ${him} ${name}`];

/** Nobody starts every remark in the same way. */
export const BEFORE: readonly string[] = ['hmm, ', 'but ', 'actually, ', 'wait, ', 'oh no, ', 'nice, but ', 'you know what, ', 'cool! ', 'haha ', 'well, ', 'i think '];
export const AFTER: readonly string[] = [' i think', ' actually', ' though', ' you know', ', don\'t you think', ' :)', '!', '...'];
