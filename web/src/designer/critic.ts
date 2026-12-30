// The small vision model that looks at the designs, as the rest of the page sees it.
import { encodeShape, type Shape } from '../shape';
import type { News, Order } from './critic.worker.ts';

export const MEGABYTES = 120;
const MODEL = 'BitesBytesLab/TinyCLIP-ViT-61M-32-Text-29M-LAION400M-ONNX';

export class Critic {
  private readonly worker = new Worker(new URL('./critic.worker.ts', import.meta.url), { type: 'module' });
  private readonly waiting = new Map<number, { resolve(alike: number[]): void; reject(error: Error): void }>();
  private next = 0;
  readonly ready: Promise<void>;

  /** Starts the download. `base` is the full address of the site. */
  constructor(base: string, progress: (share: number) => void = () => {}) {
    this.ready = new Promise((resolve, reject) => {
      this.worker.onmessage = ({ data }: MessageEvent<News>) => {
        if ('progress' in data) progress(data.progress);
        else if ('failed' in data) reject(new Error(data.failed));
        else if ('ready' in data) resolve();
        else {
          const caller = this.waiting.get(data.id);
          this.waiting.delete(data.id);
          if ('error' in data) caller?.reject(new Error(data.error));
          else caller?.resolve(data.alike);
        }
      };
      this.worker.onerror = (event) => reject(new Error(event.message));
    });
    this.tell({ base, model: MODEL });
  }

  private tell(order: Order): void {
    this.worker.postMessage(order);
  }

  /** How well each design shows what was asked for. Around 0.2 is bad, and 0.3 is good. */
  async alike(wish: string, shapes: readonly Shape[]): Promise<number[]> {
    await this.ready;
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.tell({ id, wish, shapes: shapes.map((shape) => ({ numbers: encodeShape(shape), count: shape.parts.length })) });
    });
  }

  close(): void {
    this.worker.terminate();
  }
}
