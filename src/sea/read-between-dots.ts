import { clamp } from '../core/maths';

const CHANNELS = 4;

export interface ReadBetweenDots {
  /** Finds the dots round the place (x, z): what `read` says next is said of that. */
  lookAt: (x: number, z: number) => void;
  /** One of a picture's four numbers there. */
  read: (values: Float32Array, channel: number) => number;
}

/**
 * Reads the numbers of a square picture between its dots, as a shader's texture is read: the four dots round the
 * point, each weighed by how near it is. `span` is metres across, centred on the atoll; `size` is dots across.
 */
export function createReadBetweenDots({
  size,
  span,
}: {
  size: number;
  span: number;
}): ReadBetweenDots {
  const corners = [0, 0, 0, 0];
  const weights = [0, 0, 0, 0];

  return {
    lookAt(x, z) {
      const column = (x / span + 0.5) * size - 0.5;
      const row = (z / span + 0.5) * size - 0.5;
      const column0 = Math.floor(column);
      const row0 = Math.floor(row);
      const alongRow = column - column0;
      const alongColumn = row - row0;
      const left = clamp(column0, 0, size - 1);
      const right = clamp(column0 + 1, 0, size - 1);
      const near = clamp(row0, 0, size - 1) * size;
      const far = clamp(row0 + 1, 0, size - 1) * size;
      corners[0] = near + left;
      corners[1] = near + right;
      corners[2] = far + left;
      corners[3] = far + right;
      weights[0] = (1 - alongRow) * (1 - alongColumn);
      weights[1] = alongRow * (1 - alongColumn);
      weights[2] = (1 - alongRow) * alongColumn;
      weights[3] = alongRow * alongColumn;
    },

    read(values, channel) {
      return (
        values[corners[0] * CHANNELS + channel] * weights[0] +
        values[corners[1] * CHANNELS + channel] * weights[1] +
        values[corners[2] * CHANNELS + channel] * weights[2] +
        values[corners[3] * CHANNELS + channel] * weights[3]
      );
    },
  };
}
