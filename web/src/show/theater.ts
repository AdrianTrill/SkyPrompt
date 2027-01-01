// Runs the show: takes wishes, has the flights planned in the background, and moves the drones in every frame.
import { Show, type Crashes, type Plan, type Target } from '../core/core';
import type { Rules } from '../kits/grammar.ts';
import { cook, type Known } from '../kits/recipe.ts';
import { makesUpNames, readAnswer, repeats, unfinished, type Answer } from '../designer/answer.ts';
import { Critic } from '../designer/critic.ts';
import { Model, canRun, modelAddress } from '../designer/model.ts';
import { DesignProblem, design } from '../live';
import { followUp, inDetail, inOne, isRemark, readable } from '../match/change.ts';
import type { IdeasReply, IdeasRequest } from '../match/ideas.worker.ts';
import { cast, dressed } from '../match/cast.ts';
import { decide } from '../match/decide.ts';
import { greeting } from '../match/greetings.ts';
import { Library, type Entry } from '../match/library.ts';
import { refusal, REFUSALS } from '../match/manners.ts';
import { simply } from '../match/simply.ts';
import { Meaning, siteAddress, type Nearest } from '../match/meaning';
import { beside, knownIn, plainName, question } from '../match/question.ts';
import { isForeign } from '../match/words.ts';
import { PictureError, drawPicture, drawText, type Raster } from '../picture';
import { PlannerClient } from '../planner';
import { quoted, LONGEST_TEXT } from '../prompt';
import type { Pilot } from '../scene/pilot';
import { Stage } from '../scene/stage';
import { encodeShape, type Shape } from '../shape';
import { pack, unpack, type Shared } from '../share';
import { Clip } from './clip.ts';
import { programme } from './programme.ts';
import { Sound } from './sound.ts';
import { getState, setState } from './state';

