// Declarations for the coral colouring; put in front of three.js's Lambert fragment shader by reef-material.ts.

#include "../../shaders/shared/seatint"

// the camera's position: three.js does not fill in cameraPosition for a Lambert material
uniform vec3 uCameraPosition;

// the corals' surfaces close to (coral-surface-picture.ts): red a brain coral's ridges, green a boulder coral's
// skin, blue warts, alpha a boulder coral's knobs; each 1 where the surface stands proud and 0 in its hollows
uniform sampler2D uCoralSurface;

#ifdef READS_REEF_ROCK
// the ground's big tiles, one of which is the reef's hard floor (world/ground-tile-layers.ts)
precision lowp sampler2DArray;
uniform sampler2DArray uGroundTiles;
#include "../../shaders/shared/reef-rock"
#endif

// where the point is in the world, and which way the surface faces there
varying vec3 vSurfacePosition;
varying vec3 vSurfaceFacing;
// what the surface is like: the shares of the picture's three patterns (coral-mesh.ts)
varying vec3 vSurfaceKind;
