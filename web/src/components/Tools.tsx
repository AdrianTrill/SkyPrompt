'use client';
// A few small buttons at the side, and the video that one of them makes.
import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { useShow, withTheater } from './useShow';

export function Tools() {
  const { ready, aboard, sound, recording } = useShow();
  const [canRecord, setCanRecord] = useState(false);
  useEffect(() => void import('../show/clip').then((clip) => setCanRecord(clip.canRecord())), []);
  return (
    <div className="tools" role="toolbar" aria-label="Show" data-seen={ready || undefined} inert={!ready}>
      <button type="button" aria-pressed={aboard !== null} title={aboard === null ? 'Ride along with a drone. Or click on one' : 'Back to the shore'} onClick={() => withTheater((theater) => (aboard === null ? theater.ride() : theater.ride(null)))}>
        <Icon name="ride" />
        <span>{aboard === null ? 'Ride along' : 'Get off'}</span>
      </button>
      <button type="button" aria-pressed={sound} title={sound ? 'Sound off' : 'Sound on'} onClick={() => withTheater((theater) => theater.toggleSound())}>
        <Icon name={sound ? 'sound' : 'silent'} />
        <span>{sound ? 'Sound on' : 'Sound off'}</span>
      </button>
      {canRecord && (
        <button type="button" aria-pressed={recording} disabled={recording} title="Save a short video of this show" onClick={() => withTheater((theater) => void theater.record())}>
          <Icon name="film" />
          <span>{recording ? 'Recording …' : 'Video'}</span>
        </button>
      )}
    </div>
  );
}

/** The finished video, to look at, save or share. */
export function ClipCard() {
  const { clip, title } = useShow();
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!clip) return setUrl('');
    const made = URL.createObjectURL(clip);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [clip]);
  if (!clip || !url) return null;
  const name = `skyprompt-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'show'}.${clip.type.includes('mp4') ? 'mp4' : 'webm'}`;
  const file = new File([clip], name, { type: clip.type });
  const canShare = 'canShare' in navigator && matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [file] });
  const close = () => withTheater((theater) => theater.forgetClip());
  return (
    <div className="clip" role="dialog" aria-label="Your video">
      <video src={url} autoPlay loop muted playsInline />
      <div>
        {canShare && (
          <button type="button" className="yes" onClick={() => void navigator.share({ files: [file], title }).catch(() => {})}>
            Share
          </button>
        )}
        <a className={canShare ? '' : 'yes'} href={url} download={name}>
          Save the video
        </a>
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
    </div>
  );
}
