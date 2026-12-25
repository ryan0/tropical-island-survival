import {
  Box3,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Sphere,
  Vector3,
  type IUniform,
} from 'three';
import { FULL_TURN, lengthOfSides } from '../../core/maths';
import { comingInFromAfar, SHOWN_BEYOND_ATTRIBUTE } from '../dissolving';
import { withCornersShared } from '../shared-corners';

// A bush or a small tree is drawn only within some distance (plants-config.ts, `shownWithin`),
// and beyond it there was nothing: a far shore "can look odd/barren that there are no bushes",
// and it was "odd too to see them appear/disappear if watching far shore" (Ryan, 7 December
// 2026). Beyond that distance each stands as a mound of some twenty triangles in its kind's colour
// from afar, the mounds of every kind together in squares, so that those behind the eye are left
// out. A mound comes in through the
// same stipple its plant's square goes out by (dissolving.ts), so one takes the other's place
// dot by dot; nearer than that it is drawn at no size.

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

/** The mounds stand in squares this wide (m). */
const SQUARE = 90;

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
  material.onBeforeCompile = (shader) => {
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
  };
}

export interface FarShapes {
  add(plant: FarPlant): void;
  /** A mesh for each square that has plants in it: made once, when all are planted. */
  build(cameraPosition: IUniform, dotsOfView: IUniform): InstancedMesh[];
}

/** The mounds of one square's plants. */
function createSquare(
  plants: readonly FarPlant[],
  mound: BufferGeometry,
  material: MeshLambertMaterial,
): InstancedMesh {
  // (the mound's own corners, shared by every square, beside what is this square's alone)
  const shape = new BufferGeometry();
  shape.setIndex(mound.getIndex());
  for (const [name, attribute] of Object.entries(mound.attributes)) {
    shape.setAttribute(name, attribute);
  }
  const mesh = new InstancedMesh(shape, material, plants.length);
  const shownBeyond = new Float32Array(plants.length);
  const covers = new Box3();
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
    shownBeyond[which] = plant.shownBeyond;
    const reach = plant.reach * (1 + UNEVEN.out);
    covers.expandByPoint(place.set(plant.x - reach, plant.from, plant.z - reach));
    covers.expandByPoint(place.set(plant.x + reach, plant.to, plant.z + reach));
  });
  shape.setAttribute(SHOWN_BEYOND_ATTRIBUTE, new InstancedBufferAttribute(shownBeyond, 1));
  // (three.js leaves a mesh out by its shape's sphere: this one's is round all its plants. It
  // leaves out no mesh of instances until it is told to.)
  shape.boundingSphere = covers.getBoundingSphere(new Sphere());
  mesh.frustumCulled = true;
  mesh.name = 'plants from afar';
  // (it stands still: what sorts the scene by whether a thing stands clear of the sea then
  // asks it of every mound, as of a square of plants, and leaves the mesh out of the picture
  // of what is under the sea: under-water-picture.ts)
  mesh.matrixAutoUpdate = false;
  return mesh;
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
      const mound = withCornersShared(createMound());
      const squares = new Map<string, FarPlant[]>();
      for (const plant of plants) {
        const square = `${Math.floor(plant.x / SQUARE)} ${Math.floor(plant.z / SQUARE)}`;
        const others = squares.get(square);
        if (others) others.push(plant);
        else squares.set(square, [plant]);
      }
      return [...squares.values()].map((itsPlants) => createSquare(itsPlants, mound, material));
    },
  };
}
