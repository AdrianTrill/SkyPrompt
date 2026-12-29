'use client';
// A panel over the sky. On wide screens it stands at the right and the show moves aside, on phones it slides up.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { withTheater } from './useShow';

export function Sheet({ title, children }: { title: string; children: ReactNode }) {
  const sheet = useRef<HTMLElement>(null);
  const router = useRouter();
  useEffect(() => {
    const makeRoom = () => {
      const { left, top } = sheet.current!.getBoundingClientRect();
      const beside = left > 0.2 * innerWidth;
      withTheater((theater) => theater.cover(beside ? 1 - left / innerWidth : 0, beside ? 0 : 1 - top / innerHeight));
    };
    makeRoom();
    const settled = setTimeout(makeRoom, 500); // after it has slid in
    const leave = (event: KeyboardEvent) => event.key === 'Escape' && document.activeElement?.closest('.prompt') === null && router.push('/');
    addEventListener('resize', makeRoom);
    addEventListener('keydown', leave);
    return () => {
      clearTimeout(settled);
      removeEventListener('resize', makeRoom);
      removeEventListener('keydown', leave);
      withTheater((theater) => theater.cover(0, 0));
    };
  }, [router]);
  return (
    <aside ref={sheet} className="sheet" aria-label={title}>
      <Link className="close" href="/" title="Back to the sky" aria-label="Back to the sky">
        <Icon name="close" />
      </Link>
      {children}
    </aside>
  );
}
