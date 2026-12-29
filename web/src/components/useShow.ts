import { useSyncExternalStore } from 'react';
import { getState, subscribe, type State } from '../show/state';
import type { Theater } from '../show/theater';

export const useShow = (): State => useSyncExternalStore(subscribe, getState, getState);

/** Does something with the show as soon as it runs. It is loaded later, because it needs a browser. */
export const withTheater = (use: (theater: Theater) => void): void => void import('../show/theater').then(({ openTheater }) => openTheater()).then(use);
