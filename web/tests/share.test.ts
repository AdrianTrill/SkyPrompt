import { describe, expect, it } from 'vitest';
import { packPicture, unpackPictures } from '../src/match/pictures';
import { asSeen } from '../src/view';
import { pack, unpack, type Shared } from '../src/share';
import motorcycle from '../src/shapes/motorcycle.json';
import { parseShape } from '../src/shape';

async function link(value: unknown): Promise<string> {
  const bytes = new Uint8Array(await new Response(new Blob([typeof value === 'string' ? value : JSON.stringify(value)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  return `#show=${btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
}

describe('links that hold a show', () => {
  it.each<Shared>([
    { kind: 'recipe', title: 'cat on a skateboard', recipe: 'beast ears long\non skateboard' },
    { kind: 'text', text: 'Mărțișor 🌷' },
    { kind: 'shape', shape: parseShape(motorcycle) },
  ])('bring back a $kind', async (show) => {
    const packed = await pack(show);
    expect(packed).toMatch(/^show=[\w-]+$/);
    expect(await unpack(`#${packed}`)).toEqual(show);
  });

  it('refuses everything else', async () => {
    expect(await unpack('')).toBeNull();
    expect(await unpack('#gallery')).toBeNull();
    expect(await unpack('#show=not!base64')).toBeNull();
    expect(await unpack(await link('no json'))).toBeNull();
    expect(await unpack(await link({ r: 'cub;on dynamite', n: 'x' }))).toBeNull();
    expect(await unpack(await link({ p: { ...motorcycle, onload: 'alert(1)' } }))).toBeNull();
    expect(await unpack(await link({ t: 'x'.repeat(61) }))).toBeNull();
  });

  it('refuses words that nobody may type either', async () => {
    const rude = [...'sizan'].reverse().join('');
    expect(await unpack(await link({ t: rude }))).toBeNull();
    expect(await unpack(await link({ r: 'cub', n: `${rude} bear` }))).toBeNull();
    expect(await unpack(await link({ p: { ...motorcycle, name: rude } }))).toBeNull();
  });

  it('does not unpack a bomb', async () => {
    const bomb = await link({ t: ' '.repeat(5_000_000) });
    expect(bomb.length).toBeLessThan(16_000);
    expect(await unpack(bomb)).toBeNull();
  });
});

describe('pictures made of drones', () => {
  it('survive packing', () => {
    const drone = (x: number, y: number, light: number) => [x, y, 0, 1, 0, 0, light];
    const packed = packPicture(Float32Array.from([...drone(-50, 0, 1), ...drone(50, 100, 1), ...drone(0, 50, 0.05)]));
    const [picture] = unpackPictures(Uint8Array.from([...packed, ...packed]));
    expect(picture).toHaveLength(1); // the third one is on the far side
    expect(picture![0]!.color).toBe('rgb(255 0 0)');
    expect([...picture![0]!.places]).toEqual([0, 255, 255, 0]);
  });

  it('show everything from where the audience stands', () => {
    const flat = [-40, 30, 0, 40, 100, 0, 20, 60, 0];
    expect([...asSeen(Float32Array.from(flat))]).toEqual([-40, 30, 40, 100, 20, 60]);
    // The last one comes closer, on the line between its place and the audience: 300 m away and 5 m above the water.
    const way = 0.2;
    const closer = [...flat.slice(0, 6), 20 * (1 - way), 60 + (5 - 60) * way, 300 * way];
    [-40, 30, 40, 100, 20, 60].forEach((place, k) => expect(asSeen(Float32Array.from(closer))[k]).toBeCloseTo(place, 3));
  });
});
