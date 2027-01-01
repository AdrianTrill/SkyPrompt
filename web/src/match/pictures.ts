// The pictures of the gallery. They aren't images but the drones themselves, as the audience sees them: every shape is
// a few colors, each with the places of its drones on a grid of 256 by 256. That is about 3 kB, and sharp on any screen.
import { asSeen } from '../view.ts';

export const PER_FILE = 48;
/** x, y and z in metres, the color as red, green and blue, and the brightness: 7 numbers for every drone. */
export type Drones = Float32Array;
export interface Dots {
  color: string;
  places: Uint8Array; // x and y of every drone, from the top left
}

const HIDDEN = 0.1; // drones on the far side are too dim to show
const LEVELS = 6; // of brightness

export function packPicture(drones: Drones): Uint8Array {
  const count = drones.length / 7;
  const seen = asSeen(drones, 7);
  const low = [Infinity, Infinity];
  const high = [-Infinity, -Infinity];
  for (let i = 0; i < count; i++)
    for (const k of [0, 1]) {
      low[k] = Math.min(low[k]!, seen[2 * i + k]!);
      high[k] = Math.max(high[k]!, seen[2 * i + k]!);
    }
  const size = Math.max(high[0]! - low[0]!, high[1]! - low[1]!);
  const colors = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const light = drones[7 * i + 6]!;
    if (light < HIDDEN) continue;
    const level = Math.ceil(light * LEVELS) / LEVELS;
    const color = [3, 4, 5].map((k) => Math.round(255 * drones[7 * i + k]! * level ** 0.45)).join();
    const place = [0, 1].map((k) => Math.round(127.5 + (255 * (seen[2 * i + k]! - (low[k]! + high[k]!) / 2)) / size));
    if (!colors.has(color)) colors.set(color, []);
    colors.get(color)!.push(place[0]!, 255 - place[1]!);
  }
  const bytes = [colors.size];
  for (const [color, places] of colors) bytes.push(...color.split(',').map(Number), places.length >> 9, (places.length >> 1) & 255, ...places);
  return Uint8Array.from(bytes);
}

/** All pictures of one file. */
export function unpackPictures(bytes: Uint8Array): Dots[][] {
  const pictures: Dots[][] = [];
  for (let at = 0; at < bytes.length; ) {
    const picture: Dots[] = [];
    for (let left = bytes[at++]!; left > 0; left--) {
      const [red, green, blue, high, low] = bytes.subarray(at, at + 5);
      const length = 2 * (256 * high! + low!);
      picture.push({ color: `rgb(${red} ${green} ${blue})`, places: bytes.subarray(at + 5, at + 5 + length) });
      at += 5 + length;
    }
    pictures.push(picture);
  }
  return pictures;
}
