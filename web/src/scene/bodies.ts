// The drones themselves. From the shore one only sees their lights, so they are drawn only for somebody who rides along.
import { BoxGeometry, BufferAttribute, type BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Node, NodeMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three/webgpu';
import { Fn, abs, atan, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cos, cross, dot, float, hash, instanceIndex, length, max, mix, normalize, pow, sin, smoothstep, time, varying, vec3, vec4 } from 'three/tsl';
import type { Pilot } from './pilot';

const ARM = 0.18; // metres from the middle to a rotor, along both sides. About like the HighGreat EMO
const ROTOR = 0.088;
const LAMP = -0.042; // metres, below the middle of the body
const DETAILED = 9; // metres. Further away a simpler drone looks the same
const [CLEAR, GONE] = [28, 46]; // metres. Further away there is only the light, and a body would be a dark line in it
const MOST_LEAN = 0.4; // drones lean to where they fly

type Color = readonly [r: number, g: number, b: number];
const SHELL: Color = [0.62, 0.66, 0.72];
const DARK: Color = [0.07, 0.075, 0.09];
const METAL: Color = [0.2, 0.21, 0.24];
const GLASS: Color = [0.01, 0.012, 0.02];

/** Parts of a drone as one geometry. `shine` is how much a part glows in the color of the drone's light. */
class Parts {
  private readonly all: { geometry: BufferGeometry; paint: Color; shine: number }[] = [];
  add(geometry: BufferGeometry, paint: Color, shine = 0): void {
    this.all.push({ geometry: geometry.index ? geometry.toNonIndexed() : geometry, paint, shine });
  }
  join(): InstancedBufferGeometry {
    const count = this.all.reduce((sum, { geometry }) => sum + geometry.attributes.position!.count, 0);
    const [position, normal, paint] = [new Float32Array(3 * count), new Float32Array(3 * count), new Float32Array(4 * count)];
    let at = 0;
    for (const part of this.all) {
      const { position: p, normal: n } = part.geometry.attributes;
      position.set(p!.array, 3 * at);
      normal.set(n!.array, 3 * at);
      for (let i = 0; i < p!.count; i++) paint.set([...part.paint, part.shine], 4 * (at + i));
      at += p!.count;
    }
    const joined = new InstancedBufferGeometry();
    for (const [name, array, size] of [['position', position, 3], ['normal', normal, 3], ['paint', paint, 4]] as const) joined.setAttribute(name, new BufferAttribute(array, size));
    return joined;
  }
}

const ROTORS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** A show drone: a shell like a pebble, four arms with a strip of light, rings around the rotors, and a lamp below. */
function quadcopter(fine: boolean): InstancedBufferGeometry {
  const parts = new Parts();
  const round = (detailed: number, simple: number) => (fine ? detailed : simple);
  const shell = (from: number, to: number) => new SphereGeometry(1, round(26, 8), round(9, 3), 0, 2 * Math.PI, from, to);
  parts.add(shell(0, Math.PI / 2).scale(0.072, 0.036, 0.1), SHELL);
  parts.add(shell(Math.PI / 2, Math.PI / 2).scale(0.07, 0.03, 0.097), DARK);
  const reach = ARM * Math.SQRT2 - 0.05;
  for (const [x, z] of ROTORS) {
    const turn = Math.atan2(-z, x);
    const arm = new CylinderGeometry(0.0075, 0.014, reach, round(10, 4)).rotateZ(-Math.PI / 2).translate(0.05 + reach / 2, 0.002, 0);
    parts.add(arm.rotateY(turn), METAL);
    parts.add(new BoxGeometry(reach * 0.72, 0.004, 0.007).translate(0.06 + reach / 2, -0.011, 0).rotateY(turn), DARK, 1.1);
    const motor = [x * ARM, z * ARM] as const;
    parts.add(new CylinderGeometry(0.016, 0.019, 0.04, round(16, 6)).translate(motor[0], 0.008, motor[1]), DARK);
    parts.add(new TorusGeometry(ROTOR + 0.007, round(0.0042, 0.006), round(6, 3), round(34, 10)).rotateX(Math.PI / 2).translate(motor[0], 0.026, motor[1]), METAL, 0.2);
    if (!fine) continue;
    parts.add(new CylinderGeometry(0.009, 0.0165, 0.008, 16).translate(motor[0], 0.032, motor[1]), SHELL);
    parts.add(new CylinderGeometry(0.0035, 0.006, 0.05, 8).translate(motor[0], -0.034, motor[1]), METAL);
    for (const k of [0, 1, 2]) parts.add(new BoxGeometry(ROTOR, 0.003, 0.0035).translate(ROTOR / 2, 0.018, 0).rotateY((k * 2 * Math.PI) / 3 + turn).translate(motor[0], 0, motor[1]), METAL);
  }
  parts.add(new SphereGeometry(0.041, round(20, 8), round(12, 5)).scale(1, 0.85, 1).translate(0, LAMP, 0), DARK, 1.5);
  if (fine) {
    parts.add(new TorusGeometry(0.043, 0.006, 8, 26).rotateX(Math.PI / 2).translate(0, LAMP + 0.014, 0), METAL);
    parts.add(new TorusGeometry(1, 0.05, 6, 40).rotateX(Math.PI / 2).scale(0.073, 0.09, 0.101).translate(0, 0, 0), DARK, 0.5);
    parts.add(new SphereGeometry(0.017, 16, 10).translate(0, 0.004, -0.092), GLASS);
    parts.add(new TorusGeometry(0.0165, 0.003, 6, 20).translate(0, 0.004, -0.099), METAL);
    for (const x of [-1, 1]) parts.add(new SphereGeometry(0.0045, 8, 6).translate(0.02 * x, 0.012, 0.094), DARK, 0.9);
    parts.add(new BoxGeometry(0.034, 0.003, 0.055).translate(0, 0.035, 0.012), DARK);
  }
  return parts.join();
}

/** What the rotors look like while they turn: a thin disc with two blurred blades. */
function rotors(): InstancedBufferGeometry {
  const discs = new InstancedBufferGeometry();
  const all = ROTORS.map(([x, z]) => ({ x, z, disc: new CircleGeometry(ROTOR, 26).toNonIndexed() }));
  const count = all.reduce((sum, { disc }) => sum + disc.attributes.position!.count, 0);
  const [position, across] = [new Float32Array(3 * count), new Float32Array(3 * count)];
  let at = 0;
  for (const { x, z, disc } of all) {
    const p = disc.attributes.position!;
    for (let i = 0; i < p.count; i++, at++) {
      position.set([x * ARM + p.getX(i), 0.036, z * ARM + p.getY(i)], 3 * at);
      across.set([p.getX(i) / ROTOR, p.getY(i) / ROTOR, x * z], 3 * at); // neighbours turn against each other
    }
  }
  discs.setAttribute('position', new BufferAttribute(position, 3));
  discs.setAttribute('across', new BufferAttribute(across, 3));
  return discs;
}

/** Where a point of a drone is in the world, and its normal. */
function posed(local: Node<'vec3'>): Node<'vec3'> {
  const { xyz: lean, w: facing } = attribute<'vec4'>('lean', 'vec4');
  const right = normalize(cross(vec3(sin(facing).negate(), 0, cos(facing).negate()), lean));
  const back = cross(right, lean);
  return right.mul(local.x).add(lean.mul(local.y)).add(back.mul(local.z));
}
const place = attribute<'vec4'>('place', 'vec4');
const inWorld = (local: Node<'vec3'>): Node<'vec3'> => posed(local).mul(place.w).add(place.xyz);
const onScreen = (world: Node<'vec3'>) => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(world, 1)));

