// What the buttons and texts around the sky need to know. The show writes it, and React reads it.

import type { Shape } from '../shape';

export interface State {
  ready: boolean; // the drones are up
  title: string; // what they show
  note: string; // how that fits to what was typed
  message: string;
  busy: boolean; // something is being looked up or designed
  speed: number; // times real speed
  shared: string; // what goes behind the # of a link to this show, or empty if there is none
  shapes: number; // in the library
  ai: 'none' | 'offered' | 'loading' | 'ready'; // the small model that designs new shapes. "none" if this device can't run it
  arrived: number; // how much of the model is here, from 0 to 1
  wanted: string; // a wish that only the model could fulfil
  idea: string; // what the model has in mind
  sketch: Shape | null; // what it has drawn so far
  eyes: boolean; // the vision model is here, so designs get a second look
  looking: boolean; // it happens right now
  changeable: boolean; // the visitor asked for this shape, and may say "make it blue"
  changes: readonly string[]; // some that work
  back: boolean; // there is a show to go back to
  careful: boolean; // the planner is on
  aboard: number | null; // the drone that the visitor rides along with
  piloting: boolean; // the visitor has left it and flies a drone of their own
  sound: boolean;
  recording: boolean;
  clip: Blob | null; // the last video
}

type Listener = () => void;
let state: State = { ready: false, title: '', note: '', message: '', busy: false, speed: 5, shared: '', shapes: 0, ai: 'none', arrived: 0, wanted: '', idea: '', sketch: null, eyes: false, looking: false, changeable: false, changes: [], back: false, careful: true, aboard: null, piloting: false, sound: false, recording: false, clip: null };
const listeners = new Set<Listener>();

export const getState = (): State => state;
export function setState(change: Partial<State>): void {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
