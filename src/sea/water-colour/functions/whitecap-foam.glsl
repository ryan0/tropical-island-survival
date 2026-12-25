// The foam an old whitecap has left on the water, or a small wave on the lagoon's shore: a net of threads near the eye and
// a pale veil from far off. (The crest that breaks is whitecaps.glsl's.)

// Behind a whitecap it is this thick at the most, 0 to 1.
const float WHITECAPS_LEAVE = 0.62;
// The net shows where its pattern is above these, where it is thickest and where it is gone; begins so much below them and
// comes to its full white over so much; and hides at most so much of the water. (It thins by degrees: its threads faint
// before they are gone, and a film of bubbles left in its meshes. Cut from a pattern at one height and in one tone, it was
// wire netting near the eye and scraps of paper further off, as white as the crest that had left it.)
const vec2 WHITECAP_NET_CUT = vec2(0.56, 1.05);
const float WHITECAP_NET_BEGINS = 0.12;
const float WHITECAP_NET_COMES_OVER = 0.62;
const float WHITECAP_NET_HIDES = 0.92;
const float WHITECAP_FILM = 0.10;
// Its meshes are drawn out along the wind: this much of the pattern's length that way is taken up. (Round, they were lace, or
// the light on a pool's floor.)
const float WHITECAP_NET_DRAWN_OUT = 0.55;
// Where a dot of the screen is so many metres across the threads begin to be too fine for it, and are gone; from there it is
// a veil, by its broadest patterns alone: cut at these heights of them, and hiding at most so much.
const vec2 WHITECAP_THREADS_LOST = vec2(0.05, 0.20);
const vec2 WHITECAP_VEIL_CUT = vec2(0.42, 0.95);
const float WHITECAP_VEIL_COMES_OVER = 0.42;
const float WHITECAP_VEIL_HIDES = 0.42;
// How far the lumps of its froth tilt it.
const float WHITECAP_LUMPS = 0.9;

// A place on the net, whose meshes are longer along the wind.
vec2 drawnOutAlongWind(vec2 place) {
  return place - WIND_DIR * (WHITECAP_NET_DRAWN_OUT * dot(place, WIND_DIR));
}

// How much of the water the foam hides that an old whitecap has left, or a small wave on the lagoon's shore: a net of
// threads near the eye, and where a dot is wider than those a pale veil. By how much foam there is, the foam's two readings,
// the streaks along the wind and the billows.
float whatWhitecapsLeave(float windFoam, vec4 lacesSmall, vec4 lacesFine, float streaks, float billows, float dotAcross,
  float inLagoon) {
  float ofFullest = min(windFoam / WHITECAPS_LEAVE, 1.0);
  float net = (0.58 * lacesSmall.a + 0.50 * lacesFine.a) * (0.60 + 0.80 * streaks);
  float netCut = mix(WHITECAP_NET_CUT.y, WHITECAP_NET_CUT.x, ofFullest);
  float inThreads = clamp((net - netCut + WHITECAP_NET_BEGINS) / WHITECAP_NET_COMES_OVER, 0.0, 1.0);
  float asNet = WHITECAP_NET_HIDES * inThreads * inThreads * (0.45 + 0.55 * inThreads)
    + WHITECAP_FILM * smoothstep(-0.25, 0.1, net - netCut);
  float broadly = 0.45 * billows + 0.30 * streaks + 0.25 * lacesSmall.b;
  float veilCut = mix(WHITECAP_VEIL_CUT.y, WHITECAP_VEIL_CUT.x, ofFullest);
  float veil = smoothstep(veilCut, veilCut + WHITECAP_VEIL_COMES_OVER, broadly) * smoothstep(0.08, 0.5, windFoam);
  return mix(asNet, WHITECAP_VEIL_HIDES * veil, smoothstep(WHITECAP_THREADS_LOST.x, WHITECAP_THREADS_LOST.y, dotAcross))
    * (1.0 - 0.3 * inLagoon);
}

// How far a dot of such foam faces the sun, 0 to 1, by the way its lumps lean.
float frothFacesSun(vec3 waveNormal, vec2 lumps) {
  float facesSun = dot(normalize(waveNormal + vec3(lumps.x, 0.0, lumps.y) * WHITECAP_LUMPS), uSunDirection);
  return clamp(facesSun * 1.1 + 0.2, 0.0, 1.0);
}
