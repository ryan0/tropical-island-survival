// White water: the heap that a landed lip throws up, and the bore that it sinks to and that small waves are from the start.
// How much of it is here, and which way it leans. (Its colour in the light is foam-shaded.glsl's; where a bore is white,
// functions/bores.glsl's.)
//
// Goes by lying-foam.glsl, ripples.glsl and wave-face.glsl. Sets whiteMass, massSlope, massOpenness, massHeightsUp,
// heapGrain and ofBore, and isAllWhite, where what is under the white need not be worked out; adds to waveFoam.

// It is lit by the picture of its billows (billows.glsl), read three times: for its billows, for the froth on them, so many
// times as fine, and for the grain of the froth, finer still. How far they tilt it, and how much each of the three counts on
// the big wave. (Its mesh stands out by the billows as it is: lit by them in full as well, it was combed hair.)
const float MASS_PUFFS_TILT = 0.26;
const float MASS_FROTH_FINER = 4.0;
const float MASS_BILLOWS_TILT = 0.22;
const float MASS_FROTH_TILT = 0.75;
const float MASS_GRAIN_FINER = 13.0;
const float MASS_GRAIN_TILT = 0.7;
// The heap's grain is in its light as well as its tilt. (By tilt alone the lumps low on it were fish scales.)
const float HEAP_GRAIN_SHADES = 0.4;
// Its front is white from where it is so much of a heap, and all white at the second; and its foot is broken up by so much.
const vec2 HEAP_WHITE_FROM = vec2(0.03, 0.30);
const float HEAP_FOOT_BROKEN = 0.7;
// And between its lumps the water comes so far up it, as a share of its height, over so much of its height by degrees. (Seen
// from the reef its foot is edge-on, and broken up by how white it is, that was within one dot: a line metres long, cut
// with a knife.)
const float HEAP_FOOT_GAPS = 0.18;
const float HEAP_FOOT_GAPS_SOFT = 0.06;
const vec2 HEAP_FOOT_LUMPS = vec2(0.25, 0.75);
// Run on in over the reef, that heap sinks to a bore, and a small wave is one from the start: the same white water, on a
// front that the meshes are too coarse for. It is shaped dot by dot, by how far each lies behind the crest. The lower
// it is the less there is of the great billows: a bore this high (metres) has froth and grain only, one this high all
// three. (So the breaker's mesh and the sea's draw one bore alike, whichever has it.) The billows tilt it more than they do
// the big wave.
const vec2 BORE_HAS_BILLOWS = vec2(0.35, 0.85);
const float BORE_GRAIN_TILT = 0.45;
const float BORE_TILT = 1.25;
// The billows bulge its foot out and in by so many metres, on a low one and on a high, and its froth by so many. (A lump of
// froth is under a metre wide: bulged out by as much as a billow is, from above the edge was a row of teeth.)
const vec2 BORE_BULGES = vec2(0.4, 1.1);
const vec2 BORE_FROTH_BULGES = vec2(0.4, 0.3);
// A small one is no thicker than this, so that it shows the water and the sand through it. (Solid, it was flakes of white
// paint with no wave under them.)
const float SMALL_BORE_IS_THIN = 0.88;
// It is left to the shore's own rules this near the beach (metres).
const vec2 BORE_ENDS_OFF_BEACH = vec2(-2.6, -1.0);
// The other swell's bore is told from the main one's by which is whiter, and where neither is, by which crest is nearer:
// by so much for each metre.
const float NEARER_CREST_COUNTS = 0.001;
// Within so many metres of the beach (and so much less or more from place to place) a bore's lumps are laid by how far off
// the beach they are, and run in at so many metres a second, a little slower than the wave, which leaves its foam behind.
const float SHORE_LUMPS_WITHIN = 26.0;
const float SHORE_LUMPS_STRAY = 5.0;
const float SHORE_LUMPS_RUN_IN = 1.9;
// (about how far the ocean's beaches are from the atoll's centre)
const float SHORE_LIES_AT = 168.0;
// (a shore wave's heap, though, by its crest, for as long as it stands more than up to this, a patch at a time)
const float HEAP_LAID_BY_CREST = 0.8;
// A torn wave (boreHoldsTogether) shows the water through it wherever its froth lies lower than this at the crest and at its
// foot and tail, and by so much more of it as the last of the white goes. (Told by its large lumps, which are a metre
// across, the gaps were bare blue windows in its front.)
const vec2 SHORE_WAVE_GAPS = vec2(0.50, 0.72);
const float SHORE_WAVE_GAPS_AT_LAST = 0.22;
// (small ones out on the reef, by so much more: they are seen from further off)
const float REEF_SMALL_BORE_GAPS = 0.10;
// (a larger one is torn as well until it has turned white by so much)
const vec2 BORE_IS_WHOLE = vec2(0.45, 0.90);
// (and any, as it runs out of water, between so many metres off the beach)
const vec2 SHORE_RUNS_OUT = vec2(-0.5, 2.5);
// Its foot keeps so much of the bulges a big wave's has, which are as large as it is.
const float SHORE_WAVE_BULGES = 0.4;
// Its grain is coarser for its size than a big wave's: it is tilted by so much more and its hollows are so much darker.
const float SHORE_WAVE_GRAIN = 0.35;
const float SHORE_WAVE_HOLLOWS = 0.7;
// The front of a wave on the shore begins within so many metres of its crest, which stands so much of its height over the
// still sea.
const float SHORE_CREST_ROUND = 0.25;
const float SHORE_CREST_STANDS = 0.95;
// Its heap is threads and holes where it begins to whiten, by so much; and behind its crest, between so many metres, it opens
// by so much more and is so much more in its own shade.
const float SHORE_WHITE_BEGINS_TORN = 1.3;
const vec2 SHORE_HEAP_OPENS = vec2(0.0, 2.0);
const float SHORE_HEAP_OPENS_BY = 0.25;
const float SHORE_HEAP_HOLLOWS = 1.2;
// And it gives back so much less of the sun's light, for it is half clear water. (Lit as a big wave is, it was white
// all through: in a photograph of one its white runs from two thirds of the lightest up, and little of it is lightest.)
const float SHORE_WAVE_DIMMER = 0.10;
// But the foot of its heap is the lighter by so much, up to so high: a wave as high as a knee has no shade of its own to
// stand in, and its front was a slate-blue slab.
const float SHORE_HEAP_FOOT_LIT = 0.30;
const float SHORE_HEAP_FOOT_TO = 0.7;

