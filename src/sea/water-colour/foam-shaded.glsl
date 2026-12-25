// The colour of the foam, where foam.glsl has some: thick and thin, piled up, on the falling lip, and white water in the
// sun and in its own shade.
//
// Goes by foam.glsl, whose readings it shades, and by lying-foam.glsl, wave-face.glsl, lip.glsl, white-water.glsl and
// surface-tilt.glsl. Lays the foam on colour, by waterHides.

// Thin foam's colour (what light the hour gives it is foam-in-this-light.glsl's), and how much of what is under it that
// hides, against thick foam's all: on the sea, and on the sand.
const vec3 THIN_FOAM = vec3(0.82, 0.93, 0.945);
const float THIN_FOAM_HIDES = 0.25;
const float THIN_FOAM_HIDES_ON_SAND = 0.12;
// A sheet of it is milky with the water it lies on: as white as the wave that left it, the two were one from above.
const vec3 FLAT_FOAM = vec3(0.93, 0.965, 0.97);
// How far the pattern of a sheet of foam lying flat tilts it, for its shading.
const float FLAT_FOAM_LUMPS = 0.3;
// White water piled up (PILED_FROM): how far its lumps tilt it, and how much darker the hollows between them are.
const float PILED_LUMPS = 2.6;
const float PILED_HOLLOWS = 0.22;
// The white mass is lit softly, by the light that goes about in it: from this much where it is turned from the sun to so
// much more where it faces it. (white-water-light.glsl has its colours. It is seen through the cloud it throws up, and by
// itself at its foot and on the lowest bores: tilted and shaded more, it was marble.)
const vec2 MASS_LIT = vec2(0.62, 0.30);
// The heap's lumps show more the higher up it, between these of the wave's heights. Its foot is the lighter, by so much, up
// to so high: it is splash there, with light all through it. (In its own shade, it was a smooth blue belt.)
const vec2 HEAP_SHOWS_FROM = vec2(-0.25, 0.45);
const float HEAP_FOOT_LIGHT = 0.12;
const float HEAP_FOOT_LIGHT_TO = 0.4;
// A bore's front leans the light by so much, and it is darker by so much deep between its billows.
const float BORE_FRONT_TILT = 0.42;
const float BORE_HOLLOWS = 0.24;
// White water no thicker than the first of these (metres) is a falling sheet that the sun shines through: it is lit
// from behind as well, in this colour, and fully so at the second.
const vec2 SHEET_THICKNESS = vec2(0.6, 0.2);
const vec3 SHEET_LIT_THROUGH = vec3(0.88, 1.02, 1.01);
// The lip's white, in the light and in the shade of its own lumps.
const vec3 LIP_WHITE = vec3(0.95, 0.985, 0.985);
const vec3 LIP_SHADED = vec3(0.66, 0.80, 0.83);
// The clear water is this colour in the sun, and so much of what is behind it shows.
const vec3 LIP_CLEAR_WATER = vec3(0.44, 0.60, 0.65);
const float LIP_CLEAR = 0.40;
// Where it is white it is so nearly as thick as white water, and lets that much less of the sea's green through.
const float LIP_SHEET_PALE = 0.8;

// (the foam's own readings, turned back as they were turned: the small lumps of its surface)
vec2 small = foamSmall.rg - 0.5;
vec2 fine = foamFine.rg - 0.5;
vec2 foamSlope = vec2(small.x * 0.28 - small.y * 0.96, small.x * 0.96 + small.y * 0.28)
  + vec2(-fine.x - fine.y, fine.x - fine.y) * 0.71;
// Foam is white where it is thick and blue-grey where it thins; the ripples under it catch the sun, so it looks
// frothy.
float closeUp = 1.0 - smoothstep(5.0, 22.0, cameraDistance);
// (The ripples are laid on from above: on steep water, and on the white mass a landed lip throws up, they would
// be smeared down it in streaks, so there the foam goes by the readings laid along the surface instead.)
float laidFromAbove = (1.0 - steep) * (1.0 - steep) * (1.0 - whiteMass);
// (Faintly: darker by more than this, foam in full sun had patches of a dirty cream in it.)
float frothTilt = dot(foamSlope, uSunDirection.xz) * 0.5 * closeUp * laidFromAbove;
float froth = clamp(0.98 + frothTilt, 0.93, 1.05);
vec3 foamColour = foamInThisLight(uDaylight, NIGHT) * froth;
// close up, even thick foam is a mass of bubbles with water showing between them
// (not the white mass: water showing through it in specks made it look like ice)
float bubbles = mix(foamFine.a, steepFoam.a, steep);
// (nor the sheet of a falling lip, which is drawn out in streaks: the bubbles were rows of dots on it)
float isSheet = steep > 0.05 ? smoothstep(SHEET_THICKNESS.x, SHEET_THICKNESS.y, vWaterBehind) : 0.0;
foam *= 1.0 - 0.28 * (1.0 - smoothstep(0.25, 0.75, bubbles)) * (1.0 - smoothstep(3.0, 14.0, cameraDistance))
  * (1.0 - max(max(whiteMass, ofLip), isSheet));
