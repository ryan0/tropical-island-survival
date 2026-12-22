# Free models, leaf pictures and textures for the islet's living plants

A survey made on 7 December 2026 of what can be had, under public domain, CC0 or CC BY only, for the living plants
in the table of kinds in `docs/ISLET.md`. Rigid things (driftwood, nuts on the ground, bark, rocks) are left to the
other survey.

## How it was done, and what limits it

- **Sketchfab**: its public API (`api.sketchfab.com/v3/search`, `/v3/models/{uid}`, `/v3/models?user=`) was searched
  by plant name, Latin name, Japanese name and family tag, about 200 calls at 1.2 to 1.5 s apart, until it began to
  answer "Too many requests" (HTTP 429). At that point the survey stopped using Sketchfab, as the brief requires.
  Every Sketchfab licence below is the `license.label` the API gave for that model ("CC Attribution", whose URL is
  `creativecommons.org/licenses/by/4.0/`, or "CC0 Public Domain", URL `creativecommons.org/publicdomain/zero/1.0/`),
  and face counts, texture counts and maximum texture sizes are the API's (`archives` field). Preview pictures were
  looked at for the models marked "preview seen"; the rest are marked "preview not inspected", because the refusal
  came before they could be fetched. Downloading any Sketchfab model needs a free account.
- **Wikimedia Commons** answered a few searches and then refused too (rate limit), so it was not used further; the
  Smithsonian API's public demonstration key ran out after about ten calls. Both are described under "Sources worth
  knowing" from what was seen before that.
- **Poly Haven, ambientCG, cgbookcase, Open Game Art, BlenderKit, ShareTextures, iNaturalist**: searched through
  their APIs or pages, and each one's licence read on its own licence page or the asset's page.
- No model file or archive was downloaded; only API answers, pages and preview pictures.

"(a)", "(b)", "(c)" below mark how near a find is: the species itself, the genus or a plant of the same look, or only
the same growth form.

---

## 1. Coconut palm (*Cocos nucifera*), young trunkless palms included

### Public domain / CC0

