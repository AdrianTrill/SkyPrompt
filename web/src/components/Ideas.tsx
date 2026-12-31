'use client';
// A few things one could say, to tap instead of type. First examples, then changes to the shape that is there.
import { useEffect, useState } from 'react';
import { EXAMPLES, mixed } from '../match/ideas';
import { useShow, withTheater } from './useShow';

export function Ideas({ onPick }: { onPick: () => void }) {
  const { ready, ai, changeable, changes, looking, busy, idea, sketch, back, aboard, recording } = useShow();
  const [examples, setExamples] = useState<readonly string[]>([]);
  useEffect(() => setExamples(mixed(EXAMPLES).slice(0, 4)), []);
  const thinking = busy || recording || aboard !== null || idea !== '' || sketch !== null;
  const ideas = !changeable ? examples : [...(ai === 'ready' && !looking ? ['another idea'] : []), ...changes, ...(back ? ['go back'] : [])];
  return (
    <ul className="ideas" aria-label={changeable ? 'What one could change' : 'Examples'} data-seen={(ready && !thinking && ideas.length > 0) || undefined} inert={!ready || thinking}>
      {ideas.map((text, i) => (
        <li key={text} style={{ animationDelay: `${i * 0.06}s` }}>
          <button type="button" onClick={() => (withTheater((theater) => void theater.ask(text)), onPick())}>
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}
