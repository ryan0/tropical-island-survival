# Roadmap

Where the island stands, what to do first, what is left and in what order, what was agreed and still holds, and what waits
for Ryan's word. Ryan decides when the order changes.

How each thing came about, what was tried and thrown out, and what every judge said is in `ROADMAP_HISTORY.md`, by section
and date; why things are built as they are is in `DECISIONS.md`, by number. In the lists below *(D 49)* is that decision, and
*(H "The next performance pass")* that section of the history. **Keep this file short:** when a thing is done it goes out of
here, and the account of it to the end of the history.

## Where things stand (25 December 2026)

- `main` has all of the look so far: the sea's surface, the lagoon as one water with the ocean, the wind in km/h. Merged and
  pushed at Ryan's word on 25 December ("This is great").
- **Built, and waiting for Ryan's look and the phone:** `fast-11-lean-and-clean`, the same day: the island made faster and the code
  cleaner, with the look as it was (D 270 to 284; H "Lean and clean"). On this desktop's card a frame is 13 to 28% shorter, most
  inland from the beach; the phone has not been asked. three.js 0.128 stays (D 275).
- **The phone** (a Pixel 10): "now a bit worse (not much)" with the sea's surface in (25 December). Last read place by place on
  24 December, before that work: 60 on the lagoon's shore, 40 to 60 inland from the beach, 45 to 60 in deeper water, and
  30 to 40 at two places, the ocean's beach looking out and the break looking back at the island. So it is the breaking strip
  near at hand that holds it, and no longer the land (`DEVICE_NOTES.md`, "What the sea costs the Pixel 10").

## What to do first

1. Read the phone, by one tap: `npm run dev:phone`, the second code, the first button; then `say who holds the frame`
   (`tools/phone/README.md`). What it says decides which of the lines under "Speed" comes first. What else to ask is in `DEVICE_NOTES.md`, in the
   sections that begin "New on".
2. Ask Ryan what is under "Waiting for Ryan's word", below, a few at a time.
3. Then the order below.

## The order

Agreed on 15 November 2026. Of its eight steps the breaking wave, the wider reef and the moonlit night are built; these are left:

1. **The look, where a judge still finds it weakest** ("What is open", below), subject by subject, a sitting at a time.
2. **A first piece of the game.** The scene is far ahead of the game. Picking one thing up, with a count on the screen, settles
   the shape of `src/game/` against something real and tries touch on the phone. It may come sooner if Ryan would
   rather have the game move. He wants to talk it through first.
3. **Many more kinds of plant, rock and prop,** by the way worked out in "A proposal: many more kinds at a flat cost" (H): far things as
   pictures of themselves, one draw for a whole far square; near things of a class in one mesh a square. Ryan: "sound useful or at least
   worth trying when we get there". Each step is judged on the phone before the next.
4. **Rain,** light, then heavy, then a storm with more wind than now. It reuses the clouds, the light and the wind: an overcast
   sky, rings on the lagoon, wet sand and leaves, streaks in the air. It is the weather a survival game leans on most.
5. **The night's rest:** the moon's phases, which the light and the reef's clock follow (most of the reef's food comes on known
   nights: `REEF.md`); the moon by day; a night without a moon.
6. **The ground close up:** things to pick up, where the first survival actions happen.
7. **Survival systems,** to be designed with Ryan: thirst, hunger, warmth, rest; gathering, crafting, fire, shelter. What each plant
   gave and what gates its use is in `ISLET.md`, the reef's food and dangers in `REEF.md`.

**Later:** the tide, after the moon (`REEF.md`, its last section, has what to keep to meanwhile); overhangs, caves and roofed surge channels on the
reef; a swell from any direction ("we will at some point want" it); the phone held sideways (the pictures follow a turned screen already; the debug panel would cover the stick); a larger island or several.

## What is open

Worst first in each list, as judges and those who did the work left them. An entry was checked against `DECISIONS.md` on 25 December 2026, not
looked at again on the screen: look before mending.

### Speed

- The breaking strip near the eye, from the ocean's beach and from the break looking back (H "What was next", 24 December).
- What a frame draws on land, dearest first: the hedge and the broadleaf trees, the palms' fronds, the turf far off (the same).
- The ground on the screen is still 28 to 32% of a frame on the beach, spread evenly: dry land 8 to 12, the swash 4 to 6, the sand's relief, litter and
  stones 3 to 4 each. No part is large; the next real saving there is a simpler look (D 280).
