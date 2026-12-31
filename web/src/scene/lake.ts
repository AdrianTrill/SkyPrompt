// The night around the drones: sky, stars, hills, lamps on the far shore, and the water that
// mirrors them all.
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  NodeMaterial,
  PlaneGeometry,
  RenderTarget,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  SphereGeometry,
  type Node,
  type PerspectiveCamera,
  type Renderer,
} from 'three/webgpu';
import {
  Fn,
  cameraPosition,
  color,
  exp,
  float,
  length,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  screenUV,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { Lights } from './lights';
import { randomFrom } from './random';

const HORIZON = color(0x0b1a2e);
const ABOVE = color(0x040a18);
const ZENITH = color(0x010208);
const WARMTH = color(0x2a1a14);

/** Color of the night sky, looking up at an angle whose sine is `up`. */
const skyColor = (up: Node<'float'>) => {
  const height = max(up, 0);
  const night = mix(mix(HORIZON, ABOVE, smoothstep(0, 0.16, height)), ZENITH, smoothstep(0.1, 0.7, height));
  return night.add(WARMTH.mul(exp(height.mul(-38)).mul(0.55))); // towns behind the hills
};

export class Lake {
  readonly time = uniform(0);
  private readonly mirror = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true, minFilter: LinearFilter, magFilter: LinearFilter });
  private readonly mirrored = new Scene();
  private readonly lights: Lights[] = [];

  private readonly night = new Group();

  constructor(scene: Scene) {
    scene.add(this.night);
    this.addSky(this.night);
    this.addStars(this.night);
    this.addHills(this.night);
    this.addShore(this.night);
    this.addWater(this.night);
  }

  /** Lights that the water should reflect. */
  reflect(lights: Lights): void {
    this.mirrored.add(lights.mesh);
    this.lights.push(lights);
  }

  /** Without the night there is nothing but the drones on black. */
  show(visible: boolean): void {
    this.night.visible = visible;
  }

  setFocal(focal: number): void {
    for (const lights of this.lights) lights.focal.value = focal;
  }

  resize(width: number, height: number): void {
    // Half the size is enough: waves blur the reflection anyway.
    this.mirror.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  renderReflection(renderer: Renderer, camera: PerspectiveCamera): void {
    renderer.setRenderTarget(this.mirror);
    renderer.render(this.mirrored, camera);
    renderer.setRenderTarget(null);
  }

  private addSky(scene: Group): void {
    const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false });
    material.colorNode = skyColor(normalize(positionWorld.sub(cameraPosition)).y);
    const sky = new Mesh(new SphereGeometry(7000, 32, 24), material);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    scene.add(sky);
  }

  private addStars(scene: Group): void {
    const random = randomFrom(11);
    const count = 1400;
    const positions = new Float32Array(3 * count);
    const colors = new Float32Array(3 * count);
    for (let i = 0; i < count; i++) {
      const up = 0.03 + 0.97 * random() ** 1.3;
      const angle = random() * 2 * Math.PI;
      const flat = Math.sqrt(1 - up * up);
      positions.set([6000 * flat * Math.cos(angle), 6000 * up, 6000 * flat * Math.sin(angle)], 3 * i);
      const brightness = (0.035 + 0.42 * random() ** 12) * Math.min(1, up * 5);
      const warm = random();
      colors.set([brightness * (0.8 + 0.3 * warm), brightness * 0.92, brightness * (1.15 - 0.35 * warm)], 3 * i);
    }
    const stars = new Lights({ positions, colors, radius: 0, leastPixels: 0.75, twinkle: 0.45 });
    stars.mesh.renderOrder = -9;
    scene.add(stars.mesh);
    this.lights.push(stars);
  }

  private addHills(scene: Group): void {
    for (const [seed, distance, height, shade] of [
      [3, 2600, 330, 0x07101d],
      [8, 1900, 170, 0x040911],
      [5, 1450, 62, 0x020509],
    ] as const) {
      const ridge = ridgeLine(seed, distance, height);
      const hill = (flip: boolean) => {
        const material = new MeshBasicNodeMaterial({ color: shade, side: 2 });
        const mesh = new Mesh(ridge, material);
        if (flip) mesh.scale.y = -1;
        mesh.renderOrder = -8;
        mesh.frustumCulled = false;
        return mesh;
      };
      scene.add(hill(false));
      this.mirrored.add(hill(true));
    }
  }

  private addShore(scene: Group): void {
    const random = randomFrom(21);
    const count = 230;
    const positions = new Float32Array(3 * count);
    const colors = new Float32Array(3 * count);
    const kinds = [
      [1, 0.5, 0.16],
      [1, 0.62, 0.28],
      [1, 0.8, 0.55],
      [0.75, 0.9, 1],
    ] as const;
    for (let i = 0; i < count; i++) {
      // Lamps gather in a few villages, with some lonely houses between them.
      const village = Math.floor(random() * 9) - 4;
      const spread = random() < 0.75 ? 0.075 : 0.5;
      const angle = village * 0.36 - 0.13 + 0.09 * (village % 2) + (random() + random() - 1) * spread;
      const uphill = random() ** 5;
      const distance = 1395 + 500 * uphill;
      positions.set([distance * Math.sin(angle), 3 + 6 * random() + 95 * uphill, -distance * Math.cos(angle)], 3 * i);
      const kind = kinds[Math.min(3, Math.floor(random() * 3.3))]!;
      const brightness = 0.12 + 0.75 * random() ** 3;
      colors.set(kind.map((c) => c * brightness), 3 * i);
    }
    const lamps = new Lights({ positions, colors, radius: 0.8, leastPixels: 0.9, twinkle: 0.15 });
    scene.add(lamps.mesh);
    this.lights.push(lamps);
    this.reflect(new Lights({ positions, colors: colors.map((c) => c * 1.6), radius: 0.8, leastPixels: 0.8, twinkle: 0.15, mirrored: true }));
  }

  private addWater(scene: Group): void {
    const waves = waveTexture();
    const mirror = texture(this.mirror.texture);
    const material = new NodeMaterial();
    material.fragmentNode = Fn(() => {
      const toWater = positionWorld.sub(cameraPosition);
      const distance = length(toWater);
      const view = toWater.div(distance);
      const at = positionWorld.xz;
      const t = this.time;
      const large = texture(waves, at.div(61).add(vec2(t.mul(0.009), t.mul(0.014)))).xyz.sub(0.5);
      const small = texture(waves, at.div(17).add(vec2(t.mul(-0.026), t.mul(0.021)))).xyz.sub(0.5);
      const fine = texture(waves, at.div(4.3).add(vec2(t.mul(0.05), t.mul(-0.043)))).xyz.sub(0.5);
      const waviness = smoothstep(150, 900, distance).mul(smoothstep(15, 70, cameraPosition.y)).mul(0.85).oneMinus();
      const slope = large.xy.mul(0.8).add(small.xy.mul(0.7)).add(fine.xy.mul(0.7)).mul(waviness);
      // The farther away, the flatter we see the water, and the more a small slope moves the image.
      const reach = smoothstep(10, 900, distance).oneMinus().mul(0.75).add(0.25);
      const from = screenUV.add(vec2(slope.x.mul(0.035), slope.y.mul(0.16)).mul(reach));
      const image = mirror.sample(from);
      // From high above, the repeating waves far away would look like a grid.
      const calm = smoothstep(150, 900, distance).mul(smoothstep(15, 70, cameraPosition.y));
      const glint = large.z.mul(1.3).add(small.z.mul(1.8)).add(fine.z.mul(1.5)).mul(calm.oneMinus()).add(0.85).clamp(0.08, 2.6);
      const facing = max(view.y.negate(), 0);
      const mirroring = pow(float(1).sub(facing), 5).mul(0.94).add(0.05);
      const up = facing.add(slope.y.mul(0.12)).max(0.004);
      const sky = skyColor(up).mul(0.8);
      // Hills hide the sky behind them (alpha), lights shine on top.
      const behind = sky.mul(image.a.oneMinus()).mul(mirroring);
      // Seen from above, the water mirrors little and shows its own deep blue.
      const deep = mix(vec3(0.0005, 0.0013, 0.0023), vec3(0.0022, 0.0062, 0.0125), smoothstep(0.03, 0.4, facing)).mul(glint.mul(0.35).add(0.65));
      return vec4(behind.add(deep).add(image.rgb.mul(glint).mul(mirroring.mul(1.5).add(0.04))), 1);
    })();
    const water = new Mesh(new PlaneGeometry(14000, 14000), material);
    water.rotation.x = -Math.PI / 2;
    water.renderOrder = -7;
    water.frustumCulled = false;
    scene.add(water);
  }
}