function bodyMaterial(): NodeMaterial {
  const material = new NodeMaterial();
  const at = varying(attribute<'vec3'>('position', 'vec3'));
  const local = varying(attribute<'vec3'>('normal', 'vec3'));
  const world = varying(inWorld(attribute<'vec3'>('position', 'vec3')));
  const normal = varying(posed(attribute<'vec3'>('normal', 'vec3')));
  const { xyz: paint, w: shine } = varying(attribute<'vec4'>('paint', 'vec4'));
  const light = varying(attribute<'vec3'>('light', 'vec3'));
  material.vertexNode = onScreen(world);
  material.fragmentNode = Fn(() => {
    const n = normalize(normal);
    const moon = max(dot(n, normalize(vec3(-0.5, 0.75, 0.45))), 0).mul(0.55);
    const sky = n.y.mul(0.5).add(0.5).mul(0.16).add(0.035);
    const rim = pow(float(1).sub(abs(dot(n, normalize(cameraPosition.sub(world))))), 3).mul(0.3);
    // The lamp below shines on everything around it.
    const way = vec3(0, LAMP, 0).sub(at);
    const near = float(0.011).div(dot(way, way).add(0.006));
    const lit = max(dot(normalize(local), normalize(way)), 0).mul(near).add(near.mul(0.08));
    const own = light.mul(shine);
    const white = max(light.x, max(light.y, light.z)).mul(smoothstep(1.2, 1.5, shine)).mul(max(dot(n, normalize(cameraPosition.sub(world))), 0).pow(3)).mul(0.3);
    return vec4(paint.mul(vec3(0.72, 0.84, 1.1).mul(moon.add(sky).add(rim))).add(paint.add(0.1).mul(light).mul(lit)).add(own).add(white), 1);
  })();
  return material;
}

