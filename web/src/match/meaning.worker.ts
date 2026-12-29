// Turns text into 384 numbers that stand for its meaning, and compares them with those of all names in the library.
import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';

const MODEL = 'Xenova/all-MiniLM-L6-v2';
const SIZE = 384;

const scope = self as unknown as {
  onmessage: (event: MessageEvent<{ base: string } | { id: number; text: string }>) => void;
  postMessage(message: unknown): void;
};
let ready: Promise<{ model: FeatureExtractionPipeline; names: Int8Array }> | undefined;

async function load(base: string) {
  // The model comes from Hugging Face. The program that runs it comes from this site, not from a third party.
  env.allowLocalModels = false;
  env.backends.onnx.wasm!.wasmPaths = { mjs: `${base}ort/ort-wasm-simd-threaded.mjs`, wasm: `${base}ort/ort-wasm-simd-threaded.wasm` };
  env.backends.onnx.wasm!.numThreads = 1; // GitHub Pages can't send the headers that threads need
  const [model, names] = await Promise.all([
    pipeline('feature-extraction', MODEL, { dtype: 'q8', device: 'wasm' }),
    fetch(`${base}library/names.bin`).then(async (reply) => new Int8Array(await reply.arrayBuffer())),
  ]);
  return { model, names };
}

scope.onmessage = async ({ data }) => {
  if ('base' in data) {
    ready = load(data.base);
    ready.catch(() => {}); // whoever asks gets the error
    return;
  }
  try {
    const { model, names } = await ready!;
    const meaning = (await model([data.text], { pooling: 'mean', normalize: true })).data as Float32Array;
    let [best, most] = [0, -Infinity];
    for (let name = 0; name * SIZE < names.length; name++) {
      let alike = 0;
      for (let k = 0; k < SIZE; k++) alike += meaning[k]! * names[name * SIZE + k]!;
      if (alike > most) [most, best] = [alike, name];
    }
    scope.postMessage({ id: data.id, name: best, alike: most / 254 });
  } catch (error) {
    scope.postMessage({ id: data.id, error: String(error) });
  }
};