- three.js's own bookkeeping is half the program's time, and a loop of our own inside it a seventh of that: only if the phone says that the program holds the frame (D 275).
- The foam's picture made every other frame. It wants a film before it is believed (the same).
- What lies under the sea, seen from the land: coral and rock by the thousand, a few dots each. A shape from afar for a patch of them (H "The seventh sitting").
- The wood inside the shapes for arm's length: most of a near shrub's triangles (the same).
- The start: 6.8 s of the program's time on this desktop, in stretches of two seconds at the most. Pictures painted by workers, and places shipped in the page, are
  weighed in `docs/research/the-start.md`. The measuring page says how long the phone takes.
- The program makes 174 kB of garbage a frame, hardly any of it things we make on purpose: numbers, in the picking out of the plants in view (a fifth) and in the program's copy of the waves (a fifth).
- The panel's `no shadows` halts the island for a second or more, for every lit shader is built anew (D 283 has the way round it).
- The screen's sharpness is read once, at the start: a window moved to another screen keeps the first one's (`src/core/stage.ts`).
- After a day with the page left open the waves move less evenly: the shaders' seconds have grown too large to be told finely (`src/core/clock.ts` could leave long gaps out).

### The sea

- *Whitecaps* have no thickness, and there are too few of the middle sizes; their foam lies on clear water, where a real one leaves a milky cloud.
  The first wants the crest itself raised where it breaks, the second a sea that remembers where it broke, as the reef's foam does (H "What was next", 25 December).
- *A wave's face:* beside the white water its marks run down the slope in smears, and its foot lacks the long pale slivers of sky (the same).
- *The reef's wave:* its white is an even mass with a net for a pattern (H "The night of 24 December"); its foot is a straight line in its last second and hardly any foam
  runs ahead of it over the flat (D 158); the two heaviest shapes are too alike from in front, and the hollow has no round wall from the side (H "Breaking waves of every shape").
- *The shore's waves:* the small wave's folded lip is angular, with a grey wedge under its white; the landed white begins in patches with a clear edge and grows from nothing to a third of the
  view in half a second; the wave throws up no drops (H "What was next", 25 and 23 December; "The waves on the shore").
- *The lagoon:* waves in the middle distance look higher than those at one's feet; in a fresh wind it wants more small whitecaps far off; a faint net of old foam near the eye; the net of light in its shallows is
  one even net (H "What was next", 25 and 24 December).
- *The shallows:* near the eye the surface hardly shows but for glints. *The near sea in a light breeze* is a little soft, and its ripples go too much one way (H "What was next", 25 December).
- *The sea takes no shade:* with a low sun the white by the east beach is bright beside trees' shadows on the sand. To try with Ryan there to read the phone: the shade worked out at the mesh's
  corners. One more shader that reads the shadows is what cost the phone its graphics in November (H "The waves on the shore").
- *Beyond 40 km/h:* waves that lengthen with the wind, and foam in streaks (D 269).
- *Where the shores differ:* the north-eastern shore is clearly calmer than it was (`LEFT_IN_THE_LEE` gives it more surf); a short crease in a crest deep in the western notch;
  in a gale a scrap of froth on a small wave comes on at once (H "What was next", 25 December).
- *A swell from any direction, and more than one breaking wave at a time:* what ties the wave to one swell is a table in H "What ties the breaking wave to one swell".

### Under water, and the reef

- The reef's order of work, from its second item on: the corals off home placed by exposure and by the reef's curve, the pink ridge dressed, fire coral, the drop-off
  and the lee dressed with the kinds we lack, the sights placed once (`REEF.md`, "The order of work").
- Heads behind the crest as models; the blocks in the notches and the stepped walls of the grooves, which are faceted: models too, or finer ground there (H "His four notes on the night's work").
- Weed lies in flat mats with abrupt ends; a coral head is sharp beside a floor that goes to a blur in the middle distance; the smaller boulder corals are smooth and alike; some clam shells
  have a hard line (H "What was next" and "The night of 24 December").
- Patches of reef in the lagoon are darker against their sand than four photographs of five (H "Wading made him queasy", "Not done of the night's plan").
- Seen from below, a breaking wave has no lip, its foam is a flat pale sheet and whitecaps do not show (H "The second sitting, after Ryan's notes").
- A lone pyramid of rock on the steep fore reef (H "What was next", the ninth sitting).

### The land

- *Turf from the eye's height* is flat with a jagged edge (H "The night of 24 December").
- *The player walks through every rock* (H "What was next", 24 December).
- *What lies on the ground:* litter in strips with square ends; dry fronds are a sheet up close; a pebble is a smooth lump (the same).
- *The hedge:* flat and hazy from the beach; its rosettes are all one fan, and dark rods show in its gaps (the same, and "The night of 24 December").
- *Trees and palms:* leaves smooth and of one green, like moulded plastic; long roots end in a dark point where the ground falls away; a palm's foot has a cut corner; at a full wind fronds cross a
  neighbour's trunk; trees change shape in 0.6 s as seen from the air (the same).
