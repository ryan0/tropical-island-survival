// How well a wave's crest is held here, 0 to 1, as a crest's mesh hands it on to its dots (crest-place.glsl finds it), and
// which dots are that mesh's to draw.

// Held less than this, a crest is not drawn by a mesh of its own.
const float HELD_TO_BE_DRAWN = 0.13;

// Two directions beside one another may follow two waves, each having changed to the next in its own time. So the number
// handed on is greater by this for every second wave: a face between one wave and another, stretched over all the sea
// that lies between them, is told by a number that no single wave has, and is not drawn. (They were white lines that came
// on all at once along a hundred metres of the far reef, went, and came on again as the next column changed over: the
// columns are wide apart there.)
const float EVERY_SECOND_WAVE = 1000.0;
bool isOnOneCrest(float markedHeld) {
  float held = mod(markedHeld, EVERY_SECOND_WAVE);
  return held >= HELD_TO_BE_DRAWN && held < 1.5;
}
