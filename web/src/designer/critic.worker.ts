// The eyes of the small AI: looks at its designs, and says how well each one shows what was asked for. TinyCLIP turns
// pictures and texts into numbers that are alike if they fit together (Wu et al., 2023). It runs on the processor, so
// that the graphics card is free for the show.
import { AutoTokenizer, CLIPModel, Tensor, env, type PreTrainedModel, type PreTrainedTokenizer } from '@huggingface/transformers';
import { Planner } from '../core/core';
import { DRONES, PIXELS, picture } from './look.ts';

export type Order = { base: string; model: string } | { id: number; wish: string; shapes: { numbers: Float32Array; count: number }[] };
export type News = { progress: number } | { ready: true } | { failed: string } | { id: number; alike: number[] } | { id: number; error: string };

const MEAN = [0.48145466, 0.4578275, 0.40821073];
const SPREAD = [0.26862954, 0.26130258, 0.27577711];
const scope = self as unknown as { onmessage: (event: MessageEvent<Order>) => void; postMessage(news: News): void };
let eyes: Promise<{ model: PreTrainedModel; tokenizer: PreTrainedTokenizer; planner: Planner }> | undefined;

async function open(base: string, name: string) {
  env.allowLocalModels = false;
  env.backends.onnx.wasm!.wasmPaths = { mjs: `${base}ort/ort-wasm-simd-threaded.mjs`, wasm: `${base}ort/ort-wasm-simd-threaded.wasm` };
  env.backends.onnx.wasm!.numThreads = 1; // GitHub Pages can't send the headers that threads need
  const [model, tokenizer, planner] = await Promise.all([
    CLIPModel.from_pretrained(name, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (news) => {
        if (news.status === 'progress' && news.file.endsWith('.onnx')) scope.postMessage({ progress: news.progress / 100 });
      },
    }),
    AutoTokenizer.from_pretrained(name),
    Planner.load(),
  ]);
  return { model, tokenizer, planner };
}

const cosine = (a: number[], b: number[]) => a.reduce((sum, x, k) => sum + x * b[k]!, 0) / Math.hypot(...a) / Math.hypot(...b);

async function look(wish: string, shapes: readonly { numbers: Float32Array; count: number }[]): Promise<number[]> {
  const { model, tokenizer, planner } = await eyes!;
  const pixels = new Float32Array(shapes.length * 3 * PIXELS * PIXELS);
  const room = shapes.map(({ numbers, count }, i) => {
    const formed = planner.form(DRONES, { kind: 'parts', numbers, count });
    if (!formed) return false;
    const seen = picture(formed.spots, formed.colors, formed.lights);
    const size = PIXELS * PIXELS;
    for (let p = 0; p < size; p++) for (let k = 0; k < 3; k++) pixels[(3 * i + k) * size + p] = (seen[3 * p + k]! / 255 - MEAN[k]!) / SPREAD[k]!;
    return true;
  });
  const text = tokenizer([wish], { padding: 'max_length', truncation: true, max_length: 77 }) as Record<string, Tensor>;
  const { text_embeds, image_embeds } = (await model({ ...text, pixel_values: new Tensor('float32', pixels, [shapes.length, 3, PIXELS, PIXELS]) })) as { text_embeds: Tensor; image_embeds: Tensor };
  const [meaning] = text_embeds.tolist() as number[][];
  return (image_embeds.tolist() as number[][]).map((seen, i) => (room[i] ? cosine(seen, meaning!) : -1));
}

scope.onmessage = async ({ data }) => {
  if ('base' in data) {
    eyes = open(data.base, data.model);
    eyes.then(
      () => scope.postMessage({ ready: true }),
      (error: unknown) => scope.postMessage({ failed: String(error) }),
    );
    return;
  }
  try {
    scope.postMessage({ id: data.id, alike: await look(data.wish, data.shapes) });
  } catch (error) {
    scope.postMessage({ id: data.id, error: String(error) });
  }
};
