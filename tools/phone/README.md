# Measuring on the phone

The phone is the judge of how fast the island is. This folder has it measured without anybody walking about and
reading numbers off the corner of the screen.

## By one tap

```
npm run dev:phone
```

prints a code to scan for the page itself, and a second for **the measuring page** (`measure.html`). Hold the
phone as you play, press a button, and leave it alone until it says it is done:

- **compare … with …** (about five minutes): the working files, or `dist/` if it was built since they last changed,
  against the last build merged, at four places, in turns. This is the first thing to read. (It is offered
  once `npm run check` or `npm run compare` has built the merged one.)
- **measure …, place by place** (about five): one build at eight places, and at the first of them the frame
  drawn without this and without that.
- **say who holds the frame** (about three): the same view with less and less asked of the graphics card, so
  that the results end with how much of a frame is the colouring of dots, how much the corners, and how much the
  program's own (`src/core/who-holds-the-frame.ts`). The run before does this too; and the debug panel, as played, by
  its button `record who holds the frame, in turn`.
- *choose what is measured*: any two builds (the reference build, those in `dist/`, those put in
  `phone-readings/builds/`, or any address), any places, any of the panel's switches one at a time.
- *play for five minutes first*: a cold phone and a warm one are two phones. The first place is also visited
  again and again through a run, and the results say what it gave as the minutes passed.

The results come to this computer by themselves: `phone-readings/<when>.txt` to read and `.json` with
every figure. If the page is taken down in the middle, open it again: what it had is kept, and it offers to go on.

From the public site it needs no computer: `npm run build:measuring` makes `dist/measure.html`, one file to lie beside
`index.html`. There it offers the site's builds and ends with the results to be copied.

## What the figures are

*As played* is what the player gets, and never quicker than the browser allows: Chrome on Android holds a page to 60 a
second. *Flat out* has no such ceiling: frames are drawn back to back and each waited for, so it is the figure that
tells two builds apart. It is more than a played frame's time, for nothing overlaps in it. Drawn
again at one and a half times the dots each way, it says how much of a frame goes by the dots.

In a comparison the number in brackets is how far one build came out from itself. **A difference smaller than that
says nothing.** The last lines are what the card charges for single things (a sum, a picture read, a corner):
they say what a change still to be made might save.

`tools/look/phone-estimate.ts` guesses the phone's frame with no phone, and is a quarter off
(`docs/research/testing-for-phones.md`). Each run's readings belong in `tools/look/phone-readings.ts`, which it learns from.

## By one command, over a cable

**Not yet tried with a phone:** none has been plugged in. All of it but `adb`'s own part has been run against a
desktop Chromium.

```
node tools/phone/over-cable.ts
```

runs the same page in the phone's Chrome and prints what it found. It needs USB debugging on (Settings → System → Developer options), the
cable, and a yes to the question the phone then asks; it says in words which of them is missing. The head of the file has its options:

- `--builds`, `--places`, `--conditions`, `--first 5` choose what is measured.
- `--pictures` keeps a picture of the screen at each stop. `--trace 5` keeps what Chrome was doing for five seconds, for
  <https://ui.perfetto.dev>.
- `--past-60` takes off the hold at 60 for the run and asks Chrome for the card's own timer. Once, by
  hand on the phone: `chrome://flags/#enable-command-line-on-non-rooted-devices` on, and Smooth Display on
  (Settings → Display). It **closes Chrome and starts it again, twice**: once with the switches, once to be as it was (private tabs are lost). The results say
  whether the page was in fact given more than 60, and whether the timer answered.

## Files

| File | What it holds |
|---|---|
| `measure.html`, `measure.ts` | The page: its buttons and words |
| `places.ts` | Where it stands and what it can leave out: change these to measure something else |
| `run.ts`, `take-steps.ts`, `run-in-words.ts` | What a run is, how it is done, how it is told |
| `island-in-frame.ts`, `frames.ts` | A build opened inside the page, its clock held; the two ways of timing |
| `watch-the-start.ts` | How long the island took to stand, and what it waited for |
| `prices.ts`, `card-bench.ts` | What the card charges for single things |
| `builds.ts`, `readings-server.ts` | Which builds there are to measure; the computer's end |
| `over-cable.ts`, `phone-on-cable.ts`, `browser-by-wire.ts` | The command for a phone on a cable |
| `shadows.html`, `shadows.ts` | The older page of tests that found the phone's shadow faults |
