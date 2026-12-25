import type { DataTexture } from 'three';
import { lengthOfSides, mix, smoothstep } from '../../core/maths';
import type { Random } from '../../core/random';
import { repeatingPicture } from '../../shaders/repeating-picture';
import { coralSurfaceConfig } from './coral-surface-config';
import { spots } from './coral-surface-spots';
import {
  createWaveTable,
  randomWave,
  smoothField,
  type Wave,
  type WaveTable,
} from './coral-surface-waves';

export interface CoralSurfacePicture {
  texture: DataTexture;
  /** How many metres of coral one repeat of the picture covers. */
  span: number;
  /** The average of each channel, 0 to 1, so that the shader can keep a coral's overall shade as it is. */
  averages: readonly [number, number, number, number];
}

const { size: SIZE, span: SPAN, tones, stretchBeyond, broadSize } = coralSurfaceConfig;
const MASK = SIZE - 1;
const DOTS = SIZE * SIZE;

/**
 * A maze of winding ridges of even width, like a brain coral's. It is a sum of waves of one length;
 * in each place the waves that run one way count for more than the others (which way changes slowly
 * from place to place), so the ridges run side by side for a while and then turn, fork and join.
 * The ridges are made even by taking only each dot's place within its own ridge: the phase of the sum,
 * found with its Riesz transform (the same waves as sines, each pointing its own way).
 */
function paintBrainRidges(random: Random, table: WaveTable): Float32Array {
  const config = coralSurfaceConfig.brainRidges;
  const { waveCount, steering, valleyEdge, ridgeEdge, crestHighlight, weakestWaves } = config;
  const leanAcross = smoothField(random, config.runLength, table);
  const leanDown = smoothField(random, config.runLength, table);

  const waves: Wave[] = [];
  const twiceDirectionCos = new Float32Array(waveCount);
  const twiceDirectionSin = new Float32Array(waveCount);
  for (let i = 0; i < waveCount; i++) {
    const direction = ((i + random()) / waveCount) * Math.PI;
    waves.push(randomWave(random, SPAN / config.ridgeSpacing, direction));
    twiceDirectionCos[i] = Math.cos(2 * direction);
    twiceDirectionSin[i] = Math.sin(2 * direction);
  }
  const stepAcross = Int32Array.from(waves, (wave) => wave.across);
  const pointingAcross = Float32Array.from(
    waves,
    (wave) => wave.across / lengthOfSides(wave.across, wave.down),
  );
  const pointingDown = Float32Array.from(
    waves,
    (wave) => wave.down / lengthOfSides(wave.across, wave.down),
  );
  const rowStart = new Int32Array(waveCount);
  const { cosine, sine } = table;

  const ridges = new Float32Array(DOTS);
  for (let y = 0, dot = 0; y < SIZE; y++) {
    for (let i = 0; i < waveCount; i++) rowStart[i] = waves[i].down * y + waves[i].shift;
    for (let x = 0; x < SIZE; x++, dot++) {
      const steerAcross = steering * leanAcross[dot];
      const steerDown = steering * leanDown[dot];
      let height = 0;
      let slopeAcross = 0;
      let slopeDown = 0;
      let weightSquares = 0;
      for (let i = 0; i < waveCount; i++) {
        const lean = 1 + steerAcross * twiceDirectionCos[i] + steerDown * twiceDirectionSin[i];
        if (lean <= 0) continue;

        const weight = lean * lean;
        const step = (rowStart[i] + stepAcross[i] * x) & MASK;
        const slope = weight * sine[step];
        height += weight * cosine[step];
        slopeAcross += slope * pointingAcross[i];
        slopeDown += slope * pointingDown[i];
        weightSquares += weight * weight;
      }
      const strength = height * height + slopeAcross * slopeAcross + slopeDown * slopeDown;
      const weakest = weakestWaves * weakestWaves * weightSquares;
      const placeInRidge = height / Math.sqrt(strength + weakest);
      const flank = smoothstep(valleyEdge, ridgeEdge, placeInRidge);
      ridges[dot] = flank * (1 - crestHighlight + crestHighlight * Math.max(0, placeInRidge));
    }
  }
  return ridges;
}

/**
 * A boulder coral's skin: a honeycomb of shallow polyp pits over close-packed rounded lumps. Each
 * lump is a dome round a point of a scatter, so the hollows between are darkest where three meet.
 */
