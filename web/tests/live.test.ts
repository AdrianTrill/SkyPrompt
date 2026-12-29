import { afterEach, describe, expect, it, vi } from 'vitest';
import { DesignProblem, design, readShape } from '../src/live';
import heart from '../src/shapes/heart.json';

describe('live mode', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('reads versions that arrive in arbitrary pieces', async () => {
    const lines = [{ shape: heart }, { shape: { ...heart, name: 'better heart' } }].map((m) => JSON.stringify(m) + '\n').join('');
    const bytes = new TextEncoder().encode(lines);
    const body = new ReadableStream({
      start(stream) {
        for (let i = 0; i < bytes.length; i += 700) stream.enqueue(bytes.slice(i, i + 700));
        stream.close();
      },
    });
    const fetch = vi.fn((_: string, __: RequestInit) => Promise.resolve(new Response(body)));
    vi.stubGlobal('fetch', fetch);
    const names = [];
    for await (const shape of design('a heart', new AbortController().signal)) names.push(shape.name);
    expect(names).toEqual(['heart', 'better heart']);
    expect(fetch.mock.calls[0]![1].body).toBe('{"prompt":"a heart"}');
  });

  it('checks every shape like one from a stranger', () => {
    expect(() => readShape(JSON.stringify({ shape: { ...heart, script: 'alert(1)' } }))).toThrow(/script/);
  });

  it.each([
    [{ refused: 'sexual' }, /family-friendly/],
    [{ refused: 'constructor' }, /rather not/],
    [{ problem: 'The model is busy.' }, /busy/],
  ])('explains %o', (message, words) => {
    expect(() => readShape(JSON.stringify(message))).toThrow(DesignProblem);
    expect(() => readShape(JSON.stringify(message))).toThrow(words);
  });
});
