import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
  type IUniform,
} from 'three';
import { FULL_TURN } from '../../core/maths';
import { comingInFromAfar, SHOWN_BEYOND_ATTRIBUTE } from '../dissolving';
import { withCornersShared } from '../shared-corners';

// A bush or a small tree is drawn only within some distance (plants-config.ts, `shownWithin`),
// and beyond it there was nothing: a far shore "can look odd/barren that there are no bushes",
// and it was "odd too to see them appear/disappear if watching far shore" (Ryan, 7 December
// 2026). Beyond that distance each stands as a mound of some twenty triangles in its kind's colour
// from afar, the mounds of every kind in one mesh and one draw. A mound comes in through the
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
    const length = Math.hypot(x, up * 0.8 + 0.2, z) || 1;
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

export interface FarShapes {
  add(plant: FarPlant): void;
  /** The mesh of every plant added, or null if there are none: made once, when all are planted. */
  build(cameraPosition: IUniform): InstancedMesh | null;
}

export function createFarShapes(): FarShapes {
  const plants: FarPlant[] = [];
  return {
    add(plant) {
      plants.push({ ...plant, colour: plant.colour.clone() });
    },
    build(cameraPosition) {
      if (plants.length === 0) return null;
      const material = new MeshLambertMaterial({ vertexColors: true });
      comingInFromAfar(material, cameraPosition);
      const mesh = new InstancedMesh(withCornersShared(createMound()), material, plants.length);
      const shownBeyond = new Float32Array(plants.length);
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
      });
      mesh.geometry.setAttribute(
        SHOWN_BEYOND_ATTRIBUTE,
        new InstancedBufferAttribute(shownBeyond, 1),
      );
      mesh.name = 'plants from afar';
      // (it stands still: what sorts the scene by whether a thing stands clear of the sea then
      // asks it of every mound, as of a square of plants, and leaves the mesh out of the picture
      // of what is under the sea: under-water-picture.ts)
      mesh.matrixAutoUpdate = false;
      // (they stand all over the island: three.js cannot leave the one mesh out)
      mesh.frustumCulled = false;
      return mesh;
    },
  };
}
