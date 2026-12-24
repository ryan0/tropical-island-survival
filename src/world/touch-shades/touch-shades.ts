import {
  BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  LatheGeometry,
  LinearFilter,
  LuminanceFormat,
  Matrix4,
  Mesh,
  MultiplyBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  type IUniform,
  type Scene,
} from 'three';
import type { SeaReach } from '../../sea/sea-reach';
import { glslFloat, glslVec2, glslVec3 } from '../../shaders/defines';
import { worldConfig } from '../world-config';
import { cutterOfGround, type Level } from './cut-from-ground';
import { shadeUnder, type ShadeExtent } from './shade-under-model';
import { touchShadesConfig as config } from './touch-shades-config';
import fragmentShader from './touch-shades.frag.glsl';
import vertexShader from './touch-shades.vert.glsl';

// A thing lying on sand hides part of the sky from the sand beside it, sun or no sun, and without
// that dark line round its foot it lies on the picture and not on the beach. Each model's shade is
// worked out once, and every thing of that model has a card of it on the ground under it: all the
// cards are one still mesh, drawn once, and cost the ground's own shader nothing.
//
// This owns the dark at the foot of every hard thing that lies or stands on the ground: nuts,
// lumps, stumps, wood, the beach's finds, and the trunks of palms and trees. The shade under low leaves and tussocks
// and round the rocks is the tree-cover map's (tree-cover-map.ts), and so is the litter at a
// trunk's foot: its dots are too coarse for a line at the bark.

/** A hard thing that touches the ground, as it is drawn. */
export interface TouchingThing {
  shape: BufferGeometry;
  matrix: Matrix4;
  /** The height in the model that is level with the ground: it is set so far into it. */
  groundAt: number;
  /** This share of its shade is drawn, the same for all of one model: all of it unless said. */
  shareOfShade?: number;
}

export interface TouchShadesDependencies {
  scene: Scene;
  things: readonly TouchingThing[];
  /** Where palms' trunks enter the ground, and how thick they are there (m). */
  palmFeet: readonly { x: number; z: number; radius: number }[];
  /** The ground as it is drawn: the cards are cut from its triangles. */
  groundAsDrawn: BufferGeometry;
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

/** A model's shade, and which of the sheet's pictures it is. */
interface ShadeOfModel {
  extent: ShadeExtent;
  row: number;
  column: number;
}

/** A card reaches no further than this from where its thing stands (m). */
const CARD_REACHES = 8;

function eastOf({ matrix }: TouchingThing): number {
  return matrix.elements[12];
}

export function createTouchShades(dependencies: TouchShadesDependencies): void {
  const { scene, palmFeet, seaReach, uniforms } = dependencies;
  const cutFromGround = cutterOfGround(dependencies.groundAsDrawn);
  const { across, down, inARow } = config.picture;
  const scale = new Vector3();
  const place = new Vector3();

  const foot = palmFoot();
  const things: TouchingThing[] = [
    ...dependencies.things,
    ...palmFeet.map(({ x, z, radius }) => ({
      shape: foot,
      matrix: new Matrix4().makeScale(radius, radius, radius).setPosition(x, 0, z),
      groundAt: 0,
    })),
  ].sort((a, b) => eastOf(a) - eastOf(b));
  const shapes = new Map(things.map((thing) => [thing.shape, thing]));
  const rows = Math.ceil(shapes.size / inARow);
  const sheet = new Uint8Array(across * inARow * down * rows);
  const shades = new Map<BufferGeometry, ShadeOfModel>();
  for (const [shape, { matrix, groundAt, shareOfShade = 1 }] of shapes) {
    const { shade, extent } = shadeUnder(shape, groundAt, scale.setFromMatrixScale(matrix).x);
    const column = shades.size % inARow;
    const row = Math.floor(shades.size / inARow);
    for (let dot = 0; dot < shade.length; dot++) {
      const x = column * across + (dot % across);
      const y = row * down + Math.floor(dot / across);
      sheet[y * across * inARow + x] = Math.round(255 * shade[dot] * shareOfShade);
    }
    shades.set(shape, { extent, row, column });
  }

  const positions: number[] = [];
  const onSheet: number[] = [];
  const cornerOrder: number[] = [];

  function layCard({ matrix, groundAt }: TouchingThing, model: ShadeOfModel): void {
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

  // Where each thing stands from west to east, and where its card's corners begin in the order.
  const standsEast = Float32Array.from(things, eastOf);
  const beginsAt = new Uint32Array(things.length + 1);
  things.forEach((thing, i) => {
    const model = shades.get(thing.shape);
    if (model !== undefined) layCard(thing, model);
    beginsAt[i + 1] = cornerOrder.length;
  });
  /** How many of the things stand west of a line. */
  function countWestOf(x: number): number {
    let least = 0;
    let most = standsEast.length;
    while (least < most) {
      const middle = (least + most) >> 1;
      if (standsEast[middle] < x) least = middle + 1;
      else most = middle;
    }
    return least;
  }

  const cards = new BufferGeometry();
  cards.setAttribute('position', new Float32BufferAttribute(positions, 3));
  cards.setAttribute('uv', new Float32BufferAttribute(onSheet, 2));
  cards.setIndex(cornerOrder);
  const picture = new DataTexture(sheet, across * inARow, down * rows, LuminanceFormat);
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearFilter;
  picture.needsUpdate = true;
  const mesh = new Mesh(
    cards,
    new ShaderMaterial({
      uniforms: {
        uShades: { value: picture },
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
    }),
  );
  mesh.name = 'touch shades';
  // On the ground, before the sea and whatever else is seen through.
  mesh.renderOrder = 1;
  // Of all the atoll's cards only the strip from north to south that the eye may see is drawn.
  const eye = uniforms.uCameraPosition as IUniform<Vector3>;
  mesh.onBeforeRender = () => {
    const seenTo = config.seenWithin[1] + CARD_REACHES;
    const from = beginsAt[countWestOf(eye.value.x - seenTo)];
    cards.setDrawRange(from, beginsAt[countWestOf(eye.value.x + seenTo)] - from);
  };
  scene.add(mesh);
}
