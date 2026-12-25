import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshLambertMaterial,
  type Scene,
} from 'three';
import { mix, smoothstep } from '../../core/maths';
import { within, type Random } from '../../core/random';
import { staysOnLand } from '../../sea/under-water-picture';
import { createKeptGroundHeight } from '../../world/kept-ground-height';
import type { GroundHeight, Point } from '../../world/landmarks';
import { ANY_DIRECTION, mustFindPlace, squareAround } from '../../world/placing';
import { lightLeavesFromBothSides } from '../../world/plants/leaf-light';
import type { StandingRoom } from '../../world/standing-room';
import { paintButterflies, whereAButterflyIs } from './butterfly-picture';
import { butterfliesConfig as config } from './butterflies-config';

// The butterflies about the home islet. They are one mesh, whose corners are worked out afresh
// each frame: two wings to each, hinged along its body.

export interface ButterfliesDependencies {
  scene: Scene;
  random: Random;
  groundHeight: GroundHeight;
  /** What stands where: they fly over the scrub and not through it. */
  standingRoom: StandingRoom;
  /** The middle of the home islet. */
  home: Point;
}

export interface Butterflies {
  /** `daylight` is 0 at night and 1 in full day. */
  update(time: number, daylight: number): void;
}

interface Butterfly {
  /** The spot it wanders about. */
  x: number;
  z: number;
  phase: number;
  /** Its own multiple of the pace it wanders at. */
  paceVariation: number;
  climb: number;
  wingPace: number;
  /** How far one wing reaches (m). */
  wing: number;
  /** It goes down into the scrub for the night as the daylight falls to this. */
  downAtDaylight: number;
}

// A butterfly is drawn pointing at where it will be this much later.
const SECONDS_AHEAD = 0.1;
const WINGS = 2;
const CORNERS_OF_A_WING = 4;

/** The mesh all the butterflies are: its corners' places in the picture are set, and where they are is not yet. */
function createWings(kinds: readonly number[]): BufferGeometry {
  const corners = kinds.length * WINGS * CORNERS_OF_A_WING;
  const inThePicture: number[] = [];
  const order: number[] = [];
  for (const [butterfly, kind] of kinds.entries()) {
    const { left, right, foot, top } = whereAButterflyIs(kind);
    for (let wing = 0; wing < WINGS; wing++) {
      // (by the body behind and before, then at the wing's end behind and before)
      inThePicture.push(left, foot, left, top, right, foot, right, top);
      const first = (butterfly * WINGS + wing) * CORNERS_OF_A_WING;
      order.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
  }
  const shape = new BufferGeometry();
  for (const name of ['position', 'normal']) {
    const attribute = new BufferAttribute(new Float32Array(corners * 3), 3);
    attribute.setUsage(DynamicDrawUsage);
    shape.setAttribute(name, attribute);
  }
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(inThePicture), 2));
  shape.setIndex(order);
  return shape;
}

