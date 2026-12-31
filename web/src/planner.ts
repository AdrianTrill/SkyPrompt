import type { Plan, Target } from './core/core';
import type { PlanReply, PlanRequest } from './core/planner.worker';

/** Plans flights in a web worker, so that the show never stutters. */
export class PlannerClient {
  private readonly worker = new Worker(new URL('./core/planner.worker.ts', import.meta.url), { type: 'module' });
  private readonly waiting = new Map<number, { resolve(plan: Plan | null): void; reject(error: Error): void }>();
  private next = 0;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<PlanReply>) => {
      const caller = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ('error' in data) caller?.reject(new Error(data.error));
      else caller?.resolve(data.plan);
    };
    this.worker.onerror = (event) => {
      for (const { reject } of this.waiting.values()) reject(new Error(event.message));
      this.waiting.clear();
    };
  }

  /** The plan is null if the shape has no room for the drones. */
  plan(from: Float32Array, target: Target, careful = true): Promise<Plan | null> {
    const request: PlanRequest = { id: this.next++, from, target, careful };
    return new Promise((resolve, reject) => {
      this.waiting.set(request.id, { resolve, reject });
      this.worker.postMessage(request);
    });
  }
}
