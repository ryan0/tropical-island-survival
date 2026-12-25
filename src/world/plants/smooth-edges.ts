import { ShaderChunk, type Material, type MeshLambertMaterial } from 'three';
import { glslFloat, glslVec2 } from '../../shaders/defines';

// A leaf is cut out of its picture. Cut all or nothing, dot by dot, its edge is a staircase, and
// a far palm's frond a saw: the screen's own smoothing (four samples to a dot) is of triangles'
// edges, and a leaf's edge is not one. So a leaf's edge is handed to the graphics card as how
// much of the dot it covers, and the card gives it so many of the dot's samples
// ("alpha to coverage"). three.js 0.128 can ask the card for that, but its shader throws every
// dot under the cutoff away first and leaves the rest as they are.

/** The materials' define: 1 where their shader works out how much of each dot a leaf's edge covers. */
const EDGES_BY_COVERAGE = 'EDGES_BY_COVERAGE';
/** And how much more opaque the picture gets in one dot across an edge, where it is drawn smaller than it is. */
const ALPHA_IN_A_DOT = 'ALPHA_IN_A_DOT';
/** And how large its picture is, in the picture's own dots. */
const TEXELS_ACROSS = 'TEXELS_ACROSS';

/**
 * That, for what a picture shows: a broad leaf goes from clear to all but opaque within a dot; a
 * leaflet, a blade or a twig that is narrower than a dot is never far from the cutoff on either
 * side, and taken for a broad leaf's edge it was half there all along.
 */
export const EDGE_OF = { aLeaf: 0.6, aLeaflet: 0.22 } as const;

// How opaque the picture is, stretched about the cutoff so that it goes from nothing to all over
// the width of one dot, whether the picture is drawn larger than it is or smaller.
// (The picture of what is under the sea has one sample to a dot: there the cut is all or nothing.
// And where the debug panel has nothing cut out, there is no cutoff, and all of it is drawn.)
// It is handed over in whole samples, four to a dot. A share between two of those a card may settle
// by a pattern of its own that is fixed to the screen, two dots by two on a desktop's: as the head
// turned, every leaf's edge slid under it and shimmered against the sky (24 December 2026). The
// little over is so that no rounding loses a sample.
// And how fast the picture goes from clear to opaque there is not asked of the card (its fwidth of
// the picture), which finds it from pairs of dots, fixed to the screen as well. It is taken from how
// much of the picture a dot spans, which is the same whichever pair of a triangle's dots is asked:
// where the picture is drawn smaller than it is, an edge is a dot across however it lies.
const CUT_OUT = `
#ifndef ${EDGES_BY_COVERAGE}
	#define ${EDGES_BY_COVERAGE} 0
#endif
#if ${EDGES_BY_COVERAGE} == 1
	#ifdef ALPHATEST
		vec2 texelsInADot = fwidth( vUv ) * ${TEXELS_ACROSS};
		float alphaInADot = ${ALPHA_IN_A_DOT} * clamp( max( texelsInADot.x, texelsInADot.y ), 0.02, 1.0 );
		float edgeCovers = ( diffuseColor.a - ALPHATEST ) / alphaInADot + 0.5;
		float leastDrawn = 0.125;
		#ifdef USE_FOG
			if ( intoSeaPicture.y > 0.5 ) leastDrawn = 0.5;
		#endif
		if ( edgeCovers < leastDrawn ) discard;
		diffuseColor.a = min( floor( edgeCovers * 4.0 + 0.5 ) * 0.25 + 0.02, 1.0 );
	#else
		diffuseColor.a = 1.0;
	#endif
#else
	#ifdef ALPHATEST
		if ( diffuseColor.a < ALPHATEST ) discard;
	#endif
#endif
`;

/** Gives three.js's shaders the smooth cut, for the materials that ask for it. Once, before any is made. */
export function teachSmoothEdges(): void {
  ShaderChunk.alphatest_fragment = CUT_OUT;
}

const cutSmooth = new WeakSet<Material>();

function setSmooth(material: Material, isSmooth: boolean): void {
  material.alphaToCoverage = isSmooth;
  material.defines = { ...material.defines, [EDGES_BY_COVERAGE]: isSmooth ? 1 : 0 };
}

/** Has a material that is cut out by its alphaTest cut with smooth edges. Returns the same material. */
export function smoothEdged<Cut extends MeshLambertMaterial>(
  material: Cut,
  alphaInADot: number = EDGE_OF.aLeaf,
): Cut {
  if (material.map === null) throw new Error('nothing to cut a leaf out of: it has no picture');
  const { width, height } = material.map.image as { width: number; height: number };
  cutSmooth.add(material);
  material.defines = {
    ...material.defines,
    [ALPHA_IN_A_DOT]: glslFloat(alphaInADot),
    [TEXELS_ACROSS]: glslVec2(width, height),
  };
  setSmooth(material, true);
  return material;
}

/** A debug switch: such a material cut all or nothing for now, or smooth again. */
export function cutHardForNow(material: Material, isHard: boolean): void {
  if (!cutSmooth.has(material)) return;
  setSmooth(material, !isHard);
  material.needsUpdate = true;
}
