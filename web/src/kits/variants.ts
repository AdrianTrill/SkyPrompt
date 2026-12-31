// The same recipe in another color or pose.
import { isPhrases, posed, readLines, recolored, writeLines, type Line } from './lines.ts';
import { isColor } from './pen.ts';
import { isSketch } from './sketch.ts';

/** What someone in a pose is doing. */
export const DOING: Readonly<Record<string, string>> = {
  run: 'running', walk: 'walking', jump: 'jumping', sit: 'sitting', sleep: 'sleeping', lie: 'lying', stand: 'standing',
  wave: 'waving', dance: 'dancing', cheer: 'cheering', swim: 'swimming', kick: 'kicking', yoga: 'meditating', hug: 'hugging',
}; // prettier-ignore

/** The darker neighbour of a color, so that a shape keeps its shading when it gets another color. */
const DARKER: Readonly<Record<string, string>> = {
  red: 'crimson', orange: 'rust', yellow: 'gold', gold: 'amber', green: 'forest', lime: 'green', cyan: 'teal', sky: 'blue',
  blue: 'navy', violet: 'purple', magenta: 'purple', pink: 'rose', white: 'silver', grey: 'black', cream: 'tan', brown: 'rust',
}; // prettier-ignore

/** Changes the first line of a recipe in phrases. Nothing if the recipe has another notation. */
function inPhrases(recipe: string, change: (line: Line) => Line | undefined): string | undefined {
  if (!isPhrases(recipe.split(/[;\n]/)[0]!)) return undefined;
  const [first, ...rest] = readLines(recipe.replace(/\s*;\s*/g, '\n')) as [Line, ...Line[]];
  return writeLines([change(first) ?? first, ...rest]);
}

export function recolor(recipe: string, color: string): string {
  const said = inPhrases(recipe, (line) => recolored(line, color));
  if (said) return said;
  const [first, ...rest] = recipe.split(';').map((line) => line.trim());
  const words = first!.split(':')[0]!.split(/\s+/);
  const main = words.find(isColor)!;
  const swap = (word: string) => (word === main ? color : word === DARKER[main] ? (DARKER[color] ?? color) : word);
  if (words[0] === 'building') return [first!.split(' ').map(swap).join(' '), ...rest].join(';');
  if (!isSketch(first!)) return [`${first} color ${color}`, ...rest].join(';');
  return [first!, ...rest]
    .map((line) => {
      const [head, ...tail] = line.split(':');
      return tail.length > 0 && head !== 'head' ? [head!.split(' ').map(swap).join(' '), ...tail].join(':') : line;
    })
    .join(';');
}

/** Adds an option to the first line. */
export const withOption = (recipe: string, option: string): string => recipe.replace(/^[^;]*/, (first) => `${first.trim()} ${option}`);

/** The same in another pose, "run" in the short notation and "running" in phrases. */
export const inPose = (recipe: string, pose: string, doing = DOING[pose]!): string => inPhrases(recipe, (line) => posed(line, doing)) ?? withOption(recipe, `pose ${pose}`);

/** Animals and people sit on some things and stand on others. Everything else stays as it is. */
export function onRide(recipe: string, sits: boolean): string {
  const kit = recipe.split(/[ ;]/)[0]!;
  if (kit !== 'beast' && kit !== 'person') return recipe;
  return withOption(recipe, sits ? 'pose sit' : kit === 'person' ? 'pose dance' : 'pose stand');
}

const FACING_TAILS: Readonly<Record<string, string>> = { bushy: 'bushy', plume: 'bushy', thin: 'thin', up: 'thin', tuft: 'thin' };

/** Whoever sits in something looks out at the audience, because from the side an animal would disappear in it. */
export function inRide(recipe: string): string {
  const [first, ...rest] = recipe.split(';');
  const words = first!.split(' ');
  if (words[0] !== 'beast') return onRide(recipe, true);
  const value = (option: string) => words[words.lastIndexOf(option) + 1]!;
  const has = (option: string) => words.includes(option);
  // Horns, trunks, shells, wool and long necks only show from the side.
  if (['horns', 'extra', 'mane'].some(has) || (has('neck') && Number(value('neck')) > 0.7) || (has('coat') && ['wool', 'pompoms', 'mask', 'band'].includes(value('coat')))) return onRide(recipe, true);
  const ears = has('ears') ? value('ears') : 'pointed';
  const options = ['color', 'second'].filter(has).map((option) => `${option} ${value(option)}`);
  const tail = FACING_TAILS[value('tail')];
  return [['cub', `ears ${ears}`, ...(tail ? [`tail ${tail}`] : []), ...options, ...(has('coat') && ['stripes', 'patches'].includes(value('coat')) ? [`coat ${value('coat')}`] : [])].join(' '), ...rest].join(';');
}
