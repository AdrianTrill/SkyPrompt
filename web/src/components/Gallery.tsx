'use client';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Entry, Library } from '../match/library';
import { HIGHLIGHTS } from '../show/programme';
import { Icon } from './Icon';
import { Picture } from './Picture';
import { useShow, withTheater } from './useShow';

/** The order in the gallery. Whatever is missing here comes last. */
const BEST = 'Highlights';
const ORDER = [
  BEST, 'Animals', 'People', 'Birds', 'Sea animals', 'Dinosaurs and legends', 'Food and drinks', 'On wheels', 'Nature', 'Buildings', 'Stories', 'Funny animals', 'Things with a face', 'Ideas and sayings', 'Love and family', 'Everyday life', 'Feelings', 'Holidays', 'Space stories', 'Odd combinations', 'Animals with feelings', 'Messages',
  'People doing things', 'Landscapes', 'Seasons and hobbies', 'Insects and small animals', 'On the water', 'Sky and space',
  'Kitchen', 'At home', 'Garden and camping', 'Tools', 'Clothes', 'Things', 'All kinds of things', 'History and magic', 'Music', 'Sport', 'Toys and games', 'School and technology',
  'Love and celebrations', 'Faces', 'Animal faces', 'Body', 'Signs and symbols', 'Flags',
]; // prettier-ignore

/** A number that depends on the name in no visible way, to mix a category. Otherwise the first 14 odd combinations are cats. */
const luck = (name: string) => [...name].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261) >>> 0;

const FEW = 11; // categories, before one asks for the others

export function Gallery() {
  const [library, setLibrary] = useState<Library>();
  const [category, setCategory] = useState(ORDER[0]!);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const wanted = useDeferredValue(search);
  const { title } = useShow();
  const router = useRouter();
  useEffect(() => withTheater((theater) => setLibrary(theater.library)), []);

  const categories = useMemo(() => {
    const counts = new Map<string, Entry[]>();
    if (library) counts.set(BEST, HIGHLIGHTS.flatMap((name) => library.named(name) ?? []));
    for (const entry of library?.entries ?? []) counts.set(entry.category, [...(counts.get(entry.category) ?? []), entry]);
    for (const name of ['Stories', 'Odd combinations']) counts.get(name)?.sort((a, b) => luck(a.names[0]!) - luck(b.names[0]!));
    const place = (name: string) => (ORDER.indexOf(name) + ORDER.length + 1) % (ORDER.length + 1);
    return new Map([...counts].sort(([a], [b]) => place(a) - place(b)));
  }, [library]);
  const shown = useMemo(() => (wanted.trim() ? (library?.suggest(wanted, 240) ?? []) : (categories.get(category) ?? [])), [library, categories, category, wanted]);

  const pick = (entry: Entry) => {
    withTheater((theater) => theater.pick(entry));
    if (innerWidth < 900) router.push('/'); // on a phone the gallery covers the sky
  };
  return (
    <>
      <h1>Gallery</h1>
      <p className="lead">
        {library ? `${library.entries.length.toLocaleString('en')} shapes` : 'Shapes'}, each made of 2,000 drones. Pick one and it flies.
      </p>
      <label className="search">
        <Icon name="search" />
        <input type="search" value={search} placeholder="Search" aria-label="Search the gallery" onChange={(event) => setSearch(event.target.value)} />
      </label>
      <div className="categories" role="tablist" aria-label="Categories">
        {[...categories].slice(0, open ? undefined : FEW).map(([name, entries]) => (
          <button key={name} type="button" role="tab" aria-selected={!wanted.trim() && name === category} onClick={() => (setSearch(''), setCategory(name))}>
            {name} {name !== BEST && <small>{entries.length}</small>}
          </button>
        ))}
        {!open && categories.size > FEW && (
          <button type="button" className="more" onClick={() => setOpen(true)}>
            {categories.size - FEW} more
          </button>
        )}
      </div>
      <ul className="shapes">
        {shown.map((entry) => (
          <li key={entry.index}>
            <button type="button" aria-current={entry.names[0] === title || undefined} onClick={() => pick(entry)}>
              <Picture index={entry.index} />
              <span>{entry.names[0]}</span>
            </button>
          </li>
        ))}
      </ul>
      {library && shown.length === 0 && <p className="lead">Nothing with that name. The text box below the sky also finds what means the same.</p>}
    </>
  );
}
