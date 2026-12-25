import { FULL_TURN } from '../core/maths';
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

function createOscillator(
  context: AudioContext,
  hertz: number,
  type: OscillatorType = 'sine',
): OscillatorNode {
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.value = hertz;
  return oscillator;
}

/** The surf, with no wave breaking near by yet. */
function createSurf(context: AudioContext, output: AudioNode): SurfSound {
  const { noiseChange, noiseLoudness, roar, farSwell, thump, hiss } = audioConfig.surf;
  const deepNoise = playRoundAndRound(context, createNoise(context, noiseChange, noiseLoudness));
  const whiteNoise = playRoundAndRound(context, createNoise(context, 1, 1));

  const roarFilter = createFilter(context, 'lowpass', roar.passesBelowHertz);
  const roarLoudness = createGain(context, roar.loudnessAlways);
  deepNoise.connect(roarFilter).connect(roarLoudness).connect(output);

  const swell = createOscillator(context, farSwell.radiansPerSecond / FULL_TURN);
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
  const tone = createOscillator(context, config.toneHertz);
  const chirping = createGain(context, config.chirpLevel);

  const chirp = createOscillator(context, config.chirpsPerSecond, 'square');
  chirp.connect(createGain(context, config.chirpDepth)).connect(chirping.gain);

  const swell = createOscillator(context, config.swellsPerSecond);
  swell.connect(createGain(context, config.swellDepth)).connect(chirping.gain);

  const loudness = createGain(context, 0);
  tone.connect(chirping).connect(loudness).connect(output);
  tone.start();
  chirp.start();
  swell.start();
  return loudness;
}

function createSound(): Sound {
  const context = createContext();
  const master = createGain(context, 0);
  const surf = createSurf(context, master);
  const crickets = createCrickets(context, master);
  master.connect(context.destination);
  return { context, master, surf, crickets };
}

function fadeTo({ master: { gain }, context: { currentTime } }: Sound, loudness: number): void {
  // (from where it is now: a ramp begins where the one before it ended, and that was as the button was last tapped)
  gain.cancelScheduledValues(currentTime);
  gain.setValueAtTime(gain.value, currentTime);
  gain.linearRampToValueAtTime(loudness, currentTime + audioConfig.fadeSeconds);
}

export function createAudio(): Audio {
  let sound: Sound | null = null;
  let isOn = false;

  // A browser goes on playing a page that nobody looks at: behind another, or with the phone's screen off.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void sound?.context.suspend();
    else if (isOn) void sound?.context.resume();
  });

  return {
    toggle() {
      try {
        sound ??= createSound();
        isOn = !isOn;
        void sound.context.resume();
        fadeTo(sound, isOn ? audioConfig.loudness : 0);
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
