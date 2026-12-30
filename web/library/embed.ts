// The small text model that also runs on the page: all-MiniLM-L6-v2, 384 numbers per text. Texts that mean something
// similar point in a similar direction. What was computed once is kept in work/library, because the tools ask for the
// same thousands of texts again and again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pipeline } from '@huggingface/transformers';

export const MODEL = 'Xenova/all-MiniLM-L6-v2';
export const SIZE = 384;

const folder = new URL('../../work/library/', import.meta.url);
const [texts, numbers] = [new URL('meanings.json', folder), new URL('meanings.bin', folder)];
let kept: Map<string, Float32Array> | undefined;

function load(): Map<string, Float32Array> {
  if (!existsSync(texts) || !existsSync(numbers)) return new Map();
  const [known, bytes] = [JSON.parse(readFileSync(texts, 'utf8')) as string[], readFileSync(numbers)];
  if (bytes.byteLength !== 4 * SIZE * known.length) return new Map(); // another tool was writing it
  const all = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  return new Map(known.map((text, i) => [text, all.subarray(i * SIZE, (i + 1) * SIZE)]));
}

function save(meanings: ReadonlyMap<string, Float32Array>): void {
  mkdirSync(folder, { recursive: true });
  const all = new Float32Array(meanings.size * SIZE);
  [...meanings.values()].forEach((meaning, i) => all.set(meaning, i * SIZE));
  writeFileSync(numbers, all);
  writeFileSync(texts, JSON.stringify([...meanings.keys()]));
}

export async function embed(wanted: readonly string[]): Promise<Float32Array> {
  kept ??= load();
  const missing = [...new Set(wanted)].filter((text) => !kept!.has(text)).sort((a, b) => a.length - b.length); // similar lengths go together
  if (missing.length > 0) {
    const model = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
    for (let i = 0; i < missing.length; i += 64) {
      const some = missing.slice(i, i + 64);
      const batch = (await model(some, { pooling: 'mean', normalize: true })).data as Float32Array;
      some.forEach((text, k) => kept!.set(text, batch.slice(k * SIZE, (k + 1) * SIZE)));
    }
    if (missing.length > 200) save(new Map([...load(), ...kept]));
  }
  const all = new Float32Array(wanted.length * SIZE);
  wanted.forEach((text, i) => all.set(kept!.get(text)!, i * SIZE));
  return all;
}
