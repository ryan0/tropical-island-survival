import type { Color } from 'three';
import { mix, smoothstep, type Rgb } from '../../core/maths';

// No two plants of a kind are one green. A plant's own cast is worked out from the spot it stands
// at, so that it draws no random number and nothing moves for it, and costs the graphics card
// nothing: it is in the colour every plant has already.

/** How far the plants of a kind differ from one another in their greens. */
export interface HealthDiffers {
  /** From a cool, dark plant to a warm one: how far its red goes up and its blue down, either way. */
  warmth: number;
  /** And how far it is lighter or darker, either way. */
  lightness: number;
  /** The share of the kind that ails, and what its colour is multiplied by at the worst of it. */
  ailing: { share: number; tint: Rgb };
}

/**
 * Plants near one another share a soil: of a plant's cast, this share is its patch of ground's, so
 * many metres across, and the rest its own.
 */
const SHARED_WITH_ITS_PATCH = { share: 0.45, metres: 17 };

/** A number from 0 to 1 that is a spot's own, one for each `which`. */
function ofItsOwn(x: number, z: number, which: number): number {
  const mixed = Math.sin(x * 12.9898 + z * 78.233 + which * 37.719) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/** The cast of the ground round a spot, -1 to 1, slowly from place to place. */
function ofItsPatch(x: number, z: number): number {
  const across = (2 * Math.PI) / SHARED_WITH_ITS_PATCH.metres;
  return (
    Math.sin(x * across + 1.3 * Math.sin(z * across * 0.7 + 0.6)) *
    Math.cos(z * across * 1.1 - 0.9 * Math.sin(x * across * 0.6))
  );
}

/** What the green of the plant at a spot is multiplied by. */
export function castAt(differs: HealthDiffers, x: number, z: number): Rgb {
  const { warmth, lightness, ailing } = differs;
  const cast = mix(ofItsOwn(x, z, 1) * 2 - 1, ofItsPatch(x, z), SHARED_WITH_ITS_PATCH.share);
  const lighter = 1 + (ofItsOwn(x, z, 2) * 2 - 1) * lightness;
  const ails = smoothstep(1 - ailing.share, 1, ofItsOwn(x, z, 3));
  const of = (channel: 0 | 1 | 2, warms: number) =>
    lighter * (1 + cast * warms) * mix(1, ailing.tint[channel], ails);
  return [of(0, warmth), of(1, warmth * 0.25), of(2, -warmth)];
}

/** Gives a plant's colour its own cast, by where it stands. */
export function castByItsHealth(colour: Color, differs: HealthDiffers, x: number, z: number): void {
  const [red, green, blue] = castAt(differs, x, z);
  colour.setRGB(colour.r * red, colour.g * green, colour.b * blue);
}
