// The lip while it falls, and the water behind the surface.
//
// Goes by billowing.glsl and the lip's place. Sets vLip and vWaterBehind.

// Thrown and fallen, the lip is so many wave heights long from the crest to its tip; and what is drawn on it is drawn
// over the crest too, so many wave heights down its back. (Less far, the foam that lies behind showed over a clear crest
// as a white line drawn along it.)
const vec2 LIP_LONG = vec2(0.25, 1.35);
const float LIP_OVER_CREST = 1.5;
// The lip's edge tears between the first two of these moments, on the wave's own clock (it lands at 1), and is whole again
// between the last two: once it touches the water before it, a gap in it would be a gap in the sea.
const vec4 LIP_TEARS = vec4(0.45, 0.72, 0.84, 0.94);
// The face is in the lip's shade from so far short of its tip, to so far beyond it, in wave heights.
const vec2 UNDER_LIP_FADES = vec2(0.10, 0.35);
// How much water lies behind the front, level with a point of it, as a share of the wave's height: the lip is a sheet
// this thick; the wave's body is as thick as its crest at the top, and thicker by BODY_WIDENS for each height below it
// (its back is a long slope).
const float LIP_SHEET = 0.14;
const float CREST_THICK = 0.22;
const float BODY_WIDENS = 2.6;
// The lip thins to a sheet between these shares of the way out.
const vec2 LIP_THINS = vec2(0.10, 0.55);

float lipLong = mix(LIP_LONG.x, LIP_LONG.y, lipFall) * waveHeight;
float overCrest = max(partWay - FRONT_LIES.y, 0.0) / (1.0 - FRONT_LIES.y) * ofBreak(STRIPS_BEHIND, onShore);
float isLip = stoodUp * throws * smoothstep(0.02, 0.18, lipFall) * (1.0 - whiteHere)
  * (partWay < FRONT_LIES.y ? onLip : 1.0 - smoothstep(0.0, LIP_OVER_CREST * waveHeight, overCrest));
// (The white mass's top is not torn into gaps, nor the lip's edge but while it hangs over water, lipTears: this mesh is
// all the sea there is here, and a gap in it shows the reef through the wave. The cloud gives them their soft edge:
// surf-cloud.vert.glsl.)
float lipTears = smoothstep(LIP_TEARS.x, LIP_TEARS.y, crestStage) * (1.0 - smoothstep(LIP_TEARS.z, LIP_TEARS.w, crestStage))
  * smoothstep(0.7, 0.95, isLip);
// (Below 0 where the lip hangs over the face, by how far it is under it: it stands in its shade there.)
float lipReaches = frontPoint(LIP_TIP, crestStage, heaviness).x;
float underLip = stoodUp * throws * (1.0 - onLip) * step(partWay, lipFrom) * smoothstep(0.08, 0.45, lipFall)
  * (1.0 - smoothstep(lipReaches - UNDER_LIP_FADES.x, lipReaches + UNDER_LIP_FADES.y, onFront.x)) * (1.0 - whiteHere);
vLip = vec4(outAlongLip, (1.0 - outAlongLip) * lipLong + overCrest, isLip - underLip, lipTears);

float bodyBehind = CREST_THICK + BODY_WIDENS * (1.0 - upTheFront);
// (where the lip bends over the crest the whole wave is behind it: it thins to a sheet on its way out)
float isSheet = throws * onLip * smoothstep(0.0, 0.3, lipFall) * smoothstep(LIP_THINS.x, LIP_THINS.y, outAlongLip);
float behindFront = waveHeight * mix(bodyBehind, LIP_SHEET, isSheet);
vWaterBehind = mix(waterBehindWave(height), behindFront, smoothstep(0.2, 0.9, ofFront));
