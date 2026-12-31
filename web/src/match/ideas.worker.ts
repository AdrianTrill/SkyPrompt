// Finds out what one could change. Trying it takes a moment, and the drones should not stutter when they take off.
import { changes } from './ideas.ts';
import { Library } from './library.ts';

export interface IdeasRequest {
  id: number;
  base: string;
  title: string;
  recipe: string;
}
export interface IdeasReply {
  id: number;
  changes: readonly string[];
}

const scope = self as unknown as { onmessage: (event: MessageEvent<IdeasRequest>) => void; postMessage(reply: IdeasReply): void };
let library: Promise<Library> | undefined;

scope.onmessage = async ({ data: { id, base, title, recipe } }) => {
  library ??= fetch(`${base}/library/shapes.json`).then(async (reply) => Library.from((await reply.json()) as [string[], string, string][]));
  scope.postMessage({ id, changes: changes(title, recipe, await library) });
};
