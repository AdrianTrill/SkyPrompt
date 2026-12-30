import { afterEach, describe, expect, it, vi } from 'vitest';
import { DesignProblem, design, readDesign } from '../src/live';
import heart from '../src/shapes/heart.json';

describe('live mode', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('reads versions that arrive in arbitrary pieces', async () => {
    const lines = [{ recipe: 'cub color tan', note: 'try 2 of 4' }, { shape: heart }].map((m) => JSON.stringify(m) + '\n').join('');
    const bytes = new TextEncoder().encode(lines);
    const body = new ReadableStream({
      start(stream) {
        for (let i = 0; i < bytes.length; i += 700) stream.enqueue(bytes.slice(i, i + 700));
        stream.close();
      },
    });
    const fetch = vi.fn((_: string, __: RequestInit) => Promise.resolve(new Response(body)));
    vi.stubGlobal('fetch', fetch);
    const made = [];
    for await (const one of design('a teddy', 'a teddy\n\nbear:\ncub', new AbortController().signal)) made.push(one);
    expect(made).toMatchObject([{ recipe: 'cub color tan', note: 'try 2 of 4' }, { shape: { name: 'heart' } }]);
    expect(fetch.mock.calls[0]![1].body).toBe('{"prompt":"a teddy","question":"a teddy\\n\\nbear:\\ncub"}');
  });

  it('checks everything like something from a stranger', () => {
    expect(() => readDesign(JSON.stringify({ shape: { ...heart, script: 'alert(1)' } }))).toThrow(/script/);
    expect(() => readDesign(JSON.stringify({ recipe: 'cub color javascript:alert(1)' }))).toThrow(/color/);
  });

  it.each([
    [{ refused: 'sexual' }, /family-friendly/],
    [{ refused: 'unheard of' }, /rather not/],
    [{ problem: 'The model is busy.' }, /busy/],
  ])('explains %o', (message, words) => {
    expect(() => readDesign(JSON.stringify(message))).toThrow(DesignProblem);
    expect(() => readDesign(JSON.stringify(message))).toThrow(words);
  });
});
