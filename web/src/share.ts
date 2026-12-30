// Links that contain the show itself, so sharing needs no server. What the link holds is a short recipe, a list of
// parts, or text: data that is checked like everything else, never code.
import { cook, shortest } from './kits/recipe.ts';
import { refusal } from './match/manners.ts';
import { parseShape, type Shape } from './shape.ts';

export type Shared =
  | { kind: 'recipe'; title: string; recipe: string; uses?: Readonly<Record<string, string>> } // with the recipes behind "the cat"
  | { kind: 'shape'; shape: Shape } // from a language model that writes the parts itself
  | { kind: 'text'; text: string };

const KEY = 'show=';
const LONGEST_LINK = 16_000;
const LARGEST = 64_000; // unpacked, so that a short link can't fill the memory

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const toBytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

async function through(bytes: Uint8Array, stream: TransformStream<BufferSource, Uint8Array>): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream as TransformStream<Uint8Array, Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > LARGEST) throw new Error('the show in this link is too large');
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}

/** What goes behind the # of a link. */
export async function pack(show: Shared): Promise<string> {
  const short = show.kind === 'recipe' ? { n: show.title, r: shortest(show.recipe), ...(show.uses && Object.keys(show.uses).length > 0 && { u: show.uses }) } : show.kind === 'text' ? { t: show.text } : { p: show.shape };
  return KEY + toText(await through(new TextEncoder().encode(JSON.stringify(short)), new CompressionStream('deflate-raw')));
}

/** Reads the part behind the #. Null if it isn't a show, isn't valid, or says something that nobody may type either. */
export async function unpack(hash: string): Promise<Shared | null> {
  const text = hash.replace(/^#/, '');
  if (!text.startsWith(KEY) || text.length > LONGEST_LINK) return null;
  try {
    const show = JSON.parse(new TextDecoder().decode(await through(toBytes(text.slice(KEY.length)), new DecompressionStream('deflate-raw')))) as Record<string, unknown>;
    const words = [show.t, show.n, (show.p as Partial<Shape> | undefined)?.name].filter((text) => typeof text === 'string');
    if (words.some(refusal)) return null;
    if (typeof show.t === 'string' && show.t.trim() && [...show.t].length <= 60) return { kind: 'text', text: show.t };
    if (typeof show.r === 'string' && typeof show.n === 'string') {
      const title = show.n.replace(/\s+/g, ' ').slice(0, 80);
      const uses = Object.fromEntries(Object.entries((show.u ?? {}) as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
      cook(title, show.r, (name) => (Object.hasOwn(uses, name) ? uses[name] : undefined));
      return { kind: 'recipe', title, recipe: show.r, ...(Object.keys(uses).length > 0 && { uses }) };
    }
    if (show.p) return { kind: 'shape', shape: parseShape(show.p) };
  } catch {
    // Somebody cut the link, or made one up.
  }
  return null;
}