function paintBoulderSkin(random: Random): Float32Array {
  const { polypSpacing, pitRadiusShare, pitShare, lumpSpacing, lumpRadiusShares, lumpFlatness } =
    coralSurfaceConfig.boulderSkin;
  const lumps = spots(random, lumpSpacing, lumpRadiusShares);
  const pits = spots(random, polypSpacing, [pitRadiusShare, pitRadiusShare]);
  return lumps.map((share, dot) => {
    const lump = (1 - share * share) ** lumpFlatness;
    return (1 - pitShare) * lump + pitShare * pits[dot] * pits[dot];
  });
}

/**
 * Close-set round warts of slightly different sizes, each brightest on its top; in some places they
 * stand a little lower, as the tips of a table coral's branchlets do between its clumps.
 */
function paintWarts(random: Random, table: WaveTable): Float32Array {
  const { spacing, radiusShares, topPower, clumpSize, clumpDepth } = coralSurfaceConfig.warts;
  const clumps = smoothField(random, 2 * clumpSize, table);
  return spots(random, spacing, radiusShares).map((share, dot) => {
    const lowered = clumpDepth * smoothstep(1, -1, clumps[dot]);
    return (1 - share * share) ** topPower * (1 - lowered);
  });
}

/**
 * The knobs of a boulder coral, a hand's breadth across: domes packed close, no two of a height, with a
 * crease where two meet.
 */
function paintKnobs(random: Random, table: WaveTable): Float32Array {
  const { spacing, radiusShares, roundness, lowestShare } = coralSurfaceConfig.knobs;
  const heights = smoothField(random, 2 * spacing, table);
  return spots(random, spacing, radiusShares).map((fromMiddle, dot) => {
    const height = mix(lowestShare, 1, smoothstep(-1, 1, heights[dot]));
    return height * (1 - fromMiddle * fromMiddle) ** roundness;
  });
}

/**
 * The values below which and above which lie the darkest and the lightest few dots of a pattern
 * (`stretchBeyond` of them each), so that it may be stretched to fill the range of tones. Found
 * from every 17th dot: a step that is not a power of two does not fall in step with the patterns.
 */
function spreadOf(pattern: Float32Array): [number, number] {
  const sample = new Float32Array(Math.floor(DOTS / 17));
  for (let i = 0; i < sample.length; i++) sample[i] = pattern[i * 17];
  sample.sort();
  const fewest = Math.floor(stretchBeyond * sample.length);
  return [sample[fewest], sample[sample.length - 1 - fewest]];
}

/**
 * Four grey patterns of a coral's surface, one in each channel, each 1 where the surface stands
 * proud and catches the light and 0 in its hollows: red a brain coral's ridges, green a boulder
 * coral's polyps and lumps, blue a cauliflower coral's warts, alpha a boulder coral's
 * knobs. The picture wraps both ways and has no direction of its own, so it may be laid on a
 * coral from any side by where the coral is in the world.
 */
export function createCoralSurfacePicture(random: Random): CoralSurfacePicture {
  if ((SIZE & MASK) !== 0 || SIZE % broadSize !== 0) {
    throw new Error(
      `The coral surface picture's size, ${SIZE}, must be a power of two that its coarse grid's, ${broadSize}, divides`,
    );
  }

  const table = createWaveTable();
  const channels = [
    paintBrainRidges(random, table),
    paintBoulderSkin(random),
    paintWarts(random, table),
    paintKnobs(random, table),
  ];

  const pixels = new Uint8Array(DOTS * 4);
  const sums = [0, 0, 0, 0];
  const [darkestByte, lightestByte] = [255 * tones[0], 255 * tones[1]];
  channels.forEach((pattern, channel) => {
    const [darkest, lightest] = spreadOf(pattern);
    const scale = (lightestByte - darkestByte) / (lightest - darkest);
    let sum = 0;
    for (let dot = 0; dot < DOTS; dot++) {
      const value = darkestByte + scale * (pattern[dot] - darkest);
      const byte = value < darkestByte ? darkestByte : value > lightestByte ? lightestByte : value;
      // Rounded to the nearest whole number: the value is never negative.
      const rounded = (byte + 0.5) | 0;
      pixels[dot * 4 + channel] = rounded;
      sum += rounded;
    }
    sums[channel] = sum;
  });

  const average = (channel: number): number => sums[channel] / DOTS / 255;
  return {
    texture: repeatingPicture(pixels, SIZE),
    span: SPAN,
    averages: [average(0), average(1), average(2), average(3)],
  };
}
