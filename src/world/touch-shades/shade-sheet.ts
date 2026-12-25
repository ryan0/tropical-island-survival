import {
  DataTexture,
  LinearFilter,
  LuminanceFormat,
  Vector3,
  type BufferGeometry,
  type Matrix4,
} from 'three';
import { shadeUnder, type ShadeExtent } from './shade-under-model';
import { touchShadesConfig as config } from './touch-shades-config';

/** A hard thing that touches the ground, as it is drawn. */
export interface TouchingThing {
  shape: BufferGeometry;
  matrix: Matrix4;
  /** The height in the model that is level with the ground: it is set so far into it. */
  groundAt: number;
  /** This share of its shade is drawn, the same for all of one model: all of it unless said. */
  shareOfShade?: number;
}

/** A model's shade: the ground it covers, and which of the sheet's pictures it is. */
interface ShadeOfModel {
  extent: ShadeExtent;
  row: number;
  column: number;
}

/** The shade of every model there is, side by side in one picture. */
export interface ShadeSheet {
  picture: DataTexture;
  rows: number;
  shades: ReadonlyMap<BufferGeometry, ShadeOfModel>;
}

export function createShadeSheet(things: readonly TouchingThing[]): ShadeSheet {
  const { across, down, inARow } = config.picture;
  const models = new Map(things.map((thing) => [thing.shape, thing]));
  const rows = Math.ceil(models.size / inARow);
  const dots = new Uint8Array(across * inARow * down * rows);
  const shades = new Map<BufferGeometry, ShadeOfModel>();
  const scale = new Vector3();
  for (const [shape, { matrix, groundAt, shareOfShade = 1 }] of models) {
    const { shade, extent } = shadeUnder(shape, groundAt, scale.setFromMatrixScale(matrix).x);
    const column = shades.size % inARow;
    const row = Math.floor(shades.size / inARow);
    for (let dot = 0; dot < shade.length; dot++) {
      const x = column * across + (dot % across);
      const y = row * down + Math.floor(dot / across);
      dots[y * across * inARow + x] = Math.round(255 * shade[dot] * shareOfShade);
    }
    shades.set(shape, { extent, row, column });
  }
  const picture = new DataTexture(dots, across * inARow, down * rows, LuminanceFormat);
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearFilter;
  picture.needsUpdate = true;
  return { picture, rows, shades };
}