1. **Free palm treeZ v3** (c, a generic tropical palm). <https://opengameart.org/content/free-palm-treez-v3>
   - Author: Yughues. Licence at source: "CC0" (the page's licence field).
   - Hand-made game model: five palms made from one model bent and duplicated; 940 triangles for one palm, 1,880 for two,
     2,820 for three; one 2048² texture set (diffuse with alpha, specular, normal, translucency). OBJ, FBX, TGA. No
     account needed.
   - Real? Recognisably a coconut-type palm with drooping, dark olive fronds on a curved ringed trunk; game-like up
     close (preview seen).
   - Gives: a cheap frond card with alpha and a trunk texture to compare with ours; its picture's origin is not stated.
2. **Palm Tree Medium Dense** (c). BlenderKit asset `a0afd1bf-1b58-4123-b197-b5f90d239097`
   (<https://www.blenderkit.com/api/v1/assets/a0afd1bf-1b58-4123-b197-b5f90d239097/>)
   - Author: Amanpreet Bajwa. Licence at source: `cc_zero` (BlenderKit's API), "isFree": true.
   - Hand-made; 15,851 faces; 14 textures at 2048. `.blend` only, through the BlenderKit add-on; needs an account.
   - Real? Good finish, but it is a date/Canary-type palm with a dense crown and a skirt of dead fronds, not a
     coconut's bare leaning trunk and open drooping crown (preview seen). Its nine sister palms ("Large Bent", "Small
     Sprout" and others) are CC0 too but need BlenderKit's paid plan.
   - Gives: a reference for frond density and dead fronds; not a coconut.

### CC BY

1. **Coconut Palm** (a). <https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3>
   - Author: evolveduk. Licence: "CC Attribution" (CC BY 4.0).
   - Hand-made in TreeIt: two leaning palms from one foot, with bunches of nuts. 7,432 faces (6,630 in the glTF);
     15 textures, the largest 1024. glTF, GLB, USDZ and the author's source (30 MB).
   - Real? The best free coconut found: curved, leaning, tapering trunks, a drooping open crown of pinnate fronds, nuts
     under the crown. The trunk's rings are too even and the fronds rather alike (preview seen at full size).
   - Gives: a shape small enough to reduce for the phone; frond and trunk pictures at 1024.
2. **Cocos Nucifera** (a, botanical). <https://sketchfab.com/3d-models/cocos-nucifera-602db2190fcd400991c9c6239595febc>
   - Author: Hervé Rey, whose Sketchfab account is titled "CIRAD AMAP Montpellier France" (the plant-architecture lab
     whose palm simulator, PRINCIPES, covers *Cocos*). Licence: "CC Attribution" (CC BY 4.0).
   - An architectural model: every frond and leaflet as geometry, 577,166 faces, no textures, flat colours. glTF,
     GLB, USDZ, source.
   - Real? The arrangement is botanically sound (number and spiral of fronds, how the leaflets sit on the rib, the
     bunches); the colour is a flat mint green and unreal (preview seen).
   - Gives: a reference for the crown's architecture to measure (frond angles by age, leaflet angles, rib curves);
     not for shipping as it is.
3. **Coconut Tree** (a). <https://sketchfab.com/3d-models/coconut-tree-2b959f888db340259e0679839cd224e1>
   - Author: gelmi.com.br (rodrigogelmi). Licence: "CC Attribution" (CC BY 4.0).
   - Hand-made; 178,006 faces; 3 textures at 2048. glTF, GLB, USDZ, source.
   - Real? A tall, slender, slightly bent single palm with a small yellow-green crown; a fair silhouette, the crown
     too small and yellow (preview seen).
   - Gives: a tall-palm silhouette and a 2048 frond picture.
4. **Realistic HD Alexander palm** (b) and **Realistic HD Date palm, infant** (c, for the young trunkless palms).
   <https://sketchfab.com/3d-models/realistic-hd-alexander-palm-930-81227a19f9dd456581c47f8a32fbf790>,
   <https://sketchfab.com/3d-models/realistic-hd-date-palm-978-30722ba1ab6e4373bdf2d68e7f263279>
   - Author: PlantCatalog (e-on software's procedural plant library; the description says it was "exported at 40% of
     its maximum mesh resolution"). Licence: "CC Attribution" (CC BY 4.0).
   - Procedural. Alexander palm (*Archontophoenix*): 85,727 faces, 20 textures up to 8192, LODs included, vertex
     colours for blending and occlusion. Date palm infant (1.3 m, "Maturity stage: Infant"): 23,570 faces, 13
     textures up to 4096. glTF, GLB, USDZ, source. The same account has 25 Royal palm and 78 Date palm variants.
   - Real? The Alexander palm's smooth, ringed grey trunk and arching pinnate crown are the nearest look to a coconut
     in that library; the infant date palm is a convincing trunkless clump of stiff young fronds (previews seen).
   - Gives: 8K pictures of pinnate leaflets to compare with ours; a form for the young palms with no trunk yet.
5. **Coconut Palm Trees FREE Low Poly** (a, game-grade). <https://sketchfab.com/3d-models/coconut-palm-trees-free-low-poly-0e84a55ab79a44ecaa693675408aa252>
   - Author: Lady Lion Studios. Licence: "CC Attribution" (CC BY 4.0). 14,952 faces; 12 textures (PBR metalness).
   - Real? Four palms on a grass island; clean but game-like, fronds too uniform (preview seen).
   - Gives: little beyond what the first find gives.

Also seen and passed over (all CC BY): kumiko251's "Coconut Palm" (53,334 faces; flat, cartoon fronds),
iGauravRajput's "Realistic Coconut Palm Tree" (1.45 M faces; twisted trunks, not a coconut's habit), jesielt's
"Low Poly Coconut Palm Pack" and "Sprout" (flat colour, stylised), "Coconut palm tree from Poly by Google" (2,784
faces, untextured). Palm photogrammetry by airsicklowlander ("Sabal Palm - Photogrammetry Scan", 1.19 M faces;
"Date Palm Photogrammetry Scan", 39,776 faces; CC BY) was not inspected: scans of whole palms rarely hold their fronds.

Nearest under an unacceptable licence: EVERYPlant's coconut palm sets and other coconut palms on CGTrader
(royalty-free store licences).

---

## 2. Pandanus / screwpine (*Pandanus tectorius*)

### Public domain / CC0

Nothing found as a model or a leaf picture. The Smithsonian's herbarium holds 342 records under *Pandanus
tectorius* (CC0; see "Sources worth knowing") for leaf and fruit outlines.

### CC BY

1. **Pandanus** (a or b, the species is not stated). <https://sketchfab.com/3d-models/pandanus-bb595d7191994384b77067732706999a>
   - Author: tendo1111. Licence: "CC Attribution" (CC BY 4.0).
   - Hand-made; 111,932 faces; 14 textures, the largest only 512. glTF, GLB, USDZ, source.
   - Real? A good pandanus silhouette: a forked trunk whose limbs each end in a spiral tuft of long drooping straps,
     stilt roots at the foot, orange fruit heads, and a young trunkless rosette beside it (preview seen at 720 px).
   - Gives: the shape (how the limbs fork, how a tuft sits, the prop roots) to rebuild or reduce. The textures are
     too small to be leaf pictures.
2. **Realistic HD Cabbage tree** and **Realistic HD Dragon tree** (c). For example
   <https://sketchfab.com/models/2096cf18eb884832b427ad2b034bba08> (Cabbage tree 5/50, 471,448 faces) and
   <https://sketchfab.com/models/d4a56e0751cf4c149f32a0fdf52dc02f> (Dragon tree 1/50, 3,038 faces)
   - Author: PlantCatalog. Licence: "CC Attribution" (CC BY 4.0). Procedural, LODs, 50 variants each.
   - *Cordyline australis* and *Dracaena draco* are branching trees with tufts of strap leaves at the tips, pandanus's
     growth form. Preview not inspected.
   - Gives: a reference for branching with terminal tufts, at most.

Looked at and rejected: "Pandan Plant" by alkwan1 (CC BY, a phone-app scan of *Pandanus amaryllifolius*; the
preview shows a broken mesh).

Nearest under an unacceptable licence: "Pandanus odoratissimus - 阿檀" by light-box on Sketchfab
(<https://sketchfab.com/models/f32c51b8c0874194bd00da971c3639ae>; a photogrammetry scan of this species group, with
no licence shown and not downloadable); "Pandanus dubius" by gussbronze (CC BY-NC-SA); XfrogPlants "Coastal Screw
Pine", *Pandanus tectorius*, on CGTrader (royalty-free store licence).

---

## 3. Beach naupaka (*Scaevola taccada*)

### Public domain / CC0

1. **Herbarium sheets of *Scaevola taccada*, Smithsonian NMNH Botany** (a, flat scans). For example the sheet from
   Canton Island, Phoenix Islands (an atoll), collected by Otto Degener in 1958:
   <http://n2t.net/ark:/65665/392a54f1f-0a2f-4bb9-8e46-74e551ddec8f>
   - Licence at source: metadata "CC0" and the image's own usage field "CC0" (Smithsonian Open Access API).
   - Pressed, dried specimens scanned flat with a colour chart and scale: 6803 × 8999 px, TIFF and JPEG. 513 records
     for the species; most of those seen carry a sheet image (Hawaiʻi, Kauaʻi, Kiribati).
   - Real? The real leaves, outlines and sizes exact, and the twig's end rosette of spoon-shaped leaves shown whole;
     the colour is dried brown (sheet seen).
   - Gives: true leaf outlines and sizes to cut shapes from; not colour.
2. **Plate of *Scaevola taccada* from Blanco's *Flora de Filipinas*** (a, illustration). Commons file
   "Scaevola taccada Blanco1.210.png", 1416 × 2038.
   - Licence at source: "Public domain" (Commons' licence field).
   - Gives: a botanical reference for leaf, flower and fruit only.
3. **ambientCG Leaf Set 022** (c). <https://ambientcg.com/a/LeafSet022>
   - Licence: CC0 1.0 (ambientCG's licence page). Six obovate green leaves photographed flat, as an atlas, 1K to 8K
     (JPG or PNG) with PBR maps.
   - Real? Real leaves, but thin and matte with a pointed tip; naupaka's are thick, glossy and spoon-shaped (seen).
   - Gives: at most a stand-in leaf picture.

### CC BY

1. **Scaevola Taccada - 草扉** (a). <https://sketchfab.com/3d-models/scaevola-taccada-4be8a02cab524fe3b50b1d4a2e211716>
   - Author: light-box. Licence: "CC Attribution" (CC BY 4.0). (The author's own archive page for the same scan,
     <http://www.lightbox-archive.com/plants/Scaevola_taccada.html>, says only "© Light-Box"; the licence that applies
     is the Sketchfab copy's.)
   - Photogrammetry of a small naupaka growing out of a limestone outcrop (Okinawa, photographed 1 February 2021 per
     the archive page); 299,932 faces, most of them rock; 8 textures at 2048. glTF, GLB, USDZ, source.
   - Real? Real leaves in their real colour and rosettes; as photogrammetry of foliage always is, the leaves are lumps
     at their edges (preview seen, small).
   - Gives: the leaves' colour and gloss as scanned outdoors, to measure, and the rosette's proportions; not a shape.

Nothing else of the genus was found. The same author's other CC BY scans include *Angelica japonica* and
*Lilium auratum*, not useful here.

---

## 4. Tree heliotrope (*Heliotropium foertherianum*, syn. *Tournefortia argentea*)

### Public domain / CC0

1. **Island Tree 02** and **Island Tree 03** (c, growth form only). <https://polyhaven.com/a/island_tree_02>,
   <https://polyhaven.com/a/island_tree_03>
   - Authors: Rob Tuytel (scanning, processing), Rico Cilliers (cleanup, processing). Licence: CC0 (Poly Haven: "Our
     assets are all licensed as CC0").
   - Scanned. Island Tree 02: "a small coastal island tree with a twisted, weathered trunk and sprawling dense green
     foliage", 1,762,064 polygons; Island Tree 03: "a low, windswept coastal tree with twisted, gnarled trunks … on a
     sandy base", 4,760,490 polygons; both 8K textures. Blend, glTF, FBX, USD; no account.
   - Real? Very real crooked trunks and bark; the leaves are small and dark, nothing like heliotrope's soft silvery
     spoons (previews seen).
   - Gives: the habit of a small, crooked, salt-pruned tree on sand, and bark and fork detail at arm's length.

### CC BY

Nothing found.

Nearest under an unacceptable licence: none found.

---

## 5. *Pisonia grandis*

### Public domain / CC0

1. **Smithsonian NMNH Botany records of *Pisonia grandis*** (a). 334 records, CC0 metadata; the one opened was a
   photograph in the department's "Plant Image Collection" whose image was not served by the API. Herbarium sheets
   would give leaf outlines only.

### CC BY

Nothing found. "Pisonia Aculeata" by dgred (CC BY) is a stylised sprig tagged `createdwithai`, of another species;
rejected.

Nearest under an unacceptable licence: none found.

---

## 6. *Cordia subcordata*

### Public domain / CC0

Nothing found.

### CC BY

1. **Realistic HD Chinese hibiscus** (c). For example <https://sketchfab.com/models/a7c0dec54ef3461e9119c9217ca056e7>
   (5/20, 242,090 faces) or <https://sketchfab.com/models/c768e33aa8a54f99bb15e2f85108df94> (16/20, 8,692 faces)
   - Author: PlantCatalog. Licence: "CC Attribution" (CC BY 4.0). Procedural, 20 variants, LODs.
   - Real? A dense, round shrub of ovate glossy leaves with red flowers (preview seen); the leaf is of the kind
     Cordia's and the beach hibiscus's are, the habit is a shrub's, not a leaning tree's.
   - Gives: a stand-in broad-leaf picture, at most.
2. **Terminalia Catappa** (c). <https://sketchfab.com/models/2ae0aea429f441b8af494775ca50c18c>
   - Author: paumarti. Licence: "CC Attribution" (CC BY 4.0). 61,388 faces. Preview not inspected.
   - The tropical almond, a Pacific strand tree with a tiered crown; a reference for a broadleaf shore tree, if it
     is well made.

Looked at and rejected: "Cordia seleriana" by dgred (CC BY), a stylised sprig tagged `createdwithai`.

Nearest under an unacceptable licence: none found.

---

## 7. Beach morning glory (*Ipomoea pes-caprae*)

### Public domain / CC0

Nothing usable. ffish.asia / floraZia's CC0 "Sweet Potato, *Ipomoea batatas*" scans are of the tuber only (preview
seen).

### CC BY

1. **Ornamental sweet potato - Ipomea batatas** (b, weak). <https://sketchfab.com/3d-models/ornamental-sweet-potato-ipomea-batatas-727becefd6704f539cc21b58b057add5>
   - Author: Obulman (legnaro3007). Licence: "CC Attribution" (CC BY 4.0). Hand-made in Blender and TreeIt from a
     photograph; 209,615 faces; 7 materials, no image textures.
   - Real? A potted vine of heart-shaped leaves; plain and plastic-looking (preview seen).
   - Gives: nothing beyond a reference for runners and leaf stalks.
2. **Morning Glory Blue** (b, the flower only). <https://sketchfab.com/3d-models/morning-glory-blue-7bd4fa8867d242709a57114ece9ed776>
   - Author: Skyler Young. Licence: "CC Attribution" (CC BY 4.0). A partial scan of an *Ipomoea* flower, 100,000
     faces, 2 textures; the leaves are fragments (preview seen).
   - Gives: a reference for the trumpet's shape.

Nearest under an unacceptable licence: EVERYPlant "Beach Morning Glory" sets on CGTrader (the species, with seedlings
and dying states; royalty-free store licence).

---

## 8. Beach pea (*Vigna marina*)

### Public domain / CC0

1. **CC0 クズ Kudzu, *Pueraria lobata*** (c, a trifoliate legume vine). <https://sketchfab.com/models/34021fb9b2ad4699b9aa2460e49a4310>
   - Author: ffish.asia / floraZia.com. Licence: "CC0 Public Domain" (and "License: CC0" in its description).
   - Photogrammetry of "Leaf, flower, seeds"; 2,833,622 faces; 6 textures up to 8192; glTF 220 MB. Preview not
     inspected (the two of this author's scans that were seen are cut specimens laid out to be scanned).
   - Gives: possibly an 8K picture of a real trifoliate leaf; kudzu's leaflets are larger and often lobed, the beach
     pea's are rounded.

### CC BY

1. **Cowpea (Leaf)** (b, the genus). <https://sketchfab.com/models/d2c1b06299024230b88eb1422deea6ac>
   - Author: Herbal Newt. Licence: "CC Attribution" (CC BY 4.0).
   - A single harvested leaf of *Vigna unguiculata* ("Harvested Summer 2024"), 349 faces, 2 textures at 2048. Preview
     not inspected.
   - Gives: a real *Vigna* trifoliate leaf at 2048, to compare with the beach pea's photographs.

Also: "Bean Sprouting Scan 01/02" by marcosramone25 (CC BY, bean seedlings) and a soybean plant scanned as points by
phenospex_nl (CC BY); not inspected, of little use.

Nearest under an unacceptable licence: none found.

---

## 9. Beach sunflower (*Wollastonia biflora*)

### Public domain / CC0

1. **CC0 シマカンギク Indian Chrysanthemum, *C. indicum*** (c). <https://sketchfab.com/models/1b7602b0e19d4ddbbbc6af10c4a47abd>
   - Author: ffish.asia / floraZia.com. Licence: "CC0 Public Domain". 351,648 faces. Preview not inspected.
   - A scrambling coastal composite of East Asia with small yellow heads; the nearest look among CC0 scans.
2. **Poly Haven's Namaqualand daisies** ("Flower Ursinia", "Flower Gazania") (c). <https://polyhaven.com/a/flower_ursinia>
   - Licence: CC0. Scanned flower heads; South African species, orange; references for a small daisy head only.

### CC BY

Nothing found.

Nearest under an unacceptable licence: none found.

---

## 10. Spider lily (*Crinum asiaticum*)

### Public domain / CC0

1. **ffish.asia / floraZia.com daylilies** (c, a strap-leaved fountain). For example "CC0 ヤブカンゾウ Tawny Daylily,
   *H. fulva* var. *kwanso*", <https://sketchfab.com/models/65fa93c3c7fc4cde8aaf0dc1b07b5db9> (933,880 faces); also
   Amur, Orange and Ezo daylilies by the same author.
   - Licence: "CC0 Public Domain". Photogrammetry. Previews not inspected.
   - Gives: possibly strap-leaf pictures; daylily leaves are narrower and keeled.
2. **CC0 シロバナマンジュシャゲ White Spider Lily** (b, the family Amaryllidaceae). <https://sketchfab.com/models/04e9c7f5e92c4933813cec1a36c6bddc>
   - Licence: "CC0 Public Domain". 709,405 faces. Preview not inspected.
   - *Lycoris* flowers in a white spidery umbel much like Crinum's, though it flowers without leaves.
   - Gives: a reference for the flower head.
3. **ambientCG Foliage 005** (c). <https://ambientcg.com/a/Foliage005>
   - Licence: CC0 1.0. Three parallel-veined strap blades photographed flat, one of them dead straw, 1K to 8K (seen).
   - Gives: a parallel-veined blade's detail and a dead blade's colour, as a stand-in.

### CC BY

1. **Amaryllis** (b, Amaryllidaceae: *Hippeastrum*). <https://sketchfab.com/models/a82bea86eab34a0fb1154b1b148b26c2>
   (scbenoit, 59,227 faces) and <https://sketchfab.com/models/cd1f669e75794f40b7fa461c76f3ad92> (thesidekick, 943,786
   faces). Licence: "CC Attribution" (CC BY 4.0). Previews not inspected.
2. **Hemerocallis genus, unknown species** (c). <https://sketchfab.com/models/ff9398a4fde94597a982ed922a2cbeb9>
   - Author: openseedspace. Licence: "CC Attribution" (CC BY 4.0). 55,212 faces. Preview not inspected.

Nearest under an unacceptable licence: XfrogPlants "Spider Lily - Crinum Asiaticum" (CGTrader) and EVERYPlant "Poison
Bulb" (CGTrader, Renderosity), both the species, both store licences.

---

## 11. The atoll's fern (*Microsorum grossum*, lauaʻe)

### Public domain / CC0

1. **CC0 アオネカズラ Japanese Rockcap Fern** (b, Polypodiaceae). <https://sketchfab.com/3d-models/cc0-japanese-rockcap-fern-ddbce6470cde4d31b1589fece79b60c3>
   - Author: ffish.asia / floraZia.com. Licence: "CC0 Public Domain" (URL `publicdomain/zero/1.0`).
   - Photogrammetry of three cut fronds of *Polypodium nipponicum* hung against black; 1,056,582 faces; 4 textures.
   - Real? Real fronds, but finer cut, narrower and yellower than lauaʻe's broad, glossy lobes (preview seen).
   - Gives: a pinnatifid frond picture, as a stand-in.
2. **CC0 ミツデウラボシ Spear-leaf Selliguea** (b). <https://sketchfab.com/models/7cea4e504efc4ea7b4bb551c1a4d4ffc>
   - Same author and licence. 327,034 faces. Preview not inspected. *Selliguea hastata*'s fronds are three- to
     five-lobed with broad lobes, nearer lauaʻe's young fronds. The author also has CC0 scans of other Polypodiaceae
     (*Neocheiropteris*, *Lepisorus*, *Pyrrosia*).
3. **Fern 02** (c). <https://polyhaven.com/a/fern_02>
   - Authors: Rob Tuytel (scanning), Rico Cilliers (modelling). Licence: CC0. Four clumps, 6,232 polygons, 8K
     textures. A temperate pinnate fern: the wrong shape (preview seen).

### CC BY

1. **Tropical Fern Phlebodium** (b). <https://sketchfab.com/3d-models/tropical-fern-phlebodium-6008e9741f244dfda3dec50b78760488>
   - Author: The_Structure_World. Licence: "CC Attribution" (CC BY 4.0).
   - Hand-made; 1,680 faces; 1 texture. *Phlebodium aureum*'s deeply lobed fronds are the nearest look to lauaʻe of
     any fern found.
   - Real? Small, dark and stiff in the preview (seen); its picture may be the useful part.
2. **Realistic HD Common polypody fern** (b/c). <https://sketchfab.com/3d-models/realistic-hd-common-polypody-fern-555-1e673c2b22eb41e9b12b6a3ca8ef8ae9>
   - Author: PlantCatalog. Licence: "CC Attribution" (CC BY 4.0). Procedural; 73,351 faces; 8 textures up to 4096;
     LODs; 55 variants.
   - Real? Well made, but a tall wall-growing clump of narrow pinnatifid fronds, not lauaʻe's low spreading broad
     lobes (preview seen).

Nearest under an unacceptable licence: none found.

---

## 12. Bunchgrass (*Lepturus repens*) and coastal turf

### Public domain / CC0

1. **Grass Bermuda 01** (b for the turf: *Cynodon dactylon* is itself a common turf grass of Pacific shores).
   <https://polyhaven.com/a/grass_bermuda_01>
   - Author: Rico Cilliers. Licence: CC0. 223,596 polygons, 8K textures, a geometry-nodes scatter. Blend, glTF, FBX.
   - Real? A dense, fine tuft of green and straw blades (preview seen, from above).
   - Gives: blade pictures and a tuft's make-up for the turf.
2. **ambientCG Foliage 001, 004, 005** (c). <https://ambientcg.com/a/Foliage001>, <https://ambientcg.com/a/Foliage004>
   - Licence: CC0 1.0. Atlases of single grass blades photographed flat (green; dry and narrow; broad with a dead
     one), 1K to 8K (seen). Foliage 002 and 003 are seed heads.
   - Gives: blade pictures with real veins and dead tips for the tussocks' cards.
3. **Grass Medium 01 / 02** (c). <https://polyhaven.com/a/grass_medium_01>. Licence: CC0. Generic meadow tufts.

### CC BY

1. **KANGAROO GRASS** (c). <https://sketchfab.com/models/9d5f8642523f4da19c105217be814396>
   - Author: stephenandrewmalcolm. Licence: "CC Attribution" (CC BY 4.0). 405,538 faces. Preview not inspected.
   - *Themeda triandra* is a tussock grass; a reference for a tussock's arching blades if well made.

Nothing of *Lepturus* was found.

*Used, 8 December 2026:* Grass Medium 02's eight scanned blades are what the nearest tussocks' blades wear,
and through them the cards' pictures: as what each dot is made of, living or dead, and not as colour
(`docs/DECISIONS.md`, 50). *Tried and withdrawn the same day:* Grass Medium 01's five whole tufts (its 4K
colour picture and mask) as the cards' picture; they are real and fine, and another plant from our near
tussocks, which showed as soon as one walked up to them. Its sheet also has a dry version (`dry_diff`) and
seed-head stalks, neither used.
The models themselves are in `reference-models/`, which git does not keep.

---

## 13. Low coastal scrub

### Public domain / CC0

1. **Island Tree 03** (c). <https://polyhaven.com/a/island_tree_03> (see section 4): a low, windswept coastal tree
   with gnarled trunks on sand; the habit of salt-pruned scrub, with the wrong leaves.
2. **Shrub 02, Shrub 04** (c). <https://polyhaven.com/a/shrub_02>. Licence: CC0. Generic small shrubs with narrow
   leaves; little use.

### CC BY

1. **Scaevola Taccada - 草扉** (a): see section 3; most of an islet's scrub is naupaka.
2. **Realistic HD French tamarisk** (c). For example <https://sketchfab.com/models/9b8a7d8ae3f04b1cbbda6d6736af7792>
   (1/20, 10,822 faces). Author: PlantCatalog. Licence: "CC Attribution" (CC BY 4.0). A salt-tolerant shrub of
   coasts. Preview not inspected.

---

## Sources worth knowing

| Source | Licence terms | How to search it by licence |
|---|---|---|
| **Sketchfab** | Per model: CC BY 4.0 ("CC Attribution"), CC0, or unacceptable ones (BY-SA, BY-NC, BY-ND, "Free Standard", or none shown). Download needs a free account. | The API's search (`/v3/search?type=models&q=…&downloadable=true`) gives `license.label` for every result; `tags=` with a plant family's name (`polypodiaceae`, `amaryllidaceae`, `poaceae`, `fabaceae`, `asteraceae`) finds scans that a name search misses; `/v3/models?user=` lists an account. It refuses after a couple of hundred quick calls. |
| Sketchfab account **ffishAsia-and-floraZia** | CC0 throughout ("License: CC0" in each description) | Thousands of photogrammetry scans of Japanese flora, mostly cut specimens; tagged by family. None of the islet's species turned up by name or family, though Okinawan shore plants may be among them under names the search did not match. |
| Sketchfab account **PlantCatalog** | CC BY 4.0 on all of about 2,300 models | Procedural models from e-on software's library, about 45 species, many variants, LODs, textures up to 8K. No atoll species; palms, ferns and shrubs as stand-ins. |
| Sketchfab account **herve.rey.421** (CIRAD AMAP) | CC BY 4.0 on 25 palm models; a few are BY-NC-ND or BY-SA | Botanical architecture models of palms: *Cocos*, *Elaeis*, eight *Phoenix*, others. |
| **Poly Haven** | CC0 ("Our assets are all licensed as CC0"); no account | Everything qualifies; `api.polyhaven.com/assets?t=models` lists models with categories. Coastal island trees, Bermuda grass, a fern; no tropical strand species. |
| **ambientCG** | CC0 1.0 ("All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License"); no account | Everything qualifies; `ambientcg.com/api/v2/full_json?type=Atlas` lists the 30 Leaf Sets and 8 Foliage atlases (1K to 8K). European leaves and grass blades. |
| **cgbookcase** | CC0 1.0 ("The textures are published under the CC0 1.0 license") | Everything qualifies; leaf textures are European (oak, walnut, tomato, generic green leaves). |
| **Open Game Art** | Per asset: CC0, CC-BY, also CC-BY-SA and GPL | The advanced search has licence boxes; read each page's licence field. Mostly game art. |
| **BlenderKit** | Per asset: `cc_zero` or "royalty_free" (the latter not acceptable); an account and the add-on are needed; many CC0 assets need the paid plan | Add `license:cc_zero` to an API search (`/api/v1/search/?query=…`). |
| **Smithsonian Open Access, NMNH Botany** | CC0, for the record and for each image's own usage field; no account | `collections.si.edu`, or the API at `api.si.edu/openaccess` (needs an api.data.gov key). Flat scans of herbarium sheets at about 6,700 × 9,000 px with colour chart and scale: 513 records for *Scaevola taccada*, 342 for *Pandanus tectorius*, 334 for *Pisonia grandis*; the other species not counted. |
| **iNaturalist** | Per photograph: CC0, CC BY, or unacceptable ones (most common: BY-NC) | The API's `photo_license=cc0` or `cc-by` (Explore page: filter "photo licence"). Research-grade observations with such photographs, table below. |
| **Forest & Kim Starr, "Plants of Hawaii"** (on Commons and Flickr) | CC BY 3.0, crediting "Forest & Kim Starr" (their Flickr profile, as quoted in search results; Commons' file pages could not be read: it refused this survey) | Search Commons for "Starr" with the species name. Thousands of field photographs, many from Midway and Kure atolls; roughly 3,700 hits for *Scaevola taccada*, 2,600 for *Cocos*, 1,500 for *Ipomoea pes-caprae*, 1,100 to 1,500 for the heliotrope, 900 for *Pandanus tectorius*, 100 to 175 each for *Cordia*, *Vigna marina*, *Crinum asiaticum*, the fern and *Lepturus*; almost none for *Pisonia grandis* or *Wollastonia*. Check each file's licence. |
| ShareTextures | "Custom CC0 (Creative Commons Zero) license with specific restrictions": no redistribution elsewhere, in plugins or in collections | **Not acceptable under the rule.** It has a few foliage atlases (*Gardenia urvillei*, *Nerium oleander*, *Morus alba*, others). |
| XfrogPlants, EVERYPlant | Store licences (CGTrader, Renderosity); Xfrog's own Sketchfab uploads are CC BY-NC-ND | **Not acceptable.** Between them they have *Pandanus tectorius*, *Crinum asiaticum*, *Ipomoea pes-caprae* and coconut palms. |

Research-grade iNaturalist observations with a CC0 or CC BY photograph (7 December 2026):

| Species | CC0 | CC BY |
|---|---|---|
| *Cocos nucifera* | 391 | 1,757 |
| *Pandanus tectorius* | 150 | 504 |
| *Scaevola taccada* | 489 | 1,189 |
| *Heliotropium foertherianum* | 138 | 307 |
| *Pisonia grandis* | 10 | 41 |
| *Cordia subcordata* | 43 | 106 |
| *Ipomoea pes-caprae* | 745 | 2,299 |
| *Vigna marina* | 78 | 120 |
| *Wollastonia biflora* | 72 | 169 |
| *Crinum asiaticum* | 91 | 311 |
| *Microsorum grossum* | 87 | 230 |
| *Lepturus repens* | 5 | 22 |

Open scientific datasets: no scan or measured-architecture dataset was found for any of these species except the
palms. CIRAD AMAP's palm simulator (PRINCIPES, in AMAPstudio) covers *Cocos*; its outputs are not published as data,
but Hervé Rey's CC BY Sketchfab models are such outputs. A 2023 paper (BMC Research Notes, CC BY;
doi:10.1186/s13104-023-06647-x) made point clouds of 40 coconut trees from drone pictures; its repository
(`github.com/cchantra/3D-pointclouds`) states no licence, so it cannot be used as it stands, and drone point clouds
give only crown volumes. Nothing for *Pisonia*, *Pandanus* or *Scaevola* turned up.

## What this means

- **Usable as a shape:** the coconut palm (evolveduk's TreeIt palm, small enough to reduce; Hervé Rey's AMAP model for
  the crown's true architecture) and the pandanus (tendo1111's, for its forks, tufts and prop roots, though its
  pictures are only 512). The young trunkless palm has a form reference (PlantCatalog's infant date palm). Poly
  Haven's island trees give the habit and bark of a crooked, salt-pruned tree for the heliotrope and the scrub,
  though with the wrong leaves.
- **Usable as leaf pictures, of the same genus or look:** *Vigna* (Herbal Newt's cowpea leaf; ffish.asia's CC0 kudzu),
  the fern (ffish.asia's CC0 Polypodiaceae; the Phlebodium), pinnate palm leaflets at 8K (PlantCatalog), grass blades
  (ambientCG, Poly Haven's Bermuda grass), strap blades (ambientCG Foliage 005; the CC0 daylilies, unseen). None is a
  cut-out picture of an islet species itself.
- **Reference only:** the naupaka (light-box's scan gives its true colour and rosettes); the herbarium sheets for every
  species (true outlines and sizes, dried colour); the spider lily's flower (CC0 *Lycoris*, unseen); the beach morning
  glory's flower.
- **Nothing:** tree heliotrope, *Pisonia*, *Cordia*, the beach morning glory's leaves and runners, the beach sunflower
  and *Lepturus* have no model or picture of their own under an acceptable licence; only stand-ins of another genus.
- So for the islet's own species, photographs remain the source of leaf, flower and bark pictures, as the project
  already has it: iNaturalist's CC0 and CC BY photographs, the Starrs' CC BY photographs (many from atolls) and the
  Smithsonian's CC0 herbarium scans for outlines. The models earn their keep as references for form, chiefly the two
  palms of the islet, and the commercial catalogues that do have the species (Xfrog, EVERYPlant) are closed to us.
