const PATHS = {
  picture: 'M3.5 7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5zM4.5 17.5 10 13l3 2.4 3.4-3.6 4 4M9 9.9v.1',
  surprise: 'M3.5 7h3.2c1.6 0 2.7.8 3.6 2.2l3.4 5.6c.9 1.4 2 2.2 3.6 2.2h3.2M3.5 17h3.2c1.6 0 2.7-.8 3.6-2.2M13.7 9.2C14.6 7.8 15.7 7 17.3 7h3.2M18 4.2 20.8 7 18 9.8M18 14.2l2.8 2.8-2.8 2.8',
  go: 'M12 19V5.5M6.2 11 12 5.2l5.8 5.8',
  gallery: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  how: 'M9.2 9.2a2.9 2.9 0 1 1 4.3 2.6c-1 .5-1.5 1.1-1.5 2.2M12 17.2v.1M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z',
  share: 'M12 14.5v-10M8 8l4-4 4 4M5 12.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5',
  close: 'M6 6l12 12M18 6 6 18',
  search: 'M10.8 4.5a6.3 6.3 0 1 1 0 12.6 6.3 6.3 0 0 1 0-12.6zM15.5 15.5l4.3 4.3',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
