const PATHS = {
  picture: 'M3.5 7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5zM4.5 17.5 10 13l3 2.4 3.4-3.6 4 4M9 9.9v.1',
  surprise: 'M3.5 7h3.2c1.6 0 2.7.8 3.6 2.2l3.4 5.6c.9 1.4 2 2.2 3.6 2.2h3.2M3.5 17h3.2c1.6 0 2.7-.8 3.6-2.2M13.7 9.2C14.6 7.8 15.7 7 17.3 7h3.2M18 4.2 20.8 7 18 9.8M18 14.2l2.8 2.8-2.8 2.8',
  go: 'M12 19V5.5M6.2 11 12 5.2l5.8 5.8',
  gallery: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  quiz: 'M12 3.8l2.3 5 5.4.6-4 3.7 1.1 5.4-4.8-2.7-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z',
  how: 'M9.2 9.2a2.9 2.9 0 1 1 4.3 2.6c-1 .5-1.5 1.1-1.5 2.2M12 17.2v.1M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z',
  share: 'M12 14.5v-10M8 8l4-4 4 4M5 12.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5',
  close: 'M6 6l12 12M18 6 6 18',
  ride: 'M2.8 7.6h6.4M14.8 7.6h6.4M6 7.6v2.6h12V7.6M8.6 10.2v2a3.4 3.4 0 0 0 6.8 0v-2M12 17.6v2.6M8 17l-1.6 2M16 17l1.6 2',
  sound: 'M4.5 9.8v4.4h3l4.2 3.6V6.2L7.5 9.8zM15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.4 7.4 0 0 1 0 10.4',
  silent: 'M4.5 9.8v4.4h3l4.2 3.6V6.2L7.5 9.8zM15.5 9.8l4.4 4.4M19.9 9.8l-4.4 4.4',
  film: 'M4 8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 10.6l4-2.3v7.4l-4-2.3',
  search: 'M10.8 4.5a6.3 6.3 0 1 1 0 12.6 6.3 6.3 0 0 1 0-12.6zM15.5 15.5l4.3 4.3',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** An S made of drones. */
const DOTS = ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'];
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 10 14" aria-hidden="true">
      {DOTS.flatMap((row, y) => [...row].flatMap((dot, x) => (dot === '#' ? <circle key={`${x},${y}`} cx={2 * x + 1} cy={2 * y + 1} r={0.72} /> : [])))}
    </svg>
  );
}