const DRONES = 2000;
const FAST = 5; // times real speed
const HURRY = 15; // a flight can't be broken off safely, so the rest of it goes faster while something new is waiting
const CLOSE = 0.5; // how much the names of shapes have to mean the same to be a hint for the small model
const CAPITALS = /^[a-z0-9!?&'.:+ -]{1,24}$/i; // what the letters of the small model can write
const INVITE = 'Type anything, and 2,000 drones form it';
const REST = 8; // seconds that a shape stays before the next one, as long as nobody asks for anything
const fromShape = (shape: Shape): Target => ({ kind: 'parts', numbers: encodeShape(shape), count: shape.parts.length });
const fromRaster = ({ data, width, height }: Raster): Target => ({ kind: 'picture', rgba: data, width, height });
/** Set by python/skyprompt/live.py, if a language model on the visitor's own computer or server designs the shapes. */
const isLive = () => document.documentElement.dataset.live !== undefined;
const TRIES = [0, 0.7, 0.9]; // how daring the small model is, if its first answer can't be drawn
const DARING = [0.9, 1, 0.7]; // if somebody wants to see another idea
/** Where the visitor's own drone can go, and the keys for it, by their place on the keyboard. With shift, the arrows go up and down. */
export type Way = 'ahead' | 'back' | 'left' | 'right' | 'up' | 'down';
const KEYS: Readonly<Record<string, readonly [plain: Way, shifted?: Way]>> = {
  ArrowUp: ['ahead', 'up'], ArrowDown: ['back', 'down'], ArrowLeft: ['left'], ArrowRight: ['right'], PageUp: ['up'], PageDown: ['down'],
  KeyW: ['ahead', 'up'], KeyS: ['back', 'down'], KeyA: ['left'], KeyD: ['right'], KeyE: ['up'], KeyQ: ['down'],
}; // prettier-ignore
const OWN_SPEED = [20, 36] as const; // metres per second at 5 times real speed, at first and after a while
const REAL_SPEED = 8; // metres per second, what a show drone can really do
const TOP_SPEED = 13; // metres per second, about what the fastest drones reach
const FILMED = 8; // times real speed, or a video would be mostly take-off
const REMEMBERED = 20; // shows that one can go back to
const MORE = [2, 7] as const; // so many more ideas the model tries at least and at most. It has time until the drones have arrived
const BETTER = 0.03; // how much better one of them has to look. Then a large model agrees 6 to 20 times as often as not
const LOOK = 2.5; // seconds that everybody gets to see the first one
const REMEMBER = 'skyprompt:ai'; // whoever has downloaded the model once gets it from the browser's memory

interface Wish {
  title: string;
  note?: string;
  shared?: Shared; // what a link to this show holds
  prepare: () => Promise<Target> | Target;
  now?: Now; // for "make it blue"
}
/** A shape that can be changed. */
interface Now {
  title: string;
  recipe: string;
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
  private waiting = false; // for the drones to arrive, because there is a new wish
  private hidden: Wish | undefined; // what the quiz asks for
  private model: Model | undefined;
  private critic: Critic | undefined;
  private readonly past: Wish[] = [];
  private wished = false; // what is in the sky was asked for by the visitor
  private careful = true; // the planner is on
  private crashes: Crashes | undefined; // of the flight that is under way
  private sound: Sound | undefined;
  private clip: Clip | undefined;
  private ideas: Worker | undefined;
  /** Shows the distance between the two closest drones, several times a second. */
  onClosest: (metres: number) => void = () => {};
  /** How many near-crashes there were so far, in a flight without the planner. */
  onCrashes: (count: number) => void = () => {};
  /** How high the visitor's drone is in metres, how fast in metres per second, and for one's own how far away the nearest other one is. */
  onBoard: (height: number, speed: number, nearest: ReturnType<Pilot['nearest']> | null) => void = () => {};

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly stage: Stage,
    private readonly show: Show,
    private readonly planner: PlannerClient,
    readonly library: Library,
    private readonly meaning: Meaning,
    private readonly base: string,
  ) {}

  static async open(canvas: HTMLCanvasElement, base: string): Promise<Theater> {
    const planner = new PlannerClient();
    const forceWebGL = new URLSearchParams(location.search).has('webgl');
    const rows = fetch(`${base}/library/shapes.json`).then(
      (reply) => reply.json() as Promise<[string[], string, string][]>,
      () => Promise.reject(new Offline()),
    );
    const [stage, show, library] = await Promise.all([Stage.create(canvas, DRONES, forceWebGL), Show.load(DRONES), rows.then((r) => Library.from(r))]);
    const theater = new Theater(canvas, stage, show, planner, library, new Meaning(library, base), base);
    setState({ shapes: library.entries.length });
    await theater.begin();
    void theater.offerModel();
    return theater;
  }

  private async begin(): Promise<void> {
    const shared = await unpack(location.hash);
    if (shared) this.touched = true;
    if (!shared || !(await this.fly({ ...this.fromLink(shared), note: INVITE }))) await this.playNext();
    this.show.advance(0);
    this.show.advance(3.5); // the page opens with the drones already on their way up
    this.stage.onPick = (drone) => !location.pathname.includes('/quiz') && this.ride(drone); // there one wants to see everything
    addEventListener('keydown', (event) => this.press(event, true));
    addEventListener('keyup', (event) => this.press(event, false));
    addEventListener('blur', () => this.letGo());
    addEventListener('hashchange', () => void unpack(location.hash).then((show) => show && this.wish(this.fromLink(show))));
    setState({ ready: true });

    let last = performance.now();
    let measured = 0;
    const tick = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.25);
      last = now;
      const played = seconds * (this.clip ? FILMED : this.waiting && this.show.flying ? Math.max(this.speed, HURRY) : this.speed);
      const flying = this.show.flying;
      this.show.advance(played);
      this.noticeTakeoff();
      this.ahead = this.held.has('ahead') ? this.ahead + seconds : 0;
      this.stage.top = this.speed === 1 ? REAL_SPEED : OWN_SPEED[0] + (OWN_SPEED[1] - OWN_SPEED[0]) * Math.min(1, this.ahead / 3);
      this.stage.draw(this.show.positions, this.show.flying ? this.show.flown : 1, seconds);
      this.clip?.frame();
      if (flying && !this.show.flying) this.arrive();
      this.listen(played);
      if (now - measured > 90) {
        measured = now;
        this.onClosest(this.show.closest);
        if (this.crashes) this.onCrashes(this.show.flying ? this.crashes.times.findLastIndex((at) => at <= this.show.flown) + 1 : this.crashes.times.length);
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

  private hinted = false;
  private arrive(): void {
    this.sound?.arrive();
    const { aboard, note } = getState();
    if (!this.touched || this.hinted || this.stage.turned || aboard !== null || note) return;
    this.hinted = true;
    setState({ note: `${matchMedia('(pointer: coarse)').matches ? 'Swipe' : 'Drag'} to walk around it` });
  }

  // --- on board, sound and clips ---

  private readonly before = { at: [0, 0, 0], drone: -1 };
  /** How fast it is where the visitor listens: on the shore, or on board. */
  private listen(seconds: number): void {
    const { aboard } = getState();
    const own = this.stage.pilot;
    const drone = aboard ?? 0;
    const p = this.show.positions.subarray(3 * drone, 3 * drone + 3);
    const [x, y, z] = this.before.at as [number, number, number];
    const moved = this.before.drone === drone && seconds > 0 ? Math.hypot(p[0]! - x, p[1]! - y, p[2]! - z) / seconds : 0;
    this.before.at = [...p], this.before.drone = drone;
    const speed = own ? Math.hypot(...own.speed) / this.speed : moved;
    this.sound?.update(Math.min(1, speed / TOP_SPEED), aboard === null ? 0 : 1);
    if (aboard !== null) this.onBoard(own ? own.at[1] : p[1]!, speed, own ? own.nearest(this.stage.others) : null);
  }

  /** Takes the visitor along with a drone, or back to the shore. */
  ride(drone: number | null = this.stage.goodSeat()): void {
    this.touched ||= drone !== null;
    this.letGo();
    if (drone !== null) (document.activeElement as HTMLElement | null)?.blur(); // the keys are for flying now
    this.stage.ride(drone);
    setState({ aboard: drone, piloting: false });
  }

  private readonly held = new Set<Way>();
  private ahead = 0; // seconds that somebody has been flying ahead
  /** An arrow is pressed or let go. The first one takes the visitor off the drone, and into one of their own. */
  steer(way: Way, pressed: boolean): void {
    const { aboard, piloting } = getState();
    if (pressed && aboard === null) return;
    if (pressed) this.held.add(way);
    else this.held.delete(way);
    if (pressed && !piloting) this.stage.takeOff(), setState({ piloting: true });
    const axis = (more: Way, less: Way) => Number(this.held.has(more)) - Number(this.held.has(less));
    Object.assign(this.stage.stick, { ahead: axis('ahead', 'back'), turn: axis('right', 'left'), climb: axis('up', 'down') });
    document.documentElement.dataset.held = [...this.held].join(' '); // the buttons light up
  }
  private letGo(): void {
    for (const way of [...this.held]) this.steer(way, false);
  }
  private press(event: KeyboardEvent, pressed: boolean): void {
    if (getState().aboard === null) return;
    if (pressed && event.key === 'Escape') return this.ride(null);
    if (!pressed && event.key === 'Meta') return this.letGo(); // a Mac doesn't tell which keys were let go meanwhile
    const ways = KEYS[event.code];
    if (!pressed) return ways?.forEach((way) => way && this.steer(way, false));
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    const box = target?.closest('input');
    if (target?.closest('.sheet') || (box && (box.value || event.key.length === 1))) return; // somebody reads, or types a wish
    if (event.key === ' ' && !target?.closest('button, a')) return event.preventDefault(), this.ride();
    if (!ways) return;
    event.preventDefault();
    const way = (event.shiftKey && ways[1]) || ways[0];
    if (!this.held.has(way)) this.steer(way, true); // also if the key was down before somebody clicked on another drone
  }

  toggleSound(): void {
    if (this.sound) this.sound.close(), (this.sound = undefined);
    else this.sound = new Sound();
    setState({ sound: this.sound !== undefined });
  }

  /** Records how the drones rise from the ground and form what is in the sky. */
  async record(): Promise<void> {
    const wish = this.past.at(-1);
    if (this.clip || !wish) return;
    this.ride(null);
    this.newWish(false);
    setState({ recording: true, clip: null });
    try {
      this.show.restart();
      this.stage.land();
      if (!(await this.fly(wish, false))) return;
      const title = wish.title.charAt(0).toUpperCase() + wish.title.slice(1);
      const clip = (this.clip = new Clip(this.canvas, title));
      const mine = this.latest;
      while (mine === this.latest && (this.show.flying || this.upcoming || this.rested < 3.2)) await new Promise((resolve) => setTimeout(resolve, 60));
      this.clip = undefined;
      const video = await clip.finish();
      if (mine === this.latest) setState({ clip: video });
    } catch (error) {
      console.error(error);
      this.say('This browser could not record the show.');
    } finally {
      this.clip = undefined;
      setState({ recording: false });
    }
  }
  forgetClip(): void {
    setState({ clip: null });
  }

  /**
   * Without the planner every drone takes any spot. The drones show at once what that means: they form the same shape again,
   * and those that nearly crash turn red. With the planner they go back to the shape before.
   */
  togglePlanner(): void {
    this.careful = !this.careful;
    setState({ careful: this.careful });
    const now = this.past.at(-1);
    if (!now) return;
    this.newWish(this.wished);
    if (!this.careful) return void this.fly(now, false);
    const note = '0 near-crashes: with the planner, no two drones ever meet';
    if (this.past.length > 1 && this.past.at(-2)!.title !== now.title) this.past.pop(), void this.fly({ ...this.past.pop()!, note });
    else void this.playNext(note);
  }

  private async playNext(note = this.touched ? '' : INVITE): Promise<void> {
    const shapes = programme().flatMap((name) => this.library.named(name) ?? []);
    await this.fly(this.fromEntry(shapes[this.next++ % shapes.length]!, note));
  }

  // --- wishes ---

  /** What the visitor typed. */
  async ask(prompt: string): Promise<void> {
    const input = prompt.trim();
    if (!input) return this.say('Type a shape, or some "text in quotes".');
    const now = this.past.at(-1)?.now;
    const follow = followUp(input, now?.recipe);
    if (follow === 'back') return this.goBack();
    const text = quoted(input);
    if (text !== undefined && !(follow === 'change' && now)) {
      if (!text) return this.say('There is nothing between the quotes.');
      if ([...text].length > LONGEST_TEXT) return this.say(`That is too long to read in the sky. Try up to ${LONGEST_TEXT} characters.`);
      const no = refusal(text);
      if (no) return this.say(REFUSALS[no]);
      return this.wish(this.fromText(text));
    }
    const no = refusal(input);
    if (no) return this.say(REFUSALS[no]);

    const canDesign = getState().ai !== 'none';
    const wished = this.wished;
    const signal = this.newWish();
    const known = dressed(this.library.answer(input), this.library);
    if (follow === 'again' && now && canDesign) return this.model ? this.think(now.title, signal, undefined, DARING, now.recipe) : this.offer(input);
    const remark = now !== undefined && wished && !known?.exact && isRemark(input, `${now.title} ${now.recipe}`);
    if (now && (remark || (follow === 'change' && (wished || !known?.exact)))) {
      // Simple changes need no AI. "Cat with a crown" is a better title than "cat", but only if nothing else has changed yet.
      const whole = this.library.answer(now.title)?.recipe === now.recipe ? this.library.answer(inOne(now.title, input) ?? '') : undefined;
      if (whole?.exact) return void (await this.fly(this.fromRecipe(whole.title, whole.recipe)));
      const phrases = readable(now.title, now.recipe, this.library);
      const changed = phrases && (simply(phrases, input, this.library, now.title) ?? simply(inDetail(phrases, input, this.library), input, this.library, now.title));
      if (changed) return void (await this.fly(this.fromRecipe(now.title, changed, `“${input}”`)));
      if (canDesign && !this.model) return this.offer(input);
      if (this.model) return this.think(input, signal, now);
      if (!known?.exact) {
        this.stay();
        return this.say('Without the AI the drones only understand simple changes, such as “make it blue”, “add a moon” or “without the hat”.');
      }
    }
    if (known?.exact) return void (await this.fly(this.fromRecipe(known.title, known.recipe)));
    if (isLive()) return this.flyDesigns(input, signal);
    if (this.model) return this.think(input, signal, wished ? now : undefined);
    const message = greeting(input);
    const found = message ? this.fromRecipe(input, message) : await this.closestTo(input);
    if (signal.aborted) return;
    if (!found) {
      this.stay();
      this.say('The drones have never seen that. Try an animal, a vehicle, or "any text in quotes".');
    } else await this.fly(found);
    if (!signal.aborted) setState({ wanted: input });
  }

  // --- the small model that designs new shapes ---

  /** Offers the model if this device can run it, and loads it at once for whoever has it already. */
  private async offerModel(): Promise<void> {
    if (isLive() || !modelAddress() || !(await canRun())) return;
    setState({ ai: 'offered' });
    if (localStorage.getItem(REMEMBER)) this.loadModel();
  }

  /** Called when the visitor agrees to the download. Then it designs what the visitor was waiting for. */
  loadModel(): void {
    if (this.model) return;
    setState({ ai: 'loading', arrived: 0 });
    const model = new Model(modelAddress(), (arrived) => setState({ arrived }));
    this.model = model;
    model.ready.then(
      () => {
        localStorage.setItem(REMEMBER, 'yes');
        const { wanted } = getState();
        setState({ ai: 'ready', wanted: '' });
        this.openEyes();
        if (wanted) void this.ask(wanted);
      },
      (error: unknown) => {
        console.error(error);
        model.close();
        this.model = undefined;
        setState({ ai: 'offered', wanted: '' });
        this.say('The AI could not start here. The drones still know thousands of shapes.');
      },
    );
  }

  /** Loads the vision model that looks at the designs. Without it everything works too, only that nobody looks. */
  private openEyes(): void {
    const critic = new Critic(siteAddress(this.base, location.origin));
    critic.ready.then(
      () => {
        this.critic = critic;
        setState({ eyes: true });
      },
      (error: unknown) => {
        console.warn('Nobody looks at the designs.', error);
        critic.close();
      },
    );
  }

  /** The visitor would rather not. */
  declineModel(): void {
    setState({ wanted: '' });
  }

  /** Only the model can do this. */
  private offer(wish: string): void {
    this.stay();
    setState({ wanted: wish });
  }

  /** Back to the show before. */
  private goBack(): void {
    if (this.past.length < 2) return this.say('There is no show to go back to.');
    this.past.pop();
    void this.wish(this.past.pop()!);
  }

  /**
   * The small model designs a shape. It also sees what is in the sky `now`, and decides if the wish is about that: then it
   * starts with "now", as in "now the cat is blue". It has no choice if that is clear from the words. `not` is a design that
   * somebody has seen already.
   */
  private async think(wish: string, signal: AbortSignal, now?: Now, tries = TRIES, not = ''): Promise<void> {
    this.say(getState().ai === 'ready' ? 'Thinking …' : 'The AI is on its way …', Infinity, true);
    // The hints only help, so nobody waits long for them.
    const near = await Promise.race([this.meaning.closest(wish).catch((): Nearest[] => []), new Promise<Nearest[]>((resolve) => setTimeout(resolve, 1500, []))]);
    const names = near.filter(({ alike }) => alike >= CLOSE).flatMap(({ entry }) => plainName(this.library, entry) ?? []);
    const asked = question(wish, knownIn(this.library, wish), [...new Set(names)].slice(0, 2));
    const said = now && readable(now.title, now.recipe, this.library);
    const there = said && inDetail(said, wish, this.library);
    const about = there !== undefined && (followUp(wish, there) === 'change' || isRemark(wish, `${now!.title} ${there}`));
    const { known } = this.library;
    for (const daring of tries) {
      if (signal.aborted) return;
      try {
        const text = await this.write(there ? beside(asked, now.title, there) : asked, daring, { names: true, now: about }, signal, (sofar) => {
          const { idea, shape } = unfinished(sofar, known);
          setState({ idea, message: '', ...(shape && { sketch: shape }) });
        });
        if (signal.aborted) return;
        const { idea, recipe } = this.read(text, wish);
        if (recipe === there || recipe === not) continue;
        setState({ idea, sketch: cook('sketch', recipe, known) });
        const changed = now !== undefined && /^now\b/.test(idea);
        if (!(await this.fly(this.fromRecipe(changed ? now.title : wish, recipe, idea)))) continue;
        if (!changed && !not) void this.lookAgain(wish, there ? beside(asked, now!.title, there) : asked, { idea, recipe }, signal);
        return;
      } catch (error) {
        if (signal.aborted) return;
        console.warn('This answer of the small model can\'t fly.', error);
      }
    }
    setState({ idea: '', sketch: null });
    if (signal.aborted) return;
    if (about) return this.say('The drones did not understand that. Please try it in other words.');
    const message = greeting(wish);
    const found = message ? this.fromRecipe(wish, message) : await this.closestTo(wish);
    if (signal.aborted) return;
    if (found) return void (await this.fly(found));
    this.stay();
    this.say('The AI has no idea how to draw that. Please try it in other words.');
  }

  /**
   * An answer of the small model. It stops when it goes round in circles. If it uses a shape that the library doesn't have, it
   * has to start again and draw it by itself.
   */
  private async write(asked: string, daring: number, rules: Rules, signal: AbortSignal, say: (text: string) => void = () => {}): Promise<string> {
    const { known } = this.library;
    const halt = new AbortController();
    const madeUp = (text: string) => rules.names && makesUpNames(text, known);
    const text = await this.model!.write(asked, daring, rules, AbortSignal.any([signal, halt.signal]), (sofar) => (madeUp(sofar) || repeats(sofar) ? halt.abort() : say(sofar)));
    return madeUp(`${text}\n`) ? this.write(asked, daring, { ...rules, names: false }, signal, say) : text;
  }

  /** What the small model wrote, played by the actors of the library. Who is in the sky already stays as they are. */
  private read(text: string, wish: string): Answer {
    const { idea, recipe } = readAnswer(text, this.library.known, wish);
    return { idea, recipe: /^now\b/.test(idea) ? recipe : cast(recipe, idea, wish, this.library) };
  }

  /**
   * While the drones show the first idea, the model draws a few more, and a small vision model looks at all of them, and at
   * the closest shape of the library. If one shows clearly better what was asked for, the drones change into it.
   */
  private async lookAgain(wish: string, asked: string, first: Answer, signal: AbortSignal): Promise<void> {
    const { critic, model } = this;
    if (!critic || !model || isForeign(wish)) return; // the critic only reads English
    const { known } = this.library;
    const ideas: (Answer & { shape: Shape; known?: Wish })[] = [{ ...first, shape: cook('idea', first.recipe, known) }];
    setState({ looking: true });
    try {
      for (let k = 0; k < MORE[0] || (k < MORE[1] && this.rested < LOOK); k++) {
        const text = await this.write(asked, DARING[k % DARING.length]!, { names: true, now: false }, signal);
        try {
          const answer = this.read(text, wish);
          if (ideas.every(({ recipe }) => recipe !== answer.recipe)) ideas.push({ ...answer, shape: cook('idea', answer.recipe, known) });
        } catch {
          // This one can't be drawn.
        }
      }
      const closest = await this.closestTo(wish, true);
      if (closest?.now) ideas.push({ idea: '', recipe: closest.now.recipe, shape: cook('idea', closest.now.recipe, known), known: closest });
      const alike = await critic.alike(wish, ideas.map(({ shape }) => shape));
      while (!signal.aborted && this.rested < LOOK) await new Promise((resolve) => setTimeout(resolve, 150));
      const best = alike.indexOf(Math.max(...alike));
      if (signal.aborted || alike[best]! < alike[0]! + BETTER) return;
      const { recipe, idea, known: shape } = ideas[best]!;
      if (await this.fly(shape ?? this.fromRecipe(wish, recipe, idea))) this.say(shape ? 'The AI looked at it. A shape that the drones know fits better.' : 'The AI looked at it and has a better idea.', 4);
    } catch (error) {
      if (!signal.aborted) console.warn('The second look failed.', error);
    } finally {
      if (!signal.aborted) setState({ looking: false });
    }
  }

  /** What the library has for a wish, without any language model. */
  private async closestTo(input: string, quietly = false): Promise<Wish | null> {
    const found = await decide(input, this.library, (words) => {
      if (!quietly) this.say('Looking for the closest shape …', Infinity, true);
      return this.meaning.closest(words).then(
        ([best]) => best,
        (error: unknown) => void console.warn('The text model is not available.', error),
      );
    });
    const asked = input.length > 48 ? `${input.slice(0, 47)}…` : input;
    return found && this.fromRecipe(found.title, found.recipe, found.exact ? '' : `closest to “${asked}”`);
  }

  /** A shape from the gallery. */
  pick(entry: Entry): void {
    void this.wish(this.fromEntry(entry));
  }

  /** For the quiz: forms something and doesn't say what it is. */
  secret(entry: Entry): void {
    this.newWish();
    this.hidden = { title: '', prepare: this.fromEntry(entry).prepare };
    void this.fly(this.hidden, false);
  }
  /** Says it. Somebody can be faster than the drones, so this also changes what is still being planned. */
  reveal(entry: Entry): void {
    if (!this.hidden) return;
    const wish = Object.assign(this.hidden, this.fromEntry(entry));
    this.hidden = undefined;
    this.past.push(wish);
    setState({ title: wish.title });
    void this.offerLink(wish);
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
    if (!isLive()) this.meaning.prepare();
  }

  toggleSpeed(): void {
    this.speed = this.speed === 1 ? FAST : 1;
    setState({ speed: this.speed });
  }

  /** How much of the screen a panel covers: a share of the width at the right, or of the height at the bottom. */
  cover(right: number, bottom: number): void {
    this.stage.cover(right, bottom);
  }
  /** How high a card below the show is, as a share of the screen. */
  raise(card: number): void {
    this.stage.raise(card);
  }

  // --- what flies ---

  private fromRecipe(title: string, recipe: string, note = '', known: Known = this.library.known): Wish {
    const uses: Record<string, string> = {};
    const prepare = () => {
      const shape = cook(title.slice(0, 80), recipe, (name) => {
        const found = known(name);
        if (found) uses[name] = found;
        return found;
      });
      return fromShape(shape);
    };
    return { title, note, shared: { kind: 'recipe', title, recipe, uses }, now: { title, recipe }, prepare };
  }
  private fromEntry(entry: Entry, note = ''): Wish {
    return this.fromRecipe(entry.names[0]!, entry.recipe, note);
  }
  private fromText(text: string): Wish {
    const now = CAPITALS.test(text) ? { title: text.toLowerCase(), recipe: `white text ${text.toUpperCase()}` } : undefined;
    return { title: `“${text}”`, shared: { kind: 'text', text }, ...(now && { now }), prepare: () => fromRaster(drawText(text, this.stage.aspect)) };
  }
  private fromLink(shared: Shared): Wish {
    if (shared.kind === 'text') return this.fromText(shared.text);
    if (shared.kind === 'recipe') return this.fromRecipe(shared.title, shared.recipe, '', (name) => (Object.hasOwn(shared.uses ?? {}, name) ? shared.uses![name] : undefined));
    return { title: shared.shape.name, shared, prepare: () => fromShape(shared.shape) };
  }

  /** A new wish calls off everything that was still planned for the one before. */
  private newWish(wished = true): AbortSignal {
    performance.mark('skyprompt:enter');
    this.touched = true;
    this.wished = wished || this.wished;
    this.waiting = true;
    this.latest++;
    this.upcoming = null;
    this.show.dropNext();
    this.designing.abort();
    this.designing = new AbortController();
    setState({ wanted: '', idea: '', sketch: null, looking: false });
    return this.designing.signal;
  }

  private async wish(wish: Wish): Promise<void> {
    this.newWish();
    await this.fly(wish);
  }

  /** Sends the drones to a new target. They leave as soon as the flight is planned and checked. Returns whether they do. */
  private async fly(wish: Wish, isNew = true): Promise<boolean> {
    const mine = ++this.latest;
    const overtaken = () => mine !== this.latest; // by a newer wish
    this.say('');
    try {
      const target = await wish.prepare();
      if (overtaken()) return false;
      // The drones come to rest while the flight is planned from where that will be.
      const plan = await this.planner.plan(this.show.stop(), target, this.careful);
      if (overtaken()) return false;
      if (plan && (plan.nearCrashes === 0 || plan.crashes)) {
        this.upcoming = { plan, wish };
        if (isNew) this.past.push(wish);
        if (this.past.length > REMEMBERED) this.past.shift();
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
    this.stay();
    return false;
  }

  /** Nothing new comes, so the drones go on with what they did. */
  private stay(): void {
    this.waiting = false;
    this.show.carryOn();
  }

  /** Sets the lights and the camera for a flight that has just begun. */
  private noticeTakeoff(): void {
    if (this.show.flights === this.flights || !this.upcoming) return;
    const { plan, wish } = this.upcoming;
    this.upcoming = null;
    this.flights = this.show.flights;
    this.waiting = false;
    this.stage.aim(plan);
    this.crashes = plan.crashes;
    if (plan.crashes) this.onCrashes(0);
    if (performance.getEntriesByName('skyprompt:enter').length) performance.measure('skyprompt:first-movement', 'skyprompt:enter');
    performance.clearMarks('skyprompt:enter');
    const now = this.wished ? wish.now : undefined;
    setState({ title: wish.title, note: wish.note ?? '', idea: '', sketch: null, changeable: now !== undefined, changes: [], back: this.wished && this.past.length > 1 });
    if (now) this.findChanges(now);
  }

  /** Asks what one could change, and shows it if the drones still form the same thing then. */
  private findChanges({ title, recipe }: Now): void {
    if (!this.ideas) {
      this.ideas = new Worker(new URL('../match/ideas.worker.ts', import.meta.url), { type: 'module' });
      this.ideas.onmessage = ({ data }: MessageEvent<IdeasReply>) => data.id === this.flights && setState({ changes: data.changes });
    }
    this.ideas.postMessage({ id: this.flights, base: this.base, title, recipe } satisfies IdeasRequest);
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
      for await (const shape of design(prompt, signal)) {
        if (signal.aborted) return;
        const flying = await this.fly({ title: prompt, shared: { kind: 'shape', shape }, prepare: () => fromShape(shape) });
        if (version++ > 0 && flying) this.say('A better version is on its way.');
      }
    } catch (error) {
      if (signal.aborted) return;
      if (!(error instanceof DesignProblem)) console.error(error);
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
