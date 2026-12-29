// Decides which shape fits best to what somebody typed, and how sure that is.
import type { Answer, Library } from './library.ts';
import type { Nearest } from './meaning.ts';

const CLOSE = 0.62; // means nearly the same
const FAR = 0.45; // below this it has hardly anything to do with it, and letters without a meaning come up to here

/** The text model is only asked if the library doesn't know who or what the prompt is about. Null if nothing fits. */
export async function decide(prompt: string, library: Library, nearest: (text: string) => Promise<Nearest | undefined>): Promise<Answer | null> {
  const answer = library.answer(prompt);
  if (answer && !answer.unsure) return answer;
  const closest = await nearest(prompt);
  const from = ({ entry }: Nearest): Answer => ({ recipe: entry.recipe, title: entry.names[0]!, exact: false });
  if (closest && closest.alike >= CLOSE) return from(closest);
  if (answer) return answer;
  return closest && closest.alike >= FAR ? from(closest) : null;
}
