/**
 * The text of one of three.js's shaders with a piece of it replaced. The piece must be there: three.js of another
 * version would otherwise draw the thing wrongly, or plain, and say nothing.
 */
export function patched(shader: string, piece: string, replacement: string): string {
  if (!shader.includes(piece)) throw new Error(`three.js's shader has no "${piece}"`);
  // (a function, for in a text "$" would have a meaning)
  return shader.replace(piece, () => replacement);
}
