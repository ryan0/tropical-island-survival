import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Matrix4,
  Mesh,
  MultiplyBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  type IUniform,
  type Scene,
  type Texture,
} from 'three';
import { lengthOfSides } from '../../core/maths';
import type { SeaReach } from '../../sea/sea-reach';
import { glslFloat, glslVec2, glslVec3 } from '../../shaders/defines';
import { worldConfig } from '../world-config';
import type { CutFromGround, Level } from './cut-from-ground';
import { createShadeSheet, type ShadeSheet, type TouchingThing } from './shade-sheet';
import { touchShadesConfig as config } from './touch-shades-config';
import fragmentShader from './touch-shades.frag.glsl';
import vertexShader from './touch-shades.vert.glsl';

// A thing lying on sand hides part of the sky from the sand beside it, sun or no sun, and without
// that dark line round its foot it lies on the picture and not on the beach. Each model's shade is
// worked out once, and every thing of that model has a card of it on the ground under it: all the
// cards are one still mesh, drawn once, and cost the ground's own shader nothing.
//
// This owns the dark at the foot of every hard thing that lies or stands on the ground: nuts,
// lumps, stumps, wood, the beach's finds, and the trunks of palms and trees. The shade under low
// leaves and tussocks and round the rocks is the tree-cover map's (tree-cover-map.ts), and so is the
// litter at a trunk's foot: its dots are too coarse for a line at the bark.

export type { TouchingThing };

export interface TouchShadesDependencies {
  scene: Scene;
  things: readonly TouchingThing[];
  /** Where palms' trunks enter the ground, and how thick they are there (m). */
  palmFeet: readonly { x: number; z: number; radius: number }[];
  /** Cuts each card out of the ground's own triangles. */
  cutFromGround: CutFromGround;
  /** What the sea may reach has no card: wet sand takes the water's shine, and the sea lies over it. */
  seaReach: SeaReach;
  uniforms: Record<string, IUniform>;
}

// A palm's trunk from the ground up, by the radius of its foot: how high, how thick.
const PALM_FOOT: readonly (readonly [height: number, radius: number])[] = [
  [0, 1.12],
  [0.5, 0.85],
  [1.2, 0.62],
  [3.2, 0.52],
];

function palmFoot(): BufferGeometry {
  return new LatheGeometry(
    PALM_FOOT.map(([height, radius]) => new Vector2(radius, height)),
    16,
  );
}

/** A card reaches no further than this from where its thing stands (m). */
const CARD_REACHES = 8;

function eastOf({ matrix }: TouchingThing): number {
  return matrix.elements[12];
}

/** The cards of all the things, from west to east, in one mesh's corners. */
interface Cards {
  shape: BufferGeometry;
  /** Where in the order of corners the cards of the things begin that stand east of a line. */
  beginEastOf(x: number): number;
}

function layCards(
  thingsFromTheWest: readonly TouchingThing[],
  { shades, rows }: ShadeSheet,
  cutFromGround: CutFromGround,
  seaReach: SeaReach,
): Cards {
  const { inARow } = config.picture;
  const positions: number[] = [];
  const onSheet: number[] = [];
  const cornerOrder: number[] = [];
  const place = new Vector3();

  function layCard({ shape, matrix, groundAt }: TouchingThing): void {
    const model = shades.get(shape);
    if (model === undefined) return;
    const { fromX, toX, fromZ, toZ } = model.extent;
    const levelAt = (x: number, z: number): Level => {
      place.set(x, groundAt, z).applyMatrix4(matrix);
      return [place.x, place.z];
    };
    const [x, z] = levelAt(fromX, fromZ);
    const [endX, endZ] = levelAt(toX, fromZ);
    const [sideX, sideZ] = levelAt(fromX, toZ);
    const long: Level = [endX - x, endZ - z];
    const wide: Level = [sideX - x, sideZ - z];
    const pieces = cutFromGround([x, z], long, wide);
    const lowest = Math.min(...pieces.flat().map(([, , height]) => height));
    if (lowest < seaReach.clearAbove(x, z)) return;

    for (const piece of pieces) {
      const first = positions.length / 3;
      piece.forEach(([along, aside, height], i) => {
        positions.push(
          x + long[0] * along + wide[0] * aside,
          height + config.aboveGround,
          z + long[1] * along + wide[1] * aside,
        );
        onSheet.push((model.column + along) / inARow, (model.row + aside) / rows);
        if (i > 1) cornerOrder.push(first, first + i - 1, first + i);
      });
    }
  }

  const standsEast = Float32Array.from(thingsFromTheWest, eastOf);
  const beginsAt = new Uint32Array(thingsFromTheWest.length + 1);
  thingsFromTheWest.forEach((thing, i) => {
    layCard(thing);
    beginsAt[i + 1] = cornerOrder.length;
  });

  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(onSheet, 2));
  shape.setIndex(cornerOrder);
  return {
    shape,
    beginEastOf(x) {
      let least = 0;
      let most = standsEast.length;
      while (least < most) {
        const middle = (least + most) >> 1;
        if (standsEast[middle] < x) least = middle + 1;
        else most = middle;
      }
      return beginsAt[least];
    },
  };
}

function createCardMaterial(shades: Texture, uniforms: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uShades: { value: shades },
      uDaylight: uniforms.uDaylight,
      uCameraPosition: uniforms.uCameraPosition,
      uTreeCover: uniforms.uTreeCover,
    },
    defines: {
      SEEN_WITHIN: glslVec2(...config.seenWithin),
      IN_FULL_SHADE: glslVec3(...config.inFullShade),
      SHARE_BY_NIGHT: glslFloat(config.shareByNight),
      SHARE_IN_DEEP_SHADE: glslFloat(config.shareInDeepShade),
      TREE_COVER_SPAN: glslFloat(worldConfig.treeCoverMap.span),
    },
    blending: MultiplyBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
    // Drawn on the ground they lie on, never behind it.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader,
    fragmentShader,
  });
}

export function createTouchShades(dependencies: TouchShadesDependencies): void {
  const { scene, palmFeet, seaReach, uniforms, cutFromGround } = dependencies;
  const foot = palmFoot();
  const things: TouchingThing[] = [
    ...dependencies.things,
    ...palmFeet.map(({ x, z, radius }) => ({
      shape: foot,
      matrix: new Matrix4().makeScale(radius, radius, radius).setPosition(x, 0, z),
      groundAt: 0,
    })),
  ].sort((a, b) => eastOf(a) - eastOf(b));

  const sheet = createShadeSheet(things);
  const cards = layCards(things, sheet, cutFromGround, seaReach);
  const mesh = new Mesh(cards.shape, createCardMaterial(sheet.picture, uniforms));
  mesh.name = 'touch shades';
  // On the ground, before the sea and whatever else is seen through.
  mesh.renderOrder = 1;
  // Of all the atoll's cards only the strip from north to south that the eye may see is drawn, and from
  // out at sea, further off than any is seen from, none.
  const eye = uniforms.uCameraPosition as IUniform<Vector3>;
  const seenTo = config.seenWithin[1] + CARD_REACHES;
  const furthestOut = Math.max(
    ...things.map(({ matrix }) => lengthOfSides(matrix.elements[12], matrix.elements[14])),
  );
  mesh.onBeforeRender = () => {
    if (lengthOfSides(eye.value.x, eye.value.z) > furthestOut + seenTo) {
      cards.shape.setDrawRange(0, 0);
      return;
    }
    const from = cards.beginEastOf(eye.value.x - seenTo);
    cards.shape.setDrawRange(from, cards.beginEastOf(eye.value.x + seenTo) - from);
  };
  scene.add(mesh);
}
