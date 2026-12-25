import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type IUniform,
} from 'three';
import { changeShader } from '../../core/changed-shaders';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { staysOnLand } from '../../sea/under-water-picture';
import { comingInFromAfar, DISSOLVES_OVER, SHOWN_BEYOND_ATTRIBUTE } from '../dissolving';
import { drawnInTurn } from '../nearest-first';
import { withCornersShared } from '../shared-corners';
import type { ViewToSpare } from '../view-to-spare';

// A bush or a small tree is drawn only within some distance (plants-config.ts, `shownWithin`),
// and beyond it there was nothing: a far shore "can look odd/barren that there are no bushes",
// and it was "odd too to see them appear/disappear if watching far shore" (Ryan, 7 December
// 2026). Beyond that distance each stands as a mound of some twenty triangles in its kind's colour
// from afar. A mound comes in through the same stipple its plant's square goes out by
// (dissolving.ts), so one takes the other's place dot by dot. The mounds of every kind are one
// mesh, filled as the eye moves with those that are in view and past where they begin. (In squares
// of ground 90 m wide, a square with any in view was drawn whole: on the beach nine mounds in ten, and
// from the water four in five, stood beside the view or too near, and were drawn at no size.)

/** A mound has so many sides, and one ring of corners between its foot and its top, this far up it. */
const SIDES = 7;
const SHOULDER = { up: 0.62, out: 0.8 };
/** No two of its corners stand quite alike: by so much of its reach, and of its shoulder's height. */
const UNEVEN = { out: 0.16, up: 0.14 };
/** How light its top, its shoulder and its foot are beside its colour: a bush is darker under. */
const LIT = { top: 1, shoulder: 0.92, foot: 0.6 };

/** A mound a metre high on a foot a metre in reach: its top, a ring at its shoulder and one at its foot. */
function createMound(): BufferGeometry {
  const places: number[] = [];
  const faces: number[] = [];
  const colours: number[] = [];
  const corner = (round: number, up: number, out: number, lit: number): void => {
    const x = Math.cos(round) * out;
    const z = Math.sin(round) * out;
    places.push(x, up, z);
    // (rounded: it faces out and up as a ball's skin does there)
    const length = lengthOfSides(x, up * 0.8 + 0.2, z) || 1;
    faces.push(x / length, (up * 0.8 + 0.2) / length, z / length);
    colours.push(lit, lit, lit);
  };
  // (each corner by its own number, so that the two triangles that meet at it agree)
  const uneven = (which: number, turn: number) => Math.sin(which * 2.7 + turn);
  const shoulder = (which: number): [number, number, number, number] => [
    (which / SIDES) * FULL_TURN,
    SHOULDER.up * (1 + UNEVEN.up * uneven(which, 0.4)),
    SHOULDER.out * (1 + UNEVEN.out * uneven(which, 1.9)),
    LIT.shoulder,
  ];
  const foot = (which: number): [number, number, number, number] => [
    (which / SIDES) * FULL_TURN,
    0,
    1 + UNEVEN.out * uneven(which, 3.1),
    LIT.foot,
  ];
  for (let side = 0; side < SIDES; side++) {
    const next = (side + 1) % SIDES;
    // The top's own triangle, then the two between shoulder and foot.
    corner(((side + 0.5) / SIDES) * FULL_TURN, 1, 0, LIT.top);
    corner(...shoulder(next));
    corner(...shoulder(side));
    corner(...shoulder(side));
    corner(...shoulder(next));
    corner(...foot(next));
    corner(...shoulder(side));
    corner(...foot(next));
    corner(...foot(side));
  }
  const mound = new BufferGeometry();
  mound.setAttribute('position', new Float32BufferAttribute(places, 3));
  mound.setAttribute('normal', new Float32BufferAttribute(faces, 3));
  mound.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return mound;
}

/** One plant as it stands from afar. */
export interface FarPlant {
  x: number;
  /** The height its leaves begin at and the height they end at (m, in the world). */
  from: number;
  to: number;
  z: number;
  /** How far its leaves reach from its middle (m). */
  reach: number;
  colour: Color;
  /** It is drawn as itself within this far of the eye (m), and as its mound beyond. */
  shownBeyond: number;
}

/**
 * A mound's skin as leaves: mottled light and dark in clumps so many metres across, and ragged
 * at its outline, where the clumps stand against the sky. (Smooth, a far shore's bushes were
 * "dark green balls", 22 December 2026; and with clumps three quarters of a metre across they
 * still were, since many a bush is only twice that.) It is the dark gaps between them that are
 * eaten away there: with the clumps in the light eaten, every far bush had a black rim. `raggedBy` is how far in from its outline it
 * is eaten, and `between` which of the noise's values are a dark gap and a clump in the light.
 */
const CLUMPS = {
  across: 0.2,
  between: [0.3, 0.7],
  darkest: 0.55,
  lightest: 1.55,
  raggedBy: 0.75,
} as const;

