import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { FULL_TURN, type Rgb } from '../../core/maths';
import type { Random } from '../../core/random';
import { CORAL_KINDS, coralKinds, type CoralKind } from './coral-kinds';
import type { PlacedCoral, PlacedCorals, ReefPart } from './coral-placer';
import { reefConfig } from './reef-config';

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

const UP = new Vector3(0, 1, 0);

/**
 * The colour of what lives under the sea, out of the water: the sea's dimming with depth is the
 * shader's to do. The tints are what photographs taken under water measure, and the water between a
 * thing and the eye takes red of its own (through-water.glsl): `outOfWater` gives them back what a few
 * metres of water take, so that from a few metres they are the photographs' colours again.
 */
export function colourOutOfWater([red, green, blue]: Rgb, brightness: number): Color {
  const { outOfWater } = reefConfig;
  return new Color(
    red * brightness * outOfWater[0],
    green * brightness * outOfWater[1],
    blue * brightness * outOfWater[2],
  );
}

function turnedAndTinted(
  kind: CoralKind,
  model: number,
  { x, y, z, size, tilt, bearing, squash, tint }: PlacedCoral,
  random: Random,
): TurnedCoral {
  const isHead = kind === 'head';
  // It leans in its direction from upright, then turns about its own stem.
  const leanAxis = new Vector3(Math.sin(bearing), 0, -Math.cos(bearing));
  const lean = new Quaternion().setFromAxisAngle(leanAxis, tilt);
  const turn = new Quaternion().setFromAxisAngle(UP, isHead ? bearing : random() * FULL_TURN);
  const stretch = isHead ? 1 : 0.85 + random() * 0.3;
  const matrix = new Matrix4().compose(
    new Vector3(x, y, z),
    lean.multiply(turn),
    new Vector3(size, size * squash * stretch, size),
  );

  const { tints } = coralKinds[kind];
  const tintRoll = Math.floor(random() * tints.length);
  const colour = colourOutOfWater(tints[(tint ?? tintRoll) % tints.length], 0.85 + random() * 0.25);
  return { kind, model, x, z, size, matrix, colour };
}

/** Gives every coral its turn and its tint, each from the stream of its own part of the reef. */
export function turnAndTint(
  corals: PlacedCorals,
  randomOf: Record<ReefPart, Random>,
): TurnedCoral[] {
  return CORAL_KINDS.flatMap((kind) =>
    corals[kind].flatMap((ofModel, model) =>
      ofModel.map((coral) => turnedAndTinted(kind, model, coral, randomOf[coral.part])),
    ),
  );
}
