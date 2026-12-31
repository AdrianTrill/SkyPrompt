// Runs the small trained model on the visitor's own graphics card. WebLLM does the work, and the grammar of the
// recipes makes sure that everything the model writes can be drawn.
import { CreateMLCEngine, type MLCEngine } from '@mlc-ai/web-llm';
import { grammar, type Rules } from '../kits/grammar.ts';

export type Order = { load: string } | { id: number; question: string; daring: number; rules: Rules } | { stop: true };
export type News = { progress: number } | { ready: true } | { failed: string } | { id: number; text: string; done: boolean } | { id: number; error: string };

const NAME = 'skyprompt';
const LONGEST = 260; // tokens. A scene with four things has about 120
const scope = self as unknown as { onmessage: (event: MessageEvent<Order>) => void; postMessage(news: News): void };
let engine: Promise<MLCEngine> | undefined;

async function load(address: string): Promise<MLCEngine> {
  const made = await CreateMLCEngine(NAME, {
    appConfig: { model_list: [{ model: address, model_id: NAME, model_lib: `${address}/resolve/main/model.wasm`, overrides: { context_window_size: 1024 } }] },
    initProgressCallback: ({ progress }) => scope.postMessage({ progress }),
  });
  // The first answer with every grammar takes a second longer, so nobody has to wait for it.
  for (const names of [true, false]) for (const now of [false, true]) await write(made, 'a star', 0, { names, now }, 1, () => {});
  return made;
}

async function write(model: MLCEngine, question: string, daring: number, rules: Rules, longest: number, say: (text: string) => void): Promise<string> {
  const answer = await model.chat.completions.create({
    messages: [{ role: 'user', content: question }],
    temperature: daring,
    top_p: 0.95,
    max_tokens: longest,
    response_format: { type: 'grammar', grammar: grammar(rules, question) },
    extra_body: { enable_thinking: false },
    stream: true,
  });
  let text = '';
  for await (const chunk of answer) {
    text += chunk.choices[0]?.delta.content ?? '';
    // Qwen3 can think aloud before it answers. Ours learned not to, but its answer still starts with an empty thought.
    say(text.replace(/^<think>\s*(<\/think>\s*)?/, ''));
  }
  return text.replace(/^<think>\s*<\/think>\s*/, '').trim();
}

scope.onmessage = async ({ data }) => {
  if ('load' in data) {
    engine = load(data.load);
    engine.then(
      () => scope.postMessage({ ready: true }),
      (error: unknown) => scope.postMessage({ failed: String(error) }),
    );
    return;
  }
  const model = await engine!;
  if ('stop' in data) return void (await model.interruptGenerate());
  const { id, question, daring, rules } = data;
  try {
    const text = await write(model, question, daring, rules, LONGEST, (so) => scope.postMessage({ id, text: so, done: false }));
    scope.postMessage({ id, text, done: true });
  } catch (error) {
    scope.postMessage({ id, error: String(error) });
  }
};
