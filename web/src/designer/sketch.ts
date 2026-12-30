// Draws a shape with thin glowing lines, while the model is still thinking about the rest of it.
import type { Part, Shape, Vec3 } from '../shape.ts';
import { bounds } from '../kits/sketch.ts';

function outline(pen: CanvasRenderingContext2D, part: Part): void {
  pen.beginPath();
  switch (part.kind) {
    case 'ball':
    case 'box': {
      const turn = ((part.turn?.[2] ?? 0) * Math.PI) / 180;
      const [w, h] = part.size;
      pen.save();
      pen.translate(part.at[0], part.at[1]);
      pen.rotate(turn);
      if (part.kind === 'ball') pen.ellipse(0, 0, w / 2, h / 2, 0, 0, 2 * Math.PI);
      else pen.rect(-w / 2, -h / 2, w, h);
      pen.restore();
      break;
    }
    case 'ring': {
      const flat = Math.max(0.08, Math.abs(part.axis[2]) / Math.hypot(...part.axis));
      const [from, to] = (part.arc ?? [0, 360]).map((degrees) => (degrees * Math.PI) / 180) as [number, number];
      pen.ellipse(part.at[0], part.at[1], part.radius, part.radius * flat, 0, from, to);
      break;
    }
    case 'panel': {
      const all = part.corners;
      if (part.smooth) {
        const middle = (a: Vec3, b: Vec3) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
        pen.moveTo(...middle(all.at(-1)!, all[0]!));
        all.forEach((corner, i) => pen.quadraticCurveTo(corner[0], corner[1], ...middle(corner, all[(i + 1) % all.length]!)));
      } else all.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      break;
    }
    case 'cone':
    case 'tube': {
      const line = [part.from, ...(part.via ?? []), part.to];
      line.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    }
  }
}

/** Every copy of a part, one after the other. */
function eachCopy(pen: CanvasRenderingContext2D, { copies, mirror }: Part, draw: () => void): void {
  for (const side of mirror === 'x' ? [1, -1] : [1])
    for (let k = 0; k < (copies?.count ?? 1); k++) {
      pen.save();
      pen.scale(side, 1);
      if (copies?.step) pen.translate(k * copies.step[0], k * copies.step[1]);
      if (copies?.angle) {
        const [x, y] = copies.center ?? [0, 0, 0];
        pen.translate(x, y);
        pen.rotate((k * copies.angle * Math.PI) / 180 / copies.count);
        pen.translate(-x, -y);
      }
      draw();
      pen.restore();
    }
}

/** Fills the canvas with a sketch of the shape. */
export function drawSketch(canvas: HTMLCanvasElement, shape: Shape): void {
  const pen = canvas.getContext('2d')!;
  const sharp = Math.min(2, devicePixelRatio || 1);
  const [width, height] = [canvas.clientWidth * sharp, canvas.clientHeight * sharp];
  if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, width, height);
  const { left, right, low, high } = bounds(shape.parts);
  const scale = 0.9 * Math.min(width / (right - left), height / (high - low));
  pen.setTransform(scale, 0, 0, -scale, width / 2 - ((left + right) / 2) * scale, height / 2 + ((low + high) / 2) * scale);
  pen.lineJoin = pen.lineCap = 'round';
  for (const part of shape.parts)
    eachCopy(pen, part, () => {
      const thick = part.kind === 'tube' ? 2 * part.radius : part.kind === 'ring' ? part.thickness : 0;
      outline(pen, part);
      pen.strokeStyle = part.color;
      if (thick > 0) {
        pen.globalAlpha = 0.2;
        pen.lineWidth = thick;
        pen.stroke();
      } else if (part.kind !== 'cone') {
        pen.globalAlpha = 0.12;
        pen.fillStyle = part.color;
        pen.fill();
      }
      pen.globalAlpha = 0.85;
      pen.lineWidth = (1.6 * sharp) / scale;
      pen.stroke();
    });
}
