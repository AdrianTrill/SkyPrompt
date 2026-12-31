// Points of light: the drones, the stars and the lamps on the far shore. Each is a small square
// that always faces the camera, with a crisp core and a faint glow.
import {
  AddEquation,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  Mesh,
  NodeMaterial,
  OneFactor,
  ZeroFactor,
} from 'three/webgpu';
import { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, float, hash, instanceIndex, length, max, mix, screenSize, sin, smoothstep, time, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';

export interface LightsOptions {
  positions: Float32Array; // x, y, z in metres
  colors: Float32Array; // linear r, g, b; may be brighter than 1
  radius: number; // of the bright core, in metres
  leastPixels: number; // a core never gets smaller than this on screen
  twinkle: number; // how much the brightness wavers, 0 to 1
  mirrored?: boolean; // draws the reflection on the water instead: upside down and smeared
}

export class Lights {
  readonly mesh: Mesh<InstancedBufferGeometry, NodeMaterial>;
  private readonly positions: InstancedBufferAttribute;
  private readonly colors: InstancedBufferAttribute;
  /** Pixels per metre at a distance of one metre. */
  readonly focal = uniform(1000);
  readonly leastPixels = uniform(1);
  readonly twinkle = uniform(0);
  /** Metres, of the bright core. The second is for lights right around the camera, where one wants to see what carries them. */
  readonly radius = uniform(1);
  readonly nearRadius = uniform(1);

  constructor({ positions, colors, radius, leastPixels, twinkle, mirrored = false }: LightsOptions) {
    const geometry = new InstancedBufferGeometry();
    geometry.instanceCount = positions.length / 3;
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.positions = new InstancedBufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
    this.colors = new InstancedBufferAttribute(colors, 3).setUsage(DynamicDrawUsage);
    geometry.setAttribute('spot', this.positions);
    geometry.setAttribute('light', this.colors);

    this.leastPixels.value = leastPixels;
    this.radius.value = this.nearRadius.value = radius;
    this.twinkle.value = twinkle;
    const GLOW = 4.5; // size of the glow compared with the core
    const corner = attribute<'vec3'>('position', 'vec3').xy;
    const spot = attribute<'vec3'>('spot', 'vec3');
    const own = hash(instanceIndex);
    const waver = sin(time.mul(own.mul(5).add(2)).add(own.mul(400))).mul(0.5).add(0.5);
    const light = varying(attribute<'vec3'>('light', 'vec3').mul(waver.mul(this.twinkle).oneMinus()));
    const across = varying(corner);
    const size = varying(float(1), 'coreSize'); // radius of the core in pixels
    const seen = varying(float(1), 'seen'); // a lamp right in front of the camera would only blind

    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    // Light adds up. Alpha stays as it was, because the lake uses it to tell hills from sky.
    material.blending = CustomBlending;
    material.blendEquation = AddEquation;
    material.blendSrc = material.blendDst = material.blendDstAlpha = OneFactor;
    material.blendSrcAlpha = ZeroFactor;
    material.vertexNode = Fn(() => {
      const world = mirrored ? spot.mul(vec3(1, -1, 1)) : spot;
      const clip = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(world, 1))).toVar();
      const metres = mix(this.nearRadius, this.radius, smoothstep(12, 70, clip.w));
      const pixels = max(this.focal.mul(metres).div(max(clip.w, 0.1)), this.leastPixels);
      size.assign(pixels);
      seen.assign(smoothstep(0.8, 2.6, clip.w));
      // Waves smear a reflection up and down, more so for lights that are low above the horizon.
      const stretch = mirrored ? vec2(1.15, 11) : vec2(1, 1);
      clip.xy.addAssign(corner.mul(stretch).mul(pixels).mul(GLOW * 2).div(screenSize).mul(clip.w));
      return clip;
    })();
    material.fragmentNode = Fn(() => {
      const r = length(across).mul(GLOW);
      if (mirrored) {
        const x = across.x.mul(across.x).mul(GLOW * GLOW);
        const fade = float(1).sub(across.y.mul(across.y)).max(0);
        const streak = float(1).div(x.mul(1.1).add(1)).mul(fade.mul(fade)).mul(across.x.abs().oneMinus().max(0));
        return vec4(light.mul(streak).mul(0.06), 1);
      }
      const edge = float(0.7).div(size); // crisp at any size, without jagged edges
      const core = smoothstep(edge.add(1), edge.oneMinus(), r);
      const glow = r.mul(r).mul(1.6).add(1).reciprocal().sub(1 / (1.6 * GLOW * GLOW + 1)).max(0);
      const white = smoothstep(0.9, 0.1, r).mul(0.26); // a bright lamp looks white in the middle
      const strongest = max(light.x, max(light.y, light.z));
      return vec4(light.mul(core.mul(1.1).add(glow.mul(0.3))).add(strongest.mul(white)).mul(seen), 1);
    })();

    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  /** Call after changing the arrays that were passed in. */
  update(what: 'positions' | 'colors'): void {
    this[what].needsUpdate = true;
  }
}
