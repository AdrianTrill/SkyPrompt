import { Planner, type Plan, type Target } from './core';

export interface PlanRequest {
  id: number;
  from: Float32Array;
  target: Target;
  careful: boolean;
}
export type PlanReply = { id: number; plan: Plan | null } | { id: number; error: string };

// The page's types don't know about workers.
const scope = self as unknown as {
  onmessage: (event: MessageEvent<PlanRequest>) => void;
  postMessage(message: PlanReply, transfer: Transferable[]): void;
};
const planner = Planner.load();

scope.onmessage = async (event) => {
  const { id, from, target, careful } = event.data;
  try {
    const plan = (await planner).plan(from, target, careful);
    const buffers = plan ? [plan.spots, plan.colors, plan.lights, plan.motionOf, plan.motions, ...(plan.crashes ? [plan.crashes.of, plan.crashes.times] : [])].map((a) => a.buffer as ArrayBuffer) : [];
    scope.postMessage({ id, plan }, buffers);
  } catch (error) {
    scope.postMessage({ id, error: String(error) }, []);
  }
};