/** Has the mounds' material draw them as heaps of leaves. */
function inClumpsOfLeaves(material: MeshLambertMaterial, cameraPosition: IUniform): void {
  changeShader(material, (shader) => {
    shader.uniforms.uCameraPosition = cameraPosition;
    shader.vertexShader =
      'varying vec3 vOnMound;\nvarying float vSquareOn;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        [
          '#include <project_vertex>',
          ' vOnMound = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;',
          ' vec3 mounds = normalize( mat3( instanceMatrix ) * normal );',
          ' vSquareOn = dot( mounds, normalize( uCameraPosition - vOnMound ) );',
        ].join('\n'),
      );
    shader.fragmentShader =
      [
        'varying vec3 vOnMound;',
        'varying float vSquareOn;',
        'float clumpAt( vec3 at ) { return fract( sin( dot( at, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.55 ); }',
        'float clumps( vec3 at ) {',
        ' vec3 low = floor( at ); vec3 on = fract( at ); on = on * on * ( 3.0 - 2.0 * on );',
        ' vec2 no = vec2( 0.0, 1.0 );',
        ' vec4 four = mix(',
        '  vec4( clumpAt( low ), clumpAt( low + no.yxx ), clumpAt( low + no.xyx ), clumpAt( low + no.yyx ) ),',
        '  vec4( clumpAt( low + no.xxy ), clumpAt( low + no.yxy ), clumpAt( low + no.xyy ), clumpAt( low + no.yyy ) ), on.z );',
        ' vec2 two = mix( four.xz, four.yw, on.x );',
        ' return mix( two.x, two.y, on.y );',
        '}',
        '',
      ].join('\n') +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        [
          '#include <color_fragment>',
          `float clump = smoothstep( ${CLUMPS.between[0].toFixed(2)}, ${CLUMPS.between[1].toFixed(2)}, clumps( vOnMound / ${CLUMPS.across.toFixed(2)} ) );`,
          `if ( vSquareOn < ${CLUMPS.raggedBy.toFixed(2)} * ( 1.0 - clump ) ) discard;`,
          `diffuseColor.rgb *= mix( ${CLUMPS.darkest.toFixed(2)}, ${CLUMPS.lightest.toFixed(2)}, clump );`,
        ].join('\n'),
      );
  });
}

export interface FarShapes {
  add(plant: FarPlant): void;
  /** Made once, when all are planted. */
  build(cameraPosition: IUniform, dotsOfView: IUniform): FarMounds;
}

export interface FarMounds {
  mesh: InstancedMesh;
  /** Once a frame: picks out the mounds that show from `eye`. */
  update(eye: Vector3, view: ViewToSpare): void;
}

// The mounds are picked out again after so much of the eye's way (m): one that comes in is taken that much early.
const PICKED_AGAIN_AFTER = 0.5;
const NUMBERS_IN_A_MATRIX = 16;

function createMounds(plants: readonly FarPlant[], material: MeshLambertMaterial): FarMounds {
  const shape = withCornersShared(createMound());
  const mesh = new InstancedMesh(shape, material, plants.length);
  const shownBeyond = new InstancedBufferAttribute(new Float32Array(plants.length), 1);
  shape.setAttribute(SHOWN_BEYOND_ATTRIBUTE, shownBeyond);
  const placed = new Matrix4();
  const place = new Vector3();
  const turned = new Quaternion();
  const size = new Vector3();
  const UP = new Vector3(0, 1, 0);
  plants.forEach((plant, which) => {
    place.set(plant.x, plant.from, plant.z);
    // (each turned its own way: six-sided, all alike, they were a row of nuts)
    turned.setFromAxisAngle(UP, (which * 2.399) % FULL_TURN);
    size.set(plant.reach, plant.to - plant.from, plant.reach);
    mesh.setMatrixAt(which, placed.compose(place, turned, size));
    mesh.setColorAt(which, plant.colour);
  });
  const colours = mesh.instanceColor as InstancedBufferAttribute;
  const allMatrices = Float32Array.from(mesh.instanceMatrix.array);
  const allColours = Float32Array.from(colours.array);
  const reaches = plants.map(({ from, to, reach }) =>
    lengthOfSides(reach * (1 + UNEVEN.out), (to - from) / 2),
  );
  const held = [mesh.instanceMatrix, colours, shownBeyond];
  for (const attribute of held) attribute.setUsage(DynamicDrawUsage);
  // (its instances are wherever the eye looks: three.js cannot know its bounds)
  mesh.frustumCulled = false;
  mesh.name = 'plants from afar';
  mesh.matrixAutoUpdate = false;
  staysOnLand(mesh);

  const pickedFrom = new Vector3(Infinity, Infinity, Infinity);
  return {
    mesh,
    update(eye, view) {
      if (!view.hasChanged && eye.distanceTo(pickedFrom) < PICKED_AGAIN_AFTER) return;

      pickedFrom.copy(eye);
      let count = 0;
      let nearest = Infinity;
      plants.forEach((plant, which) => {
        const distance = lengthOfSides(plant.x - eye.x, plant.z - eye.z);
        if (distance < plant.shownBeyond - DISSOLVES_OVER - PICKED_AGAIN_AFTER) return;
        if (!view.maySee(plant.x, (plant.from + plant.to) / 2, plant.z, reaches[which])) return;
        nearest = Math.min(nearest, distance);
        copyNumbers(allMatrices, which, mesh.instanceMatrix.array, count, NUMBERS_IN_A_MATRIX);
        copyNumbers(allColours, which, colours.array, count, 3);
        shownBeyond.setX(count, plant.shownBeyond);
        count++;
      });
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.renderOrder = drawnInTurn(nearest);
      for (const attribute of held) {
        attribute.updateRange.count = count * attribute.itemSize;
        attribute.needsUpdate = true;
      }
    },
  };
}

function copyNumbers(
  from: ArrayLike<number>,
  which: number,
  into: ArrayLike<number>,
  at: number,
  each: number,
): void {
  for (let i = 0; i < each; i++) (into as number[])[at * each + i] = from[which * each + i];
}

export function createFarShapes(): FarShapes {
  const plants: FarPlant[] = [];
  return {
    add(plant) {
      plants.push({ ...plant, colour: plant.colour.clone() });
    },
    build(cameraPosition, dotsOfView) {
      const material = new MeshLambertMaterial({ vertexColors: true });
      inClumpsOfLeaves(material, cameraPosition);
      comingInFromAfar(material, cameraPosition, dotsOfView);
      return createMounds(plants, material);
    },
  };
}
