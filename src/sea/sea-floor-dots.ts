import { seaConfig } from './sea-config';

// The dots that the pictures of the sea floor are made of (sea-floor-pictures.ts), and what is done to any
// picture of them: a square centred on the atoll, a row of dots after another.

export const { span, size } = seaConfig.floorPicture;
export const METRES_A_DOT = span / size;

function metresAt(dot: number): number {
  return (dot + 0.5) * METRES_A_DOT - span / 2;
}

/** Goes through the dots: `at` is a dot's place in the picture, x and z where it lies on the atoll. */
export function forEachDot(visit: (at: number, x: number, z: number) => void): void {
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      visit(row * size + column, metresAt(column), metresAt(row));
    }
  }
}

/**
 * Averages a picture over so many dots each way: along its rows, then along its columns. `channels` is how many
 * numbers it has to a dot, each averaged by itself.
 */
export function averageOver(values: Float32Array, dotsEachWay: number, channels = 1): void {
  const lineAveraged = new Float32Array(size);
  for (const [step, lineStep] of [
    [channels, size * channels],
    [size * channels, channels],
  ]) {
    for (let line = 0; line < size * channels; line++) {
      // (each row's channels are lines of their own)
      const channel = line % channels;
      const lineStarts = ((line - channel) / channels) * lineStep + channel;
      let sum = 0;
      let count = 0;
      // (what comes into the average from ahead goes out of it behind: as quick over many dots as over few)
      for (let ahead = 0; ahead < size + dotsEachWay; ahead++) {
        if (ahead < size) {
          sum += values[lineStarts + ahead * step];
          count++;
        }
        const behind = ahead - 2 * dotsEachWay - 1;
        if (behind >= 0) {
          sum -= values[lineStarts + behind * step];
          count--;
        }
        if (ahead >= dotsEachWay) lineAveraged[ahead - dotsEachWay] = sum / count;
      }
      for (let along = 0; along < size; along++) {
        values[lineStarts + along * step] = lineAveraged[along];
      }
    }
  }
}

/** What a picture of one number a dot says anywhere, read between its dots. */
export function readBetweenDots(values: Float32Array): (x: number, z: number) => number {
  const last = size - 1;
  return (x, z) => {
    const across = Math.min(last, Math.max(0, ((x + span / 2) / span) * size - 0.5));
    const down = Math.min(last, Math.max(0, ((z + span / 2) / span) * size - 0.5));
    const column = Math.min(last - 1, Math.floor(across));
    const row = Math.min(last - 1, Math.floor(down));
    const alongRow = across - column;
    const alongColumn = down - row;
    const at = row * size + column;
    const near = values[at] * (1 - alongRow) + values[at + 1] * alongRow;
    const far = values[at + size] * (1 - alongRow) + values[at + size + 1] * alongRow;
    return near * (1 - alongColumn) + far * alongColumn;
  };
}
