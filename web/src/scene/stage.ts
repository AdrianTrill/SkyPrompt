// The renderer, the camera and the drones on screen.
import { NoToneMapping, PerspectiveCamera, Scene, Vector3, WebGPURenderer } from 'three/webgpu';
import type { Plan } from '../core/core';
import { Bodies } from './bodies';
import { Lake } from './lake';
import { Lights } from './lights';

const EYE = 5; // metres above the water
const FLOOR = 30; // metres between the water and the lowest drone
const TEXT_BOX = 0.16; // of the height
const LAMP = 0.6; // metres, the radius of a drone's light
const MIRRORED_LAMP = 0.38; // smaller, because the waves stretch it, and phones have to paint all that
const APPROACH = 2.2; // seconds from the shore to a drone
const CLOSE_LAMP = 0.1; // metres, when somebody rides along and sees the drones from close by
const ALARM = [3.4, 0.05, 0.04] as const; // linear light of a drone that nearly crashed
const BRIGHT = 1.5; // the outlines shine, and the inside of a shape still has its full color

/** sRGB to linear light. */
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** A value that glides to its goal without overshooting. */
class Glide {
  speed = 0;
  constructor(
    public value: number,
    public goal = value,
  ) {}
  step(seconds: number, time: number): number {
    const rate = 2 / time;
    const decay = Math.exp(-rate * seconds);
    const away = this.value - this.goal;
    const change = (this.speed + rate * away) * seconds;
    this.value = this.goal + (away + change) * decay;
    this.speed = (this.speed - rate * change) * decay;
    return this.value;
  }
}

export class Stage {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(40, 1, 0.5, 12000);
  private readonly lake = new Lake(this.scene);
  private readonly drones: Lights;
  private readonly reflections: Lights;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private from: Float32Array; // light of every drone at the start and end of the current flight
  private to: Float32Array;

  private box: { bottom: number; top: number; spots: Float32Array } | null = null;
  private readonly distance = new Glide(260);
  private readonly pitch = new Glide(0.1);
  private readonly middle = new Glide(40);
  private readonly turn = new Glide(0);
  private readonly zoom = new Glide(1);
  private pixelRatio = Math.min(devicePixelRatio, 2);
  private slowFrames = 0;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private clock = 0;
  /** Shares of the screen that are covered: by the text box at the bottom, and by a panel at the right. */
  private covered = TEXT_BOX;
  private readonly side = new Glide(0);
  /** When every drone comes too close to another one, as a share of the flight. Only without the planner. */
  private alarm: Float32Array | null = null;
  private calming = 0; // how much of the red is left after such a flight
  private readonly bodies: Bodies;
  private rider: number | null = null;
  private boarding = 0; // 0 on the shore, 1 on board
  private readonly seat = { at: new Vector3(), look: new Vector3(), speed: new Vector3(), last: new Vector3(), ahead: new Vector3(0, 0, -1), turn: 0, side: 1 };
  /** Called with the number of a drone that somebody clicked on. */
  onPick: (drone: number) => void = () => {};
  /** For photos: a fixed camera, turned by some radians, and if plain nothing but the drones. */
  photo: { turn: number; plain: boolean } | null = null;

  private constructor(
    private readonly renderer: WebGPURenderer,
    count: number,
  ) {
    this.positions = new Float32Array(3 * count);
    this.colors = new Float32Array(3 * count);
    this.from = new Float32Array(3 * count);
    this.to = new Float32Array(3 * count);
    const options = { positions: this.positions, colors: this.colors, radius: LAMP, leastPixels: 1.3, twinkle: 0.14 };
    this.drones = new Lights(options);
    this.reflections = new Lights({ ...options, radius: MIRRORED_LAMP, mirrored: true });
    this.bodies = new Bodies(count);
    this.scene.add(this.bodies.mesh, this.drones.mesh);
    this.lake.reflect(this.reflections);
    for (let i = 0; i < count; i++) this.to.set([0.5, 0.72, 1], 3 * i);
    this.from.set(this.to);
  }

  static async create(canvas: HTMLCanvasElement, count: number, forceWebGL: boolean): Promise<Stage> {
    const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' });
    renderer.toneMapping = NoToneMapping;
    await renderer.init();
    const stage = new Stage(renderer, count);
    stage.resize();
    addEventListener('resize', () => stage.resize());
    stage.listen(canvas);
    return stage;
  }

  get backend(): 'WebGPU' | 'WebGL' {
    return 'isWebGPUBackend' in this.renderer.backend ? 'WebGPU' : 'WebGL';
  }

  /** Width divided by height of the part of the screen that shapes can fill. */
  get aspect(): number {
    return (0.86 * innerWidth * (1 - this.side.goal)) / (0.62 * innerHeight);
  }

