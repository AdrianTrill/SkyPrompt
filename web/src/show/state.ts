// What the buttons and texts around the sky need to know. The show writes it, and React reads it.

export interface State {
  ready: boolean; // the drones are up
  title: string; // what they show
  note: string; // how that fits to what was typed
  message: string;
  busy: boolean; // something is being looked up or designed
  speed: number; // times real speed
  shared: string; // what goes behind the # of a link to this show, or empty if there is none
  shapes: number; // in the library
}

type Listener = () => void;
let state: State = { ready: false, title: '', note: '', message: '', busy: false, speed: 5, shared: '', shapes: 0 };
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