// (ofBore: 0 while the breaker's mesh stands as the heap, 1 for a bore)
vec2 massSlope = vec2(0.0);
float massOpenness = 1.0;
float whiteMass = 0.0;
float heapGrain = 0.0;
float massHeightsUp = 1.0;
float ofBore = 0.0;
#ifdef WATER_STANDS_STEEP
// (how each bore changes from dot to dot, which has to be worked out before the branch)
vec4 mainBoreStepX = dFdx(vMainBore);
vec4 mainBoreStepY = dFdy(vMainBore);
vec4 otherBoreStepX = dFdx(vOtherBore);
vec4 otherBoreStepY = dFdy(vOtherBore);
#ifdef WATER_IS_BREAKER
vec2 alongMassSteps = vec2(dFdx(vWhiteMass.y), dFdy(vWhiteMass.y));
#endif
vec2 outwardsSteps = vec2(dFdx(distanceFromCentre), dFdy(distanceFromCentre));
float boreHere = awayFromSeam * smoothstep(BORE_ENDS_OFF_BEACH.x, BORE_ENDS_OFF_BEACH.y, metresOffBeach);
if (nearWhiteWater) {
  // (Of the two swells' bores this point goes with the whiter, dot by dot: where the one gives way to the other they are
  // as white as each other.)
  // (and where neither is likely to be, by the nearer crest: the froth at a wave's foot may reach there yet)
  // (Each has its own thickness, whichever this point goes with: by the chosen one's alone, the white of the other was cut
  // off in a line where the choice changed.)
  float crestsPlaceCounts = (1.0 - ofShore(metresOffBeach)) / distanceFromCentre;
  float mainThick = thicknessOfBore(vMainBore, directionFromCentre + crestsPlaceCounts * vMainBore.w);
  float otherThick = thicknessOfBore(vOtherBore, directionFromCentre + crestsPlaceCounts * vOtherBore.w);
  bool goesWithMain = mayBeWhite(vMainBore, mainThick) - NEARER_CREST_COUNTS * abs(vMainBore.y)
    >= mayBeWhite(vOtherBore, otherThick) - NEARER_CREST_COUNTS * abs(vOtherBore.y);
  float heapHeightsUp = 1.0;
  #ifdef WATER_IS_BREAKER
  goesWithMain = goesWithMain || vWhiteMass.x > 0.0;
  heapHeightsUp = vWhiteMass.z;
  #endif
  vec4 bore = goesWithMain ? vMainBore : vOtherBore;
  // (the puffs of the white mass, which stands out by the same picture on the breaker's mesh. How fast its place changes
  // from dot to dot is each bore's own: across the change from one to the other, it is neither's.)
  vec4 boreStepX = goesWithMain ? mainBoreStepX : otherBoreStepX;
  vec4 boreStepY = goesWithMain ? mainBoreStepY : otherBoreStepY;
  float isHeaped = 0.0;
  float alongSection = boreAlongSection(bore.y);
  vec2 alongSectionSteps = vec2(boreStepX.y, boreStepY.y) * (bore.y < 0.0 ? BORE_BILLOWS_DOWN_FRONT : 1.0);
  vec4 broadLace = vec4(0.5);
  vec4 itsBends;
  if (metresOffBeach < SHORE_LUMPS_WITHIN + 0.5 * SHORE_LUMPS_STRAY) broadLace = broadLaceAt(laceFrom, laceStepX, laceStepY, itsBends);
  bool isByShore = metresOffBeach + SHORE_LUMPS_STRAY * (broadLace.b - 0.5) < SHORE_LUMPS_WITHIN;
  #ifdef WATER_IS_BREAKER
  // (On the shore only while its heap stands, and it goes over to the other measure patch by patch as that sinks: once it
  // is a bore the metres from its crest are as crumpled as they are for the sea's mesh, below, and each frame drew
  // the white at a wader's feet as other streaks.)
  if (goesWithMain && (!isByShore || vWhiteMass.x > HEAP_LAID_BY_CREST * broadLace.a)) {
    alongSection = vWhiteMass.y;
    alongSectionSteps = alongMassSteps;
    isHeaped = 1.0;
  }
  #endif
  // (By how far they are behind the crest, the lumps on the shore were smeared into rows of strokes: that is told by the
  // seconds since the crest and the wave's speed here, and close to the beach the one falls as the other grows. By
  // the metres off the beach alone, which the water carries with it, they are drawn out where it surges in; and by their
  // place alone, down the face where it leans over its foot. So they go by half of each.)
  // (The other swell's go by their place out on the reef as well, by their distance from the centre. It wraps round the
  // reef's points, and there its crests run in towards that centre: told apart by their direction from it, their lumps
  // were drawn out along them.)
  bool laidByPlace = isHeaped < 0.5 && (isByShore || !goesWithMain);
  if (laidByPlace) {
    alongSection = (isByShore ? 0.5 * (metresOffBeach + distanceFromCentre) : distanceFromCentre) + SHORE_LUMPS_RUN_IN * uTime;
    alongSectionSteps = isByShore ? 0.5 * (offBeachSteps + outwardsSteps) : outwardsSteps;
  }
  // (A small wave's front falls as far as it runs, and by its run alone the billows were drawn out down it into strokes:
  // there they are told by its height as well.)
  float downItsFront = ofShore(metresOffBeach) * (1.0 - isHeaped) * (1.0 - smoothstep(-SHORE_CREST_ROUND, SHORE_CREST_ROUND, bore.y));
  alongSection += downItsFront * (vWaterPosition.y - SHORE_CREST_STANDS * bore.z);
  alongSectionSteps += downItsFront * heightSteps;
  // (The billows go a whole number of times round the atoll, and so are drawn together along the shore, nearer to
  // its centre than where the waves break: drawn together as much the other way, a small wave there has small lumps.
  // They were strokes down its front.)
  // (Where they are laid by their place, by one number for all: that place has the time in it, and is hundreds of
  // metres. Times a number that falls a little with every metre out, it stood still.)
  float drawnTogether = laidByPlace ? (isByShore ? BILLOWS_TRUE_AT / SHORE_LIES_AT : 1.0)
    : ofShore(metresOffBeach) * (1.0 - isHeaped) * (BILLOWS_TRUE_AT / distanceFromCentre - 1.0) + 1.0;
  alongSection *= drawnTogether;
  alongSectionSteps *= drawnTogether;
  // (nor by its nearest place on its crest: those on the shore come in square to it, and where two cross that leaps)
  float alongToCrest = laidByPlace ? 0.0 : 1.0 - ofShore(metresOffBeach) * (1.0 - isHeaped);
  float directionOfCrest = directionFromCentre + alongToCrest * bore.w / distanceFromCentre;
  vec2 onBillows = billowsPlace(directionOfCrest, alongSection);
  vec2 onBillowsStepX = vec2((alongShoreSteps.x + alongToCrest * boreStepX.w / distanceFromCentre) * BILLOWS_ROUND,
    alongSectionSteps.x / BILLOWS_SPAN);
  vec2 onBillowsStepY = vec2((alongShoreSteps.y + alongToCrest * boreStepY.w / distanceFromCentre) * BILLOWS_ROUND,
    alongSectionSteps.y / BILLOWS_SPAN);
  // (the shore's small waves have small lumps, as the breaker's mesh there stands out by them)
  float finer = mix(1.0, SHORE_LUMPS_FINER, step(0.5, ofShore(metresOffBeach)));
  onBillows *= finer;
  onBillowsStepX *= finer;
  onBillowsStepY *= finer;
  #ifdef WATER_IS_BREAKER
  float heaped = clamp(vWhiteMass.x, 0.0, 1.0) * awayFromSeam;
  // (Where a shore wave begins to whiten, and where its white ends, it is threads and holes: whole from the first, each
  // patch was a sticker with square ends.)
  if (ofShore(metresOffBeach) > 0.0) {
    float frothHere = 0.6 * smallLaceAt(laceFrom, laceStepX, laceStepY).a + 0.4 * fineLaceAt(laceFrom, laceStepX, laceStepY).a;
    heaped = mix(heaped, smoothstep(0.0, 0.3, heaped - SHORE_WHITE_BEGINS_TORN * (1.0 - heaped) * (1.0 - frothHere)),
      ofShore(metresOffBeach));
  }
  #else
  float heaped = 0.0;
  #endif
  vec4 massPuffs = texture2DGradEXT(uBillows, onBillows, onBillowsStepX, onBillowsStepY);
  vec4 massFroth = texture2DGradEXT(uBillows, onBillows * MASS_FROTH_FINER + vec2(0.37, uTime * 0.11),
    onBillowsStepX * MASS_FROTH_FINER, onBillowsStepY * MASS_FROTH_FINER);
  vec4 massGrain = texture2DGradEXT(uBillows, onBillows * MASS_GRAIN_FINER + vec2(uTime * 0.05, 0.61),
    onBillowsStepX * MASS_GRAIN_FINER, onBillowsStepY * MASS_GRAIN_FINER);
  // (Its foot is broken up by the pattern of its own froth: a smooth hem, it had a rim of clear water before it; and by the
  // foam on the water, which is laid from above, it had a row of teeth wherever it stands upright.)
  float footBroken = HEAP_FOOT_BROKEN * (0.6 * massFroth.a + 0.4 * massGrain.a - 0.55) * (1.0 - heaped)
    * smoothstep(0.0, 0.12, heaped);
  // (From the crest, and not by where the pattern is read: where that goes over from the one measure to the other it leaps by
  // hundreds of metres, and a sinking wave's white was cut off there at once, in notches.)
  #ifdef WATER_IS_BREAKER
  float metresBehindCrest = vWhiteMass.y;
  #else
  float metresBehindCrest = alongSection;
  #endif
  float upToTheCrest = 1.0 - smoothstep(0.2, 1.2, metresBehindCrest);
  heaped = mix(heaped, smoothstep(HEAP_WHITE_FROM.x, HEAP_WHITE_FROM.y, heaped + footBroken),
    upToTheCrest * (1.0 - smoothstep(0.7, 1.0, heaped)));
  float footLumps = 0.5 * massPuffs.a + 0.3 * massFroth.a + 0.2 * massGrain.a;
  float gapReaches = HEAP_FOOT_GAPS * (1.0 - smoothstep(HEAP_FOOT_LUMPS.x, HEAP_FOOT_LUMPS.y, footLumps));
  heaped *= mix(1.0, smoothstep(0.0, HEAP_FOOT_GAPS_SOFT, heapHeightsUp - gapReaches), upToTheCrest);
  ofBore = 1.0 - heaped;
  // (and the last of any wave, as it runs out of water at the beach)
  float runsOut = 1.0 - smoothstep(SHORE_RUNS_OUT.x, SHORE_RUNS_OUT.y, metresOffBeach);
  // (and one that has only begun to break: solid, its white lay on the reef as a slab with no wave under it)
  float isWhole = boreHoldsTogether(bore, metresOffBeach) * smoothstep(BORE_IS_WHOLE.x, BORE_IS_WHOLE.y, bore.x);
  float torn = max(1.0 - isWhole, runsOut) * ofBore;
  float hasBillows = max(heaped, smoothstep(BORE_HAS_BILLOWS.x, BORE_HAS_BILLOWS.y, bore.z));
  // (the slope of the heap: along the shore, and along the cross-section)
  massSlope = ((massPuffs.rg - 0.5) * hasBillows * MASS_BILLOWS_TILT + (massFroth.rg - 0.5) * mix(1.0, MASS_FROTH_TILT, hasBillows)
    + (massGrain.rg - 0.5) * (mix(BORE_GRAIN_TILT, MASS_GRAIN_TILT, hasBillows) + SHORE_WAVE_GRAIN * torn))
    * (2.0 * BILLOWS_STEEPEST * MASS_PUFFS_TILT / BILLOWS_SPAN) * mix(BORE_TILT, 1.0, hasBillows);
  massOpenness = mix(0.6 * massFroth.a + 0.4 * massGrain.a,
    0.45 * massPuffs.a + 0.30 * massFroth.a + 0.25 * massGrain.a, hasBillows);
  float boreBulge = mix(BORE_BULGES.x, BORE_BULGES.y, hasBillows) * (massPuffs.a - 0.5)
    + mix(BORE_FROTH_BULGES.x, BORE_FROTH_BULGES.y, hasBillows) * (massFroth.a - 0.5);
  boreBulge *= mix(1.0, SHORE_WAVE_BULGES, torn);
  // (Both bores are asked, with the lumps of the one this point goes with: by that one alone, the other's edge was cut off
  // in a line where the point went over to it.)
  float mainWhite = whiteOfBore(vMainBore, boreBulge, mainThick);
  float otherWhite = whiteOfBore(vOtherBore, boreBulge, otherThick);
  float boreWhite = boreHere * max(mainWhite, otherWhite);
  // (From here on it goes with the one that is white here, passing over by degrees.)
  float withMain = smoothstep(-0.4, 0.4, mainWhite - otherWhite);
  bore = mix(vOtherBore, vMainBore, withMain);
  float boreThick = mix(otherThick, mainThick, withMain);
  boreBulge *= boreHasSpread(bore);
  boreThick *= boreHasSpread(bore);
  float boreFoot = boreFootAhead(bore);
  float behindFoot = bore.y + boreFoot + boreBulge + BORE_UNEVEN * boreThick;
  // (A small wave on the shore has little white water in it, and is torn: whole along its crest, with gaps down its
  // front, where the clear water shows, and lace behind.)
  float fromTheCrest = bore.y < 0.0 ? -bore.y / boreFoot : bore.y / (2.0 * boreHeapedBehind(bore));
  float whiteLeft = max(mainWhite, otherWhite);
  float gapsBelow = mix(SHORE_WAVE_GAPS.x, SHORE_WAVE_GAPS.y, clamp(fromTheCrest, 0.0, 1.0)) + SHORE_WAVE_GAPS_AT_LAST * max(1.0 - whiteLeft, runsOut);
  // (The coarse lumps have a say in it: from a little way off the fine ones are blurred to one even white, and a small
  // bore on the reef was a solid spindle.)
  float gaps = smoothstep(-0.13, 0.11, 0.45 * massPuffs.a + 0.30 * massFroth.a + 0.25 * massGrain.a - gapsBelow
    - REEF_SMALL_BORE_GAPS * (1.0 - ofShore(metresOffBeach)));
  boreWhite = mix(boreWhite, boreHere * smoothstep(0.0, 0.35, whiteLeft) * gaps, torn);
  boreWhite *= mix(SMALL_BORE_IS_THIN, 1.0, boreHoldsTogether(bore, metresOffBeach));
  // (And the heap of a shore wave is no deeper than a hand behind its crest, and opens into lace there: as solid as the
  // reef's, it was a white sheet to an eye behind it.)
  float behindCrest = ofShore(metresOffBeach) * smoothstep(SHORE_HEAP_OPENS.x, SHORE_HEAP_OPENS.y, metresBehindCrest);
  float opensBy = SHORE_WAVE_GAPS.y + SHORE_HEAP_OPENS_BY * behindCrest;
  heaped *= mix(1.0, smoothstep(-0.13, 0.11, 0.55 * massFroth.a + 0.45 * massGrain.a - opensBy), behindCrest);
  whiteMass = max(heaped, boreWhite);
  heapGrain = HEAP_GRAIN_SHADES * (0.6 * massGrain.a + 0.4 * massFroth.a - 0.5) * (heaped * (1.0 + SHORE_HEAP_HOLLOWS * behindCrest) + SHORE_WAVE_HOLLOWS * torn)
    - SHORE_WAVE_DIMMER * max(torn, heaped * ofShore(metresOffBeach));
  heapGrain += SHORE_HEAP_FOOT_LIT * heaped * ofShore(metresOffBeach) * (1.0 - smoothstep(0.0, SHORE_HEAP_FOOT_TO, heapHeightsUp));
  massHeightsUp = mix(smoothstep(-0.35, boreFoot + 0.2, behindFoot), heapHeightsUp, heaped);
  // (Ahead of its crest there is nothing but that: in the lace of the foam that lies on the sea, which the bore is just
  // now taking along, its foot was drawn out into teeth.)
  waveFoam = mix(waveFoam, max(whiteMass, foamLyingHere), aheadOfBore(bore, boreHere) * ofBore);
  // (And whatever is white is foam: where the wave model had none yet, it was bare dark water. On the shore a small wave
  // ran up the beach with a blue front, and at the foot of the reef's white water there was a row of black teeth.)
  waveFoam = max(waveFoam, whiteMass);
} else {
  // (as above, where neither bore is the whiter)
  waveFoam = mix(waveFoam, foamLyingHere, aheadOfBore(0.5 * (vMainBore + vOtherBore), boreHere));
}
#endif

// Where the white water is solid nothing shows of what the water mirrors, nor of what is under it, and neither is worked
// out there. (Only where the foam below is sure to cover it. Asked of the white mass alone, dots at its edge that carry no
// foam yet were bare water with no floor behind it: a teal fringe between the white and the reef.)
bool isAllWhite = whiteMass > SOLID_WHITE.y && waveFoam * whiteMass > FOAM_COVERS_FROM
  && waterDepth > 0.05 && metresOffBeach > SCALLOPS_REACH + 1.5;
