// Live mode, for people who run the project on their own computer: a small local server passes the
// prompt on to their own model. The public page never uses this.
import { cook } from './kits/recipe.ts';
import { REFUSALS } from './match/manners.ts';
import { parseShape, type Shape } from './shape';

/** The small trained model writes recipes, other language models write the parts themselves. */
export type Design = { recipe: string; note: string } | { shape: Shape };

/** Says why there is no shape, in words for the visitor. */
export class DesignProblem extends Error {}

export function readDesign(line: string): Design {
  const message = JSON.parse(line) as { recipe?: unknown; note?: unknown; shape?: unknown; refused?: string; problem?: string };
  if (message.refused !== undefined) throw new DesignProblem(REFUSALS[message.refused as keyof typeof REFUSALS] ?? 'The drones would rather not show that.');
  if (message.problem !== undefined) throw new DesignProblem(message.problem);
  if (typeof message.recipe === 'string') {
    cook('design', message.recipe); // throws if it isn't one
    return { recipe: message.recipe, note: typeof message.note === 'string' ? message.note : '' };
  }
  return { shape: parseShape(message.shape) };
}

/** Yields the first version of a shape after a few seconds, and better ones as the model improves it. The question is
 * the prompt with some examples, for a model that needs them. */
export async function* design(prompt: string, question: string, signal: AbortSignal): AsyncGenerator<Design> {
  const reply = await fetch('/design', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ prompt, question }),
    signal,
  });
  if (!reply.ok || !reply.body) throw new DesignProblem('The local server did not answer. Is it still running?');
  const reader = reply.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    text += value ?? '';
    const lines = text.split('\n');
    text = lines.pop()!;
    for (const line of lines) if (line) yield readDesign(line);
    if (done) return;
  }
}
