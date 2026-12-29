import { useEffect, useState } from 'react';
import { withTheater } from './useShow';

const usePicture = (file: File | null | undefined) => file && withTheater((theater) => theater.picture(file));

/** Lets people drop or paste a picture anywhere. Says whether one is being dragged over the page. */
export function usePictures(): boolean {
  const [dropping, setDropping] = useState(false);
  useEffect(() => {
    let depth = 0;
    const move = (by: number) => {
      depth += by;
      setDropping(depth > 0);
    };
    const handlers: [string, (event: Event) => void][] = [
      ['dragenter', () => move(1)],
      ['dragleave', () => move(-1)],
      ['dragover', (event) => event.preventDefault()],
      ['drop', (event) => {
        event.preventDefault();
        move(-depth);
        usePicture((event as DragEvent).dataTransfer?.files[0]);
      }],
      ['paste', (event) => usePicture([...((event as ClipboardEvent).clipboardData?.files ?? [])].find((file) => file.type.startsWith('image/')))],
    ];
    for (const [name, handle] of handlers) addEventListener(name, handle);
    return () => handlers.forEach(([name, handle]) => removeEventListener(name, handle));
  }, []);
  return dropping;
}