export function createButterflies(dependencies: ButterfliesDependencies): Butterflies {
  const { scene, random, groundHeight, standingRoom, home } = dependencies;
  const { roundScrub, scrubBeginsBelow } = config;
  /** The height of the ground, or of the top of the scrub on it. (Kept, as the ground's is: they ask for it each frame.) */
  const scrubHeight = createKeptGroundHeight(
    (x, z) => groundHeight(x, z) + standingRoom.leavesOver(x, z, roundScrub, scrubBeginsBelow),
  );
  const kinds = Array.from(
    { length: config.count },
    (_, i) => config.kinds[i % config.kinds.length],
  );
  const shape = createWings(kinds);
  const mesh = new Mesh(
    shape,
    lightLeavesFromBothSides(
      new MeshLambertMaterial({
        map: new CanvasTexture(paintButterflies()),
        alphaTest: 0.5,
        side: DoubleSide,
      }),
      'butterflies',
    ),
  );
  mesh.name = 'butterflies';
  mesh.receiveShadow = true;
  // (its corners move: three.js would hide it by where they were first)
  mesh.frustumCulled = false;
  staysOnLand(mesh);
  scene.add(mesh);
  const positions = shape.getAttribute('position') as BufferAttribute;
  const normals = shape.getAttribute('normal') as BufferAttribute;

  const butterflies: Butterfly[] = [];
  for (let i = 0; i < config.count; i++) {
    const place = mustFindPlace(
      'a butterfly',
      random,
      groundHeight,
      squareAround(home, config.reachFromHome),
      config.tries,
      (height) => height > config.lowestGround,
    );
    butterflies.push({
      x: place.x,
      z: place.z,
      phase: within(random, ANY_DIRECTION),
      paceVariation: within(random, config.paceVariation),
      climb: within(random, config.climb),
      wingPace: within(random, config.wingPace),
      wing: config.wing[kinds[i]],
      downAtDaylight: mix(...config.downAtDaylight, i / (config.count - 1)),
    });
  }

  const spot = { x: 0, z: 0 };

  function findSpot(butterfly: Butterfly, time: number): void {
    const { x, z, phase, paceVariation } = butterfly;
    spot.x =
      x +
      3 * Math.sin(0.31 * time * paceVariation + phase) +
      1.5 * Math.sin(0.77 * time + phase * 2);
    spot.z =
      z + 3 * Math.cos(0.23 * time * paceVariation + phase) + 1.5 * Math.cos(0.6 * time + phase);
  }

  return {
    update(time, daylight) {
      mesh.visible = daylight > config.downAtDaylight[0];
      if (!mesh.visible) return;
      for (let i = 0; i < butterflies.length; i++) {
        const butterfly = butterflies[i];
        const { phase, downAtDaylight } = butterfly;
        // (as it goes down it folds away among the leaves, and none is there and then not)
        const flies = smoothstep(0, config.goesDownOver, daylight - downAtDaylight);
        const wing = butterfly.wing * Math.min(1, 2 * flies);
        findSpot(butterfly, time);
        const { x, z } = spot;
        findSpot(butterfly, time + SECONDS_AHEAD);
        const [aheadX, aheadZ] = [spot.x - x, spot.z - z];
        const goes = Math.sqrt(aheadX * aheadX + aheadZ * aheadZ) || 1;
        const [headX, headZ] = [aheadX / goes, aheadZ / goes];
        const y =
          scrubHeight(x, z) +
          flies *
            (config.lowestFlight +
              butterfly.climb * (0.5 + 0.5 * Math.sin(0.4 * time + phase)) +
              0.15 * Math.sin(5 * time + phase));
        // It beats its wings in bursts, and between them glides with them half raised.
        const beats = 0.55 + 0.45 * Math.sin(1.3 * time + 2 * phase);
        const raised = 0.4 + 0.95 * beats * Math.sin(time * butterfly.wingPace + phase);
        const [out, up] = [Math.cos(raised), Math.sin(raised)];
        for (let each = 0; each < WINGS; each++) {
          const side = each === 0 ? 1 : -1;
          // (level and to its right, or its left)
          const [asideX, asideZ] = [-headZ * side, headX * side];
          for (let corner = 0; corner < CORNERS_OF_A_WING; corner++) {
            const reaches = corner < 2 ? 0 : wing;
            const ahead = (corner % 2 === 0 ? -0.5 : 0.5) * wing;
            const at = (i * WINGS + each) * CORNERS_OF_A_WING + corner;
            positions.setXYZ(
              at,
              x + headX * ahead + asideX * out * reaches,
              y + up * reaches,
              z + headZ * ahead + asideZ * out * reaches,
            );
            normals.setXYZ(at, -asideX * up, out, -asideZ * up);
          }
        }
      }
      positions.needsUpdate = true;
      normals.needsUpdate = true;
    },
  };
}
