// Runs the show: takes wishes, has the flights planned in the background, and moves the drones in every frame.
import { Show, type Plan, type Target } from '../core/core';
import { cook } from '../kits/recipe.ts';
import { DesignProblem, design } from '../live';
import { decide } from '../match/decide.ts';
import { chooseExamples, question } from '../match/examples.ts';
import { Library, type Entry } from '../match/library.ts';
import { refusal, REFUSALS } from '../match/manners.ts';
import { Meaning } from '../match/meaning';
import { PictureError, drawPicture, drawText, type Raster } from '../picture';
import { PlannerClient } from '../planner';
import { quoted, LONGEST_TEXT } from '../prompt';
import { Stage } from '../scene/stage';
import { encodeShape, type Shape } from '../shape';
import { pack, unpack, type Shared } from '../share';
import { PROGRAMME } from './programme.ts';
import { setState } from './state';

const DRONES = 2000;
const FAST = 5; // times real speed
const REST = 8; // seconds that a shape stays before the next one, as long as nobody asks for anything
const fromShape = (shape: Shape): Target => ({ kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
const fromRaster = ({ data, width, height }: Raster): Target => ({ kind: 'picture', rgba: data, width, height });
/** Set by python/skyprompt/live.py: "own" for the small trained model, "env" for any other. */
const isLive = () => document.documentElement.dataset.live;

interface Wish {
  title: string;
  note?: string;
  shared?: Shared; // what a link to this show holds
  prepare: () => Promise<Target> | Target;
}

/** The shapes didn't arrive. */
class Offline extends Error {}

export class Theater {
  private latest = 0;
  private flights = 0;
  private upcoming: { plan: Plan; wish: Wish } | null = null;
  private designing = new AbortController();
  private hideMessage = 0;
  private touched = false;
  private rested = 0;
  private next = 0;
  private speed = FAST;
  /** Shows the distance between the two closest drones, several times a second. */
  onClosest: (metres: number) => void = () => {};

  private constructor(
    private readonly stage: Stage,
    private readonly show: Show,
    private readonly planner: PlannerClient,
    readonly library: Library,
    private readonly meaning: Meaning,
  ) {}

  static async open(canvas: HTMLCanvasElement, base: string): Promise<Theater> {
    const planner = new PlannerClient();
    const forceWebGL = new URLSearchParams(location.search).has('webgl');
    const rows = fetch(`${base}/library/shapes.json`).then(
      (reply) => reply.json() as Promise<[string[], string, string][]>,
      () => Promise.reject(new Offline()),
    );
    const [stage, show, library] = await Promise.all([Stage.create(canvas, DRONES, forceWebGL), Show.load(DRONES), rows.then((r) => Library.from(r))]);
    const theater = new Theater(stage, show, planner, library, new Meaning(library, base));
    setState({ shapes: library.entries.length });
    await theater.begin();
    return theater;
  }

  private async begin(): Promise<void> {
    const shared = await unpack(location.hash);
    if (shared) this.touched = true;
    if (!shared || !(await this.fly(this.fromLink(shared)))) await this.playNext();
    this.show.advance(0);
    this.show.advance(3.5); // the page opens with the drones already on their way up
    addEventListener('hashchange', () => void unpack(location.hash).then((show) => show && this.wish(this.fromLink(show))));
    setState({ ready: true });

    let last = performance.now();
    let measured = 0;
    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.25);
      last = now;
      this.show.advance(seconds * this.speed);
      this.noticeTakeoff();
      this.stage.draw(this.show.positions, this.show.flying ? this.show.flown : 1, seconds);
      if (now - measured > 90) {
        measured = now;
        this.onClosest(this.show.closest);
      }
      this.rested = this.show.flying || this.upcoming ? 0 : this.rested + seconds;
      if (!this.touched && this.rested > REST) {
        this.rested = 0;
        void this.playNext();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private async playNext(): Promise<void> {
    const entry = this.library.named(PROGRAMME[this.next++ % PROGRAMME.length]!)!;
    await this.fly(this.fromEntry(entry));
  }

  // --- wishes ---

  /** What the visitor typed. */
  async ask(prompt: string): Promise<void> {
    const input = prompt.trim();
    if (!input) return this.say('Type a shape, or some "text in quotes".');
    const text = quoted(input);
    if (text !== undefined) {
      if (!text) return this.say('There is nothing between the quotes.');
      if ([...text].length > LONGEST_TEXT) return this.say(`That is too long to read in the sky. Try up to ${LONGEST_TEXT} characters.`);
      const no = refusal(text);
      if (no) return this.say(REFUSALS[no]);
      return this.wish(this.fromText(text));
    }
    const no = refusal(input);
    if (no) return this.say(REFUSALS[no]);

    const signal = this.newWish();
    if (isLive() && !this.library.answer(input)?.exact) return this.flyDesigns(input, signal);
    const found = await this.closestTo(input);
    if (signal.aborted) return;
    if (!found) return this.say('The drones have never seen that. Try an animal, a vehicle, or "any text in quotes".');
    await this.fly(found);
  }

  /** What the library has for a wish, without any language model. */
  private async closestTo(input: string): Promise<Wish | null> {
    const found = await decide(input, this.library, (words) => {
      this.say('Looking for the closest shape …', Infinity, true);
      return this.meaning.nearest(words).catch((error: unknown) => void console.warn('The text model is not available.', error));
    });
    const asked = input.length > 48 ? `${input.slice(0, 47)}…` : input;
    return found && this.fromRecipe(found.title, found.recipe, found.exact ? '' : `closest to “${asked}”`);
  }

  /** A shape from the gallery. */
  pick(entry: Entry): void {
    void this.wish(this.fromEntry(entry));
  }

  surprise(): void {
    const { entries } = this.library;
    this.pick(entries[Math.floor(Math.random() * entries.length)]!);
  }

  picture(file: Blob | null | undefined): void {
    if (!file) return;
    if (!file.type.startsWith('image/')) return this.say('That is not a picture.');
    void this.wish({ title: 'your picture', prepare: async () => fromRaster(await drawPicture(file)) });
  }

  /** Called as soon as somebody wants to type, so that the text model is there when it is needed. */
  expectWords(): void {
    this.touched = true;
    if (isLive() !== 'env') this.meaning.prepare();
  }

  toggleSpeed(): void {
    this.speed = this.speed === 1 ? FAST : 1;
    setState({ speed: this.speed });
  }

  /** How much of the screen a panel covers: a share of the width at the right, or of the height at the bottom. */
  cover(right: number, bottom: number): void {
    this.stage.cover(right, bottom);
  }

  // --- what flies ---

  private fromRecipe(title: string, recipe: string, note = ''): Wish {
    return { title, note, shared: { kind: 'recipe', title, recipe }, prepare: () => fromShape(cook(title, recipe)) };
  }
  private fromEntry(entry: Entry, note = ''): Wish {
    return this.fromRecipe(entry.names[0]!, entry.recipe, note);
  }
  private fromText(text: string): Wish {
    return { title: `“${text}”`, shared: { kind: 'text', text }, prepare: () => fromRaster(drawText(text, this.stage.aspect)) };
  }
  private fromLink(shared: Shared): Wish {
    if (shared.kind === 'text') return this.fromText(shared.text);
    if (shared.kind === 'recipe') return this.fromRecipe(shared.title, shared.recipe);
    return { title: shared.shape.name, shared, prepare: () => fromShape(shared.shape) };
  }

  /** A new wish calls off everything that was still planned for the one before. */
  private newWish(): AbortSignal {
    performance.mark('skyprompt:enter');
    this.touched = true;
    this.latest++;
    this.upcoming = null;
    this.show.dropNext();
    this.designing.abort();
    this.designing = new AbortController();
    return this.designing.signal;
  }

  private async wish(wish: Wish): Promise<void> {
    this.newWish();
    await this.fly(wish);
  }

  /** Sends the drones to a new target. They leave as soon as the flight is planned and checked. Returns whether they do. */
  private async fly(wish: Wish): Promise<boolean> {
    const mine = ++this.latest;
    const overtaken = () => mine !== this.latest; // by a newer wish
    this.say('');
    try {
      const target = await wish.prepare();
      if (overtaken()) return false;
      // The drones come to rest while the flight is planned from where that will be.
      const plan = await this.planner.plan(this.show.stop(), target);
      if (overtaken()) return false;
      if (plan?.nearCrashes === 0) {
        this.upcoming = { plan, wish };
        this.show.fly(plan);
        void this.offerLink(wish);
        this.noticeTakeoff(); // at once, because in a hidden tab another plan can arrive before the next frame
        return true;
      }
      this.say(plan ? 'There is no safe way to fly there, so the drones stay here.' : 'The drones do not fit into that shape.');
    } catch (error) {
      if (overtaken()) return false;
      console.error(error);
      this.say(error instanceof PictureError ? `${error.message}.` : 'Something went wrong. Please try again.');
    }
    this.show.carryOn();
    return false;
  }

  /** Sets the lights and the camera for a flight that has just begun. */
  private noticeTakeoff(): void {
    if (this.show.flights === this.flights || !this.upcoming) return;
    const { plan, wish } = this.upcoming;
    this.upcoming = null;
    this.flights = this.show.flights;
    this.stage.aim(plan);
    if (performance.getEntriesByName('skyprompt:enter').length) performance.measure('skyprompt:first-movement', 'skyprompt:enter');
    performance.clearMarks('skyprompt:enter');
    setState({ title: wish.title, note: wish.note ?? '' });
  }

  /** The link changes as soon as a flight is certain, so whoever copies it gets what they asked for last. */
  private async offerLink({ shared }: Wish): Promise<void> {
    const mine = this.latest;
    const link = shared ? await pack(shared) : '';
    if (mine === this.latest) setState({ shared: link });
  }

  /** Flies every version that the visitor's own model designs, in live mode. */
  private async flyDesigns(prompt: string, signal: AbortSignal): Promise<void> {
    this.say(`Designing ${prompt} …`, Infinity, true);
    let version = 0;
    try {
      // The small model knows little about the world, so it gets the recipes of the closest shapes as examples.
      const examples = isLive() === 'own' ? chooseExamples(await this.meaning.closest(prompt)) : [];
      for await (const made of design(prompt, question(prompt, examples), signal)) {
        if (signal.aborted) return;
        const flying = await this.fly('recipe' in made ? this.fromRecipe(prompt, made.recipe, made.note) : { title: prompt, shared: { kind: 'shape', shape: made.shape }, prepare: () => fromShape(made.shape) });
        if (version++ > 0 && flying) this.say('A better version is on its way.');
      }
    } catch (error) {
      if (signal.aborted) return;
      if (!(error instanceof DesignProblem)) console.error(error);
      const closest = version === 0 && isLive() === 'own' ? await this.closestTo(prompt) : null;
      if (signal.aborted) return;
      if (closest) return void (await this.fly(closest));
      this.say(error instanceof DesignProblem ? error.message : 'The design did not arrive. Please try again.');
    }
  }

  say(message: string, seconds = 7, busy = false): void {
    clearTimeout(this.hideMessage);
    setState({ message, busy });
    if (message && seconds < Infinity) this.hideMessage = window.setTimeout(() => setState({ message: '' }), 1000 * seconds);
  }
}

let opening = false;
let opened: (theater: Theater) => void;
const theater = new Promise<Theater>((resolve) => (opened = resolve));

/** The one and only show. Whoever asks for it before the canvas is there has to wait. */
export function openTheater(canvas?: HTMLCanvasElement, base = ''): Promise<Theater> {
  if (canvas && !opening) {
    opening = true;
    Theater.open(canvas, base).then(opened, (error: unknown) => {
      console.error(error);
      setState({
        message:
          error instanceof Offline
            ? 'The connection broke before the shapes arrived. Please load the page again.'
            : 'This browser cannot show 3D graphics, so the drones stay on the ground. Please try another one.',
      });
    });
  }
  return theater;
}
