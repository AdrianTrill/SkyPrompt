'use client';
// The small model that designs new shapes: what it has in mind, its sketch, and the question if it may be downloaded.
import { useEffect, useRef, useState } from 'react';
import { MEGABYTES as EYES } from '../designer/critic';
import { MEGABYTES, modelAddress } from '../designer/model';
import { drawSketch } from '../designer/sketch';
import { useShow, withTheater } from './useShow';

/** What the model has drawn so far, faint in the sky where the drones will be. */
export function Sketch() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { sketch } = useShow();
  useEffect(() => {
    if (sketch) drawSketch(canvas.current!, sketch);
  }, [sketch]);
  return <canvas ref={canvas} className="sketch" aria-hidden="true" data-seen={sketch !== null || undefined} />;
}

/** Asks before the download, and shows how far it is. */
export function Offer() {
  const { ai, arrived, wanted } = useShow();
  if (ai === 'loading')
    return (
      <div className="offer" role="status">
        <p>{arrived < 1 ? `The AI is on its way: ${Math.floor(100 * arrived)}%` : 'The AI is getting ready …'}</p>
        <progress value={arrived} max={1} aria-label="Download" />
      </div>
    );
  if (ai !== 'offered' || !wanted) return null;
  return (
    <div className="offer" role="group" aria-label="Design it with AI">
      <p>
        <strong>Want exactly that?</strong> A small AI, trained for this page, can design it. It runs in your browser, so what you type stays with you. The download is {MEGABYTES + EYES} MB, once.
      </p>
      <div>
        <button type="button" className="yes" onClick={() => withTheater((theater) => theater.loadModel())}>
          Get the AI
        </button>
        <button type="button" onClick={() => withTheater((theater) => theater.declineModel())}>
          Not now
        </button>
      </div>
    </div>
  );
}

/** Says so on a page that has no model. */
export function NotHereYet() {
  const [missing, setMissing] = useState(false);
  useEffect(() => setMissing(!modelAddress()), []);
  return missing ? <p>This part isn&apos;t on the public page yet. It is switched on last, when everything else is finished. Until then the page finds the closest shape that it knows.</p> : null;
}
