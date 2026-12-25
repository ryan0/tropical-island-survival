import type { SharedUniforms } from '../core/shared-uniforms';
import type { Player } from '../player/player';
import type { DebugSection, DebugSlider } from '../ui/debug-panel';

/**
 * Levels for how what is under the water looks and moves, which nothing but a person's eyes can
 * set (docs/ROADMAP_HISTORY.md, "Wading made him queasy"): moving through water in a full screen turned
 * Ryan's stomach, and what eases one person is not what eases another. He has set them (the
 * evening of 26 November 2026: core/shared-uniforms.ts has where), and they are folded away
 * behind the panel's `levels` switch, where they do not crowd it; the tools that measure what
 * moves under the water still set them (tools/look/wade.ts).
 */
export function seenThroughWaterLevels(
  uniforms: SharedUniforms,
  player: Pick<Player, 'isEyeSteady' | 'setEyeSteady'>,
): DebugSection {
  const level = (
    label: string,
    held: { value: number },
    highest: number,
    step = 0.05,
  ): DebugSlider => ({
    label,
    lowest: 0,
    highest,
    step,
    get: () => held.value,
    set(value) {
      held.value = value;
    },
  });
  return {
    heading:
      'what is seen through the water: levels only an eye can find (the middle of each is as designed)',
    shownBy: 'levels',
    sliders: [
      // (How strongly the sea bends light, as a share of what water does: at 1 what is under it is
      // drawn where it seems to be through water, at nought where it is, which is the look before
      // 20 November 2026 with the faults that had. Every level between is a liquid that bends light
      // less than water, and all that is under it keeps its places by that one law.)
      level('raising', uniforms.uRaisingShare, 1),
      level('ripples bend', uniforms.uBendingShare, 2),
      // (the far floor smeared by the fine ripples: at nought it is drawn sharp to the horizon)
      level('smeared by ripples', uniforms.uSmearingShare, 3),
      // (at 1 everything under shallow water shivers with the fine ripples, as before 26 November)
      level('fine ripples bend', uniforms.uFineRipplesBend, 1),
      level('light net', uniforms.uLightNetShare, 2),
      // (the player's own marks: how strong his wake is and how dark his shadow, 1 as designed)
      level('wake', uniforms.uWakeShare, 3),
      level('own shadow', uniforms.uOwnShadowShare, 1.6),
    ],
    // (kept for comparing: the eye does not bob with each step, nor rise and fall while afloat, nor ride the waves)
    switches: [{ label: 'steady eye', set: player.setEyeSteady, isOn: () => player.isEyeSteady }],
  };
}
