// Says a recipe in one sentence, for training examples that nobody wrote by hand.
import { COLORS } from '../web/src/kits/pen.ts';

const PLURAL = /(^two |^three |^four |^five |^six |^seven |^eight |^nine |^ten |^twelve |^(sunglasses|headphones|scissors|glasses|jeans|trousers|pants|pliers|people|skis)$|[^s]s$)/;
const SINGLE = /(glass|dress|cactus|bus|octopus|walrus|chess|compass|moss|grass|cross|class|princess|waitress|hibiscus|lotus|christmas|canvas|circus|saurus|ceratops|iris|pegasus|gas|lens|moose|goose|mouse|house|horse|rose|nurse)$/;
export const a = (name: string): string => {
  if (/^(the|a|an|my|two|three|four|five|six|seven|eight|nine|ten|twelve|some|flag of) /.test(name) || (PLURAL.test(name) && !SINGLE.test(name))) return name;
  return `${/^([aeio]|u(?!ni|f|k|s))/.test(name) ? 'an' : 'a'} ${name}`;
};
const MANY = /(legs|ears|stripes|spots|patches|horns|antlers|spikes|plates|wings|fins|claws|feelers|eyes|tusks|trousers|shoes|leaves|petals|masts|sails|engines|windows|wheels|wagons|boosters|humps|bones|hair|blossom|fruit|snow|lights|cannons|layers|arms|luggage|logs|markings|details|flags|stripes down)$/;

/** Joins "a", "b" and "c" as people do. */
const joined = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

const HIDDEN = /^(no |straight snout|level|closed mouth|sedan|open$|small fins|\S+ skin|\S+ details$)/;
/** What a line in phrases looks like: "a long orange body, short legs and a bushy tail". */
export function looks(phrases: readonly string[], most: number): string {
  const said = phrases.filter((phrase) => !HIDDEN.test(phrase) && phrase.includes(' '));
  return joined(said.slice(0, most).map((phrase) => (MANY.test(phrase) ? phrase : a(phrase))));
}
export const colorOf = (phrases: readonly string[]): string => phrases.join(' ').split(' ').find((word) => Object.hasOwn(COLORS, word)) ?? '';
