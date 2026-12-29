import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { BASE } from '../base';
import { Sky } from '../components/Sky';
import './style.css';

const title = 'SkyPrompt: type anything, 2,000 drones form it';
const description = 'Type anything and 2,000 simulated drones form it in the night sky, live in your browser and without colliding.';

export const metadata: Metadata = {
  metadataBase: new URL('https://adriantrill.github.io'),
  title: { default: title, template: '%s · SkyPrompt' },
  description,
  icons: { icon: `${BASE}/icon.svg` },
  openGraph: { title, description, type: 'website', url: `${BASE}/`, images: [{ url: `${BASE}/preview.jpg`, width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#010208' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Sky />
        {children}
      </body>
    </html>
  );
}
