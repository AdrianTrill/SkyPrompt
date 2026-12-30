// Greetings such as "happy birthday anna" are written in the sky, with a picture that goes with them. This works at once
// and on every device. The small model has more ideas, if it is there.
import { LONGEST_WORDS, writable } from '../kits/letters.ts';

const CAKE = 'below object, wide cream box, pink icing, five thin red pole top, five tiny yellow flame top of pole';
const HEART = 'below object, red heart';
const FLOWER = 'below flower, red petals';
const TROPHY = 'below object, gold goblet, gold handle sides, brown block bottom';
const MOON = 'above small object, gold moon';
const SUN = 'above small object, yellow ball, rays';
const TREE = 'below tree, green pine crown, lights';

/** What people say, without accents, the color of the letters, and the picture. */
const GREETINGS: readonly (readonly [says: string, color: string, picture: string])[] = [
  ['happy birthday|happy bday|la multi ani|alles gute|alles gute zum geburtstag|joyeux anniversaire|bon anniversaire|feliz cumpleanos|buon compleanno|tanti auguri', 'pink', CAKE],
  ['i love you|love you|te iubesc|ich liebe dich|je t aime|te amo|te quiero|ti amo|ti voglio bene|happy valentines day|happy valentine s day|happy anniversary', 'red', HEART],
  ['merry christmas|happy christmas|craciun fericit|frohe weihnachten|joyeux noel|feliz navidad|buon natale', 'gold', TREE],
  ['happy new year|an nou fericit|frohes neues jahr|bonne annee|feliz ano nuevo|buon anno|happy 20\\d\\d', 'gold', 'above object, gold firework'],
  ['good night|sweet dreams|noapte buna|gute nacht|bonne nuit|buenas noches|buona notte', 'cyan', MOON],
  ['good morning|buna dimineata|guten morgen|bonjour|buenos dias|buongiorno', 'yellow', SUN],
  ['congratulations|congrats|well done|bravo|felicitari|gluckwunsch|herzlichen gluckwunsch|felicitations|felicidades|enhorabuena|complimenti|congratulazioni|auguri', 'gold', TROPHY],
  ['thank you|thanks|many thanks|multumesc|danke|merci|gracias|grazie', 'white', FLOWER],
  ['get well|get well soon|insanatosire grabnica|gute besserung|bon retablissement|que te mejores|guarisci presto', 'yellow', 'below flower, yellow petals'],
  ['good luck|succes|mult succes|viel gluck|bonne chance|buena suerte|buona fortuna|in bocca al lupo', 'lime', 'below the clover'],
  ['welcome|welcome home|welcome back|bine ai venit|willkommen|bienvenue|bienvenido|bienvenida|benvenuto|benvenuta', 'white', 'below building, cream gable block, red roof, yellow windows, brown door'],
  ['marry me|will you marry me|vrei sa fii sotia mea', 'white', 'below object, gold ring, big cyan gem top'],
  ['i m sorry|im sorry|so sorry|imi pare rau|es tut mir leid|pardon|lo siento|scusa|mi dispiace', 'white', FLOWER],
  ['happy easter|paste fericit|frohe ostern|joyeuses paques|feliz pascua|buona pasqua', 'pink', 'below object, magenta egg, two white band, yellow dots'],
  ['happy halloween', 'orange', 'below object, orange oval, green stem, small yellow triangle front upper left, small yellow triangle front upper right, big yellow teeth'],
];
const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
// The longest ones first, so that "alles gute zum geburtstag" isn't "alles gute" to somebody called "zum geburtstag".
const STARTS = GREETINGS.flatMap(([says, color, picture]) => says.split('|').map((start) => [start, color, picture] as const)).sort((a, b) => b[0].length - a[0].length);

/** The recipe for a greeting, perhaps with a name of up to three words. Undefined if it is something else, or too long. */
export function greeting(wish: string): string | undefined {
  const text = plain(wish);
  const letters = writable(wish);
  for (const [start, color, picture] of STARTS) {
    const name = new RegExp(`^${start}(?: (.*))?$`).exec(text)?.[1] ?? (new RegExp(`^${start}$`).test(text) ? '' : undefined);
    if (name === undefined) continue;
    return name.split(' ').length <= 3 && letters.length <= LONGEST_WORDS && !/^(to|for|on|with|in|a|the|and) /.test(name) ? `${color} text ${letters}\n${picture}` : undefined;
  }
  return undefined;
}
