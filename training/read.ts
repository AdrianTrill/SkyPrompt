// Reads the handwritten examples in training/data. One example is a few lines, and an empty line ends it:
//
//   a turtle with a palm tree on its back | turtle carrying an island
//   > a big green turtle with a brown shell carries a small palm tree on its back
//   animal, walking, huge green body, tiny legs, short neck, brown shell
//   carrying small tree, green palm crown
//
// First what somebody types, with other ways to say it. Then one sentence that says how it looks, and the recipe.
export interface Example {
  prompts: string[];
  idea: string;
  recipe: string;
  line: number; // where it starts
}

export function readExamples(text: string): Example[] {
  const examples: Example[] = [];
  let lines: string[] = [];
  let start = 1;
  const finish = () => {
    if (lines.length === 0) return;
    const [first, ...rest] = lines;
    const idea = rest.find((line) => line.startsWith('>'));
    examples.push({ prompts: first!.split('|').map((prompt) => prompt.trim()).filter(Boolean), idea: idea?.slice(1).trim() ?? '', recipe: rest.filter((line) => line !== idea).join('\n'), line: start });
    lines = [];
  };
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return finish();
    if (line.startsWith('#')) return;
    if (lines.length === 0) start = i + 1;
    lines.push(line);
  });
  finish();
  return examples;
}
