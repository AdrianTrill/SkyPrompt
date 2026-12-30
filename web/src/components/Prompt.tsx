'use client';
// The text box, with suggestions while somebody types.
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { Entry } from '../match/library';
import { Icon } from './Icon';
import { useShow, withTheater } from './useShow';

const EXAMPLES = ['a wizard fighting a dragon', 'a phone crying because its battery is empty', '"marry me"', 'a cat with a crown on a skateboard', 'storm in a teacup', 'happy birthday anna', 'when pigs fly', 'an astronaut riding a horse', 'a trash can monster', 'a man proposing to his girlfriend'];

/** What one can say to a shape that is there. */
const CHANGES = ['make it blue', 'add a moon above it', 'give it a crown', 'put it on a skateboard', 'write hello above it', 'make it rain', 'turn it around', 'undo'];

/** Writes examples into the empty text box, letter by letter. */
function useExample(active: boolean, examples: readonly string[]): string {
  const [text, setText] = useState('');
  useEffect(() => {
    if (!active) return;
    let [example, letters, timer] = [0, 0, 0];
    const type = () => {
      const all = examples[example % examples.length]!;
      setText(all.slice(0, letters));
      const done = letters++ >= all.length;
      if (done) [example, letters] = [example + 1, 0];
      timer = window.setTimeout(type, done ? 2600 : letters === 1 ? 500 : 55);
    };
    type();
    return () => clearTimeout(timer);
  }, [active, examples]);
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
  const { changeable, ai } = useShow();
  const canChange = changeable && ai === 'ready';
  const example = useExample(!text && !focused, canChange ? CHANGES : EXAMPLES);
  const router = useRouter();
  const home = usePathname() === '/';

  // Typing anywhere goes into the text box.
  useEffect(() => {
    const handle = (event: globalThis.KeyboardEvent) => {
      const letter = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey;
      const elsewhere = document.activeElement instanceof HTMLInputElement;
      if (letter && !elsewhere) input.current?.focus();
    };
    addEventListener('keydown', handle);
    return () => removeEventListener('keydown', handle);
  }, []);

  const change = (value: string) => {
    setText(value);
    setChosen(-1);
    if (value.trim().length < 2 || /["“”„«»]/.test(value)) return setSuggestions([]);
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
    if (event.key === 'ArrowUp' && !text) return change(last.current); // as in a terminal
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || suggestions.length === 0) return;
    event.preventDefault();
    // One more place than suggestions: none of them, which is -1.
    const places = suggestions.length + 1;
    setChosen(((chosen + 1 + step + places) % places) - 1);
  };

  return (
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
        aria-label="What should the drones form?" placeholder={!focused ? example : canChange ? 'Type anything, or “make it blue”' : 'Type anything, or "text in quotes"'}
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
  );
}
