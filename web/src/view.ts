// Where the audience stands. The C++ core moves every drone towards this point to give a drawing its depth (relief() in
// core/src/formation.cpp), so a picture looks right from there, and only from there.
const EYE = 5; // metres above the water
const AWAY = 3; // its distance, compared with the height of the shape over the water

/** x and y of every drone on the plane at the back of the shape, as the audience sees it. Every drone has `step` numbers, which begin with x, y and z. */
export function asSeen(drones: Float32Array, step = 3): Float32Array {
  const count = drones.length / step;
  let [top, back] = [-Infinity, Infinity];
  for (let i = 0; i < count; i++) top = Math.max(top, drones[step * i + 1]!), back = Math.min(back, drones[step * i + 2]!);
  const distance = AWAY * Math.max(top, EYE);
  const seen = new Float32Array(2 * count);
  for (let i = 0; i < count; i++) {
    const near = distance / (distance - (drones[step * i + 2]! - back));
    seen[2 * i] = drones[step * i]! * near, seen[2 * i + 1] = EYE + (drones[step * i + 1]! - EYE) * near;
  }
  return seen;
}
