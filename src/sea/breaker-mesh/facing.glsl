// The way the surface faces.
//
// Goes by on-the-sea.glsl, on-the-front.glsl and the lip's place. Sets vWaterNormal.

// (The normal is the smooth cross-section's: the shader that lights the billows tilts it by their picture.)
// (On the sea's own surface it is the sea's own normal, with its slope along the crest too: without that the strip
// mirrored a little otherwise than the sea beside it, and its reflections jumped as it changed hands.)
vec3 facingOnFront = vec3(heading.x * outOfSection.x, outOfSection.y, heading.y * outOfSection.x);
vec2 seaRises = outwards * seaRisesOutwards + along * seaRisesAlong;
vec3 facingOnSea = normalize(vec3(-seaRises.x, 1.0, -seaRises.y));
// (Until the lip is thrown its rows stand together at the crest, a rim as high as a finger. It faced the eye and mirrored
// the dark of the water: a pencil line along the crest. It is lit as the sea's surface is, until there is a lip.)
float facesOut = 1.0 - smoothstep(0.0, 0.4, outAlongLip) * (1.0 - smoothstep(0.02, 0.18, lipFall));
vec3 facing = mix(facingOnSea, facingOnFront, ofFront * facesOut);
vWaterNormal = isWithinLimit > 0.5 ? facing / max(length(facing), 1e-4) : vec3(0.0, 1.0, 0.0);
