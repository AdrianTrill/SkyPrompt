// Turns text and pictures into images whose visible pixels become drones.

export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA; a drone can go wherever alpha is above 127
}

/** A problem with a picture, in words for the visitor. */
export class PictureError extends Error {}

const LONGEST_SIDE = 768;

function context(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot draw images');
  return context;
}

/** Splits words into a number of lines that are as similar in length as possible. */
function evenLines(words: readonly string[], count: number, widthOf: (line: string) => number): string[] {
  type Split = { cost: number; lines: string[] };
  // splits[n] is the best way to split the first n words, one more line in every round.
  let splits: (Split | null)[] = [{ cost: 0, lines: [] }, ...words.map(() => null)];
  for (let round = 0; round < count; round++)
    splits = splits.map((_, end) => {
      let best: Split | null = null;
      for (let start = 0; start < end; start++) {
        const before = splits[start];
        if (!before) continue;
        const line = words.slice(start, end).join(' ');
        const cost = before.cost + widthOf(line) ** 2;
        if (!best || cost < best.cost) best = { cost, lines: [...before.lines, line] };
      }
      return best;
    });
  return splits[words.length]!.lines;
}

/** Splits words into lines so that the text gets as large as possible in a box with this aspect ratio. */
export function breakLines(words: readonly string[], widthOf: (line: string) => number, lineHeight: number, aspect: number): string[] {
  let best: string[] = [];
  let largest = 0;
  for (let count = 1; count <= Math.min(words.length, 8); count++) {
    const lines = evenLines(words, count, widthOf);
    const scale = Math.min(aspect / Math.max(...lines.map(widthOf)), 1 / (count * lineHeight));
    if (scale > largest) [largest, best] = [scale, lines];
  }
  return best;
}

/** Large, heavy letters, so that every stroke is a few drones wide. */
export function drawText(text: string, aspect: number): Raster {
  const font = (size: number) => `800 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
  const lineHeight = 1.08;
  const ruler = context(1, 1);
  ruler.font = font(100);
  const widthOf = (line: string) => ruler.measureText(line).width / 100;
  const lines = breakLines(text.split(' '), widthOf, lineHeight, aspect);

  const widest = Math.max(...lines.map(widthOf));
  const size = LONGEST_SIDE / Math.max(widest + 0.3, lines.length * lineHeight + 0.5);
  const page = context((widest + 0.3) * size, (lines.length * lineHeight + 0.5) * size);
  const { width, height } = page.canvas;
  const paint = page.createLinearGradient(0, 0, width, height * 0.4);
  for (const [at, color] of [[0.05, '#58c8ff'], [0.5, '#b18cff'], [0.95, '#ff7ab8']] as const) paint.addColorStop(at, color);
  page.fillStyle = paint;
  page.font = font(size);
  page.textAlign = 'center';
  page.textBaseline = 'middle';
  lines.forEach((line, i) => page.fillText(line, width / 2, (0.25 + lineHeight * (i + 0.5)) * size));
  return crop(page.getImageData(0, 0, width, height));
}

/** A dropped picture. Logos work best: flat colors on a plain or transparent background. */
export async function drawPicture(file: Blob): Promise<Raster> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new PictureError('This picture cannot be opened');
    });
    const width = image.naturalWidth || 512;
    const height = image.naturalHeight || 512;
    const scale = (LONGEST_SIDE / 2) / Math.max(width, height);
    const page = context(width * scale, height * scale);
    page.imageSmoothingQuality = 'high';
    page.drawImage(image, 0, 0, page.canvas.width, page.canvas.height);
    const raster = page.getImageData(0, 0, page.canvas.width, page.canvas.height);
    removeBackground(raster);
    brighten(raster);
    return crop(raster);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Makes a plain background transparent. Pictures that already have transparency keep it. */
export function removeBackground({ width, height, data }: Raster): void {
  const pixels = width * height;
  let transparent = 0;
  for (let i = 0; i < pixels; i++) if (data[4 * i + 3]! <= 127) transparent++;
  if (transparent > 0.02 * pixels) return;

  const edge: number[] = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) edge.push(y * width, y * width + width - 1);
  const background = [0, 1, 2].map((k) => {
    const values = edge.map((i) => data[4 * i + k]!).sort((a, b) => a - b);
    return values[values.length >> 1]!;
  });
  const difference = (i: number) => Math.hypot(...background.map((value, k) => data[4 * i + k]! - value));
  const plain = edge.filter((i) => difference(i) < 40).length;
  if (plain < 0.7 * edge.length) return; // a photo, which fills its whole frame
  for (let i = 0; i < pixels; i++) if (difference(i) < 70) data[4 * i + 3] = 0;
}

/** Lights can't be black. Dark colors become bright ones; black becomes white, or stays off next to white. */
export function brighten({ data }: Raster): void {
  const isGrey = (i: number, high: number) => high - Math.min(data[i]!, data[i + 1]!, data[i + 2]!) < 0.25 * high + 8;
  let visible = 0;
  let light = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! <= 127) continue;
    const high = Math.max(data[i]!, data[i + 1]!, data[i + 2]!);
    visible++;
    if (high > 170 && isGrey(i, high)) light++;
  }
  const blackStaysOff = light > 0.08 * visible;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! <= 127) continue;
    const high = Math.max(data[i]!, data[i + 1]!, data[i + 2]!);
    if (high >= 150) continue;
    if (isGrey(i, high)) {
      if (blackStaysOff && high < 90) data[i + 3] = 0;
      else data.fill(235, i, i + 3);
    } else for (let k = 0; k < 3; k++) data[i + k] = (data[i + k]! * 230) / high;
  }
}

/** Cuts away empty margins, but keeps one empty pixel around the picture. */
export function crop({ width, height, data }: Raster): Raster {
  let [left, right, top, bottom] = [width, -1, height, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3]! <= 127) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  if (right < 0) throw new PictureError('There is nothing to see in this picture');
  const out = { width: right - left + 3, height: bottom - top + 3 };
  const pixels = new Uint8ClampedArray(4 * out.width * out.height);
  for (let y = top; y <= bottom; y++) {
    const start = 4 * (y * width + left);
    pixels.set(data.subarray(start, start + 4 * (right - left + 1)), 4 * ((y - top + 1) * out.width + 1));
  }
  return { ...out, data: pixels };
}
