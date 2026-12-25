import { createCanvas } from '../../core/canvas';
import { FULL_TURN, mix } from '../../core/maths';
import { createRandomStreams } from '../../core/random';

// Sea purslane's picture (pictures/sea-purslane.webp): stretches of a real mat from above and two of
// its sprigs, and a runner's skin and a flower painted into its empty quarter.

export const SIDE = 512;
/** Where things are in the picture (dots). */
export const STRETCHES = [
  { left: 0, top: 0, side: 256 },
  { left: 256, top: 0, side: 256 },
] as const;
export const SPRIGS = [
  { left: 0, top: 264, width: 128, height: 232 },
  { left: 132, top: 264, width: 128, height: 232 },
] as const;
export const RUNNER = { left: 280, top: 272, width: 224, height: 40 } as const;
export const FLOWER = { left: 280, top: 330, side: 64 } as const;

const streams = createRandomStreams(905172634);

/** The picture of its leaves, with a runner's skin and a flower painted in the picture's empty quarter. */
export function withItsRunnerAndFlower(leaves: HTMLCanvasElement): HTMLCanvasElement {
  const random = streams('runner and flower');
  const { canvas, context } = createCanvas(
    SIDE,
    SIDE,
    "a sea purslane's leaves, runner and flower",
  );
  context.drawImage(leaves, 0, 0, SIDE, SIDE);
  quietTheStems(context);
  const { left, top, width, height } = RUNNER;
  // (red at the joints, orange and here and there yellow between them, and a pale shine along it)
  const JOINTS = 7;
  for (let joint = 0; joint < JOINTS; joint++) {
    const from = left + (joint / JOINTS) * width;
    const long = width / JOINTS;
    const skin = context.createLinearGradient(from, 0, from + long, 0);
    const yellowed = random() * 34;
    skin.addColorStop(0, 'rgb(98,54,38)');
    skin.addColorStop(0.18, `rgb(134,${72 + yellowed * 0.8},50)`);
    skin.addColorStop(0.75, `rgb(138,${82 + yellowed * 0.8},56)`);
    skin.addColorStop(1, 'rgb(100,56,40)');
    context.fillStyle = skin;
    context.fillRect(from, top, long + 1, height);
    context.fillStyle = 'rgba(214,190,160,0.8)';
    context.fillRect(from, top, 2, height);
  }
  context.fillStyle = 'rgba(255,226,186,0.28)';
  context.fillRect(left, top + height * 0.4, width, height * 0.2);
  context.fillStyle = 'rgba(60,20,14,0.35)';
  context.fillRect(left, top, width, 6);
  context.fillRect(left, top + height - 6, width, 6);
  const middle = FLOWER.side / 2;
  for (let petal = 0; petal < 5; petal++) {
    context.save();
    context.translate(FLOWER.left + middle, FLOWER.top + middle);
    context.rotate((petal / 5) * FULL_TURN);
    context.fillStyle = 'rgb(206,122,176)';
    context.beginPath();
    context.moveTo(0, -4);
    context.quadraticCurveTo(middle * 0.62, -middle * 0.36, middle * 0.94, 0);
    context.quadraticCurveTo(middle * 0.62, middle * 0.36, 0, 4);
    context.fill();
    context.restore();
  }
  context.fillStyle = 'rgb(232,196,206)';
  context.beginPath();
  context.arc(FLOWER.left + middle, FLOWER.top + middle, middle * 0.24, 0, FULL_TURN);
  context.fill();
  return canvas;
}

/** The photographed stems are lit by a noon sun: their orange, laid in shade, glowed. A third of it goes. */
function quietTheStems(context: CanvasRenderingContext2D): void {
  const LESS = 0.28;
  const dots = context.getImageData(0, 0, SIDE, SIDE / 2);
  const { data } = dots;
  for (let at = 0; at < data.length; at += 4) {
    const orange = Math.min(1, Math.max(0, (data[at] / Math.max(1, data[at + 1]) - 1.05) * 4));
    if (orange === 0) continue;
    const light = (data[at] * 0.3 + data[at + 1] * 0.6 + data[at + 2] * 0.1) * 0.94;
    for (let part = 0; part < 3; part++) {
      data[at + part] = mix(data[at + part], light, LESS * orange);
    }
  }
  context.putImageData(dots, 0, 0);
}
