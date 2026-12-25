import { SEA_DRAINED, type SharedUniforms } from '../core/shared-uniforms';
import type { TestHooks } from '../core/test-hooks';
import type { Player } from '../player/player';
import type { Sea } from '../sea/sea';
import type { DebugSwitch } from '../ui/debug-panel';
import type { FrameRateLabel } from '../ui/frame-rate-label';

/** The everyday switches: for looking at the scene and at what the waves are doing. */
export function everydaySwitches(
  { water, crestLine }: Pick<Sea, 'water' | 'crestLine'>,
  uniforms: SharedUniforms,
  testHooks: Pick<TestHooks, 'stopClock'>,
  player: Pick<Player, 'setFlying' | 'isFlying'>,
  frameRate: FrameRateLabel,
): DebugSwitch[] {
  // Only one of these can be on at a time: each button shows whether its own is.
  const waterDebug = (mode: number) => ({
    set(on: boolean) {
      uniforms.uDebugMode.value = on ? mode : 0;
    },
    isOn: () => uniforms.uDebugMode.value === mode,
  });
  return [
    { label: 'fly', key: 'f', set: player.setFlying, isOn: () => player.isFlying },
    { label: 'drain the sea', key: 'g', ...waterDebug(SEA_DRAINED) },
    { label: 'frame rate', set: frameRate.show, isOn: () => frameRate.isShown },
    {
      label: 'wireframe',
      set(on) {
        for (const material of water.waveMaterials) material.wireframe = on;
      },
    },
    { label: 'freeze waves', set: testHooks.stopClock },
    { label: 'waves off', ...waterDebug(1) },
    { label: 'no falling lip', ...waterDebug(2) },
    { label: 'plain water colour', ...waterDebug(3) },
    { label: 'sea floor pictures', ...waterDebug(4) },
    { label: 'breaking crests', set: crestLine.show, isOn: () => crestLine.isShown },
    // Every wave on the reef breaks in the one shape, from soft to heavy (heavinessHeld in src/sea/waves.glsl).
    ...['soft', 'crumbling', 'plunging', 'barrelling', 'heavy'].map((shape, place) => ({
      label: `waves: ${shape}`,
      ...waterDebug(-1 - place),
    })),
  ];
}
