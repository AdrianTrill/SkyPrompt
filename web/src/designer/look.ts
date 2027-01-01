// A small picture of the drones as the audience sees them, for the eyes of a vision model.
import { asSeen } from '../view.ts';

export const PIXELS = 224; // in both directions
export const DRONES = 1000; // half as many as in the sky look nearly the same at this size

/** Red, green and blue of every pixel, one row after the other. */
export function picture(spots: Float32Array, colors: Float32Array, lights: Float32Array): Uint8Array {
  const count = lights.length;
  const places = asSeen(spots);
  const [low, high] = [[Infinity, Infinity], [-Infinity, -Infinity]] as [number[], number[]];
  for (let i = 0; i < count; i++) for (const k of [0, 1]) low[k] = Math.min(low[k]!, places[2 * i + k]!), high[k] = Math.max(high[k]!, places[2 * i + k]!);
  const span = 1.08 * Math.max(high[0]! - low[0]!, high[1]! - low[1]!, 1);
  const spread = Math.max(0.75, (1.1 / span) * PIXELS);
  const reach = Math.ceil(2.2 * spread);
  const sky = new Float32Array(3 * PIXELS * PIXELS);
  for (let i = 0; i < count; i++) {
    const x = ((places[2 * i]! - (low[0]! + high[0]!) / 2) / span + 0.5) * PIXELS;
    const y = (0.5 - (places[2 * i + 1]! - (low[1]! + high[1]!) / 2) / span) * PIXELS;
    const light = [0, 1, 2].map((k) => Math.max(0, colors[3 * i + k]!) ** 2.2 * lights[i]!);
    for (let row = Math.max(0, Math.floor(y) - reach); row <= Math.min(PIXELS - 1, Math.floor(y) + reach); row++)
      for (let column = Math.max(0, Math.floor(x) - reach); column <= Math.min(PIXELS - 1, Math.floor(x) + reach); column++) {
        const glow = Math.exp(-((column + 0.5 - x) ** 2 + (row + 0.5 - y) ** 2) / (2 * spread * spread));
        for (let k = 0; k < 3; k++) sky[3 * (row * PIXELS + column) + k]! += light[k]! * glow;
      }
  }
  return Uint8Array.from(sky, (v) => 255 * (1 - Math.exp(-2.6 * v)) ** (1 / 2.2));
}
