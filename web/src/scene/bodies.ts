// The drones themselves. From the shore one only sees their lights, so they are drawn only for somebody who rides along.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicNodeMaterial, type Vector3 } from 'three/webgpu';
import type { Pilot } from './pilot';

const WIDTH = 0.36; // metres from rotor to rotor, like the HighGreat EMO
const [CLEAR, GONE] = [28, 46]; // metres. Further away there is only the light, and a body would be a dark line in it

/** One geometry of boxes and discs. The shading is painted on, because at night there is no light to compute it from. */
function quadcopter(): BufferGeometry {
  const parts: [BufferGeometry, number][] = [];
  const add = (geometry: BufferGeometry, x: number, y: number, z: number, turn = 0, shade = 1) => parts.push([geometry.rotateY(turn).translate(x, y, z), shade]);
  add(new BoxGeometry(0.13, 0.055, 0.17), 0, 0, 0);
  add(new BoxGeometry(0.07, 0.03, 0.1), 0, 0.04, 0, 0, 1.25);
  for (const turn of [Math.PI / 4, -Math.PI / 4]) add(new BoxGeometry(1.42 * WIDTH, 0.016, 0.024), 0, 0.012, 0, turn, 0.8);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    add(new CylinderGeometry(0.019, 0.019, 0.05, 8), (x * WIDTH) / 2, 0.03, (z * WIDTH) / 2, 0, 0.9);
    for (const turn of [0.4 * x + 0.7 * z, 0.4 * x + 0.7 * z + Math.PI / 2]) add(new BoxGeometry(0.2, 0.003, 0.017), (x * WIDTH) / 2, 0.057, (z * WIDTH) / 2, turn, 1.15); // the blades
  }
  const count = parts.reduce((sum, [g]) => sum + g.index!.count, 0);
  const [positions, colors] = [new Float32Array(3 * count), new Float32Array(3 * count)];
  let at = 0;
  for (const [geometry, shade] of parts) {
    const { position, normal } = geometry.attributes;
    for (const i of geometry.index!.array) {
      positions.set([position!.getX(i), position!.getY(i), position!.getZ(i)], 3 * at);
      const light = shade * (0.55 + 0.45 * normal!.getY(i) + 0.12 * normal!.getX(i));
      colors.set([light, light, light], 3 * at++);
    }
  }
  const all = new BufferGeometry();
  all.setAttribute('position', new BufferAttribute(positions, 3));
  all.setAttribute('color', new BufferAttribute(colors, 3));
  return all;
}

export class Bodies {
  readonly mesh: InstancedMesh;
  private readonly matrix = new Matrix4();

  constructor(private readonly count: number) {
    this.mesh = new InstancedMesh(quadcopter(), new MeshBasicNodeMaterial({ vertexColors: true }), count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * count), 3).setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /**
   * Draws those that are close to the eye. The lamp hangs below the drone and shines on it a little. The last drone is the
   * visitor's own, and leans to where it flies.
   */
  show(positions: Float32Array, lights: Float32Array, pilot: Pilot | null, eye: Vector3): void {
    const { matrix } = this;
    const paint = this.mesh.instanceColor!.array as Float32Array;
    let shown = 0;
    for (let i = 0; i < this.count; i++) {
      const own = i === this.count - 1;
      if (own && !pilot) continue;
      const [x, y, z] = [positions[3 * i]!, positions[3 * i + 1]!, positions[3 * i + 2]!];
      const size = Math.min(1, (GONE - Math.hypot(x - eye.x, y - eye.y, z - eye.z)) / (GONE - CLEAR));
      if (size <= 0) continue;
      if (own) matrix.makeRotationFromEuler(new Euler(-0.03 * pilot!.pace, pilot!.heading, 1.4 * pilot!.bank, 'YXZ'));
      else matrix.makeScale(size, size, size);
      this.mesh.setMatrixAt(shown, matrix.setPosition(x, y + 0.07, z));
      for (let k = 0; k < 3; k++) paint[3 * shown + k] = [0.045, 0.053, 0.07][k]! + 0.12 * Math.min(1, lights[3 * i + k]!);
      shown++;
    }
    this.mesh.count = shown;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