// no foam at all on water a few centimetres deep unless the wave model put plenty there (the white edge of the swash)
foam *= max(smoothstep(0.03, 0.10, waterDepth), smoothstep(0.2, 0.4, waveFoam));
foam = min(foam, 0.94);
// (Where a sheet of foam is thin - the hollows of its pattern - the water under it shows through: painted solid
// there, in thin foam's colour, a sheet of foam looked like snow with pools of meltwater in it. Not the white
// mass, which is thick all through.)
float thickFoam = smoothstep(whiteLaceThreshold, whiteLaceThreshold + 0.26, lace);
// (on the sand, less still: there the holes of the lace are wet sand, and it is their darkness against the
// white threads that makes it lace)
foam *= mix(mix(THIN_FOAM_HIDES, THIN_FOAM_HIDES_ON_SAND, onSand), 1.0, max(thickFoam, whiteMass));
// (And it hides all that is behind it: the glints of the water, through a cover not quite whole, were threads in it.)
foam = max(foam, smoothstep(SOLID_WHITE.x, SOLID_WHITE.y, whiteMass));
vec3 foamThickness = mix(mix(THIN_FOAM, FLAT_FOAM, thickFoam), vec3(1.02),
  max(max(whiteMass, lipEdge), LIP_SHEET_PALE * ofLip * lipWhite));
// (the foam is lit as a rougher surface than the water: the ripples' tilt counts for more close up, and the lace
// and the streaks give it lumps of its own)
vec3 rippleTilt = vec3(-foamSlope.x, 0.0, -foamSlope.y)
  * (1.2 + 1.3 * (1.0 - smoothstep(4.0, 30.0, cameraDistance)));
// (Only a little: a sheet of foam lying on the water is nearly flat. Tilted more, half of it stood in its own
// blue-grey shade, and it looked like snow lying in drifts.)
vec3 lumps = vec3(shoreStreak - 0.5, 0.0, lace - 0.5) * FLAT_FOAM_LUMPS;
// (Piled-up white water - steep, or standing high - is a heap of lumps: on it the lumps are those of the reading
// laid along the surface, they tilt it more, and the hollows between them are in shade.)
float piledUp = max(steep, smoothstep(PILED_FROM.x, PILED_FROM.y, overSeaLevel));
vec3 upTheSlope = cross(waveNormal, vec3(alongWave.x, 0.0, alongWave.y));
vec2 steepSlope = (steepFoam.rg - 0.5) * awayFromSeam;
vec3 steepLumps = (vec3(alongWave.x, 0.0, alongWave.y) * steepSlope.x + upTheSlope * steepSlope.y) * PILED_LUMPS;
// (The white mass is lit as a cloud is: round puffs of many sizes, bright where they face the sun and softly
// shaded where they turn away and in the creases between them - a pale shade, not the blue-grey of thin foam.)
vec3 massTilt = vec3(0.0);
if (whiteMass > 0.0) {
  vec3 alongShore = vec3(-xz.y, 0.0, xz.x) / max(distanceFromCentre, 1e-3);
  // (Low down on the big wave there is only shade, with little in it: seen along it, its billows there were combed hair.)
  massTilt = -(alongShore * massSlope.x + cross(waveNormal, alongShore) * massSlope.y)
    * mix(1.0, smoothstep(HEAP_SHOWS_FROM.x, HEAP_SHOWS_FROM.y, massHeightsUp), 1.0 - ofBore);
  massTilt.xz -= xz / max(distanceFromCentre, 1e-3) * BORE_FRONT_TILT * (1.0 - massHeightsUp) * ofBore;
}
vec3 foamNormal = normalize(waveNormal + (rippleTilt + lumps) * laidFromAbove
  + steepLumps * piledUp * (1.0 - whiteMass) + massTilt * whiteMass);
float facesSun = dot(foamNormal, uSunDirection);
vec3 foamShade = mix(SHADED_FOAM, SUNLIT_FOAM, clamp(facesSun * 1.1 + 0.2, 0.0, 1.0));
foamShade *= 1.0 - PILED_HOLLOWS * piledUp * (1.0 - smoothstep(0.25, 0.6, lace)) * (1.0 - whiteMass);
if (whiteMass > 0.0) {
  float massLit = MASS_LIT.x + MASS_LIT.y * facesSun;
  massLit += HEAP_FOOT_LIGHT * (1.0 - smoothstep(0.0, HEAP_FOOT_LIGHT_TO, massHeightsUp)) * (1.0 - ofBore);
  massLit += heapGrain;
  massLit -= BORE_HOLLOWS * (1.0 - smoothstep(0.25, 0.75, massOpenness)) * ofBore;
  foamShade = mix(foamShade, whiteWaterLight(massLit, massHeightsUp, sunIsBehind(-towardsCamera.xz, uSunDirection, NIGHT)), whiteMass);
}
float fallingSheet = steep * (1.0 - whiteMass) * smoothstep(SHEET_THICKNESS.x, SHEET_THICKNESS.y, vWaterBehind);
foamShade = mix(foamShade, SHEET_LIT_THROUGH * (0.86 + 0.28 * fallingStreak), 0.75 * fallingSheet * uDaylight);
foamShade = mix(foamShade, mix(LIP_CLEAR_WATER, mix(LIP_SHADED, LIP_WHITE, lipLit), lipWhite), ofLip);
foam *= 1.0 - LIP_CLEAR * ofLip * (1.0 - lipWhite);
// (thin foam is a film, with no lumps to stand in each other's shade)
foamShade = mix(vec3(1.0), foamShade, max(thickFoam, whiteMass));
colour = mix(colour, foamColour * foamThickness * foamShade, foam * max(waterHides, foam));
