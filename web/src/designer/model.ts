// The small trained model, as the rest of the page sees it.
import type { News, Order } from './model.worker.ts';

export const MEGABYTES = 345; // to download, once

/** Where the model is. The local server sets the first one, and the public site is built with the second one. */
export const modelAddress = (): string => document.documentElement.dataset.model ?? process.env.NEXT_PUBLIC_MODEL ?? '';

interface Adapter {
  features: ReadonlySet<string>;
}
/** The model needs a graphics card that the browser may use, with short numbers, and more memory than most phones have. */
export async function canRun(): Promise<boolean> {
  const { gpu, deviceMemory = 4 } = navigator as unknown as { gpu?: { requestAdapter(): Promise<Adapter | null> }; deviceMemory?: number };
  if (matchMedia('(pointer: coarse)').matches && deviceMemory < 8) return false;
  try {
    return (await gpu?.requestAdapter())?.features.has('shader-f16') ?? false;
  } catch {
    return false;
  }
}

export class Model {
  private readonly worker: Worker;
  private readonly waiting = new Map<number, (news: Extract<News, { id: number }>) => void>();
  private next = 0;
  readonly ready: Promise<void>;

  /** Starts the download, or takes the model from the browser's memory if it was here before. */
  constructor(address: string, progress: (share: number) => void) {
    this.worker = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' });
    this.ready = new Promise((resolve, reject) => {
      this.worker.onmessage = ({ data }: MessageEvent<News>) => {
        if ('id' in data) this.waiting.get(data.id)?.(data);
        else if ('progress' in data) progress(data.progress);
        else if ('failed' in data) reject(new Error(data.failed));
        else resolve();
      };
      this.worker.onerror = (event) => reject(new Error(event.message));
    });
    this.tell({ load: new URL(address, location.href).href });
  }

  private tell(order: Order): void {
    this.worker.postMessage(order);
  }

  /**
   * Writes an answer, and says after every word what it has so far. With `daring` at 0 it is always the same one. Without
   * `names` it may not use any shape of the library.
   */
  async write(question: string, daring: number, signal: AbortSignal, say: (text: string) => void = () => {}, names = true): Promise<string> {
    await this.ready;
    signal.throwIfAborted();
    const id = this.next++;
    const stop = () => this.tell({ stop: true });
    signal.addEventListener('abort', stop, { once: true });
    const answer = new Promise<string>((resolve, reject) =>
      this.waiting.set(id, (news) => {
        if ('error' in news) reject(new Error(news.error));
        else if (news.done) resolve(news.text);
        else if (!signal.aborted) say(news.text);
      }),
    );
    this.tell({ id, question, daring, names });
    try {
      return await answer;
    } finally {
      this.waiting.delete(id);
      signal.removeEventListener('abort', stop);
    }
  }

  close(): void {
    this.worker.terminate();
  }
}
