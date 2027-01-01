'use client';
// The text box, with suggestions while somebody types.
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Entry } from '../match/library';
import { EXAMPLES } from '../match/ideas';
import { Icon } from './Icon';
import { Ideas } from './Ideas';
import { Pad } from './Pad';
import { getState } from '../show/state';
import { useShow, withTheater } from './useShow';

/** How a change to the shape that is there begins. Nobody who types that wants to see names of shapes. */
const CHANGE = /^(add|and|bigger|change|give|go|he|her|his|it|its|make|more|no|now|paint|put|remove|she|smaller|take|they|turn|undo|with|without|write)\b/i;

/** Writes examples into the empty text box, letter by letter. */
function useExample(active: boolean): string {
  const [text, setText] = useState('');
  useEffect(() => {
    if (!active) return;
    let [example, letters, timer] = [0, 0, 0];
    const type = () => {
      const all = EXAMPLES[example % EXAMPLES.length]!;
      setText(all.slice(0, letters));
      const done = letters++ >= all.length;
      if (done) [example, letters] = [example + 1, 0];
      timer = window.setTimeout(type, done ? 2600 : letters === 1 ? 500 : 55);
    };
    type();
    return () => clearTimeout(timer);
  }, [active]);
  return active ? text : '';
}

export function Prompt() {
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<readonly Entry[]>([]);
  const [chosen, setChosen] = useState(-1);
  const last = useRef('');
  const { changeable, aboard } = useShow();
  const example = useExample(!text && !focused && !changeable);
  const router = useRouter();
  const home = usePathname() === '/';

  // Typing anywhere goes into the text box.
  useEffect(() => {
    const handle = (event: globalThis.KeyboardEvent) => {
      const letter = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey;
      const elsewhere = document.activeElement instanceof HTMLInputElement;
      if (letter && !elsewhere && getState().aboard === null) input.current?.focus(); // on board, letters fly the drone
    };
    addEventListener('keydown', handle);
    return () => removeEventListener('keydown', handle);
  }, []);

  const change = (value: string) => {
    setText(value);
    setChosen(-1);
    if (value.trim().length < (changeable ? 4 : 2) || /["“”„«»]/.test(value) || (changeable && CHANGE.test(value.trim()))) return setSuggestions([]);
    withTheater((theater) => setSuggestions(theater.library.suggest(value, 6)));
  };
  const leave = () => {
    setSuggestions([]);
    input.current?.blur();
    if (!home) router.push('/'); // so that everybody can see it
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const wish = suggestions[chosen];
    if (wish) return pick(wish);
    withTheater((theater) => void theater.ask(text));
    if (!text.trim()) return;
    last.current = text;
    setText(''); // for the next wish, or for what should be different
    leave();
  };
  const pick = (entry: Entry) => {
    setText('');
    withTheater((theater) => theater.pick(entry));
    leave();
  };
  const move = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return leave();
    if (event.key === 'ArrowUp' && !text && aboard === null) return change(last.current); // as in a terminal
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || suggestions.length === 0) return;
    event.preventDefault();
    // One more place than suggestions: none of them, which is -1.
    const places = suggestions.length + 1;
    setChosen(((chosen + 1 + step + places) % places) - 1);
  };

  return (
    <>
      {aboard === null ? <Ideas onPick={leave} /> : <Pad />}
      <form className="prompt" onSubmit={submit}>
        {focused && suggestions.length > 0 && (
          <ul className="suggestions" id="suggestions" role="listbox" aria-label="Shapes">
            {suggestions.map((entry, i) => (
              <li key={entry.index} id={`suggestion-${i}`} role="option" aria-selected={i === chosen} onPointerDown={(event) => (event.preventDefault(), pick(entry))}>
                {entry.names[0]}
              </li>
            ))}
          </ul>
        )}
        <input
          ref={input} type="text" value={text} maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go"
          role="combobox" aria-expanded={focused && suggestions.length > 0} aria-controls="suggestions" aria-activedescendant={chosen >= 0 ? `suggestion-${chosen}` : undefined}
          aria-label="What should the drones form?" placeholder={focused ? (changeable ? 'A new wish, or a change' : 'Anything, or "in quotes"') : changeable ? 'What next?' : example}
          onChange={(event) => change(event.target.value)} onKeyDown={move}
          onFocus={(event) => (setFocused(true), event.target.select(), withTheater((theater) => theater.expectWords()))} onBlur={() => setFocused(false)}
        />
        <button type="button" title="Surprise me" aria-label="Surprise me" onClick={() => (setText(''), withTheater((theater) => theater.surprise()), !home && router.push('/'))}>
          <Icon name="surprise" />
        </button>
        <button type="button" title="Use a picture" aria-label="Use a picture" onClick={() => file.current?.click()}>
          <Icon name="picture" />
        </button>
        <button type="submit" className="go" title="Fly" aria-label="Fly" disabled={!text.trim()}>
          <Icon name="go" />
        </button>
        <input
          ref={file} type="file" accept="image/*" hidden
          onChange={(event) => {
            const picture = event.target.files?.[0];
            withTheater((theater) => theater.picture(picture));
            event.target.value = '';
            leave();
          }}
        />
      </form>
    </>
  );
}