function rotorMaterial(): NodeMaterial {
  const material = new NodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  const across = varying(attribute<'vec3'>('across', 'vec3'));
  const light = varying(attribute<'vec3'>('light', 'vec3'));
  const start = varying(hash(instanceIndex).mul(6.28));
  material.vertexNode = onScreen(inWorld(attribute<'vec3'>('position', 'vec3')));
  material.fragmentNode = Fn(() => {
    const r = length(across.xy);
    const turn = atan(across.y, across.x).add(time.mul(31).add(start).mul(across.z));
    const blades = pow(abs(cos(turn)), 14).mul(0.34).add(0.1);
    const disc = smoothstep(0.1, 0.24, r).mul(smoothstep(1, 0.93, r));
    return vec4(mix(vec3(0.3, 0.35, 0.44), light.mul(0.7), 0.3), blades.mul(disc));
  })();
  return material;
}

/** Place and size, lean and heading, and light. More streams than these would be too many for WebGPU. */
const PER_DRONE = { place: 4, lean: 4, light: 3 } as const;
type Values = Record<keyof typeof PER_DRONE, Float32Array>;

export class Bodies {
  readonly group = new Group();
  private readonly near: Values;
  private readonly far: Values;
  private readonly kinds: { geometries: InstancedBufferGeometry[]; attributes: InstancedBufferAttribute[] }[] = [];
  private readonly before: Float32Array;

  constructor(private readonly count: number) {
    this.before = new Float32Array(3 * count);
    const body = bodyMaterial();
    this.near = this.add([[quadcopter(true), body], [rotors(), rotorMaterial()]]);
    this.far = this.add([[quadcopter(false), body]]);
    this.group.visible = false;
  }

  private add(looks: [InstancedBufferGeometry, NodeMaterial][]): Values {
    const values = Object.fromEntries(Object.entries(PER_DRONE).map(([name, size]) => [name, new Float32Array(size * this.count)])) as Values;
    const attributes = Object.entries(PER_DRONE).map(([name, size]) => [name, new InstancedBufferAttribute(values[name as keyof Values], size).setUsage(DynamicDrawUsage)] as const);
    for (const [geometry, material] of looks) {
      for (const [name, attribute] of attributes) geometry.setAttribute(name, attribute);
      geometry.instanceCount = 0;
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.kinds.push({ geometries: looks.map(([geometry]) => geometry), attributes: attributes.map(([, attribute]) => attribute) });
    return values;
  }

  /** Draws those that are close to the eye. They lean to where they fly. The last one is the visitor's own. */
  show(positions: Float32Array, lights: Float32Array, pilot: Pilot | null, eye: Vector3, seconds: number): void {
    const { before, near, far } = this;
    const shown = [0, 0];
    const lean = new Vector3();
    for (let i = 0; i < this.count; i++) {
      const [x, y, z] = [positions[3 * i]!, positions[3 * i + 1]!, positions[3 * i + 2]!];
      const away = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const size = Math.min(1, (GONE - away) / (GONE - CLEAR));
      if (size <= 0) continue;
      const own = pilot !== null && i === this.count - 1;
      if (own) lean.set(0, 1, 0).applyEuler(new Euler(-0.022 * pilot.pace, pilot.heading, 1.4 * pilot.bank, 'YXZ'));
      else {
        lean.set(x - before[3 * i]!, 0, z - before[3 * i + 2]!).multiplyScalar(0.02 / Math.max(seconds, 0.004));
        if (!(lean.length() < 5)) lean.set(0, 0, 0); // it has just been somewhere else
        lean.clampLength(0, MOST_LEAN).setY(1).normalize();
      }
      const values = away < DETAILED ? near : far;
      const k = shown[away < DETAILED ? 0 : 1]!++;
      values.place.set([x, y - LAMP, z, size], 4 * k); // the light of a drone is at its lamp
      values.lean.set([lean.x, lean.y, lean.z, own ? pilot.heading : 0], 4 * k);
      values.light.set(lights.subarray(3 * i, 3 * i + 3), 3 * k);
    }
    before.set(positions.subarray(0, before.length));
    this.kinds.forEach(({ geometries, attributes }, kind) => {
      for (const geometry of geometries) geometry.instanceCount = shown[kind]!;
      for (const attribute of attributes) attribute.needsUpdate = true;
    });
  }
}