- *The feet of trees and logs:* the clear line where wood meets ground. What would answer it is the ground heaped against the wood (D 49), Ryan's to agree.
- *Kinds against photographs:* what each still lacks is in H "The third sitting: the trees and the pandanus" ("What is left, by kind"), much of it done since (D 167 to 252): draw the kind first. The study's free models
  are there to learn from (`docs/study/`), the palm's foot against the scan of a real root boll first.
- *New kinds:* Guettarda, Pemphis on rock, Cassytha over the hedge, the marks of people round home, the stages of the coconut, trees with a tell for the lagoon's shore (`ISLET.md`, "What to build next"); ironwood (H "The fourth sitting").
- Creepers do not move in the wind; noni's fruit has flat sides; the path from the air is long and pale; stones' outlines are straight in places at arm's length, and a slab's corner under the sand shows as a faint ghost.

### Light, sky, and what only motion shows

- Looking back from the water, the trees and the shoreline now and then step by a dot, all at once (H "What was next", 25 December).
- Steps in the shade on trunks at a low sun; with the sun on the horizon the finest relief of the sand at one's feet shows a faint weave (H "The night of 24 December", "What was next").
- The setting sun slides sideways as it goes under; a shell or a leaf is brown by moonlight (H "What was next", 24 December; prints and animals mended, D 251).
- The passage of the eye through the surface: the waterline across the view, drops running off, its sound (H "The feeling of depth: a plan").
- Sound beyond surf and crickets: wind in the leaves, rain.

## Waiting for Ryan's word

1. **The floor of the shallows** goes soft with distance, and every judge names it: photographs have it sharp and broken up by the ripples. It is soft on purpose, for sharp it crawled as he walked
   (`SMEARED_BY_FINE_RIPPLES` in `src/sea/water-colour/what-is-behind.glsl`).
2. **A first piece of the game:** what it should be, before `src/game/` has a shape.
3. **The player's body:** what his legs and arms look like, seen through the water (H "The feeling of depth: a plan", part 4).
4. **The ground heaped against wood** (D 49): a change to how the ground is drawn.
5. **Finer ground or models** for the notches' blocks and the grooves' walls.
6. **What the title says while the island is built.** It could now tell how far along it is (`docs/research/the-start.md`).
7. **A picture that gives way on a warm phone:** the resolution lowered a tenth when more than a tenth of the frames come late, and raised again when none do. What may be given up, and how far, is his to say
   (`docs/research/rendering-on-phones.md`).
8. **Smooth leaf edges on the phone:** off there until he presses the panel's `hard leaf edges` off among the palms and says what it does to the look and the frame rate (`DEVICE_NOTES.md`, "New on 22 December").
9. **The wake's two liberties:** its crests as far apart as at a walk, and twice as steep as the research has them (H "The feeling of depth: a plan").
10. **Two folders:** `src/world/plants/` has over a hundred files in one place, and the ground's are spread through `src/world/`. A folder for each subject would do; to be agreed first.
11. **Scans behind an account:** the palm's root boll and others of the study's models on Sketchfab are his to download (`docs/study/free-assets-plants.md`).

## Agreed, and still holding

- **The aim** is what a person's eye would see there, not a camera's picture of it (`LOOK.md`, "Standing rules"). Realism is where the plants start, and not a law (D 31).
- **How a pass is judged:** water and its floor on the matched pairs and the fly-round (`tools/look/README.md`); a plant by the fault list, at a desktop's size and the phone's (H "Ryan's notes on the first sitting, and a stricter way to
  judge"); a saving or a new shape by blind judges (D 43 and 266); what moves, by playing it (D 237).
- **Who does what:** helpers gather references and build what stands by itself to a written brief; Claude does every pass at a look, every change to the water's and the ground's shaders and the
  merging, and judges every picture Ryan is shown (H "Who does what").
- **The levels he set** with the sliders (26 November): the bending of light at the surface whole, the smear whole, the fine ripples' bending a quarter, the net of light whole (`src/core/shared-uniforms.ts`).
- **A new kind** uses a material that exists, has a simpler shape and a distance beyond which it is not drawn, and is counted (`tools/look/frame-by-kind.ts`) before it is merged. Corners are what the phone pays for first (D 51), then layers
  of cut-out leaves, then shader code that never runs (D 121).
- **Assets:** public domain or attribution only, models too. A larger page is acceptable, with a loading bar if it comes to that.
- **No heaps of nuts:** "perhaps the player can make their own later... as a basic form of storage".
- **The swell breaks where it does,** whatever is done to the reef; the ground near the shore and the land keep their shape, for the sea knows them by its own rule.
- **An islet's character is numbers** another island could change.
