// Next.js also copies a program of 28 MB that nothing uses: the page runs the smaller one from public/ort.
import { readdirSync, rmSync } from 'node:fs';

const media = new URL('../out/_next/static/media/', import.meta.url);
for (const file of readdirSync(media)) if (file.startsWith('ort-wasm-')) rmSync(new URL(file, media));
