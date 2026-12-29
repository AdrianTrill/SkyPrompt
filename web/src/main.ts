import { Show, type Plan, type Target } from './core/core';
import { PictureError, drawPicture, drawText, type Raster } from './picture';
import { PlannerClient } from './planner';
import { FIRST_SHAPE, understand } from './prompt';
import { Stage } from './scene/stage';
import { encodeShape, type Shape } from './shape';

const DRONES = 2000;
const FAST = 5; // times real speed

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = find<HTMLCanvasElement>('sky');
const input = find<HTMLInputElement>('prompt');
const file = find<HTMLInputElement>('file');
const speedButton = find<HTMLButtonElement>('speed');
const closest = find<HTMLOutputElement>('closest');
const message = find('message');

const fromShape = (shape: Shape): Target => ({ kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
const fromRaster = ({ data, width, height }: Raster): Target => ({ kind: 'picture', rgba: data, width, height });

let hideMessage = 0;
function say(text: string, seconds = 7): void {
  clearTimeout(hideMessage);
  message.textContent = text;
  message.classList.toggle('shown', text !== '');
  if (text && seconds < Infinity) hideMessage = window.setTimeout(() => message.classList.remove('shown'), 1000 * seconds);
}

const planner = new PlannerClient();
const forceWebGL = new URLSearchParams(location.search).has('webgl');
const [stage, show] = await Promise.all([Stage.create(canvas, DRONES, forceWebGL), Show.load(DRONES)]).catch((error: unknown) => {
  say('This browser cannot show 3D graphics, so the drones stay on the ground. Please try another one.', Infinity);
  throw error;
});

let latest = 0;
let upcoming: Plan | null = null;

/** Sends the drones to a new target. They leave as soon as the flight is planned and checked. */
async function fly(prepare: () => Promise<Target> | Target): Promise<void> {
  const mine = ++latest;
  const overtaken = () => mine !== latest; // by a newer wish
  say('');
  try {
    const target = await prepare();
    if (overtaken()) return;
    // The drones come to rest while the flight is planned from where that will be.
    const plan = await planner.plan(show.stop(), target);
    if (overtaken()) return;
    if (plan?.nearCrashes === 0) {
      upcoming = plan;
      show.fly(plan);
      return;
    }
    say(plan ? 'There is no safe way to fly there, so the drones stay here.' : 'The drones do not fit into that shape.');
  } catch (error) {
    if (overtaken()) return;
    console.error(error);
    say(error instanceof PictureError ? `${error.message}.` : 'Something went wrong. Please try again.');
  }
  show.carryOn();
}

find('ask').addEventListener('submit', (event) => {
  event.preventDefault();
  const request = understand(input.value);
  if (request.kind === 'problem') return say(request.message);
  performance.mark('skyprompt:enter');
  input.blur();
  void fly(() => (request.kind === 'text' ? fromRaster(drawText(request.text, stage.aspect)) : fromShape(request.shape)));
});

// Typing anywhere goes into the text box, and replaces what was asked for before.
input.addEventListener('focus', () => input.select());
addEventListener('keydown', (event) => {
  const letter = event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey;
  if (letter && document.activeElement !== input) input.focus();
});

const usePicture = (picture: Blob | null | undefined) => {
  if (!picture) return;
  if (!picture.type.startsWith('image/')) return say('That is not a picture.');
  performance.mark('skyprompt:enter');
  void fly(async () => fromRaster(await drawPicture(picture)));
};
find('picture').addEventListener('click', () => file.click());
file.addEventListener('change', () => {
  usePicture(file.files?.[0]);
  file.value = '';
});
addEventListener('paste', (event) => usePicture([...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))));
let dragging = 0;
addEventListener('dragenter', () => document.body.classList.toggle('dropping', ++dragging > 0));
addEventListener('dragleave', () => document.body.classList.toggle('dropping', --dragging > 0));
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  dragging = 0;
  document.body.classList.remove('dropping');
  usePicture(event.dataTransfer?.files[0]);
});

let speed = FAST;
const showSpeed = () => (speedButton.textContent = speed === 1 ? 'real speed' : `${speed}× speed`);
speedButton.addEventListener('click', () => {
  speed = speed === 1 ? FAST : 1;
  showSpeed();
});
showSpeed();

let flights = 0;
let last = performance.now();
let measured = 0;
function tick(now: number): void {
  const seconds = Math.min((now - last) / 1000, 0.25);
  last = now;
  show.advance(seconds * speed);
  if (show.flights !== flights && upcoming) {
    flights = show.flights;
    stage.aim(upcoming);
    if (performance.getEntriesByName('skyprompt:enter').length) performance.measure('skyprompt:first-movement', 'skyprompt:enter');
    performance.clearMarks('skyprompt:enter');
  }
  stage.draw(show.positions, show.flying ? show.flown : 1, seconds);
  if (now - measured > 90) {
    measured = now;
    closest.value = `${show.closest.toFixed(2)} m`;
  }
  requestAnimationFrame(tick);
}

await fly(() => fromShape(FIRST_SHAPE));
show.advance(0);
show.advance(3.5); // the page opens with the drones already on their way up
last = performance.now();
document.body.classList.add('open');
requestAnimationFrame(tick);
