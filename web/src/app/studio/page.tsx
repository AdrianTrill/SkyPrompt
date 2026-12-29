import type { Metadata } from 'next';
import { Studio } from '../../components/Studio';

export const metadata: Metadata = { title: 'Studio', robots: { index: false } };

/** Playwright photographs shapes here (python/skyprompt/camera.py). Nothing links to it. */
export default function Page() {
  return <Studio />;
}
