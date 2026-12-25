import type { Random } from '../../core/random';
import type { Landmarks } from '../landmarks';
import { layCover, type CoverPattern } from './coral-cover';
import { putHeadsInBasins, putHeadsOffHome, type CoralHead } from './coral-heads';
import {
  createCoralPlacer,
  noCorals,
  type CoralPlacerDependencies,
  type PlacedCorals,
  type ReefPart,
} from './coral-placer';
import { coverHead, layCoralsAboutHead, pickByExposure, pickOffHome } from './corals-on-heads';
import { reefConfig } from './reef-config';

// Where the reef's corals go, in three parts: the coral heads off home, each packed with corals
// (coral-heads.ts, corals-on-heads.ts); a few more in the gardens' deep basins round the atoll, by
// what docs/REEF.md says grows where; and on the reef's high ground a cover of corals that grow
// straight on the rock (coral-cover.ts). Each part takes its numbers from one stream in turn, so
// changing what one coral draws moves every coral of its part placed after it.

/** What the layout asks of the reef's shape, all round the atoll (island-shape.ts). */
export interface ReefZones {
  /** How hard the sea beats on the reef in a direction: 0 round the north, 1 round the south. */
  seaExposure: (direction: number) => number;
  /** 1 on the floor of one of the gardens' deep basins, 0 outside. */
  gardenBasin: (x: number, z: number) => number;
  /** 1 on the reef's high ground, where coral grows; 0 on its sand. */
  reefHighGround: (x: number, z: number) => number;
  /** How far along the reef's zones a spot lies, from the ocean beach outwards (metres). */
  alongTheReef: (x: number, z: number) => number;
}

export interface ReefLayoutDependencies extends Omit<
  CoralPlacerDependencies,
  'random' | 'part' | 'corals' | 'alongTheReef'
> {
  /** A stream of chance for each part of the reef. */
  randomOf: Record<ReefPart, Random>;
  landmarks: Landmarks;
  zones: ReefZones;
}

export interface ReefLayout {
  heads: CoralHead[];
  corals: PlacedCorals;
  /** The patterns the cover was laid by. */
  cover: CoverPattern;
}

export function layOutReef(dependencies: ReefLayoutDependencies): ReefLayout {
  const { randomOf, landmarks, zones, ...whatPlacersAsk } = dependencies;
  const corals = noCorals();
  const placerFor = (part: ReefPart) =>
    createCoralPlacer({
      ...whatPlacersAsk,
      random: randomOf[part],
      part,
      corals,
      alongTheReef: zones.alongTheReef,
    });

  const offHome = placerFor('offHome');
  const headsOffHome = putHeadsOffHome(offHome, landmarks);
  for (const head of headsOffHome) {
    coverHead(offHome, head, pickOffHome);
    layCoralsAboutHead(offHome, head);
  }

  const inBasins = placerFor('inBasins');
  const headsInBasins = putHeadsInBasins(inBasins, zones.gardenBasin, landmarks.home);
  for (const head of headsInBasins) {
    const exposure = zones.seaExposure(Math.atan2(head.z, head.x));
    coverHead(inBasins, head, pickByExposure(exposure), reefConfig.heads.inBasins.coverShare);
  }

  return {
    // (those off home first: the reef fish take their numbers head by head, in this order)
    heads: [...headsOffHome, ...headsInBasins],
    corals,
    cover: layCover(placerFor('cover'), zones),
  };
}
