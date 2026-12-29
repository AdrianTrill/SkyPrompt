'use client';
import { useEffect, useRef } from 'react';

export function Studio() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void import('../show/studio').then(({ openStudio }) => openStudio(canvas.current!));
  }, []);
  return <canvas ref={canvas} className="sky still" />;
}
