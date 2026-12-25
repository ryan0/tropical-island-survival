// Changes a few lines of three.js as it is built into the page.
//
// If a three.js is ever loaded in which one of them is not found, the build fails here, and says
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
  // seldom share, and nearly all we draw is instanced. So the record also holds whose instances it
  // was last set for, and is set again only for others.
  {
    lost: "three.js no longer sets an instanced mesh's attributes",
    from: /if\s*\(\s*object\.isInstancedMesh\s*===\s*true\s*\)\s*\{\s*updateBuffers\s*=\s*true;?\s*\}/,
    to: `if ( object.isInstancedMesh === true && ( currentState.places !== object.instanceMatrix || currentState.colours !== object.instanceColor ) ) {
      currentState.places = object.instanceMatrix; currentState.colours = object.instanceColor; updateBuffers = true; }`,
  },
  // three.js goes through every object of the scene at each drawing, the shown and the hidden, and
  // again for the shadows. The squares of plants and corals are some forty thousand meshes, of which
  // a few hundred are shown (src/world/squares-shown.ts): so a group may name those of its children
  // that are, and three.js then goes through those alone.
  {
    lost: 'three.js no longer goes through a scene to draw it',
    from: /object\.children(;\s*for\s*\(\s*let i = 0, l = children\.length; i < l; i\s?\+\+\s*\)\s*\{\s*projectObject\()/,
    to: '( object.childrenShown || object.children )$1',
  },
  {
    lost: 'three.js no longer goes through a scene to draw its shadows',
    from: /object\.children(;\s*for\s*\(\s*let i = 0, l = children\.length; i < l; i\s?\+\+\s*\)\s*\{\s*renderObject\()/,
    to: '( object.childrenShown || object.children )$1',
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
  // The sun's shadows go by degrees from one drawing of them to the next (src/sky/creeping-shadows.ts), and
  // the shaders are told how far they have gone along with what three.js tells them of a lamp's shadows. (The
  // first place it does so is for a lamp like the sun. A lamp that says nothing of it has one drawing.)
  {
    lost: 'three.js no longer hands a shader the size of the shadow picture',
    from: /shadowUniforms\.shadowMapSize\s*=\s*shadow\.mapSize;/,
    to: '$& shadowUniforms.shadowLean = shadow.lean || [ 0, 0, 0, 0 ]; shadowUniforms.shadowLevel = shadow.level || [ 0, 0, 0, 0 ];',
  },
  // The shadows' picture is read by its colours, which have the depths packed into them. Its depths proper
  // are done with as the drawing ends, and a phone's card, told so before the picture is left, need not
  // write them out of its tile's memory.
  {
    lost: 'three.js no longer ends the drawing of the shadows',
    from: /shadow\.needsUpdate\s*=\s*false;/,
    to: 'if ( _capabilities.isWebGL2 ) _renderer.getContext().invalidateFramebuffer( 36160, [ 36096 ] ); $&',
  },
  // The picture of what is under the sea (src/sea/under-water-picture.ts) gathers several samples to
  // a dot and keeps smaller copies of itself. three.js 0.128 makes the copies first, from the frame
  // before, and then gathers the samples: so the two change places.
  {
    lost: 'three.js no longer makes the smaller copies of a picture before it gathers its samples',
    from: /textures\.updateRenderTargetMipmap\(\s*_currentRenderTarget\s*\);([^{}]*?)textures\.updateMultisampleRenderTarget\(\s*_currentRenderTarget\s*\);/,
    to: 'textures.updateMultisampleRenderTarget( _currentRenderTarget ); textures.updateRenderTargetMipmap( _currentRenderTarget );',
  },
  // And with the samples it copies out their depths, which nothing here reads: a phone's graphics
  // card, which draws a tile at a time in memory of its own, would have to write them all out. So
  // the card is told that the depths are done with, and the colours alone are copied. It is told while the
  // samples are still what is drawn into, for as that changes the card writes out what it was not told to
  // drop; and nothing is bound after the copy, for each change of what is drawn into is a flush to Chrome on the
  // phone. (So the copy is what is drawn into next, until the renderer is given something else: a picture
  // with samples is given to it again before each drawing. The samples are bound for reading already, for
  // what is bound to be drawn into is bound for both.)
  {
    lost: "three.js no longer gathers a picture's samples",
    from: /state\.bindFramebuffer\(\s*(?:36008|_gl\.READ_FRAMEBUFFER)\s*,\s*renderTargetProperties\.__webglMultisampledFramebuffer\s*\);(\s*state\.bindFramebuffer\([^;]*__webglFramebuffer\s*\);\s*_gl\.blitFramebuffer\([^;]*\);)\s*state\.bindFramebuffer\([^;]*\);\s*state\.bindFramebuffer\([^;]*\);/,
    to: '_gl.invalidateFramebuffer( _gl.FRAMEBUFFER, [ _gl.DEPTH_STENCIL_ATTACHMENT ] ); $1',
  },
  {
    lost: "three.js no longer copies out the depth of a picture's samples",
    from: /if\s*\(\s*renderTarget\.depthBuffer\s*\)\s*mask\s*\|=\s*256;\s*if\s*\(\s*renderTarget\.stencilBuffer\s*\)\s*mask\s*\|=\s*1024;/,
    to: '',
  },
  // A picture may say how many smaller copies of itself are ever read (`copiesRead`): the card is then
  // asked for those alone, and not for all of them down to a single dot (under-water-picture.ts).
  {
    lost: 'three.js no longer makes the smaller copies of a picture by itself',
    from: /_gl\.generateMipmap\(\s*target\s*\);/,
    to: 'if ( texture.copiesRead !== undefined ) _gl.texParameteri( target, _gl.TEXTURE_MAX_LEVEL, texture.copiesRead ); $&',
  },
  // A material that asks for it (under-water-picture.ts, colourInsideEdges) has its varyings worked
  // out inside the triangle where a dot's middle lies off it. Both its shaders must say so.
  {
    lost: "three.js no longer says how a vertex shader's varyings are written",
    from: /(['"`])#define varying out\1/,
    to: "( parameters.defines?.COLOURED_INSIDE_EDGES === undefined ? '#define varying out' : '#define varying centroid out' )",
  },
  {
    lost: "three.js no longer says how a fragment shader's varyings are read",
    from: /(['"`])#define varying in\1/,
    to: "( parameters.defines?.COLOURED_INSIDE_EDGES === undefined ? '#define varying in' : '#define varying centroid in' )",
  },
  // three.js 0.128 waits for each shader as soon as it has asked for it, to hear of errors and where
  // its uniforms are, so that they are built one after another: here half a second for each of the
  // sea's. Asked for together, the graphics driver builds them side by side. So a shader is asked
  // about only when it is first drawn with, and `renderer.onlyStartsShaders` has a call of
  // `renderer.compile` ask for all of them and wait for none (src/core/start-shaders.ts), nor for one that it
  // is asked for a second time.
  {
    lost: 'three.js no longer asks after errors as it builds a shader',
    from: /if\s*\(\s*renderer\.debug\.checkShaderErrors\s*\)\s*\{/,
    to: 'const askAfterErrors = () => { if ( ! renderer.debug.checkShaderErrors ) return;',
  },
  {
    lost: 'three.js no longer lets go of the two parts of a shader once it is built',
    from: /gl\.deleteShader\(\s*glVertexShader\s*\);\s*gl\.deleteShader\(\s*glFragmentShader\s*\);/,
    to: '',
  },
  {
    lost: 'three.js no longer looks for the uniforms of a shader when they are first wanted',
    from: /if\s*\(\s*cachedUniforms\s*===\s*(?:undefined|void 0)\s*\)\s*\{/,
    to: 'if ( cachedUniforms === undefined ) { askAfterErrors(); gl.deleteShader( glVertexShader ); gl.deleteShader( glFragmentShader );',
  },
  {
    lost: 'three.js no longer keeps a new shader with its material',
    from: /(programs\.set\(\s*programCacheKey\s*,\s*program\s*\);\s*materialProperties\.uniforms\s*=\s*parameters\.uniforms;\s*\})/,
    to: '$1 if ( _this.onlyStartsShaders === true ) return program;',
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
