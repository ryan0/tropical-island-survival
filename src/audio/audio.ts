import type { SurfHeard } from '../sea/surf-heard';
import { audioConfig } from './audio-config';

export type SoundState = 'on' | 'off' | 'unavailable';

export interface Audio {
  /** Switches the sound on or off. The first call builds it: a browser allows that only in a tap. */
  toggle: () => SoundState;
  /** What reaches the player of the waves that are breaking near by. */
  hearSurf: (surf: Readonly<SurfHeard>) => void;
  /** `night` is 0 by day and 1 at night. */
  update(night: number): void;
}

/** What the waves change in the surf's sound. */
interface SurfSound {
  roarFilter: BiquadFilterNode;
  roar: GainNode;
  thump: GainNode;
  hiss: GainNode;
}

interface Sound {
  context: AudioContext;
  /** Everything passes through this on its way out; it fades the sound in and out. */
  master: GainNode;
  surf: SurfSound;
  crickets: GainNode;
}

// Safari before 14.1 knows the audio context only by its old name, and a browser may have none.
interface BrowserAudio {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

function createContext(): AudioContext {
  const browser: BrowserAudio = window;
  const Context = browser.AudioContext ?? browser.webkitAudioContext;
  if (Context === undefined) throw new Error('this browser has no audio');
  return new Context();
}

/** Noise in which each sample keeps so much of the one before: change 1 is all hiss, near 0 a deep rumble. */
function createNoise(context: AudioContext, change: number, loudness: number): AudioBuffer {
  const length = context.sampleRate * audioConfig.surf.noiseSeconds;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let value = 0;
  for (let i = 0; i < length; i++) {
    value = value * (1 - change) + (Math.random() * 2 - 1) * change;
    samples[i] = value * loudness;
  }
  return buffer;
}

function playRoundAndRound(context: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  noise.start();
  return noise;
}

function createFilter(
  context: AudioContext,
  type: BiquadFilterType,
  hertz: number,
): BiquadFilterNode {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hertz;
  return filter;
}

function createGain(context: AudioContext, loudness: number): GainNode {
  const gain = context.createGain();
  gain.gain.value = loudness;
  return gain;
}

/** The surf, with no wave breaking near by yet. */
function createSurf(context: AudioContext, output: AudioNode): SurfSound {
  const { noiseChange, noiseLoudness, roar, farSwell, thump, hiss } = audioConfig.surf;
  const deepNoise = playRoundAndRound(context, createNoise(context, noiseChange, noiseLoudness));
  const whiteNoise = playRoundAndRound(context, createNoise(context, 1, 1));

  const roarFilter = createFilter(context, 'lowpass', roar.passesBelowHertz);
  const roarLoudness = createGain(context, roar.loudnessAlways);
  deepNoise.connect(roarFilter).connect(roarLoudness).connect(output);

  const swell = context.createOscillator();
  swell.frequency.value = farSwell.radiansPerSecond / (2 * Math.PI);
  swell.connect(createGain(context, farSwell.inLoudness)).connect(roarLoudness.gain);
  swell.start();

  const thumpLoudness = createGain(context, 0);
  deepNoise
    .connect(createFilter(context, 'lowpass', thump.passesBelowHertz))
    .connect(thumpLoudness)
    .connect(output);

  const hissLoudness = createGain(context, 0);
  whiteNoise
    .connect(createFilter(context, 'highpass', hiss.passesAboveHertz))
    .connect(createFilter(context, 'lowpass', hiss.passesBelowHertz))
    .connect(hissLoudness)
    .connect(output);

  return { roarFilter, roar: roarLoudness, thump: thumpLoudness, hiss: hissLoudness };
}

/** Returns the gain that sets how loud the crickets are; they start silent. */
function createCrickets(context: AudioContext, output: AudioNode): GainNode {
  const config = audioConfig.crickets;
  const tone = context.createOscillator();
  tone.frequency.value = config.toneHertz;
  const chirping = context.createGain();
  chirping.gain.value = config.chirpLevel;

  const chirp = context.createOscillator();
  chirp.type = 'square';
  chirp.frequency.value = config.chirpsPerSecond;
  const chirpDepth = context.createGain();
  chirpDepth.gain.value = config.chirpDepth;
  chirp.connect(chirpDepth);
  chirpDepth.connect(chirping.gain);

  const swell = context.createOscillator();
  swell.frequency.value = config.swellsPerSecond;
  const swellDepth = context.createGain();
  swellDepth.gain.value = config.swellDepth;
  swell.connect(swellDepth);
  swellDepth.connect(chirping.gain);

  const loudness = context.createGain();
  loudness.gain.value = 0;
  tone.connect(chirping);
  chirping.connect(loudness);
  loudness.connect(output);
  tone.start();
  chirp.start();
  swell.start();
  return loudness;
}

function createSound(): Sound {
  const context = createContext();
  const master = context.createGain();
  master.gain.value = 0;
  const surf = createSurf(context, master);
  const crickets = createCrickets(context, master);
  master.connect(context.destination);
  return { context, master, surf, crickets };
}

export function createAudio(): Audio {
  let sound: Sound | null = null;
  let isOn = false;

  return {
    toggle() {
      try {
        sound ??= createSound();
        isOn = !isOn;
        void sound.context.resume();
        sound.master.gain.linearRampToValueAtTime(
          isOn ? audioConfig.loudness : 0,
          sound.context.currentTime + audioConfig.fadeSeconds,
        );
        return isOn ? 'on' : 'off';
      } catch {
        return 'unavailable';
      }
    },

    hearSurf(heard) {
      if (sound === null) return;

      const { roar, thump, hiss } = audioConfig.surf;
      const { surf } = sound;
      surf.roar.gain.value = roar.loudnessAlways + roar.loudnessOfWaves * heard.roar;
      surf.roarFilter.frequency.value = roar.passesBelowHertz + roar.brighterBy * heard.roar;
      surf.thump.gain.value = thump.loudness * heard.thump;
      surf.hiss.gain.value = hiss.loudness * heard.hiss;
    },

    update(night) {
      if (sound !== null) sound.crickets.gain.value = night * audioConfig.crickets.loudnessAtNight;
    },
  };
}
