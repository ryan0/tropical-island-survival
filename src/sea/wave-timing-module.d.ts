// The functions the build makes from src/sea/wave-timing/*.glsl (tools/glsl-for-program-plugin.ts), under the
// names they have in the shaders, where each is described.
declare module 'virtual:wave-timing' {
  export function swellSpeed(depth: number): number;
  export function setShare(wavesGoneBy: number, variety: number): number;
  export function sizeAlongCrest(waveSize: number, alongShore: number, variety: number): number;
  export function usualSizeOfWave(fullSize: number, turns: number, variety: number): number;
  export function sizeOfWave(fullSize: number, th: number, turns: number, variety: number): number;
  export function reachOfWave(turns: number): number;
  export function alongShoreSwing(th: number, t: number, variety: number): number;
  export function comesRoundTo(facing: number): number;
  export function crestIsLate(th: number, wavesGoneBy: number, variety: number): number;
  export function secondsSinceCrest(
    turns: number,
    period: number,
    th: number,
    variety: number,
  ): number;
  export function breakingDepthOf(waveSize: number): number;
  export function breakerHeightOf(breakingDepth: number): number;
  export function shoaledHeight(waveSize: number, depth: number, breakerHeight: number): number;
  export function breakDepth0(): number;
  export function breakDepth1(): number;
  export function breakDepth2(): number;
  export function breakDepth3(): number;
  export function sinceCrossing(
    since0: number,
    since1: number,
    since2: number,
    since3: number,
    breakingDepth: number,
  ): number;
  export function shoalingSeconds(
    since0: number,
    since1: number,
    since2: number,
    since3: number,
    breakingDepth: number,
  ): number;
  export function lipDrops(): number;
  export function lipFallSeconds(breakerHeight: number): number;
  export function secondsAStageAfter(): number;
  export function stageOf(sinceBreaking: number, lipFall: number): number;
  export function steepeningAt(stage: number): number;
  export function standsAsBreaker(crestStage: number): number;
  export function brokenAt(crestStage: number): number;
  export function surfSimilarity(
    shoaling: number,
    breakingDepth: number,
    breakerHeight: number,
    period: number,
  ): number;
  export function heavinessOf(
    similarity: number,
    breakerHeight: number,
    th: number,
    wavesGoneBy: number,
    variety: number,
  ): number;
  export function throwsLip(heaviness: number): number;
  export function fallsClear(heaviness: number): number;
  export function crumblesLate(th: number, wavesGoneBy: number, canPlunge: number): number;
  export function crestSinceBreaking(sinceBreakingHere: number, sinceCrest: number): number;
  export function beachRises(): number;
  export function sheetRisesFor(reach: number): number;
  export function sheetSlidesFor(reach: number): number;
  export function sheetIsOn(since: number, reach: number): number;
  export function sheetEdge(reach: number, on: number): number;
  export function reachOfSheet(
    fullReach: number,
    th: number,
    wavesGoneBy: number,
    variety: number,
  ): number;
  export function lastAtWaterline(turnsAtWaterline: number, period: number): number;
  export function sinceAtWaterline(
    turnsAtWaterline: number,
    wavesGoneBy: number,
    period: number,
    th: number,
    variety: number,
  ): number;
  export function edgeBetweenSheets(
    fullReach: number,
    turnsAtWaterline: number,
    period: number,
    variety: number,
  ): number;
  export function chopStandsAt(depth: number, offBeach: number): number;
  export function chopIsOpen(alongReef: number): number;
  export function runUpOf(
    fullReach: number,
    th: number,
    turnsAtWaterline: number,
    period: number,
    variety: number,
  ): number;
  export function crestHalfLength(height: number, depth: number, wavelength: number): number;
  export function frontLengthOf(
    halfLength: number,
    height: number,
    steepening: number,
    whiteWater: number,
  ): number;
  export function backLengthOf(
    halfLength: number,
    height: number,
    steepening: number,
    whiteWater: number,
  ): number;
  export function waveShape(fromCrest: number, frontLength: number, backLength: number): number;
  export function troughUnder(height: number, halfLength: number, wavelength: number): number;
  export function suckedDown(
    fromCrest: number,
    height: number,
    frontLength: number,
    steepening: number,
  ): number;
  export function whiteWaterHeight(breakerHeight: number, sinceBreaking: number): number;
  export function shoreStageOf(sinceBreaking: number, lipFall: number): number;
  export function shoreBreakerHeight(runsInHigh: number, canPlunge: number): number;
  export function shoreBreakingDepth(shoreBreaker: number): number;
  export function shoreWaveHeight(
    runsInHigh: number,
    shoreBreaker: number,
    depthAtBeach: number,
  ): number;
  export function offBeachWhereDeep(depth: number): number;
  export function sinceShoreBreaking(breaksIn: number, depthAtBeach: number, speed: number): number;
  export function shoreBreaksLate(th: number, wavesGoneBy: number, canPlunge: number): number;
  export function shoreWaveIsWhite(shoreStage: number, canPlunge: number): number;
  export function reefsWhiteLeft(shoreStage: number, canPlunge: number): number;
  export function highestCarried(depthAtBeach: number): number;
  export function whiteRunsOn(): number;
  export function depthWhiteFeels(depth: number, depthFurtherOut: number): number;
  export function whiteWaterAt(broken: number, height: number, depth: number): number;
  export function metresInLagoon(shoreline: number, distanceFromCentre: number): number;
  export function offBeachInLagoon(offBeach: number, metresIn: number): number;
  export function lagoonIsClosedIn(fromInlet: number, metresIn: number): number;
  export function lagoonsWindHasRaised(downwind: number): number;
}
