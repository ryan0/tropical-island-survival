import type { Color, Matrix4 } from 'three';
import type { CoralKind } from './reef-config';

/** A coral with all that is its own: which model it is of, how it is turned, sized and tinted. */
export interface TurnedCoral {
  kind: CoralKind;
  model: number;
  x: number;
  z: number;
  size: number;
  matrix: Matrix4;
  colour: Color;
}
