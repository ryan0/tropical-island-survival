/** Has an element go on hearing of a finger or a mouse that has pressed it, wherever that slides to. */
export function keepPointer(element: Element, { pointerId }: PointerEvent): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // A pointer that has already lifted cannot be captured. All that asks for this works without it.
  }
}
