import type { BufferGeometry } from 'three';
import type { Random, RandomStreams } from '../../core/random';
import { BOULDERS, boulderCoral, rubbleLump, SMALL_BOULDERS } from './boulder-coral-shapes';
import { BUSH_FURTHER, BUSH_NEAR, bushyCoral, simpleBushyCoral } from './bushy-coral-shape';
import {
  BLADES_FURTHER,
  BLADES_NEAR,
  BLADES_OF_SMALL,
  cauliflowerCoral,
} from './cauliflower-coral-shape';
import { coralHead } from './coral-head-shape';
import { CLAM_MANTLES, coralKinds, type CoralKind } from './coral-kinds';
import { BRANCHLETS, FAINTLY_WARTY, WARTY } from './coral-mesh';
import { CLAM_FURTHER, CLAM_NEAR, giantClam } from './giant-clam-shape';
import { STAGHORN_FURTHER, STAGHORN_NEAR, staghornCoral } from './staghorn-coral-shape';
import { tableCoral } from './table-coral-shape';

// Every model of every kind of coral, and how finely each is cut for near and for far. The shapes
// themselves have a file to each kind. Each model is about a metre across at size 1.

/** The shapes of a kind's models, as finely laid as an eye from some way off needs. */
export interface CoralShapes {
  usual: BufferGeometry[];
  /** For a kind seen at arm's length: the finer shape of each model, for the few near the eye. */
  closeUp?: BufferGeometry[];
  /**
   * The simpler shape of each model, for those some way off: a head's, and a staghorn's, which is
   * by far the most triangles. All but the heads are drawn from further off still by a few shapes
   * that their kinds share (coral-from-afar.ts).
   */
  simpler?: BufferGeometry[];
}

/** How finely each is cut: near the eye, some way off and, for a head, far off. */
const HEAD_CUTS = { closeUp: 28, usual: 12, fromAfar: 5 };
const BOULDER_CUTS = { closeUp: 15, usual: 8 };
/** And the many small mounds, cushions and lumps of rubble. */
const SMALL_CUTS = { closeUp: 9, usual: 3 };

/**
 * Every coral model. Each has a stream of chance of its own, by its name, so that a model's finer
 * and simpler shapes are the same coral, and changing one changes no other.
 */
export function createCoralShapes(randomStream: RandomStreams): Record<CoralKind, CoralShapes> {
  const models = (
    kind: CoralKind,
    make: (random: Random, index: number) => BufferGeometry,
  ): BufferGeometry[] =>
    Array.from({ length: coralKinds[kind].shapes }, (_, index) =>
      make(randomStream(`coral shape ${kind} ${index}`), index),
    );
  const boulders = (cuts: number) =>
    models('brain', (random, index) =>
      boulderCoral(random, BOULDERS[index % BOULDERS.length], cuts),
    );
  const smallBoulders = (cuts: number) =>
    models('smallBrain', (random, index) =>
      boulderCoral(random, SMALL_BOULDERS[index % SMALL_BOULDERS.length], cuts),
    );

  return {
    head: {
      closeUp: models('head', (random) => coralHead(random, HEAD_CUTS.closeUp)),
      usual: models('head', (random) => coralHead(random, HEAD_CUTS.usual)),
      simpler: models('head', (random) => coralHead(random, HEAD_CUTS.fromAfar)),
    },
    rubble: {
      closeUp: models('rubble', (random) => rubbleLump(random, SMALL_CUTS.closeUp)),
      usual: models('rubble', (random) => rubbleLump(random, SMALL_CUTS.usual)),
    },
    brain: {
      closeUp: boulders(BOULDER_CUTS.closeUp),
      usual: boulders(BOULDER_CUTS.usual),
    },
    bush: {
      closeUp: models('bush', (random) => bushyCoral(random, WARTY, BUSH_NEAR)),
      usual: models('bush', (random) => bushyCoral(random, WARTY, BUSH_FURTHER)),
    },
    stag: {
      usual: models('stag', (random) => staghornCoral(random, WARTY, STAGHORN_NEAR)),
      simpler: models('stag', (random) => staghornCoral(random, WARTY, STAGHORN_FURTHER)),
    },
    // (of one plate, of two and of three)
    table: {
      closeUp: models('table', (random, index) =>
        tableCoral(
          random,
          index + 1,
          FAINTLY_WARTY,
          randomStream(`coral branchlets table ${index}`),
        ),
      ),
      usual: models('table', (random, index) => tableCoral(random, index + 1, BRANCHLETS)),
    },
    knob: {
      closeUp: models('knob', (random) => cauliflowerCoral(random, WARTY, BLADES_NEAR)),
      usual: models('knob', (random) => cauliflowerCoral(random, WARTY, BLADES_FURTHER)),
    },
    smallKnob: {
      closeUp: models('smallKnob', (random) => cauliflowerCoral(random, WARTY, BLADES_OF_SMALL)),
      usual: models('smallKnob', (random) => simpleBushyCoral(random, WARTY, SMALL_CUTS.usual)),
    },
    smallBrain: {
      closeUp: smallBoulders(SMALL_CUTS.closeUp),
      usual: smallBoulders(SMALL_CUTS.usual),
    },
    clam: {
      closeUp: CLAM_MANTLES.map((mantle) => giantClam(mantle, CLAM_NEAR)),
      usual: CLAM_MANTLES.map((mantle) => giantClam(mantle, CLAM_FURTHER)),
    },
  };
}
