'use client';
// The sky, which stays while the pages above it change, and the few things around it.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BASE } from '../base';
import { Offer, Sketch } from './Designer';
import { usePictures } from './files';
import { Icon, Logo } from './Icon';
import { Prompt } from './Prompt';
import { Quiz } from './Quiz';
import { ClipCard, Tools } from './Tools';
import { useShow, withTheater } from './useShow';

export function Sky() {
  const studio = usePathname().startsWith('/studio');
  return studio ? null : <Show />;
}

function Show() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ready, title, note, message, busy, idea, sketch, looking, aboard, piloting, careful } = useShow();
  const thinking = idea !== '' || sketch !== null;
  const path = usePathname();
  const quiz = path.startsWith('/quiz');
  const home = path === '/' || quiz; // there is no panel over the sky
  const dropping = usePictures();
  useEffect(() => {
    void import('../show/theater').then(({ openTheater }) => openTheater(canvas.current!, BASE));
  }, []);
  return (
    <div className="show" data-ready={ready || undefined} data-home={home || undefined} data-thinking={thinking || undefined} data-aboard={aboard !== null || undefined}>
      <canvas ref={canvas} className="sky" role="img" aria-label={`2,000 lit drones in the night sky over a lake${title && `, forming: ${title}`}`} />
      <Sketch />
      <header>
        <Link className="name" href="/">
          <Logo />
          SkyPrompt
        </Link>
        <nav>
          <Link href="/gallery/" title="Gallery" aria-label="Gallery">
            <Icon name="gallery" />
            <span>Gallery</span>
          </Link>
          <Link href="/quiz/" title="Quiz" aria-label="Quiz">
            <Icon name="quiz" />
            <span>Quiz</span>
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
          {message || thinking ? null : aboard !== null ? (
            <OnBoard drone={aboard} piloting={piloting} />
          ) : (
            <>
              <strong key={title}>{title}</strong>
              {careful ? note && <span>{note}</span> : <Crashes />}
              {looking && <span className="looking">Trying more ideas</span>}
            </>
          )}
        </div>
        <p className="message" role="status" aria-live="polite" data-busy={(busy && !thinking) || (!ready && !message) || undefined}>
          {message || (thinking ? `${idea} …` : !ready && '2,000 drones are getting ready')}
        </p>
        {quiz ? (
          <Quiz />
        ) : (
          <>
            <Offer />
            <Prompt />
            <Facts />
          </>
        )}
      </main>
      {!quiz && <Tools />}
      <ClipCard />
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

const WHERE = { ahead: 'ahead of you', behind: 'behind you', left: 'to your left', right: 'to your right' } as const;
/** What somebody who rides along, or flies, gets to know. */
function OnBoard({ drone, piloting }: { drone: number; piloting: boolean }) {
  const where = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    withTheater((theater) => {
      theater.onBoard = (height, speed, nearest) => {
        if (!where.current) return;
        const pace = `${Math.round(3.6 * speed)} km/h`;
        where.current.textContent = nearest === null ? `${Math.round(height)} m up, ${pace}. Fly yourself with the arrows` : `${Math.round(height)} m up, ${pace}, ${nearest.away < 20 ? `nearest drone ${nearest.away.toFixed(1)} m` : `the show is ${WHERE[nearest.where]}`}`;
        where.current.toggleAttribute('data-close', nearest !== null && nearest.away < 1.5);
      };
    });
  }, []);
  return (
    <>
      <strong key={String(piloting)}>{`${piloting ? 'You are flying' : 'On board'} drone ${(drone + 1).toLocaleString('en')}`}</strong>
      <span className="where" ref={where}>
        …
      </span>
    </>
  );
}

/** Counts what goes wrong without the planner. */
function Crashes() {
  const count = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    withTheater((theater) => {
      theater.onCrashes = (crashes) => void (count.current && (count.current.value = crashes.toLocaleString('en')));
    });
  }, []);
  return (
    <span className="alarm">
      <output ref={count}>0</output> near-crashes without the planner
      <small>Every drone just takes any place. The planner picks the places so that no two ever meet.</small>
    </span>
  );
}

/** Frames per second, for whoever adds ?fps to the address. */
function useFrames(): number {
  const [frames, setFrames] = useState(0);
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('fps')) return;
    let [count, since, next] = [0, performance.now(), 0];
    const tick = (now: number) => {
      count++;
      if (now - since > 1000) {
        setFrames(Math.round((1000 * count) / (now - since)));
        [count, since] = [0, now];
      }
      next = requestAnimationFrame(tick);
    };
    next = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(next);
  }, []);
  return frames;
}

function Facts() {
  const { speed, ai, eyes, careful } = useShow();
  const closest = useRef<HTMLOutputElement>(null);
  const frames = useFrames();
  useEffect(() => {
    withTheater((theater) => {
      // Straight to the page, because this changes ten times a second.
      theater.onClosest = (metres) => {
        if (!closest.current) return;
        closest.current.value = `${metres.toFixed(2)} m`;
        closest.current.toggleAttribute('data-close', metres < 1.5);
      };
    });
  }, []);
  return (
    <p className="facts">
      <span className="count">2,000 drones</span>
      <span title="The smallest distance between any two drones right now. Below 1.5 m would be too close.">
        closest two <output ref={closest}>–</output>
      </span>
      <button type="button" title="Switch between 5 times and real speed" onClick={() => withTheater((theater) => theater.toggleSpeed())}>
        {speed === 1 ? 'real speed' : `${speed}× speed`}
      </button>
      <button type="button" role="switch" aria-checked={careful} className="switch" title="The planner decides which drone takes which place, so that no two ever come too close on the way. Switch it off to see what would happen" onClick={() => withTheater((theater) => theater.togglePlanner())}>
        planner
      </button>
      {frames > 0 && <span>{frames} fps</span>}
      {ai === 'ready' && <span title={`A small AI in your browser designs whatever the drones don't know yet${eyes ? ', looks at the result, and tries again if it can do better' : ''}`}>AI on</span>}
    </p>
  );
}
