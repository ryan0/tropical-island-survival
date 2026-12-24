export const audioConfig = {
  /** How loud everything is once the sound has faded in. */
  loudness: 0.8,
  /** Seconds the sound takes to fade in or out. */
  fadeSeconds: 0.6,

  // The surf is noise, sorted into three parts, each as loud as the waves make it (surf-heard.ts). How much each octave
  // has is set by recordings of real waves: a small shore break close by is as strong at five thousand hertz as at three
  // hundred, and surf further off has not a hundredth as much up there as at one hundred.
  surf: {
    /** Seconds of noise, played round and round: longer than an ear remembers. */
    noiseSeconds: 7,
    /** The roar: how much of each sample is new; the rest is the sample before. Less is a deeper rumble. */
    noiseChange: 0.03,
    noiseLoudness: 6,
    roar: {
      passesBelowHertz: 900,
      /** The surf all round the atoll, which is always there, and what is added by the waves abreast of the player. */
      loudnessAlways: 0.26,
      loudnessOfWaves: 0.6,
      /** It is brighter as the waves near by turn white: it passes so many hertz more. */
      brighterBy: 700,
    },
    /** A slow swell in the roar of the far surf, which no wave in view makes. */
    farSwell: { radiansPerSecond: 0.7, inLoudness: 0.06 },
    /** A lip landing: the lowest part of the same noise. */
    thump: { passesBelowHertz: 150, loudness: 1.1 },
    /** Froth: noise with its low part taken away, and the very highest. */
    hiss: { passesAboveHertz: 900, passesBelowHertz: 5500, loudness: 0.32 },
  },

  // The crickets are one high tone, switched on and off quickly to chirp, that comes and goes.
  crickets: {
    toneHertz: 4400,
    chirpsPerSecond: 17,
    /** How often the chirping swells and fades, and by how much of its level. */
    swellsPerSecond: 0.9,
    swellDepth: 0.5,
    /** The level the chirps switch around, and how far to each side: together, off to full. */
    chirpLevel: 0.5,
    chirpDepth: 0.5,
    loudnessAtNight: 0.035,
  },
};