/** A wall of hills all round the lake, with a natural outline. */
function ridgeLine(seed: number, distance: number, height: number): BufferGeometry {
  const random = randomFrom(seed);
  const waves = Array.from({ length: 9 }, (_, k) => ({ times: Math.round(2 + 1.85 ** (k + 1)), size: 0.62 ** k, start: random() * 2 * Math.PI }));
  const total = waves.reduce((sum, w) => sum + w.size, 0);
  const steps = 720;
  const points = new Float32Array(6 * (steps + 1));
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const level = waves.reduce((sum, w) => sum + w.size * Math.sin(w.times * angle + w.start), 0) / total;
    const top = height * (0.55 + 0.75 * level);
    points.set([distance * Math.sin(angle), -5, -distance * Math.cos(angle), distance * Math.sin(angle), Math.max(4, top), -distance * Math.cos(angle)], 6 * i);
  }
  const index: number[] = [];
  for (let i = 0; i < steps; i++) index.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Repeating waves: slope in red and green, height in blue. */
function waveTexture(): DataTexture {
  const size = 256;
  const random = randomFrom(77);
  const waves = Array.from({ length: 42 }, () => {
    const angle = random() * 2 * Math.PI;
    const length = 2 + 26 * random() ** 1.6;
    const kx = Math.round(length * Math.cos(angle));
    const ky = Math.round(length * Math.sin(angle)) || 1;
    return { kx, ky, height: 1 / Math.hypot(kx, ky) ** 0.9, start: random() * 2 * Math.PI };
  });
  const height = new Float32Array(size * size);
  for (const { kx, ky, height: h, start } of waves)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) height[y * size + x]! += h * Math.sin((2 * Math.PI * (kx * x + ky * y)) / size + start);
  const spread = Math.sqrt(height.reduce((sum, h) => sum + h * h, 0) / height.length);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)]! / spread;
  const data = new Uint8Array(4 * size * size);
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * v)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      data.set([byte((at(x + 1, y) - at(x - 1, y)) * 0.8), byte((at(x, y + 1) - at(x, y - 1)) * 0.8), byte(at(x, y) * 0.36), 255], 4 * (y * size + x));
  const out = new DataTexture(data, size, size, RGBAFormat);
  out.wrapS = out.wrapT = RepeatWrapping;
  out.magFilter = LinearFilter;
  out.minFilter = LinearMipmapLinearFilter;
  out.generateMipmaps = true;
  out.anisotropy = 8;
  out.needsUpdate = true;
  return out;
}
