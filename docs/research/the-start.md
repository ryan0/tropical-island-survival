<!-- Measured on 25 December 2026 by an Opus helper ("lean and clean"), on the owner's desktop. Nothing in it was read on a phone. -->

# The start: what the page does before the island stands

It is the longest wait a player has. `tools/look/start-time.ts` measures it here; the measuring page
(`tools/phone`) says it on the phone itself, at the end of its run.

## What the player sees

The page's title, the DAY button and the stick are on the screen a tenth of a second after the page opens. Then
nothing moves and nothing answers until the island stands: the program works in one stretch. A touch in a stretch of
several seconds may bring up Chrome's "page unresponsive".

## Where the time goes

On the desktop's own card, nobody else at work, three openings within one in a hundred of each other: the processor
works 6.7 s, the island is on the screen at 7.4 s, and the page stands still for 6.7 s at a stretch.

| System | ms | The most of it |
|---|---|---|
| the reef | 1520 | the coral cover 520, sea plants 310, the corals' own shapes and pictures the rest |
| the land's plants | 1300 | finding places 490, building models 440, the sprigs' pictures 140 |
| the first frame | 600 | waiting for the graphics driver's shaders, most of it |
| the ground | 540 | |
| the ground's tiles | 490 | pictures painted by arithmetic |
| the sea floor's pictures | 480 | when each wave arrives 210 |
| grass, billows, the sea's bed, animals, palms, the breaker | 170 to 210 each | |

After that the tail is long and flat: the largest single function is the wait for shaders (580 ms), the next the
island's radius (220), then the coral gardens' mounds (180).

## What was made faster on 25 December

The processor's time fell from 7.9 to 6.8 s and the island stood a second sooner (both on a busy machine, builds
opened in turns), with every place, turn, size and colour the same number for number:

- **The height formula leaves out what cannot matter where it is asked** (the reef's gardens and channels in deep
  water): in the deep sea it takes a sixteenth of the time, elsewhere nine tenths to two thirds.
- The coral cover, the noise, the reef's footing and the driftwood no longer make small objects in their inner loops.
- The ground's cutting asks how far the reef and the shore are once for each corner, not once for each triangle (done
  after those two figures were taken).

## What was tried and is not worth it

- **Keeping heights once worked out**: of 1.8 million askings only 4 in 100 are for a spot asked before.
- **A cheap "too low here" before a plant asks for the height**: 0.06 s, for those askings are the cheap ones now.
- **Beginning on the scene's shaders before the plants are built**: 0.9 s *slower* while canvases were the graphics
  card's, for each reading of a canvas then waits behind the shaders. They are the processor's now; not tried again.
- **Beginning on the shaders of the clouds and of the pictures made each frame when their painters are made**: the
  waiting for shaders came to 347 ms and not 381, three openings each, which differ among themselves by 150.

## Canvases that come back empty

On 25 December two builds, on a card crowded with pages, drew every palm without its crown and thinner grass far off;
drawn again they were whole. What the two share is a canvas painted at the start and read back. Tried by itself: once
the browser's graphics process has died, a canvas that the card paints reads as nothing but noughts, with no error and
no word that it was lost, while one painted by the processor (`willReadFrequently`) is untouched. So every canvas is
now the processor's (`src/core/canvas.ts`). That the crowns were lost in this way is likely and not shown: a card short
of memory was not tried.

## Proposals, for the owner to agree

**1. The start in stretches.** `main.ts` waits for `setTimeout` between systems, and the browser has its turn. The
island is the same; the title could say how far along it is, and a touch is answered. Tried with nine such turns
(before the lights, the sea, the water's materials, what stands on the island, the plants, the tussocks, the reef, the
animals and what tells whether the sea is in view): it takes no longer, 7.18 s of the processor's time against 7.22,
three openings each. The longest stretch falls from 6.7 s to 1.6 s; what is left is the reef, which would want a turn
inside it. A few lines, and nothing to keep in step afterwards; but what listens for a touch or a
turned screen must not be called before what it works on is built.

**2. Pictures painted beside the rest, by workers.** The ground's tiles, the sea's bed, the billows, the ripples, the sea
floor, the turf, the clouds and the corals' surface are arithmetic alone, and come to 1.8 to 2.5 s of the 6.7. A worker
would paint them while the program places things. That is the most it could save on this desktop, reckoned and not
tried; a phone's share is not known. It costs a second script inside the one page, and an order of building that
waits for pictures.

**3. Places worked out ahead and shipped in the page.** Finding places is 1.4 to 1.5 s of the 6.7. There are some
105,000 of them, 1.2 to 1.6 MB more in a page of 4.25 MB. A lighter form ships only the answers (this spot was kept,
that one not) in about 100 KB, and still works out the heights of those kept. Either has to be made anew whenever the
island's shape or a kind's rule changes, and a stale one shows as plants in the air: the dearest of the three to keep.

The first and the second go together, and the first is the one to begin with.
