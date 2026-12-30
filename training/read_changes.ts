// Reads the handwritten changes in training/changes. Every block says how somebody could ask for a change of a numbered
// shape in the file with the same name in training/changes/shapes, and what it becomes:
//
//   12 | i'd like the cat in pink | can the cat be pink
//   > now the cat is pink
//   animal, standing, pink body, short legs, pointed ears
//   on skateboard
export interface Shape {
  title: string;
  recipe: string;
}
export interface Change {
  before: Shape;
  wishes: string[];
  idea: string;
  recipe: string;
  line: number;
}

/** "12. a cat on a skateboard" and the lines of its recipe, with an empty line between two shapes. */
export function readShapes(text: string): Map<number, Shape> {
  return new Map(
    text.split(/\n\s*\n/).filter((block) => block.trim()).map((block) => {
      const [first, ...lines] = block.trim().split('\n').map((line) => line.trim());
      const [, number, title] = /^(\d+)\. (.*)$/.exec(first!)!;
      return [Number(number), { title: title!, recipe: lines.join('\n') }];
    }),
  );
}

export function readChanges(text: string, shapes: ReadonlyMap<number, Shape>): Change[] {
  const changes: Change[] = [];
  let line = 1;
  for (const block of text.split(/\n(?=\s*\n)/)) {
    const start = line + (block.match(/^\s*\n/)?.[0].split('\n').length ?? 1) - 1;
    line += block.split('\n').length;
    const lines = block.split('\n').map((text) => text.trim()).filter((text) => text && !text.startsWith('#'));
    if (lines.length === 0) continue;
    const [number, ...wishes] = lines[0]!.split('|').map((part) => part.trim());
    const before = shapes.get(Number(number));
    if (!before) throw new Error(`line ${start}: there is no shape number ${number}`);
    const idea = lines.find((text) => text.startsWith('>'));
    changes.push({ before, wishes: wishes.filter(Boolean), idea: idea?.slice(1).trim() ?? '', recipe: lines.slice(1).filter((text) => text !== idea).join('\n'), line: start });
  }
  return changes;
}
