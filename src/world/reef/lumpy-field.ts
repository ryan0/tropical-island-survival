import { FULL_TURN } from '../../core/maths';
import type { Random } from '../../core/random';

/** A smooth field over space, from -1 to 1. */
export type LumpyField = (x: number, y: number, z: number) => number;

interface Sine {
  phase: number;
  frequency: number;
}

interface Wave {
  alongX: Sine;
  alongY: Sine;
  alongZ: Sine;
}

function randomSine(random: Random): Sine {
  const phase = random() * FULL_TURN;
  const frequency = 2 + random() * 5;
  return { phase, frequency };
}

/** A few waves with random phases: cheap, smooth, and different for every model. */
export function lumpyField(random: Random, waveCount: number): LumpyField {
  const waves: Wave[] = [];
  for (let i = 0; i < waveCount; i++) {
    const alongX = randomSine(random);
    const alongY = randomSine(random);
    const alongZ = randomSine(random);
    waves.push({ alongX, alongY, alongZ });
  }

  return (x, y, z) => {
    let sum = 0;
    for (const { alongX, alongY, alongZ } of waves) {
      sum +=
        Math.sin(x * alongX.frequency + alongX.phase) *
        Math.sin(y * alongY.frequency + alongY.phase) *
        Math.sin(z * alongZ.frequency + alongZ.phase);
    }
    return sum / waveCount;
  };
}
