'use client';
// The arrows that somebody on board flies with. On a keyboard the arrow keys do the same.
import type { PointerEvent } from 'react';
import type { Way } from '../show/theater';
import { Icon } from './Icon';
import { withTheater } from './useShow';

const WAYS: readonly (readonly [way: Way, label: string])[] = [
  ['left', 'Turn left'],
  ['ahead', 'Fly ahead'],
  ['back', 'Fly back'],
  ['right', 'Turn right'],
];

export function Pad() {
  const press = (way: Way, pressed: boolean) => (event: PointerEvent<HTMLButtonElement>) => {
    if (pressed) event.currentTarget.setPointerCapture(event.pointerId); // the finger may slide off the button
    withTheater((theater) => theater.steer(way, pressed));
  };
  return (
    <div className="pad" role="group" aria-label="Fly yourself">
      {WAYS.map(([way, label]) => (
        <button type="button" key={way} data-way={way} title={`${label}. Or use the arrow keys, or W A S D`} aria-label={label} onPointerDown={press(way, true)} onPointerUp={press(way, false)} onPointerCancel={press(way, false)} onContextMenu={(event) => event.preventDefault()}>
          <Icon name="go" />
        </button>
      ))}
      <button type="button" title="Ride along with another drone. Or click on one, or press space" onClick={() => withTheater((theater) => theater.ride())}>
        another drone
      </button>
    </div>
  );
}
