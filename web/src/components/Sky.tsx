'use client';
// The sky, which stays while the pages above it change, and the few things around it.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BASE } from '../base';
import { Offer, Sketch } from './Designer';
import { usePictures } from './files';
import { Icon } from './Icon';
import { Prompt } from './Prompt';
import { useShow, withTheater } from './useShow';

export function Sky() {
  const studio = usePathname().startsWith('/studio');
  return studio ? null : <Show />;
}

function Show() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ready, title, note, message, busy, idea, sketch, ai, changeable, looking } = useShow();
  const thinking = idea !== '' || sketch !== null;
  const home = usePathname() === '/';
  const dropping = usePictures();
  useEffect(() => {
    void import('../show/theater').then(({ openTheater }) => openTheater(canvas.current!, BASE));
  }, []);
  return (
    <div className="show" data-ready={ready || undefined} data-home={home || undefined} data-thinking={thinking || undefined}>
      <canvas ref={canvas} className="sky" role="img" aria-label={`2,000 lit drones in the night sky over a lake${title && `, forming: ${title}`}`} />
      <Sketch />
      <header>
        <Link className="name" href="/">
          SkyPrompt
        </Link>
        <nav>
          <Link href="/gallery/" title="Gallery" aria-label="Gallery">
            <Icon name="gallery" />
            <span>Gallery</span>
          </Link>
          <Link href="/how/" title="How it works" aria-label="How it works">
            <Icon name="how" />
            <span>How it works</span>
          </Link>
          <Share />
        </nav>
      </header>
      <main>
        <div className="caption" aria-hidden={!!message || thinking}>
          {message || thinking ? null : (
            <>
              <strong>{title}</strong>
              {note && <span>{note}</span>}
              {looking && <span className="looking">Trying more ideas</span>}
              {changeable && !looking && ai !== 'none' && (
                <button type="button" onClick={() => withTheater((theater) => void theater.ask('another idea'))}>
                  <Icon name="again" /> Another idea
                </button>
              )}
            </>
          )}
        </div>
        <p className="message" role="status" aria-live="polite" data-busy={(busy && !thinking) || undefined}>
          {message || (thinking && `${idea} …`)}
        </p>
        <Offer />
        <Prompt />
        <Facts />
      </main>
      {dropping && <div className="drop">Drop it into the sky</div>}
    </div>
  );
}

function Share() {
  const { shared } = useShow();
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${location.origin}${BASE}/#${shared}`;
    // Phones have a menu for sharing. On computers a copied link is quicker.
    if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) return navigator.share({ title: 'SkyPrompt', url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };
  return (
    <button type="button" data-link={shared} onClick={() => void share()} disabled={!shared} title={shared ? 'Copy a link to this show' : 'A picture stays on your device, so it has no link'}>
      <Icon name="share" />
      <span>{copied ? 'Link copied' : 'Share'}</span>
    </button>
  );
}

function Facts() {
  const { speed, ai, eyes } = useShow();
  const closest = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    withTheater((theater) => {
      // Straight to the page, because this changes ten times a second.
      theater.onClosest = (metres) => void (closest.current && (closest.current.value = `${metres.toFixed(2)} m`));
    });
  }, []);
  return (
    <p className="facts">
      <span>2,000 drones</span>
      <span title="The smallest distance between any two drones right now. Below 1.5 m would be too close.">
        closest two <output ref={closest}>–</output>
      </span>
      <button type="button" title="Switch between 5 times and real speed" onClick={() => withTheater((theater) => theater.toggleSpeed())}>
        {speed === 1 ? 'real speed' : `${speed}× speed`}
      </button>
      {ai === 'ready' && <span title={`A small AI in your browser designs whatever the drones don't know yet${eyes ? ', looks at the result, and tries again if it can do better' : ''}`}>AI on</span>}
    </p>
  );
}
