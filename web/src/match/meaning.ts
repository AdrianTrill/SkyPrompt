// Finds the shape whose name means nearly the same as what was typed. A small text model does that in a web worker, on
// the visitor's own device. It is only loaded when somebody starts to type.
import type { Library, Entry } from './library.ts';

export interface Nearest {
  entry: Entry;
  alike: number; // 1 means the same, below 0.4 has hardly anything to do with it
}
interface Reply {
  id: number;
  name?: number;
  alike?: number;
  error?: string;
}

/** The full address of the site, with a slash at the end. The worker needs it, because its own address is another one. */
export const siteAddress = (base: string, origin: string): string => new URL(`${base}/`, origin).href;

export class Meaning {
  private worker: Worker | undefined;
  private readonly waiting = new Map<number, { resolve(reply: Reply): void; reject(error: Error): void }>();
  private next = 0;
  private readonly owners: Entry[]; // the shape of every name

  constructor(
    library: Library,
    private readonly base: string,
  ) {
    this.owners = library.entries.flatMap((entry) => entry.names.map(() => entry));
  }

  /** Starts the download of the text model, about 28 MB. */
  prepare(): void {
    if (this.worker) return;
    this.worker = new Worker(new URL('./meaning.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      this.waiting.get(data.id)?.resolve(data);
      this.waiting.delete(data.id);
    };
    this.worker.onerror = (event) => {
      for (const { reject } of this.waiting.values()) reject(new Error(event.message));
      this.waiting.clear();
    };
    this.worker.postMessage({ base: siteAddress(this.base, location.origin) });
  }

  async nearest(text: string): Promise<Nearest> {
    this.prepare();
    const id = this.next++;
    const reply = await new Promise<Reply>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker!.postMessage({ id, text });
    });
    if (reply.name === undefined) throw new Error(reply.error);
    return { entry: this.owners[reply.name]!, alike: reply.alike! };
  }
}
