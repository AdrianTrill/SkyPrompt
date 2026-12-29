import type { Metadata } from 'next';
import { Gallery } from '../../components/Gallery';
import { Sheet } from '../../components/Sheet';

export const metadata: Metadata = { title: 'Gallery' };

export default function Page() {
  return (
    <Sheet title="Gallery">
      <Gallery />
    </Sheet>
  );
}
