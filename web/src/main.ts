// The page has two faces: the show for visitors, and a studio in which Playwright photographs shapes.
if (new URLSearchParams(location.search).has('studio')) await import('./studio');
else await import('./app');

export {};
