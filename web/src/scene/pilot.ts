// The visitor's own drone. It isn't part of the show: the others keep their way, and this one keeps its distance to them.

/** What is pressed: ahead or back, right or left, and up or down, each from -1 to 1. */
export interface Stick {
  ahead: number;
  turn: number;
  climb: number;
}

const TURN = 1.7; // radians per second
const QUICK = 2.6; // how fast it gets to its speed. Larger is snappier
const LEVEL = 0.9; // how fast it levels out, or everybody who flies on would end up in the empty sky
const LOWEST = 2; // metres above the water
const FARTHEST = 900; // metres from the middle of the lake
export const ROOM = 1.1; // metres to every other drone. In a flat shape they are 2.2 m apart, so there is just enough room between three of them
const STEEPEST = 1.2; // radians, looking up or down

const smooth = (share: number) => share * share * (3 - 2 * share);

export class Pilot {
  readonly at: [number, number, number];
  readonly speed: [number, number, number] = [0, 0, 0];
  /** Radians. 0 looks at the far shore, and a positive one to the left. */
  heading: number;
  pitch = 0;
  /** How much it leans into a curve. */
  bank = 0;
  private turning = 0;
  private aimed = false; // the visitor has looked up or down, so it stays like that
  /** What it does by itself at first: so far it flies, and so far it turns and looks up, in some seconds. */
  private launching: { way: number[]; turn: number; tilt: number; seconds: number; done: number } | null = null;

  constructor(at: readonly [number, number, number], heading: number) {
    this.at = [...at];
    this.heading = heading;
  }

  /** Where it looks. */
  get ahead(): [number, number, number] {
    return [-Math.sin(this.heading) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.heading) * Math.cos(this.pitch)];
  }

  /** Metres per second towards where it looks. */
  get pace(): number {
    const [x, y, z] = this.ahead;
    return x * this.speed[0] + y * this.speed[1] + z * this.speed[2];
  }

  /** Whether it still finds its place by itself. */
  get launched(): boolean {
    return this.launching === null;
  }
  /** Flies to a place and turns there, before it only does what the visitor wants. */
  launch(to: readonly [number, number, number], heading: number, pitch: number, seconds: number): void {
    const around = (heading - this.heading) % (2 * Math.PI);
    const turn = Math.abs(around) > Math.PI ? around - Math.sign(around) * 2 * Math.PI : around;
    this.launching = { way: to.map((v, k) => v - this.at[k]!), turn, tilt: pitch - this.pitch, seconds, done: 0 };
  }

  /** Looks around, and flies there from now on. */
  look(left: number, up: number): void {
    this.heading += left;
    this.pitch = Math.max(-STEEPEST, Math.min(STEEPEST, this.pitch + up));
    this.aimed ||= up !== 0;
  }

  /** Flies on for some seconds. `top` is its highest speed, and `others` where all other drones are. */
  step(seconds: number, stick: Stick, top: number, others: Float32Array): void {
    // In small steps, or a fast drone would jump over others on a slow computer.
    const { launching } = this;
    const fastest = top + (launching ? (1.5 * Math.hypot(...launching.way)) / launching.seconds : 0);
    const steps = Math.max(1, Math.ceil((seconds * 2 * fastest) / ROOM));
    for (let k = 0; k < steps; k++) this.leave(seconds / steps), this.move(seconds / steps, stick, top, others);
  }
  private leave(seconds: number): void {
    const { launching, at } = this;
    if (!launching) return;
    const done = Math.min(1, launching.done + seconds / launching.seconds);
    const share = smooth(done) - smooth(launching.done);
    for (let k = 0; k < 3; k++) at[k] = at[k]! + launching.way[k]! * share;
    this.heading += launching.turn * share;
    this.pitch += launching.tilt * share;
    launching.done = done;
    if (done === 1) this.launching = null;
  }
  private move(seconds: number, stick: Stick, top: number, others: Float32Array): void {
    const { at, speed } = this;
    const ease = 1 - Math.exp(-QUICK * seconds);
    this.turning += (stick.turn - this.turning) * (1 - Math.exp(-7 * seconds));
    this.heading -= this.turning * TURN * seconds;
    if (stick.ahead > 0 && this.launched && !this.aimed) this.pitch *= Math.exp(-LEVEL * seconds);
    this.bank += (-0.35 * this.turning - this.bank) * (1 - Math.exp(-5 * seconds));
    const [x, y, z] = this.ahead;
    const goal = [x * stick.ahead, y * stick.ahead + 0.7 * stick.climb, z * stick.ahead].map((v) => v * top * (stick.ahead < 0 ? 0.6 : 1));
    for (let k = 0; k < 3; k++) speed[k] = speed[k]! + (goal[k]! - speed[k]!) * ease;
    for (let k = 0; k < 3; k++) at[k] = at[k]! + speed[k]! * seconds;
    this.dodge(others);
    at[1] = Math.max(LOWEST, Math.min(FARTHEST, at[1]));
    const away = Math.hypot(at[0], at[2]);
    if (away > FARTHEST) (at[0] *= FARTHEST / away), (at[2] *= FARTHEST / away);
  }

  /** Slides around whoever is in the way. */
  private dodge(others: Float32Array): void {
    const { at, speed } = this;
    for (let round = 0; round < 8; round++) {
      let near = false;
      for (let i = 0; i < others.length; i += 3) {
        const [dx, dy, dz] = [at[0] - others[i]!, at[1] - others[i + 1]!, at[2] - others[i + 2]!];
        if (Math.abs(dx) > ROOM || Math.abs(dy) > ROOM || Math.abs(dz) > ROOM) continue;
        const away = Math.hypot(dx, dy, dz);
        if (away >= ROOM) continue;
        near = true;
        const out = away > 1e-6 ? [dx / away, dy / away, dz / away] : [0, 1, 0];
        const into = Math.min(0, out[0]! * speed[0] + out[1]! * speed[1] + out[2]! * speed[2]);
        for (let k = 0; k < 3; k++) (at[k] = at[k]! + out[k]! * (ROOM - away)), (speed[k] = speed[k]! - out[k]! * into);
      }
      if (!near) return;
    }
  }

  /** How many metres it is to the nearest other drone, and where that is for somebody who looks ahead. */
  nearest(others: Float32Array): { away: number; where: 'ahead' | 'left' | 'right' | 'behind' } {
    let [best, x, z] = [Infinity, 0, 0];
    for (let i = 0; i < others.length; i += 3) {
      const [dx, dy, dz] = [others[i]! - this.at[0], others[i + 1]! - this.at[1], others[i + 2]! - this.at[2]];
      const away = dx * dx + dy * dy + dz * dz;
      if (away < best) [best, x, z] = [away, dx, dz];
    }
    const [front, right] = [-Math.sin(this.heading) * x - Math.cos(this.heading) * z, Math.cos(this.heading) * x - Math.sin(this.heading) * z];
    return { away: Math.sqrt(best), where: front > Math.abs(right) ? 'ahead' : -front > Math.abs(right) ? 'behind' : right > 0 ? 'right' : 'left' };
  }
}
