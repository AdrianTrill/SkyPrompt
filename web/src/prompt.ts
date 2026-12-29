import heart from './shapes/heart.json';
import motorcycle from './shapes/motorcycle.json';
import { parseShape, type Shape } from './shape';

export const LONGEST_TEXT = 60;

export type Request =
  | { kind: 'text'; text: string }
  | { kind: 'shape'; shape: Shape }
  | { kind: 'design'; prompt: string } // by the visitor's own language model
  | { kind: 'problem'; message: string };

const SHAPES: readonly { words: RegExp; shape: Shape }[] = [
  { words: /\b(hearts?|love)\b|❤/iu, shape: parseShape(heart) },
  { words: /\b(motor(cycle|bike)s?|bikers?|choppers?)\b|🏍/iu, shape: parseShape(motorcycle) },
];

export const FIRST_SHAPE = SHAPES[0]!.shape;

/** Decides what a prompt asks for. Text in any kind of quotes is written in the sky. In live mode a
 * language model can design the rest, so there a known shape must be all that the prompt asks for. */
export function understand(prompt: string, live = false): Request {
  const input = prompt.trim();
  if (!input) return { kind: 'problem', message: 'Type a shape, or some "text in quotes".' };
  const quoted = /["“”„«»](.+?)["“”„«»]/su.exec(input)?.[1] ?? /^['‘’](.+)['‘’]$/su.exec(input)?.[1];
  if (quoted !== undefined) {
    const text = quoted.replace(/\s+/gu, ' ').trim();
    if (!text) return { kind: 'problem', message: 'There is nothing between the quotes.' };
    if ([...text].length > LONGEST_TEXT) return { kind: 'problem', message: `That is too long to read in the sky. Try up to ${LONGEST_TEXT} characters.` };
    return { kind: 'text', text };
  }
  const bare = input.replace(/^(an?|the|my)\s+/iu, '').replace(/[\s.!?]+$/u, '');
  const known = SHAPES.find(({ words }) => (live ? words.exec(bare)?.[0] === bare : words.test(input)));
  if (known) return { kind: 'shape', shape: known.shape };
  if (live) return { kind: 'design', prompt: input };
  return { kind: 'problem', message: 'The drones only know heart and motorcycle so far. Or try "any text in quotes", or drop a picture.' };
}
