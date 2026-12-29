// The small text model that also runs on the page: all-MiniLM-L6-v2, 384 numbers per text. Texts that mean something
// similar point in a similar direction.
import { pipeline } from '@huggingface/transformers';

export const MODEL = 'Xenova/all-MiniLM-L6-v2';
export const SIZE = 384;

export async function embed(texts: readonly string[]): Promise<Float32Array> {
  const model = await pipeline('feature-extraction', MODEL, { dtype: 'q8' });
  const all = new Float32Array(texts.length * SIZE);
  for (let i = 0; i < texts.length; i += 64) {
    const batch = await model(texts.slice(i, i + 64), { pooling: 'mean', normalize: true });
    all.set(batch.data as Float32Array, i * SIZE);
  }
  return all;
}
