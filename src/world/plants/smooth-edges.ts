import { ShaderChunk, type Material } from 'three';

// A leaf is cut out of its picture. Cut all or nothing, dot by dot, its edge is a staircase, and
// a far palm's frond a saw: the screen's own smoothing (four samples to a dot) is of triangles'
// edges, and a leaf's edge is not one. So a leaf's edge is handed to the graphics card as how
// much of the dot it covers, and the card gives it so many of the dot's samples
// ("alpha to coverage"). three.js 0.128 can ask the card for that, but its shader throws every
// dot under the cutoff away first and leaves the rest as they are.

/** The materials' define: 1 where their shader works out how much of each dot a leaf's edge covers. */
const EDGES_BY_COVERAGE = 'EDGES_BY_COVERAGE';

// How opaque the picture is, stretched about the cutoff so that it goes from nothing to all over
// the width of one dot, whether the picture is drawn larger than it is or smaller.
// (The picture of what is under the sea has one sample to a dot: there the cut is all or nothing.
// And where the debug panel has nothing cut out, there is no cutoff, and all of it is drawn.)
const CUT_OUT = `
#ifndef ${EDGES_BY_COVERAGE}
	#define ${EDGES_BY_COVERAGE} 0
#endif
#if ${EDGES_BY_COVERAGE} == 1
	#ifdef ALPHATEST
		float edgeCovers = ( diffuseColor.a - ALPHATEST ) / max( fwidth( diffuseColor.a ), 1e-4 ) + 0.5;
		float leastDrawn = 0.1;
		#ifdef USE_FOG
			if ( intoSeaPicture.y > 0.5 ) leastDrawn = 0.5;
		#endif
		if ( edgeCovers < leastDrawn ) discard;
		diffuseColor.a = min( edgeCovers, 1.0 );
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
export function smoothEdged<Cut extends Material>(material: Cut): Cut {
  cutSmooth.add(material);
  setSmooth(material, true);
  return material;
}

/** A debug switch: such a material cut all or nothing for now, or smooth again. */
export function cutHardForNow(material: Material, isHard: boolean): void {
  if (!cutSmooth.has(material)) return;
  setSmooth(material, !isHard);
  material.needsUpdate = true;
}
