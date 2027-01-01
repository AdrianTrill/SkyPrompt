// Copies the other files that the page needs into public/, so that they exist only once in the repository.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';

const web = new URL('../', import.meta.url);
const copy = (from: string, to: string, wanted: RegExp) => {
  const [source, target] = [new URL(from, web), new URL(to, web)];
  mkdirSync(target, { recursive: true });
  for (const file of readdirSync(source).filter((name) => wanted.test(name))) copyFileSync(new URL(file, source), new URL(file, target));
};

/** The program that runs the small text model, the film, and the pictures of how the project got better. */
export function copyAssets(): void {
  copy('node_modules/onnxruntime-web/dist/', 'public/ort/', /^ort-wasm-simd-threaded\.(mjs|wasm)$/);
  copy('../docs/', 'public/', /^skyprompt\.mp4$/);
  copy('../docs/progress/', 'public/progress/', /^(sky|designs-short|redrawn-short|one-by-one-short|remarks-short|depth-short)\.jpg$/);
}
