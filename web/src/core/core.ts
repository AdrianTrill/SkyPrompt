// Typed access to the C++ core. The worker uses Planner and the page uses Show, each with its own
// copy of the same WebAssembly code.
import createCore, { type CoreModule } from './build/skyprompt.js';

/** What to form: the parts of a shape, or an image whose visible pixels become drones. */
export type Target =
  | { kind: 'parts'; numbers: Float32Array; count: number }
  | { kind: 'picture'; rgba: Uint8ClampedArray; width: number; height: number };

/** Where the drones of a shape belong and how they move there. Distances in metres. */
export interface Formation {
  spots: Float32Array;
  colors: Float32Array; // sRGB
  lights: Float32Array; // brightness, lower for drones that the audience shouldn't see
  motionOf: Uint8Array;
  motions: Float32Array;
  pace: number;
  paceChange: number;
  closestInShape: number;
}

/** A formation in drone order, and proof that the flight to it is safe and as short as possible. */
export interface Plan extends Formation {
  aboveMinimum: number; // the total squared distance compared with a proven lower bound, 0 is perfect
  closestInFlight: number;
  nearCrashes: number; // pairs that get closer than 1.5 m
  unplannedNearCrashes: number; // the same without the planner
  crashes?: Crashes; // if the planner is switched off
  milliseconds: { form: number; plan: number };
}

/** What goes wrong in a flight without the planner. Times are shares of the flight. */
export interface Crashes {
  of: Float32Array; // when each drone first comes too close to another one, 2 if never
  times: Float32Array; // when each of these near-crashes begins, the first one first
}

const MOTION_FLOATS = 10;

class Memory {
  constructor(readonly core: CoreModule) {}
  /** Copies data in, calls use() with its address, and frees it again. */
  with<T>(data: Float32Array | Uint8Array | Uint8ClampedArray, use: (pointer: number) => T): T {
    const pointer = this.core._malloc(Math.max(data.byteLength, 4));
    if (!pointer) throw new Error('Out of memory');
    try {
      this.core.HEAPU8.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), pointer);
      return use(pointer);
    } finally {
      this.core._free(pointer);
    }
  }
  floats(pointer: number, count: number): Float32Array {
    return this.core.HEAPF32.slice(pointer / 4, pointer / 4 + count);
  }
  bytes(pointer: number, count: number): Uint8Array {
    return this.core.HEAPU8.slice(pointer, pointer + count);
  }
}

export class Planner {
  private constructor(private readonly memory: Memory) {}
  static async load(): Promise<Planner> {
    return new Planner(new Memory(await createCore()));
  }

  /** Returns null if the shape has no room for the drones. */
  form(drones: number, target: Target): Formation | null {
    return this.arrange(drones, target) ? this.read(drones) : null;
  }

  /**
   * Forms the target and plans the flight there, or returns null if the shape has no room for the drones. Without care
   * every drone just takes any spot, to show what the planner is for.
   */
  plan(from: Float32Array, target: Target, careful = true): Plan | null {
    const { core } = this.memory;
    const drones = from.length / 3;
    const begin = performance.now();
    if (!this.arrange(drones, target)) return null;
    const middle = performance.now();
    const nearCrashes = this.memory.with(from, (pointer) => (careful ? core._sky_plan(pointer, drones) : core._sky_plan_nothing(pointer, drones)));
    const end = performance.now();
    return {
      ...this.read(drones),
      aboveMinimum: careful ? core._sky_total() / core._sky_proven_minimum() - 1 : Infinity,
      closestInFlight: core._sky_closest_in_flight(),
      nearCrashes,
      unplannedNearCrashes: core._sky_unplanned_close_pairs(),
      ...(!careful && { crashes: { of: this.memory.floats(core._sky_crash_of(), drones), times: this.memory.floats(core._sky_crash_times(), nearCrashes) } }),
      milliseconds: { form: middle - begin, plan: end - middle },
    };
  }

  private arrange(drones: number, target: Target): boolean {
    const { core } = this.memory;
    const formed =
      target.kind === 'parts'
        ? this.memory.with(target.numbers, (pointer) => core._sky_form_parts(pointer, target.count, drones))
        : this.memory.with(target.rgba, (pointer) => core._sky_form_picture(pointer, target.width, target.height, drones));
    return formed === drones;
  }

  private read(drones: number): Formation {
    const { core } = this.memory;
    return {
      spots: this.memory.floats(core._sky_spots(), 3 * drones),
      colors: this.memory.floats(core._sky_colors(), 3 * drones),
      lights: this.memory.floats(core._sky_lights(), drones),
      motionOf: this.memory.bytes(core._sky_motion_of(), drones),
      motions: this.memory.floats(core._sky_motions(), MOTION_FLOATS * core._sky_motion_count()),
      pace: core._sky_pace(),
      paceChange: core._sky_pace_change(),
      closestInShape: core._sky_closest_in_shape(),
    };
  }
}

/** Where every drone is, at any moment. */
export class Show {
  private constructor(
    private readonly memory: Memory,
    readonly drones: number,
  ) {
    this.restart();
  }
  /** Puts all drones back on the launch pad. */
  restart(): void {
    this.memory.core._sky_show_begin(this.drones);
  }
  static async load(drones: number): Promise<Show> {
    return new Show(new Memory(await createCore()), drones);
  }

  /** Brings the drones to rest and returns where that will be, to plan the next flight from. */
  stop(): Float32Array {
    return this.memory.floats(this.memory.core._sky_show_stop(), 3 * this.drones);
  }
  carryOn(): void {
    this.memory.core._sky_show_carry_on();
  }
  /** Calls off a flight that hasn't begun yet. */
  dropNext(): void {
    this.memory.core._sky_show_drop_next();
  }
  /** Starts as soon as the drones are at rest. */
  fly(plan: Plan): void {
    const { memory } = this;
    memory.with(plan.spots, (spots) =>
      memory.with(plan.motionOf, (motionOf) =>
        memory.with(plan.motions, (motions) =>
          memory.core._sky_show_fly(spots, motionOf, motions, plan.motions.length / MOTION_FLOATS, plan.pace, plan.paceChange),
        ),
      ),
    );
  }
  advance(seconds: number): void {
    this.memory.core._sky_show_advance(seconds);
  }
  /** x, y and z of every drone in metres. A view that is only valid until the next call. */
  get positions(): Float32Array {
    const start = this.memory.core._sky_show_positions() / 4;
    return this.memory.core.HEAPF32.subarray(start, start + 3 * this.drones);
  }
  get flying(): boolean {
    return this.memory.core._sky_show_flying() !== 0;
  }
  /** Flights begun so far. */
  get flights(): number {
    return this.memory.core._sky_show_flights();
  }
  /** How much of the current flight is done, 0 to 1. */
  get flown(): number {
    return this.memory.core._sky_show_flown();
  }
  /** Distance between the two closest drones right now, in metres. */
  get closest(): number {
    return this.memory.core._sky_show_closest();
  }
}