  /** Moves the show out of the way of a panel. */
  cover(right: number, bottom: number): void {
    this.side.goal = right;
    this.covered = Math.max(TEXT_BOX, bottom);
    this.frame();
  }

  /** Called when a flight begins: where the lights and the camera should go. */
  aim(plan: Plan): void {
    const { positions, colors, from, to } = this;
    this.alarm = plan.crashes?.of ?? null;
    this.calming = 1;
    from.set(colors);
    let top = 0;
    let bottom = Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      top = Math.max(top, plan.spots[i + 1]!);
      bottom = Math.min(bottom, plan.spots[i + 1]!);
      for (let k = 0; k < 3; k++) to[i + k] = BRIGHT * linear(plan.colors[i + k]!) * plan.lights[i / 3]!;
    }
    const first = !this.box;
    this.box = { bottom, top, spots: plan.spots };
    this.frame();
    if (first) {
      // The first shape rises into a view that is already right and only comes a little closer.
      for (const glide of [this.pitch, this.middle]) glide.value = glide.goal;
      this.distance.value = this.distance.goal * 1.18;
    }
  }

  /** The drones are back on the ground, where their lights are low. */
  land(): void {
    for (let i = 0; i < this.colors.length; i += 3) this.colors.set([0.1, 0.15, 0.22], i);
    this.alarm = null;
  }

  /** Draws the drones where the show says they are. flown is 0 to 1. */
  draw(positions: Float32Array, flown: number, seconds: number): void {
    this.positions.set(positions);
    this.drones.update('positions');
    this.reflections.update('positions');
    const blend = flown * flown * (3 - 2 * flown);
    // Lights sink a little on the way and swell on arrival, which makes the shape pop.
    const level = 1 - 0.35 * Math.sin(Math.PI * flown) ** 2;
    for (let i = 0; i < this.colors.length; i++) this.colors[i] = (this.from[i]! + (this.to[i]! - this.from[i]!) * blend) * level;
    if (this.alarm) this.paintAlarm(this.alarm, flown, seconds);
    if (this.rider !== null) this.colors.set([1.2, 1.3, 1.5], 3 * this.rider); // so that one doesn't lose sight of it
    this.drones.update('colors');
    this.reflections.update('colors');

    this.clock += seconds;
    this.lake.time.value = this.clock;
    this.moveCamera(seconds);
    this.bodies.mesh.visible = this.boarding > 0.02;
    if (this.bodies.mesh.visible) this.bodies.show(this.positions, this.colors);
    const plain = this.photo?.plain ?? false;
    if (this.photo) this.drones.twinkle.value = 0; // the same shape must always give the same photo
    this.lake.show(!plain);
    this.renderer.setClearColor(0x000000, 0); // the lake tells hills from sky by their alpha
    if (!plain) this.lake.renderReflection(this.renderer, this.camera);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.render(this.scene, this.camera);
    this.adapt(seconds);
  }

  /** Places the camera so that the shape fills the sky, with the water below it. */
  private frame(): void {
    const { camera, box } = this;
    if (!box) return;
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    if (this.photo?.plain) {
      // Fill the picture, seen from where the audience stands.
      [this.distance.goal, this.pitch.goal] = this.closestView((low, high) => (Math.atan(low) + Math.atan(high)) / 2, 0.9);
      return;
    }
    const horizon = Math.max(-0.35, Math.min(0.62, 1 - 2 * this.covered - 0.2)); // below the middle, as a share of half the height
    const highest = 0.83;
    // From the water's edge, the shape's top must stay below the upper edge of the screen and its
    // width between the sides.
    const pitch = Math.atan(horizon * slope);
    [this.distance.goal] = this.closestView(() => pitch, highest);
    this.middle.goal = (Math.max(box.bottom, FLOOR / 2) + box.top) / 2;
    // On a tall screen the shape would sit too low, so look down a little.
    const centre = Math.atan((this.middle.goal - EYE) / this.distance.goal);
    this.pitch.goal = Math.min(pitch, centre - Math.atan(0.12 * slope));
  }

  /** The smallest distance from which all drones stay within a share of the screen. The pitch may
   * depend on how steeply the audience looks at the lowest and the highest drone. */
  private closestView(pitchFor: (low: number, high: number) => number, share: number): [number, number] {
    const slope = Math.tan((this.camera.fov * Math.PI) / 360);
    const spots = this.box!.spots;
    let [near, far, pitch] = [40, 3000, 0];
    for (let step = 0; step < 18; step++) {
      const distance = (near + far) / 2;
      let [low, high, side] = [Infinity, -Infinity, 0];
      let inFront = true;
      for (let i = 0; i < spots.length; i += 3) {
        const away = distance - spots[i + 2]!;
        if (away < 5) inFront = false;
        const steep = (spots[i + 1]! - EYE) / away;
        if (steep < low) low = steep;
        if (steep > high) high = steep;
        side = Math.max(side, Math.abs(spots[i]!) / away);
      }
      pitch = pitchFor(low, high);
      const up = (steep: number) => Math.tan(Math.atan(steep) - pitch) / (share * slope);
      const fits = inFront && up(high) < 1 && up(low) > -1 && side / Math.cos(pitch) < 0.93 * share * slope * this.camera.aspect * (1 - this.side.goal);
      if (fits) far = distance;
      else near = distance;
    }
    return [far, pitch];
  }

  /** Drones that nearly crashed flash, and stay red until all have arrived. */
  private paintAlarm(alarm: Float32Array, flown: number, seconds: number): void {
    if (flown >= 1) this.calming = Math.max(0, this.calming - seconds / 3);
    for (let i = 0; i < alarm.length; i++) {
      if (alarm[i]! > flown) continue;
      const flash = 1 + 2.5 * Math.exp(-22 * (flown - alarm[i]!));
      for (let k = 0; k < 3; k++) this.colors[3 * i + k] = this.colors[3 * i + k]! * (1 - this.calming) + ALARM[k]! * flash * this.calming;
    }
    if (this.calming === 0) this.alarm = null;
  }

  /** The drone nearest to a point on the screen, if there is one close by. */
  private droneAt(x: number, y: number, reach: number): number | null {
    const { camera, positions } = this;
    const p = new Vector3();
    let [best, nearest]: [number | null, number] = [null, reach];
    for (let i = 0; i < positions.length; i += 3) {
      if (this.colors[i]! + this.colors[i + 1]! + this.colors[i + 2]! < 0.1) continue; // nobody can click on what is dark
      p.set(positions[i]!, positions[i + 1]!, positions[i + 2]!).project(camera);
      if (p.z > 1) continue;
      const away = Math.hypot(((p.x + 1) / 2) * innerWidth - x, ((1 - p.y) / 2) * innerHeight - y);
      if (away < nearest) [best, nearest] = [i / 3, away];
    }
    return best;
  }

  /** A drone with a good view: one of many that shine, right in the middle of them. */
  goodSeat(): number {
    const { positions, colors } = this;
    const near = (a: number, b: number) => Math.hypot(positions[a]! - positions[b]!, positions[a + 1]! - positions[b + 1]!, positions[a + 2]! - positions[b + 2]!) < 11;
    const shines = (i: number) => colors[i]! + colors[i + 1]! + colors[i + 2]! > 0.35;
    let [best, most] = [0, -1];
    for (let k = 0; k < 24; k++) {
      const i = 3 * Math.floor((Math.random() * positions.length) / 3);
      if (!shines(i)) continue;
      let friends = 0;
      for (let j = 0; j < positions.length; j += 3) if (near(i, j) && shines(j)) friends++;
      if (friends > most) [best, most] = [i / 3, friends];
    }
    return best;
  }

  /** Takes a seat on a drone, or goes back to the shore. */
  ride(drone: number | null): void {
    if (drone !== null) {
      const { seat, camera } = this;
      if (this.boarding === 0) seat.at.copy(camera.position), seat.look.fromArray(this.positions, 3 * drone);
      seat.last.fromArray(this.positions, 3 * drone);
      seat.speed.set(0, 0, 0);
      seat.turn = 0;
      seat.side = this.outerSide(seat.last.x);
    }
    this.rider = drone;
  }

  /** 1 if most drones are left of this place, and -1 if they are right of it. From the outer side one sees most of them. */
  private outerSide(x: number): number {
    let middle = 0;
    for (let i = 0; i < this.positions.length; i += 3) middle += this.positions[i]!;
    return x > (3 * middle) / this.positions.length ? 1 : -1;
  }

  /** The camera flies behind the drone. If the drone hovers, it looks past it, along all the others. */
  private followRider(drone: number, seconds: number): void {
    const { seat } = this;
    const at = new Vector3().fromArray(this.positions, 3 * drone);
    const ease = (rate: number) => 1 - Math.exp(-rate * seconds);
    if (seconds > 0) seat.speed.lerp(at.clone().sub(seat.last).divideScalar(seconds), ease(5));
    seat.last.copy(at);
    const speed = seat.speed.length();
    // Looking straight down there is only dark water, so the view stays near the horizon and leans towards the far shore.
    if (speed > 0.8) seat.ahead.lerp(new Vector3(seat.speed.x, 0.1 * seat.speed.y, seat.speed.z - 0.5 * speed).normalize(), ease(2.5)).normalize();
    const flying = Math.min(1, Math.max(0, (speed - 1) / 6));
    seat.side += (this.outerSide(at.x) - seat.side) * ease(1.2);
    const turn = seat.turn + seat.side * (1.12 + (this.calm.matches ? 0 : 0.2 * Math.sin(this.clock * 0.21)));
    const around = new Vector3(Math.sin(turn), 0.1 + 0.08 * Math.sin(this.clock * 0.17), Math.cos(turn)).multiplyScalar(5);
    const behind = seat.ahead.clone().multiplyScalar(-3.4).add(new Vector3(0, 0.45, 0));
    // Whoever follows with a delay stays behind by speed times delay, so aim ahead by the same amount.
    const [follow, turnTo] = [4 + 8 * this.boarding * flying, 7];
    seat.at.lerp(at.clone().add(around.lerp(behind, flying)).addScaledVector(seat.speed, this.boarding / follow), ease(follow));
    seat.look.lerp(at.clone().addScaledVector(seat.ahead, 1.2 * flying).addScaledVector(seat.speed, 1 / turnTo).add(new Vector3(0, -0.3, 0)), ease(turnTo));
  }

  private moveCamera(seconds: number): void {
    const { camera } = this;
    if (this.photo) {
      this.frame();
      for (const glide of [this.distance, this.pitch, this.middle]) glide.value = glide.goal;
      this.turn.value = this.turn.goal = this.photo.turn;
    }
    const drift = this.photo || this.calm.matches ? 0 : 0.16 * Math.sin(this.clock * 0.11);
    const distance = this.distance.step(seconds, 1.6) * this.zoom.step(seconds, 0.25);
    const turn = this.turn.step(seconds, 0.3) + drift;
    const pitch = this.pitch.step(seconds, 1.6);
    camera.position.set(distance * Math.sin(turn), EYE, distance * Math.cos(turn));
    camera.rotation.set(pitch, turn, 0, 'YXZ');
    if (this.rider !== null) this.followRider(this.rider, seconds);
    const way = (this.rider === null ? -1 : 1) * (this.calm.matches ? 1 : seconds / APPROACH);
    this.boarding = Math.min(1, Math.max(0, this.boarding + way));
    const aboard = this.boarding ** 2 * (3 - 2 * this.boarding);
    if (aboard > 0) {
      const view = camera.quaternion.clone();
      camera.position.lerp(this.seat.at, aboard);
      camera.lookAt(this.seat.look);
      camera.quaternion.copy(view.slerp(camera.quaternion, Math.min(1, 3 * aboard))); // the drone is in sight all the way
    }
    this.drones.radius.value = LAMP * (CLOSE_LAMP / LAMP) ** aboard;
    const side = this.side.step(seconds, 0.5);
    if (side > 1e-3) camera.setViewOffset(innerWidth, innerHeight, (side / 2) * innerWidth, 0, innerWidth, innerHeight);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  private resize(): void {
    const [width, height] = [innerWidth, innerHeight];
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 52 : 40;
    this.camera.updateProjectionMatrix();
    const [across, down] = [width * this.pixelRatio, height * this.pixelRatio];
    this.lake.resize(across, down);
    const focal = down / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.drones.focal.value = focal;
    this.lake.setFocal(focal);
    for (const lights of [this.drones]) lights.leastPixels.value = 1.3 * this.pixelRatio;
    this.frame();
  }

  /** Slow graphics get fewer pixels, so that phones stay smooth. */
  private adapt(seconds: number): void {
    if (seconds > 0.2) return; // the tab was hidden
    this.slowFrames = Math.max(0, this.slowFrames + (seconds > 1 / 40 ? 1 : -0.5));
    if (this.slowFrames < 45 || this.pixelRatio <= 1) return;
    this.slowFrames = 0;
    this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
    this.resize();
  }

  private listen(canvas: HTMLCanvasElement): void {
    let last: number | null = null;
    let down = { x: 0, y: 0, at: 0 };
    canvas.addEventListener('pointerdown', (event) => {
      last = event.clientX;
      down = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointerup', (event) => {
      if (event.timeStamp - down.at > 400 || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) return; // that was a drag
      const drone = this.droneAt(event.clientX, event.clientY, event.pointerType === 'mouse' ? 26 : 44);
      if (drone !== null) this.onPick(drone);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (last === null) return;
      if (this.rider === null) this.turn.goal -= ((event.clientX - last) / innerWidth) * 3;
      else this.seat.turn -= ((event.clientX - last) / innerWidth) * 4;
      last = event.clientX;
    });
    for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, () => (last = null));
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.zoom.goal = Math.min(1.8, Math.max(0.45, this.zoom.goal * Math.exp(event.deltaY * 0.001)));
      },
      { passive: false },
    );
  }
}
