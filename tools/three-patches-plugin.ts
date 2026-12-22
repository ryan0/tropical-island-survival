// Changes two lines of three.js as it is built into the page.
//
// If a three.js is ever loaded in which either line is not found, the build fails here, and says
// so: nothing is changed silently, and nothing silently left unchanged.

import type { Plugin } from 'vite';

interface Patch {
  /** What the build says when the line is not found. */
  lost: string;
  // (spaces and line ends are whatever the file, or a bundler that has reprinted it, has)
  from: RegExp;
  to: string;
}

const PATCHES: Patch[] = [
  // three.js 0.128 keeps, for each shape drawn with each program, a record of where its
  // attributes are (a vertex array object), so that a draw has only to name the record. But of an
  // instanced mesh it sets every attribute again at every draw, because two such meshes may share
  // one shape and differ in their instances, and the record is kept by the shape alone. Ours
  // never share: each square of plants, rocks or coral has a shape object of its own
  // (src/world/instance-cells.ts). They are nine draws in ten, twice a frame, and setting their
  // attributes again was a fifth of all the program did in a frame, by the browser's profiler on
  // 27 November 2026.
  //
  // So a mesh that says it keeps its bindings (`userData.keepsItsBindings`) is spared that. Any
  // other instanced mesh is treated as three.js treats it.
  {
    lost: "three.js no longer sets an instanced mesh's attributes",
    from: /if\s*\(\s*object\.isInstancedMesh\s*===\s*true\s*\)\s*\{\s*updateBuffers\s*=\s*true;?\s*\}/,
    to: 'if ( object.isInstancedMesh === true && object.userData.keepsItsBindings !== true ) { updateBuffers = true; }',
  },
  // three.js names a lamp's shadow picture to a shader as a list of pictures, of one for one lamp,
  // and hands the list over. The graphics driver of Ryan's phone (a Pixel 10) loses the graphics
  // context within seconds when more than one shader reads shadows so named, as other three.js
  // pages have found there; with the picture named by itself it holds (docs/DEVICE_NOTES.md,
  // "Shadows on the Pixel 10", 30 November 2026). So the island's shaders name the sun's shadow
  // picture by itself (src/core/shadow-reading.ts), and three.js, which still has a list to hand
  // over, hands a picture named by itself the first of it.
  {
    lost: 'three.js no longer hands a shader a picture named by itself',
    from: /textures\.safeSetTexture2D\(\s*v\s*\|\|\s*emptyTexture\s*,\s*unit\s*\)/,
    to: 'textures.safeSetTexture2D( ( Array.isArray( v ) ? v[ 0 ] : v ) || emptyTexture, unit )',
  },
];

function isThreeJs(id: string): boolean {
  return /[\\/]three[\\/]build[\\/]three\.module\.js/.test(id);
}

export function threePatches(): Plugin {
  return {
    name: 'three-patches',
    enforce: 'pre',

    transform(code, id) {
      if (!isThreeJs(id)) return null;
      let patched = code;
      for (const { lost, from, to } of PATCHES) {
        if (!from.test(patched)) {
          throw new Error(`${lost} as tools/three-patches-plugin.ts expects`);
        }
        patched = patched.replace(from, to);
      }
      return { code: patched, map: null };
    },
  };
}
