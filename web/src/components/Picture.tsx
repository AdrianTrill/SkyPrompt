'use client';
// A small picture of a shape, made of its drones.
import { useEffect, useRef } from 'react';
import { BASE } from '../base';
import { PER_FILE, unpackPictures, type Dots } from '../match/pictures';

const files = new Map<number, Promise<Dots[][]>>();
const load = (file: number): Promise<Dots[][]> => {
  if (!files.has(file)) files.set(file, fetch(`${BASE}/library/${file}.bin`).then(async (reply) => unpackPictures(new Uint8Array(await reply.arrayBuffer()))));
  return files.get(file)!;
};

const FLIGHT = 700; // milliseconds

/** Draws all drones. At 0 they stand on the ground in rows, at 1 they are where they belong. */
function draw(canvas: HTMLCanvasElement, dots: Dots[], flown: number): void {
  const size = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)) || 1;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d')!;
  pen.clearRect(0, 0, size, size);
  pen.globalCompositeOperation = 'lighter';
  const [scale, radius] = [(0.92 * size) / 256, Math.max(0.7, 0.0074 * size)];
  let i = 0;
  for (const { color, places } of dots) {
    pen.fillStyle = color;
    pen.beginPath();
    for (let k = 0; k < places.length; k += 2, i++) {
      const [x, y] = [0.04 * size + places[k]! * scale, 0.04 * size + places[k + 1]! * scale];
      const from = [((i % 60) / 60) * size, size * (0.97 - 0.004 * (i % 7))] as const;
      const [px, py] = flown < 1 ? [from[0] + (x - from[0]) * flown, from[1] + (y - from[1]) * flown] : [x, y];
      pen.moveTo(px + radius, py);
      pen.arc(px, py, radius, 0, 7);
    }
    pen.fill();
  }
}

export function Picture({ index, lively = false }: { index: number; lively?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    let [dots, frame]: [Dots[] | undefined, number] = [undefined, 0];
    const fly = () => {
      if (!dots || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      cancelAnimationFrame(frame);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / FLIGHT);
        draw(element, dots!, t * t * t * (10 - 15 * t + 6 * t * t)); // like a drone: slow, fast, slow
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      seen.disconnect();
      void load(Math.floor(index / PER_FILE)).then((pictures) => {
        dots = pictures[index % PER_FILE];
        if (dots) draw(element, dots, 1);
        if (lively) fly();
      });
    }, { rootMargin: '300px' });
    seen.observe(element);
    const card = element.closest('button');
    card?.addEventListener('pointerenter', fly);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      card?.removeEventListener('pointerenter', fly);
    };
  }, [index, lively]);
  return <canvas ref={canvas} className="picture" aria-hidden="true" />;
}
