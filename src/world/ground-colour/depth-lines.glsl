// With the sea drained (uDebugMode 5): lines of equal depth, a metre apart and every fifth bolder, to read the floor's shape
// by.
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
if (uDebugMode > 4.5 && waterDepth > 0.0) {
  float pixelsFromLine = abs(fract(waterDepth + 0.5) - 0.5) / depthAcrossPixel;
  float pixelsFromBoldLine = abs(fract(waterDepth * 0.2 + 0.5) - 0.5) * 5.0 / depthAcrossPixel;
  float line = max(0.4 * (1.0 - smoothstep(0.5, 1.3, pixelsFromLine)),
    0.7 * (1.0 - smoothstep(1.0, 2.2, pixelsFromBoldLine)));
  diffuseColor.rgb *= 1.0 - line;
}
#endif
