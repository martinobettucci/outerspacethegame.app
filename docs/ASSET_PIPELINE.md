<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 -->
<!-- @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 -->
# ASSET PIPELINE — geometry, materials, stills and recordings

> The contract between game design, artists and the engine. The game is drawn
> with live geometry: §10. Sound files: §9. `assets/game/` and
> `docs/design/props/` hold the 2D set of July, an archive that no screen draws.
>
> Platform target: **desktop and tablets.** A phone shows the same layout
> scaled to its screen (DESIGN_SYSTEM_APP §7).

## 1. Canonical sprite sizes

No fixed raster size is in force. Models and their stills: §10.

## 1bis. File formats (owner decision)

Stills and textures live under `game/packages/client/public/generated/`.
Texture sets: §10.3.

## 2. The layer mechanic (universal)

Equipment, levels, climates and damage are geometry and materials on the
model: §10.

## 3. Companion maps (every image, no exception)

Colour, normal and height maps: §10.3. Emitters and light: §10.1.

## 4. Folder & file naming (the swap contract)

Asset keys are lowercase snake_case and match the `docs/DESIGN_GUIDE.md`
identifiers. The live catalogue test checks every portrait under
`game/packages/client/public/generated/models/`, including each level of
the solar field and the turbine and the relief on each of their plans.
The shared archive test checks the telescope maps in `assets/game/buildings/`.

## 5. Stub images (archive of July)

`docs/design/props/generate_stubs.py` rebuilds the archive, its
`manifest.json` and `gallery.html`. No game screen uses them.

## 6. HTML props (fixed-size components)

`docs/design/props/index.html` belongs to the same archive. Its rule stays in
force: text is never baked into card art.

## 7. Iterating on interface images

Prompt the image model with the actual HTML and CSS of the surface, compare
the render with the design tokens, amend the prompt or the design system, then
regenerate. `genSoil.mjs` and `genUiTextures.mjs` in `game/scripts/` read
`OPENAI_KEY` from the root `.env`, never committed. Reviewed renders live in
`docs/design/prototypes/`, findings in DESIGN_SYSTEM_APP §11.

## 8. Platform

**Desktop-first, tablets supported.** Minimum viewport 1280×800, touch pan and
zoom on tablets, no mobile breakpoint. A phone shows the whole layout
scaled to its screen (DESIGN_SYSTEM_APP §7, BACKLOG O6.46).

## 9. Audio pipeline

Full spec: [`AUDIO_PLAN.md`](AUDIO_PLAN.md). Same secret discipline as the image
scripts (§7). **No raw source is archived**: only the compressed clips the game
loads are kept (owner decision, 2026-07-24). Re-run the generator to rebuild a
clip. The points below describe the opening catalogue. Later recordings follow
AUDIO_PLAN §§8–11.

- **Generator:** `game/scripts/genAudio.mjs` through fal
  (`FAL_KEY` from repo-root `.env`, never committed). Text→WAV, 44.1 kHz stereo,
  `seconds_total` per family (BGM ≈40 s, ambience ≈10 s, selection ≈1.2 s).
- **Post-process (ffmpeg):** `loudnorm` → seamless loop crossfade (loops only)
  → dual encode **`.ogg` (Vorbis) + `.mp3`**. The engine plays the first
  supported source.
- **Layout:** shipped under `game/packages/client/public/audio/{bgm,ambience,
  select}/`. The id↔building/unit/context mapping is `@atg/shared/audio.ts`
  (anti-drift), not the filenames alone. No raw WAV is kept.
- **Enumerable coverage:** one loop per `BuildingKey` (31 recordings for 32 keys, AUDIO_PLAN §3), one stinger per
  unit/hull (15), three BGM contexts — verified by a shared completeness test.

## 10. Live geometry (O1)

Game scenes use 3D geometry with material and equipment layers. Shared
catalogue keys identify hulls, fittings, structures, levels, resources and
units across the scene, hand, hold and storage. A missing raster skin must
leave a recognizable model. Never bake text, action controls, quantities,
fictional inventory or another ship into a background. Record any new image
prompts and served files together. Keep the reference palette and legibility
of the design system while permitting lighting, fog and self-shadowing on real
volumes.

### 10.1. Material and lighting acceptance

Close views must
show manufactured edges, layered panel lines, weathering, articulated
parts, cables and structural detail appropriate to each class. Use separate
glass, ceramics, machine parts, worn alloys, stone and emitters. Raking
light should pick up changes in surface normals and roughness. Use a
consistent scale for detail across neighbouring parts, mipmapped textures,
image-based reflections, high dynamic range lighting, occlusion and shadows.
Engines and windows need a light source, surface response and visible
falloff. Use glow selectively, without tinting the whole image. Preserve
performance on the chart through smaller distant models and batching.

Check at full size in the lit hangar and the living colony, in motion,
with and without reduced motion. Check the inventory separately at actual
scale. The live renderer and the offline portrait studio consume the same
geometry and material library. Regenerate portraits with
`node packages/e2e/render-art.mjs` from game/ against the local Vite
development server. This asset build is separate from controls-only play.

### 10.2. Hull families and inhabited plots

Owner guidance, 2026-12-23. The owner's local historical drawings in
`assets/old_artworks` establish the original silhouettes. Use the game
sketches, particularly the separate component sheets, as visual direction.
The illustrations, external studies, archived branding, source lists and
other working files are private references. Keep them out of the web
directory and Git. Build new geometry, decals and materials for ATG.

* Small freighter — an asymmetric tug. The bridge and aerial sit beside
  a single tall freight module with a forward door and lifting handles.
  The compact engine housing and tank are independent units.
* Medium — one long ochre pressure hull with a stepped armoured nose.
  Two shoulder pylons carry outboard engine nacelles. The container rack
  hangs underneath, with expansion downwards. Fuel hardware replaces the
  stern cap. Armor follows the silhouette at the bow and shoulders.
* Large — a broad white brow with a panoramic bridge across two long
  hanging banks of corrugated containers. Twin industrial rails carry
  articulated grapples. A rear crosshead carries four canted drives on
  outriggers and a dorsal tank. Protect the banks with visible skirts,
  uprights and armour as the hull advances.
* Build one set of functional sockets per hull family. A new component
  replaces or extends its own mounting. Other mounted equipment stays
  still. Respect the current game's allowed slot types, levels, mounts
  and capacities. The archival drawings do not prescribe game rules.
  Keep key features at chart scale, with close-up inspection in the bay.
* A home starts with a high illuminated gable, a satellite pod, path
  and gathering place. It grows sideways under an asymmetric roof,
  then gains a glazed atrium, porch, terrace and landscaping. Use the
  courtyard crescent and linked pyramidal volumes as further motifs.
  In each climate adapt the materials, silhouettes and local life,
  including shade, vegetation, snow or water where appropriate. Carry
  this principle through the industrial yards and civic structures.
  Distinguish functions by shape and changing machinery.
* O5.34, O5.51 · The Autonomous Generic Mine has a circular distributor and twelve bins
  at level 3. Both distances share the casting in `architecture/genericMine.ts`.
  The yard adds guards, inspection catches and an exposed feed head.
  Its fallback is `public/generated/models/generic-mine-3.webp`, a transparent
  512 px portrait from the same geometry, camera and crop as §10.1.
  The mine bed and rotor have their own recordings (AUDIO_PLAN §§14–15).
  Both run on output alone. The room has no worker or duty board.
* Preserve warm windows, indigo ceramic, turquoise navigation glass,
  amber freight paint and occasional saturated livery under realistic
  illumination. Hangars, access stairs, guard rails, loading equipment,
  paths, lamps, cables and gardens communicate scale at close range.

### 10.3. Physical maps and registration

Generate detail from the same material reference for diffuse colour,
tangent-space normals (OpenGL) and scalar height. Verify scale, seam
registration and the polarity of bevels under a moving light before
acceptance. Treat height, normal, displacement and roughness as linear
data. Keep coherent UVs on each model. Where corresponding scans differ
by more than a texel, constrain the result against the measured slope
of the base plate. Use sampled displacement only on surfaces tessellated
to support it. Maintain the rigid silhouette of the hull and articulated
parts. Use microrelief for fasteners and scoring. Verify bloom and detail
both with a direct picture and through the CRT treatment.

Six registered sets of 24 December serve the working surfaces, each with
colour, OpenGL normal and linear height at 1024 × 1024 in
`game/packages/client/public/generated/`.

| Set | Where |
| --- | --- |
| `freight-steel` | Container banks, depots, warehouse boxes, cargo fittings |
| `habitat-ceramic` | Residential shells, freighter brow, passenger liner |
| `heat-shield` | Nozzle jackets, cooling fins, drive parts, dampers |
| `pad-concrete` | Landing aprons, express table, probe pad |
| `combat-armour` | Combat hulls, armour upgrades, turrets, military district |
| `road-asphalt` | Road surface, junctions and tyre strips |

Steel crests align with the modelled ribs, nozzles use cylindrical
coordinates and roads share world coordinates across junctions. A missing
map leaves the model and its vertex colours visible. ImageGen received
text alone, never the private drawings.

### 10.4. Sound for the physical controls

AUDIO_PLAN §8 adds to the opening collection of §9. Produce
original effects with Sound and document prompts and edits. The runtime
uses the existing dual-codec layout with an additional `audio/effects/`
directory. Private continuation data and raw masters stay outside the
tracked game assets. Test for decoded silence, clipping and duplicates.

### 10.5. Orbital weather

The chart uses the generated greyscale cirrus field as a linear opacity
input. Sample it on each rotating sphere independently of its crust.
Blend the field with local weather and projected cloud shadow, continuous
across the texture boundary. Vary sea level, continental colour, ice,
storm cover and axial tilt within the visible climate. The spin follows the
hour of the world, and the clouds over its inhabited place follow its weather
(DESIGN_SYSTEM_APP §14.145). Keep stable geography across reloads. Derive variations from public identity only,
with no disclosure of hidden resources or ownership. Preserve the
computable atmosphere during loading and on decoding failure. In the
chart reserve screen space for each orbital gate and visible ship.
Projection offsets must not change picking, travel or scan distances.

### 10.6. Occupied surfaces and propulsion

Use batched road sections and real, small three-dimensional vehicles
with emissive lamps. Reuse shared geometry and instancing where useful.
Keep topography, paving and machinery in the same local coordinates.
Prefer shared time uniforms and root-weighted vertex motion for forests.
Use per-site seeds to avoid lockstep machines. Reset all renderer-owned
resources on disposal. A change of load must not rebuild the camera or
restart all phases. Reuse keyed hull and engine assemblies, including
the visible nozzle core. Separate heat from thrust in the shader. Use
an actual decaying suspension for the final settle and keep heat inside
the nozzle when the plume is out. See OVERHAUL §§O1.2 and O6.9.

### 10.7. Local sound

Retain existing loops and selection masters in the runtime catalogue.
Use original Sound recordings for missing machines, localized work,
response and broadcast cues. Deliver edited, normalized Ogg and MP3
pairs. Keep signed continuation files and raw takes private outside the
published files. Record prompts, role text and edit boundaries. Avoid
tone generation or dialogue at runtime. Never pass any player data to
an external audio provider. Apply AUDIO_PLAN §§3, 8 and 9.

### 10.8. Adaptive orchestration

Direct original instrumental suites in Sound with differentiated
industrial, trading, battle and recovery passages. Keep compatible
rhythm and instrumentation. Prepare reusable edits and level-matched
transitions, with loss-resistant fallback formats as in §10.7.
The arrangement algorithm uses only these recordings. Never transmit
game state, names or private data. See AUDIO_PLAN §10.

### 10.9. Work sites at inspection distance

Reuse the surface architecture, climate ground, machinery finishes and ImageGen color, tangent-normal and linear height sources from the game. Visible high-resolution materials must take lighting on real geometry. Respect the patch axis and convert each moving subassembly to the site's coordinate system once. Use separate authored low-count mechanisms with local lighting, credible chassis anchoring, surface detail, contact shadows, depth and scale references. Stop and dispose on closure, replacement and WebGL loss. Keep the original portrait for fallback.

### 10.10. Surface isolation

For moving equipment the base finish can be a tiny lookup texture encoding roughness, emission or metal by part. Preserve those exact coordinates. A separate set of local coordinates carries the ImageGen colour and combined physical height and normal data. Keep authored tints, lights and overlays. Do not copy geometry per frame. Stop drawing on close and release material and renderer resources without disposing shared maps. Prefer one instance batch per type of distant vegetation or rock. Reuse the climate atlas and local ground relief.

### 10.11. Reconnecting to an instrument

Use a distinct render surface when underlying geometry must be replaced after asynchronous loads. Do not keep a rejected material acquisition as a permanent cache entry for the lifetime of the chart. Balance every release against its acquisition. Wait for the first set of maps and ground, or an explicit fallback, before announcing a stable frame. Preserve the still image until an actual command, change of site state or loss of signal.

### 10.12. Cargo specimens

Represent every fungible cargo on the same inspected turntable as its ship. Work at two scales. The still is an inventory key that reads at the size of a control. The inspection model shows a distinctive physical specimen with an intelligible mounting, materials, actual facets and secondary motion. Share the same manufacturing language across the two. Keep the existing equipment models separate. Use original three-dimensional models, plausible materials, the existing texture library where the surface calls for it, soft contact, controlled light and restrained emissive accents. Use silhouettes and fixtures as well as color to differentiate grades. Retain the game's tier order and climate hues.

The preview shows one piece of packaging in operation. It represents the product and does not measure local pressure, inventory or capacity. Never imply that an inventory quantity is stored in the viewer. Mass and space occupied come from the cargo manifest. Avoid leaks, detachments or implausible moving parts. Render only the selected rig, build no hidden turntables, suspend motion on a still display and release its resources on selection change, loss of display and unmount. Preserve neutral stills for limited hardware. Do not send three-dimensional code to the sign-in screen just to show a still.

### 10.13. The settlement dome

The dome is real geometry: a geodesic frame, separate panes, a ring wall, porches and an interior. The ring wall and the interior reuse the machinery finishes. The panes derive their colour and normal maps in code (`glassScan`): a light film of grime, and heavy stains and dust on a ruin. No image was generated.

### 10.14. The faces of the characters

O1.68, DAT §14.102, DESIGN_SYSTEM_APP §14.120. Order for the image agent, delivered on 2026-12-26. **162 files**: 3 peoples × 6 roles × 3 genders × 3 faces. The three faces of one people, role and gender are three different people.

- **Place and name.** `game/packages/client/public/generated/crew/<people>-<role>-<gender>-<face>.webp`, lower case, exactly as listed. The gender is `she`, `he` or `androgynous`.
- **Size.** 512 × 512 px, square, WebP, sRGB, opaque. That is one cell of the present sheets `crew-human.webp`, `crew-forged.webp` and `crew-vess.webp` (1536 × 1024, three by two), which stay in service.
- **Framing.** The same as those cells: one head and shoulders, centred, with dark air around and above the head. The picture is shown from 40 to 104 px, so the face must read at 40 px. Rounded corners cut a few pixels: nothing important in the corners.
- **Style.** The same as the present sheets (ART_DIRECTION, `crew-human`, `crew-forged`, `crew-vess`): same light, same dark blue ground, same clothes for each role. Pilot: amber flight suit and headset. Engineer: orange harness and work light. Merchant: patterned crimson shawl. Diplomat: high purple collar. Soldier: graphite shoulder armour. Scientist: white and turquoise laboratory suit and monocle. No text, frame, mark or number.
- **Gender.** Readable in all three peoples, the Forged included, by the build and the features, never by a symbol or a colour. An androgynous character leans to neither side. The prompt says so first and in full: features of both, so that a viewer hesitates, since a prompt that only removes the beard and the make-up gives a woman (owner, 2026-12-26).
- **Variety.** Ages, skin tones and builds vary between the faces, among humans above all. Rarity is not shown: the interface draws its edge.
- **Putting a file in service.** Copy it to its place and add its name, without the extension, to `DRAWN_FACES` in `game/packages/client/src/components/crewPicture.ts`. Files may arrive in any order and any number: a character whose own file is missing keeps the present picture of its people and role. The test `crewPicture.test.tsx` fails when the list and the directory differ. Record the prompts in ART_DIRECTION.

| File | People | Role | Gender | Face |
| --- | --- | --- | --- | --- |
| `crew/human-pilot-she-1.webp` | human | pilot | she | 1 |
| `crew/human-pilot-she-2.webp` | human | pilot | she | 2 |
| `crew/human-pilot-she-3.webp` | human | pilot | she | 3 |
| `crew/human-pilot-he-1.webp` | human | pilot | he | 1 |
| `crew/human-pilot-he-2.webp` | human | pilot | he | 2 |
| `crew/human-pilot-he-3.webp` | human | pilot | he | 3 |
| `crew/human-pilot-androgynous-1.webp` | human | pilot | androgynous | 1 |
| `crew/human-pilot-androgynous-2.webp` | human | pilot | androgynous | 2 |
| `crew/human-pilot-androgynous-3.webp` | human | pilot | androgynous | 3 |
| `crew/human-engineer-she-1.webp` | human | engineer | she | 1 |
| `crew/human-engineer-she-2.webp` | human | engineer | she | 2 |
| `crew/human-engineer-she-3.webp` | human | engineer | she | 3 |
| `crew/human-engineer-he-1.webp` | human | engineer | he | 1 |
| `crew/human-engineer-he-2.webp` | human | engineer | he | 2 |
| `crew/human-engineer-he-3.webp` | human | engineer | he | 3 |
| `crew/human-engineer-androgynous-1.webp` | human | engineer | androgynous | 1 |
| `crew/human-engineer-androgynous-2.webp` | human | engineer | androgynous | 2 |
| `crew/human-engineer-androgynous-3.webp` | human | engineer | androgynous | 3 |
| `crew/human-merchant-she-1.webp` | human | merchant | she | 1 |
| `crew/human-merchant-she-2.webp` | human | merchant | she | 2 |
| `crew/human-merchant-she-3.webp` | human | merchant | she | 3 |
| `crew/human-merchant-he-1.webp` | human | merchant | he | 1 |
| `crew/human-merchant-he-2.webp` | human | merchant | he | 2 |
| `crew/human-merchant-he-3.webp` | human | merchant | he | 3 |
| `crew/human-merchant-androgynous-1.webp` | human | merchant | androgynous | 1 |
| `crew/human-merchant-androgynous-2.webp` | human | merchant | androgynous | 2 |
| `crew/human-merchant-androgynous-3.webp` | human | merchant | androgynous | 3 |
| `crew/human-diplomat-she-1.webp` | human | diplomat | she | 1 |
| `crew/human-diplomat-she-2.webp` | human | diplomat | she | 2 |
| `crew/human-diplomat-she-3.webp` | human | diplomat | she | 3 |
| `crew/human-diplomat-he-1.webp` | human | diplomat | he | 1 |
| `crew/human-diplomat-he-2.webp` | human | diplomat | he | 2 |
| `crew/human-diplomat-he-3.webp` | human | diplomat | he | 3 |
| `crew/human-diplomat-androgynous-1.webp` | human | diplomat | androgynous | 1 |
| `crew/human-diplomat-androgynous-2.webp` | human | diplomat | androgynous | 2 |
| `crew/human-diplomat-androgynous-3.webp` | human | diplomat | androgynous | 3 |
| `crew/human-soldier-she-1.webp` | human | soldier | she | 1 |
| `crew/human-soldier-she-2.webp` | human | soldier | she | 2 |
| `crew/human-soldier-she-3.webp` | human | soldier | she | 3 |
| `crew/human-soldier-he-1.webp` | human | soldier | he | 1 |
| `crew/human-soldier-he-2.webp` | human | soldier | he | 2 |
| `crew/human-soldier-he-3.webp` | human | soldier | he | 3 |
| `crew/human-soldier-androgynous-1.webp` | human | soldier | androgynous | 1 |
| `crew/human-soldier-androgynous-2.webp` | human | soldier | androgynous | 2 |
| `crew/human-soldier-androgynous-3.webp` | human | soldier | androgynous | 3 |
| `crew/human-scientist-she-1.webp` | human | scientist | she | 1 |
| `crew/human-scientist-she-2.webp` | human | scientist | she | 2 |
| `crew/human-scientist-she-3.webp` | human | scientist | she | 3 |
| `crew/human-scientist-he-1.webp` | human | scientist | he | 1 |
| `crew/human-scientist-he-2.webp` | human | scientist | he | 2 |
| `crew/human-scientist-he-3.webp` | human | scientist | he | 3 |
| `crew/human-scientist-androgynous-1.webp` | human | scientist | androgynous | 1 |
| `crew/human-scientist-androgynous-2.webp` | human | scientist | androgynous | 2 |
| `crew/human-scientist-androgynous-3.webp` | human | scientist | androgynous | 3 |
| `crew/forged-pilot-she-1.webp` | forged | pilot | she | 1 |
| `crew/forged-pilot-she-2.webp` | forged | pilot | she | 2 |
| `crew/forged-pilot-she-3.webp` | forged | pilot | she | 3 |
| `crew/forged-pilot-he-1.webp` | forged | pilot | he | 1 |
| `crew/forged-pilot-he-2.webp` | forged | pilot | he | 2 |
| `crew/forged-pilot-he-3.webp` | forged | pilot | he | 3 |
| `crew/forged-pilot-androgynous-1.webp` | forged | pilot | androgynous | 1 |
| `crew/forged-pilot-androgynous-2.webp` | forged | pilot | androgynous | 2 |
| `crew/forged-pilot-androgynous-3.webp` | forged | pilot | androgynous | 3 |
| `crew/forged-engineer-she-1.webp` | forged | engineer | she | 1 |
| `crew/forged-engineer-she-2.webp` | forged | engineer | she | 2 |
| `crew/forged-engineer-she-3.webp` | forged | engineer | she | 3 |
| `crew/forged-engineer-he-1.webp` | forged | engineer | he | 1 |
| `crew/forged-engineer-he-2.webp` | forged | engineer | he | 2 |
| `crew/forged-engineer-he-3.webp` | forged | engineer | he | 3 |
| `crew/forged-engineer-androgynous-1.webp` | forged | engineer | androgynous | 1 |
| `crew/forged-engineer-androgynous-2.webp` | forged | engineer | androgynous | 2 |
| `crew/forged-engineer-androgynous-3.webp` | forged | engineer | androgynous | 3 |
| `crew/forged-merchant-she-1.webp` | forged | merchant | she | 1 |
| `crew/forged-merchant-she-2.webp` | forged | merchant | she | 2 |
| `crew/forged-merchant-she-3.webp` | forged | merchant | she | 3 |
| `crew/forged-merchant-he-1.webp` | forged | merchant | he | 1 |
| `crew/forged-merchant-he-2.webp` | forged | merchant | he | 2 |
| `crew/forged-merchant-he-3.webp` | forged | merchant | he | 3 |
| `crew/forged-merchant-androgynous-1.webp` | forged | merchant | androgynous | 1 |
| `crew/forged-merchant-androgynous-2.webp` | forged | merchant | androgynous | 2 |
| `crew/forged-merchant-androgynous-3.webp` | forged | merchant | androgynous | 3 |
| `crew/forged-diplomat-she-1.webp` | forged | diplomat | she | 1 |
| `crew/forged-diplomat-she-2.webp` | forged | diplomat | she | 2 |
| `crew/forged-diplomat-she-3.webp` | forged | diplomat | she | 3 |
| `crew/forged-diplomat-he-1.webp` | forged | diplomat | he | 1 |
| `crew/forged-diplomat-he-2.webp` | forged | diplomat | he | 2 |
| `crew/forged-diplomat-he-3.webp` | forged | diplomat | he | 3 |
| `crew/forged-diplomat-androgynous-1.webp` | forged | diplomat | androgynous | 1 |
| `crew/forged-diplomat-androgynous-2.webp` | forged | diplomat | androgynous | 2 |
| `crew/forged-diplomat-androgynous-3.webp` | forged | diplomat | androgynous | 3 |
| `crew/forged-soldier-she-1.webp` | forged | soldier | she | 1 |
| `crew/forged-soldier-she-2.webp` | forged | soldier | she | 2 |
| `crew/forged-soldier-she-3.webp` | forged | soldier | she | 3 |
| `crew/forged-soldier-he-1.webp` | forged | soldier | he | 1 |
| `crew/forged-soldier-he-2.webp` | forged | soldier | he | 2 |
| `crew/forged-soldier-he-3.webp` | forged | soldier | he | 3 |
| `crew/forged-soldier-androgynous-1.webp` | forged | soldier | androgynous | 1 |
| `crew/forged-soldier-androgynous-2.webp` | forged | soldier | androgynous | 2 |
| `crew/forged-soldier-androgynous-3.webp` | forged | soldier | androgynous | 3 |
| `crew/forged-scientist-she-1.webp` | forged | scientist | she | 1 |
| `crew/forged-scientist-she-2.webp` | forged | scientist | she | 2 |
| `crew/forged-scientist-she-3.webp` | forged | scientist | she | 3 |
| `crew/forged-scientist-he-1.webp` | forged | scientist | he | 1 |
| `crew/forged-scientist-he-2.webp` | forged | scientist | he | 2 |
| `crew/forged-scientist-he-3.webp` | forged | scientist | he | 3 |
| `crew/forged-scientist-androgynous-1.webp` | forged | scientist | androgynous | 1 |
| `crew/forged-scientist-androgynous-2.webp` | forged | scientist | androgynous | 2 |
| `crew/forged-scientist-androgynous-3.webp` | forged | scientist | androgynous | 3 |
| `crew/vess-pilot-she-1.webp` | vess | pilot | she | 1 |
| `crew/vess-pilot-she-2.webp` | vess | pilot | she | 2 |
| `crew/vess-pilot-she-3.webp` | vess | pilot | she | 3 |
| `crew/vess-pilot-he-1.webp` | vess | pilot | he | 1 |
| `crew/vess-pilot-he-2.webp` | vess | pilot | he | 2 |
| `crew/vess-pilot-he-3.webp` | vess | pilot | he | 3 |
| `crew/vess-pilot-androgynous-1.webp` | vess | pilot | androgynous | 1 |
| `crew/vess-pilot-androgynous-2.webp` | vess | pilot | androgynous | 2 |
| `crew/vess-pilot-androgynous-3.webp` | vess | pilot | androgynous | 3 |
| `crew/vess-engineer-she-1.webp` | vess | engineer | she | 1 |
| `crew/vess-engineer-she-2.webp` | vess | engineer | she | 2 |
| `crew/vess-engineer-she-3.webp` | vess | engineer | she | 3 |
| `crew/vess-engineer-he-1.webp` | vess | engineer | he | 1 |
| `crew/vess-engineer-he-2.webp` | vess | engineer | he | 2 |
| `crew/vess-engineer-he-3.webp` | vess | engineer | he | 3 |
| `crew/vess-engineer-androgynous-1.webp` | vess | engineer | androgynous | 1 |
| `crew/vess-engineer-androgynous-2.webp` | vess | engineer | androgynous | 2 |
| `crew/vess-engineer-androgynous-3.webp` | vess | engineer | androgynous | 3 |
| `crew/vess-merchant-she-1.webp` | vess | merchant | she | 1 |
| `crew/vess-merchant-she-2.webp` | vess | merchant | she | 2 |
| `crew/vess-merchant-she-3.webp` | vess | merchant | she | 3 |
| `crew/vess-merchant-he-1.webp` | vess | merchant | he | 1 |
| `crew/vess-merchant-he-2.webp` | vess | merchant | he | 2 |
| `crew/vess-merchant-he-3.webp` | vess | merchant | he | 3 |
| `crew/vess-merchant-androgynous-1.webp` | vess | merchant | androgynous | 1 |
| `crew/vess-merchant-androgynous-2.webp` | vess | merchant | androgynous | 2 |
| `crew/vess-merchant-androgynous-3.webp` | vess | merchant | androgynous | 3 |
| `crew/vess-diplomat-she-1.webp` | vess | diplomat | she | 1 |
| `crew/vess-diplomat-she-2.webp` | vess | diplomat | she | 2 |
| `crew/vess-diplomat-she-3.webp` | vess | diplomat | she | 3 |
| `crew/vess-diplomat-he-1.webp` | vess | diplomat | he | 1 |
| `crew/vess-diplomat-he-2.webp` | vess | diplomat | he | 2 |
| `crew/vess-diplomat-he-3.webp` | vess | diplomat | he | 3 |
| `crew/vess-diplomat-androgynous-1.webp` | vess | diplomat | androgynous | 1 |
| `crew/vess-diplomat-androgynous-2.webp` | vess | diplomat | androgynous | 2 |
| `crew/vess-diplomat-androgynous-3.webp` | vess | diplomat | androgynous | 3 |
| `crew/vess-soldier-she-1.webp` | vess | soldier | she | 1 |
| `crew/vess-soldier-she-2.webp` | vess | soldier | she | 2 |
| `crew/vess-soldier-she-3.webp` | vess | soldier | she | 3 |
| `crew/vess-soldier-he-1.webp` | vess | soldier | he | 1 |
| `crew/vess-soldier-he-2.webp` | vess | soldier | he | 2 |
| `crew/vess-soldier-he-3.webp` | vess | soldier | he | 3 |
| `crew/vess-soldier-androgynous-1.webp` | vess | soldier | androgynous | 1 |
| `crew/vess-soldier-androgynous-2.webp` | vess | soldier | androgynous | 2 |
| `crew/vess-soldier-androgynous-3.webp` | vess | soldier | androgynous | 3 |
| `crew/vess-scientist-she-1.webp` | vess | scientist | she | 1 |
| `crew/vess-scientist-she-2.webp` | vess | scientist | she | 2 |
| `crew/vess-scientist-she-3.webp` | vess | scientist | she | 3 |
| `crew/vess-scientist-he-1.webp` | vess | scientist | he | 1 |
| `crew/vess-scientist-he-2.webp` | vess | scientist | he | 2 |
| `crew/vess-scientist-he-3.webp` | vess | scientist | he | 3 |
| `crew/vess-scientist-androgynous-1.webp` | vess | scientist | androgynous | 1 |
| `crew/vess-scientist-androgynous-2.webp` | vess | scientist | androgynous | 2 |
| `crew/vess-scientist-androgynous-3.webp` | vess | scientist | androgynous | 3 |

### 10.15. Pictures of the interiors

The rooms seen from the side (DESIGN_SYSTEM_APP §14.115) use seventeen painted pictures of image order O6.75, received on 2026-12-26. They are in `game/packages/client/public/generated/interiors/`, 3.9 MB in all, and load only when a player enters a room. `matter.test.ts` refuses a name without its file.

| Picture | File | Size | Used by |
|---|---|---|---|
| Sky seen from a landing field, for each climate, by day and at dusk | `sky-{cold,temperate,hot,poison}-{day,dusk}` | 1536×1024, horizon on the lower third, sides that mirror | `skies` in `sideview/port.ts`. The name of the building chooses day or dusk. The part under the horizon is not shown |
| Cast concrete, one joint cross in the middle | `cast-concrete` | 1024×1024 for 6 m, colour and height | Recipes `floor` and `concrete`. The joint is that of the slabs |
| Corrugated side of a freight container, light grey, eight ribs | `container-side` | 1024×1024 for 2.19 m, colour and height | Recipe `container`. Each painted rib lies on a pressed rib |
| Canvas cover of a visiting hull, light grey | `canvas-cover` | 1024×1024 for 3 m, colour and height | Recipe `canvas` |
| Workwear cloth of the Humans, the Forged and the Vess, light grey | `cloth-{human,forged,vess}` | 512×512 for 0.6 m, colour | `peopleMatter` in `sideview/people.ts` |
| Four front faces of each people, on one sheet | `face-{human,forged,vess}` | 1024×1024, eyes at 45 % from the top of each quarter | The same. A face lies on the modelled head, eyes on eyes |

The height comes from the colour: `node game/scripts/tileMaps.mjs IN OUT_DIR NAME` removes uneven light, makes the edges meet and writes the colour, normal and height maps. The rooms do not use the normal map, so it is not shipped. The concrete is made with `--no-tile --relief 0.8`: its edges already meet, and a cut through the slab would show. Skies and faces are only converted to WebP.

A light grey picture takes its colour from the part. A new picture enters in the same way: its file here, its name and the size of its tile in `recipes`.

**Weight of a room**, the figures of DESIGN_SYSTEM_APP §14.115: at most 12 painted pictures of its own and 3 MB, 36 pictures and 21 MB with the plates shared with the whole game, 1,024 px for the side of a picture and 1,536 px for a sky, 300 drawn parts, 2.2 million triangles and 250 MB of shapes in the whole room, 300 draw calls and 1.5 million triangles in one picture. The first picture comes within 1.5 s with an empty cache and 0.5 s when the room was opened before, and nothing holds the page more than 100 ms. `rooms.test.ts` weighs every room, full. The warehouse asks for 10 pictures of its own and 2.3 MB, the spaceport for 11 and 2.7 MB. Each takes about 20 MB with the shared plates. The depot uses 9 pictures of its own (2,144,884 bytes) and 23 with the shared plates (16,900,438 bytes). The colony brings most of them before a visit.

The page decodes these pictures away from its main thread, already upright, and frees the decoded copy once it is on the card (`decodedPicture.ts`).

### 10.16. The painted debris maps

O1.75, DAT §14.113, DESIGN_SYSTEM_APP §14.130. Origin of the five colour paintings: OpenAI API credit (O6.75), 1024 × 1024, from the texts below, no picture given as input. Each was made to tile, its normal (OpenGL) and height maps were computed from its colour, and the three were served at 512 × 512 in webp under `game/packages/client/public/generated/`.

| Set | Where |
| --- | --- |
| `debris/solar-cells` | Solar wings and loose panel pieces |
| `debris/cooled-slag` | Slag lumps |
| `debris/burnt-nozzle` | Engine bell, torn casing and petals |
| `debris/scratched-corrugated-steel` | Containers, casks, doors and crates |
| `debris/torn-plating` | Hull skins, plates and girder of a slag field |

A missing map leaves the model visible: its worn tint, or one plain colour for cells, slag and nozzle.

`solar-cells`:

> Colour texture of a cracked spacecraft solar panel. For the wreckage of spacecraft drifting in a debris field, in an original space strategy game. Colours are worn and muted, never a pure hue. A regular grid of six by six dark blue-black photovoltaic cells with thin dull silver bus lines and narrow grey gaps, the grid repeating evenly across the edges. Spider-web fractures, dusty micrometeorite pits, a few cells broken away to show pale grey backing mesh, one or two browned by heat. Flat orthographic scan of the surface only, filling the whole square edge to edge. Perfectly even diffuse light: no cast shadow, no directional light, no highlight, no reflection, no gradient, no vignette, no perspective. Seamless tile: left continues into right and top into bottom. Relief is told by tone alone: raised parts a little lighter, grooves and recesses darker. Detail spread evenly, no single large or eye-catching feature that would show when repeated. Photographic realism, worn and used, fine grain. No text, letters, numbers, logo, symbol, frame, border or watermark.

`cooled-slag`:

> Colour texture of cooled metal slag. For the wreckage of spacecraft drifting in a debris field, in an original space strategy game. Colours are worn and muted, never a pure hue. Dark brown-grey vitrified crust with ropy flow ripples, clustered gas pores, blisters, fused droplets of dull metal, rusty and bluish oxide blooms, thin ashy dust in the hollows. No glowing or molten part. Flat orthographic scan of the surface only, filling the whole square edge to edge. Perfectly even diffuse light: no cast shadow, no directional light, no highlight, no reflection, no gradient, no vignette, no perspective. Seamless tile: left continues into right and top into bottom. Relief is told by tone alone: raised parts a little lighter, grooves and recesses darker. Detail spread evenly, no single large or eye-catching feature that would show when repeated. Photographic realism, worn and used, fine grain. No text, letters, numbers, logo, symbol, frame, border or watermark.

`burnt-nozzle`:

> Colour texture of the outer skin of a burnt-out rocket nozzle, unrolled flat. For the wreckage of spacecraft drifting in a debris field, in an original space strategy game. Colours are worn and muted, never a pure hue. Parallel narrow cooling ribs running vertically at equal spacing across the whole width, crossed by soft horizontal bands of heat tint in straw, bronze, dull purple and steel blue that fade into one another and match at top and bottom, black soot, crazed scale, a few split ribs. Flat orthographic scan of the surface only, filling the whole square edge to edge. Perfectly even diffuse light: no cast shadow, no directional light, no highlight, no reflection, no gradient, no vignette, no perspective. Seamless tile: left continues into right and top into bottom. Relief is told by tone alone: raised parts a little lighter, grooves and recesses darker. Detail spread evenly, no single large or eye-catching feature that would show when repeated. Photographic realism, worn and used, fine grain. No text, letters, numbers, logo, symbol, frame, border or watermark.

`scratched-corrugated-steel`:

> Colour texture of a torn-off wall of corrugated steel from a space freight container, badly scratched. For the wreckage of spacecraft drifting in a debris field, in an original space strategy game. Colours are worn and muted, never a pure hue. Vertical ribs of equal width, exactly eight across, running the full height. Matte old paint cut by many long diagonal gouges to bright bare steel, small punctures with raised lips, dents across the ribs, rust in the scratches, scattered scorch freckles. Keep the base a light neutral grey, almost without colour: the game tints it. Flat orthographic scan of the surface only, filling the whole square edge to edge. Perfectly even diffuse light: no cast shadow, no directional light, no highlight, no reflection, no gradient, no vignette, no perspective. Seamless tile: left continues into right and top into bottom. Relief is told by tone alone: raised parts a little lighter, grooves and recesses darker. Detail spread evenly, no single large or eye-catching feature that would show when repeated. Photographic realism, worn and used, fine grain. No text, letters, numbers, logo, symbol, frame, border or watermark.

`torn-plating`:

> Colour texture of torn spacecraft hull plating with burnt paint. For the wreckage of spacecraft drifting in a debris field, in an original space strategy game. Colours are worn and muted, never a pure hue. Pale ivory-grey plates of unequal size with narrow seams and small rivets; paint blistered, peeled and scorched brown to black in irregular patches; a few short ragged tears with curled bright metal edges, showing a dark substructure of ribs and pipes beneath. Flat orthographic scan of the surface only, filling the whole square edge to edge. Perfectly even diffuse light: no cast shadow, no directional light, no highlight, no reflection, no gradient, no vignette, no perspective. Seamless tile: left continues into right and top into bottom. Relief is told by tone alone: raised parts a little lighter, grooves and recesses darker. Detail spread evenly, no single large or eye-catching feature that would show when repeated. Photographic realism, worn and used, fine grain. No text, letters, numbers, logo, symbol, frame, border or watermark.

### 10.17. Sounds of the rooms

O1.78, O1.90, O1.91, AUDIO_PLAN §§13, 15 and 17. All 64 recordings have a Vorbis `.ogg` and an `.mp3`
in `game/packages/client/public/audio/room/`. The build reads the pairs.
`node game/scripts/checkAudio.mjs` requires all of them. See the
[room log](ROOM_SKY_TAKES.md) and [machine log](MACHINE_TAKES.md) for the orders and cuts.

Dry close recordings, almost no room, no music, no voice unless asked, no other
machine behind. 48 kHz, stereo with the sound in the middle. The game adds
place, distance and level.

**Depot (O1.59).** The building, winch, locks, people and keyboards use the same recordings as the other rooms. The roller bed and the scale have their own recordings in §10.18. The surface plates and skies cover the room.

**Loops**, 10 to 12 seconds each, even from end to end, with no event that the
ear would recognise when it comes back. The game welds the join, starts and stops
them softly, and changes their speed by up to a fifth.

| File | Object and matter | What happens | Distance | Level |
|---|---|---|---|---|
| `room/crane` | Bridge crane of 20 t: four steel wheels on steel rails 8 m up, electric motors | The bridge travels at a steady walking pace: low rolling of steel on steel, a motor hum, joints of the rail barely felt | 6 m | −24 LUFS |
| `room/hoist` | Electric winch on the trolley of this crane, wire rope on a grooved drum | The rope winds under load at an even speed: tight geared whine, light creak of the rope | 4 m | −24 LUFS |
| `room/forklift` | Electric forklift of 2.5 t, solid rubber tyres on smooth concrete | It rolls at 1.5 m/s: soft motor whine, tyres, a little chain. No warning beep | 3 m | −23 LUFS |
| `room/forks` | Mast of this forklift: hydraulic pump, two chains, steel rollers | The forks rise under load without a stop: pump hum, oil, chain | 2 m | −24 LUFS |
| `room/cart` | Small electric tow cart with one flat trailer, rubber tyres on smooth concrete | It rolls at 1.5 m/s: thin motor whine, light rattle of the coupling. Clearly smaller than the forklift | 3 m | −25 LUFS |
| `room/keys` | Flat control desk: short mechanical keys in a steel plate | One person types without haste, in short groups with small pauses, no single louder key | 1.5 m | −30 LUFS |
| `room/talk` | One calm adult voice at work, neither high nor low | They talk quietly to somebody close, turned away from the microphone. No word can be understood in any language, no laugh | 4 m | −30 LUFS |

**Single sounds**, in several takes that differ in detail and not in level. The
sound starts within 5 ms of the start of the file and its tail is complete.

| File | Takes | Object and matter | What happens | Length | Distance | Level |
|---|---|---|---|---|---|---|
| `room/step-1` to `-6` | 6 | Work boot, rubber sole, on cast concrete | One foot lands, heel then sole, at a calm walking pace. No scrape | 0.15 to 0.3 s | 2 m | −18 dB at the peak |
| `room/tread-1` to `-6` | 6 | The same boot on an open steel stair tread | One foot lands: dull knock, short ring of the steel, damped | 0.2 to 0.5 s | 2 m | −18 dB at the peak |
| `room/lift-1` to `-3` | 3 | Hard case of 15 kg, metal corners, on a steel stand | Two hands take the grips and the case leaves the stand: light rub and one click | 0.3 to 0.6 s | 1.5 m | −20 dB at the peak |
| `room/case-1` to `-3` | 3 | The same case and stand | The case is set down with care: soft low knock, one click of the grips | 0.3 to 0.6 s | 1.5 m | −16 dB at the peak |
| `room/pallet-1` to `-3` | 3 | Wooden pallet with 400 kg of crates, on concrete | The forks lower it: flat wooden thud, short creak, no bounce | 0.5 to 1 s | 3 m | −12 dB at the peak |

The crane uses recordings that the game already has, right for the object: the
latch, the heavy stop and the clamp that lets go of `exchange/load-1`,
`exchange/load-3` and `exchange/delivery-1`. Somebody who welds uses
`machine/repair`, a repair drone heard close with its spot welds. An arc held
by hand would be more exact, but this is not an order.

### 10.18. The Crusader from above (O1.70)

The upper works use the room kit's existing plate, steel, service and thermal finishes, the craft and equipment builders, the walking crew, the chart sky and its known bodies. Use existing selection and distance recordings only. No new image or recording. There is no separate sound for a flying collar, a carrier turret turning, shield formation or the shipyard hoist, and no painted damage map for an individual plate. These have no substitute event or invented location. DESIGN_SYSTEM_APP §14.168 lists the unavailable state. The room inspection is separate in O1.82.

### 10.18. Sounds of working parts

O1.90 and O1.91. [AUDIO_PLAN §15](AUDIO_PLAN.md#15-the-sound-of-each-working-part-o190-o191)
orders the matter, distance, level, duration and stroke for each file.
The [recording log](MACHINE_TAKES.md) gives the master, cut, size and measurements.
Keep the original WAVs outside the game. The two public formats together take
7,134,394 bytes. This order has 25 loops and nine short contacts in `machine/`,
one roller loop and three scale strikes in `room/`. The existing steel steps
also serve the water operator.

Run `game/scripts/editMachines.mjs` with the private master directory. Its
second argument selects one order by public path without extension. Leave it
empty for all. Give an empty output directory as the third argument for a
comparison. It refuses to overwrite a take. The shared cut in
`cutRecordings.mjs` serves §10.17 too. Work in stereo at 48 kHz. Keep both
channels together through gain changes. Overlap the two ends of the twelve
second cut over two seconds at equal power. Move the join to neighbouring
samples of similar energy. Apply the corrections listed for the take before
the level check. For a strike cut close to the onset, soften the first
millisecond and keep its natural decay. Use Vorbis quality 7 and MP3 quality
0 on this order’s short impulses to retain the brief transient. Loops use
quality 5 and 2 respectively. Never weld a contact.

Measure both decoded files with `measureMachines.ts`. Check the 10 s length,
loudness, peak, longest quiet stretch, 50 and 60 Hz levels, narrow peaks and
both sides of the wrap before and after the game’s weld. Screen for a
repeating knock or lull. Compare the energy in sliding windows to their
median across the circular take. Rework a change over 5 dB at 100 ms or
4 dB at 250 ms in either direction. Require the first
tenth of the maximum amplitude within 5 ms on a single. Listen through
several wraps for a recognisable pulse, a note or an identifiable incident.
Measurements alone cannot settle those questions. Register the Ogg levels
in `LOOP_LOUDNESS`, list both formats in the catalogue check and compare
the played stems with the visible parts in the stereo recording.

### 10.19. Factory parts, water tools and the deck over water

O1.90, O1.91 and O1.59. AUDIO_PLAN §16 adds twelve loops and two single
contacts to `machine/`. The 28 files take 3,606,520 bytes. Keep the originals
outside the game. Run `game/scripts/editFactories.mjs` with the same
arguments and cutter as §10.18. Cut 1–13 s unless indicated below.
Use the second rake take. Use 6.6–13.2 s of the rolling take at 55%
speed. The transformer starts at 1.5 s and the deck at 1.75 s.
Reduce narrow peaks before matching levels. Use Vorbis quality 8 on
the transformer and deck for the join. Keep both contacts from the same
take, discharge at 0.009–0.479 s and press at 3.820–4.500 s.

Measure both decodes as in §10.18. The attack is the time to a tenth of
peak. Silence is the longest stretch below −65 dBFS in 10 ms blocks.
Hum reports coherent 50 and 60 Hz levels in dBFS. Swing is the largest
departure from median energy over circular windows in dB. The two join
scores bracket the in-game weld. No loop triggers the narrow peak check.
No sample reaches full scale. Listening for repeating features remains open.

| File | Bytes | s | Attack ms | LUFS | Peak dBFS | Silence ms | Hum 50 / 60 | Swing 100 / 250 ms | Join raw / welded |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| `arc.mp3` | 218228 | 10 | 1.375 | -25.008 | -6.345 | 0 | -103.342 / -87.444 | 2.539 / 0.946 | 0.998 / 0.996 |
| `arc.ogg` | 146012 | 10 | 1.375 | -25.418 | -7.075 | 0 | -102.275 / -87.728 | 2.457 / 0.941 | 0.998 / 0.998 |
| `discharge-1.mp3` | 10964 | 0.47 | 1.625 | — | -17.994 | 170 | -91.048 / -88.341 | — | — |
| `discharge-1.ogg` | 15328 | 0.467 | 2.167 | — | -17.953 | 160 | -90.872 / -88.555 | — | — |
| `flare.mp3` | 135140 | 10 | 0.063 | -24.958 | -16.208 | 0 | -75.537 / -72.051 | 0.793 / 0.427 | 0.976 / 0.987 |
| `flare.ogg` | 110177 | 10 | 0.083 | -25.023 | -16.363 | 0 | -82.645 / -72.976 | 0.793 / 0.442 | 0.863 / 0.993 |
| `furnace.mp3` | 133412 | 10 | 0.146 | -24.004 | -14.367 | 0 | -78.471 / -72.114 | 0.682 / 0.303 | 0.986 / 0.992 |
| `furnace.ogg` | 116737 | 10 | 0.146 | -24.12 | -14.741 | 0 | -77.348 / -72.873 | 0.671 / 0.308 | 0.999 / 0.996 |
| `jet.mp3` | 141476 | 10 | 0.104 | -25.03 | -13.663 | 0 | -95.639 / -90.511 | 0.401 / 0.3 | 0.984 / 0.993 |
| `jet.ogg` | 127929 | 10 | 0.104 | -25.392 | -13.962 | 0 | -95.252 / -90.969 | 0.404 / 0.262 | 0.963 / 0.984 |
| `platform.mp3` | 131876 | 10 | 0.208 | -25.978 | -16.49 | 0 | -67.043 / -72.767 | 0.949 / 0.462 | 0.94 / 0.939 |
| `platform.ogg` | 199375 | 10 | 0.208 | -25.981 | -16.614 | 0 | -66.985 / -72.789 | 0.969 / 0.485 | 0.974 / 0.975 |
| `pour.mp3` | 191780 | 10 | 0.042 | -23.949 | -7.264 | 0 | -68.997 / -69.212 | 0.601 / 0.246 | 1 / 0.994 |
| `pour.ogg` | 157375 | 10 | 0.042 | -24.323 | -7.779 | 0 | -69.253 / -69.545 | 0.543 / 0.26 | 0.994 / 0.999 |
| `press-1.mp3` | 10244 | 0.68 | 1.708 | — | -15.002 | 210 | -75.45 / -60.602 | — | — |
| `press-1.ogg` | 14885 | 0.677 | 1.708 | — | -14.946 | 200 | -78.095 / -60.669 | — | — |
| `rake.mp3` | 143156 | 10 | 0.021 | -26.008 | -18.191 | 0 | -93.405 / -100.645 | 0.648 / 0.562 | 0.996 / 0.999 |
| `rake.ogg` | 130436 | 10 | 0.021 | -26.384 | -18.208 | 0 | -96.627 / -99.587 | 0.602 / 0.491 | 0.987 / 0.995 |
| `rolling.mp3` | 151940 | 10 | 0.125 | -23.036 | -13.784 | 0 | -87.994 / -88.022 | 0.859 / 0.362 | 0.979 / 1 |
| `rolling.ogg` | 117530 | 10 | 0.146 | -23.389 | -13.859 | 0 | -89.375 / -96.15 | 0.904 / 0.368 | 0.976 / 0.99 |
| `saw.mp3` | 145892 | 10 | 0.021 | -24.957 | -16.49 | 0 | -99.946 / -88.908 | 0.78 / 0.512 | 0.998 / 0.999 |
| `saw.ogg` | 132275 | 10 | 0.021 | -25.389 | -17.385 | 0 | -110.615 / -91.915 | 0.759 / 0.482 | 0.999 / 0.999 |
| `shaker.mp3` | 157412 | 10 | 0.167 | -23.94 | -10.359 | 0 | -89.973 / -77.167 | 2.222 / 0.878 | 0.937 / 0.995 |
| `shaker.ogg` | 146701 | 10 | 0.167 | -24.265 | -10.922 | 0 | -88.76 / -77.204 | 2.218 / 0.874 | 0.991 / 0.998 |
| `transformer.mp3` | 124340 | 10 | 1.146 | -26.012 | -17.361 | 0 | -81.274 / -67.538 | 0.278 / 0.187 | 0.884 / 0.959 |
| `transformer.ogg` | 187324 | 10 | 1.146 | -25.994 | -17.361 | 0 | -82.736 / -67.487 | 0.29 / 0.193 | 0.989 / 0.983 |
| `wheel.mp3` | 156116 | 10 | 0.208 | -26.037 | -10.505 | 0 | -83.799 / -81.012 | 3.04 / 1.335 | 0.996 / 1 |
| `wheel.ogg` | 152460 | 10 | 0.208 | -26.292 | -11.068 | 0 | -84.259 / -80.502 | 2.97 / 1.348 | 0.981 / 0.999 |

### 10.20. Moving parts in seven rooms

O1.59 and O1.90. AUDIO_PLAN §17 uses six existing machine recordings and
adds 17 loops and 15 contacts under `room/`. The 64 new files total
7,140,634 bytes. Keep the originals outside the game. Run
`node game/scripts/editRooms.mjs <masters>` from the root with the optional
recording path and output directory of §10.18. The script gives the cut
points, filters and target levels for every source.

Use the second jar drive and coil takes. The first drive has a coherent
60 Hz component at −40.3 dBFS after matching levels. The first coil peaks
at −56.5 dBFS in the grouped take. Cut the other contacts from four spaced
sequences. Centre each source at 48 kHz. Reduce narrow peaks before matching
levels. Keep twelve seconds per loop and overlap the ends by two seconds.
Rotate the result to place the join between neighbouring samples.

Measure both formats as in §10.19. Each loop lasts ten seconds. No loop has
a silent block or triggers the narrow peak check. The largest true peak is
−9.049 dBFS. Check by ear for whistles, recognisable repetitions and audible
joins, then check the position and balance in play.

| File | Bytes | s | Attack ms | LUFS | Peak dBFS | Silence ms | Hum 50 / 60 | Swing 100 / 250 ms | Join raw / welded |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| `bar-1.mp3` | 20684 | 1.151 | 1.563 | — | -14.957 | 480 | -88.684 / -84.904 | — | — |
| `bar-1.ogg` | 24996 | 1.151 | 1.688 | — | -14.85 | 480 | -89.231 / -85.186 | — | — |
| `bath.mp3` | 134036 | 10 | 0.167 | -24.977 | -14.215 | 0 | -67.386 / -61.472 | 0.741 / 0.293 | 0.999 / 0.998 |
| `bath.ogg` | 208605 | 10 | 0.167 | -25.025 | -14.175 | 0 | -67.643 / -61.38 | 0.778 / 0.331 | 0.996 / 1 |
| `beam.mp3` | 170420 | 10 | 0.125 | -25.008 | -11.337 | 0 | -88.657 / -96.177 | 0.334 / 0.169 | 0.998 / 1 |
| `beam.ogg` | 230037 | 10 | 0.354 | -25.405 | -11.534 | 0 | -88.674 / -96.074 | 0.371 / 0.219 | 1 / 1 |
| `bell-1.mp3` | 4196 | 0.26 | 1.771 | — | -17 | 140 | -93.836 / -87.012 | — | — |
| `bell-1.ogg` | 8227 | 0.257 | 1.771 | — | -17.108 | 130 | -90.106 / -84.883 | — | — |
| `bin-1.mp3` | 10004 | 0.48 | 1.896 | — | -19.127 | 70 | -77.534 / -64.226 | — | — |
| `bin-1.ogg` | 12549 | 0.477 | 1.896 | — | -19.284 | 60 | -76.921 / -64.219 | — | — |
| `cage.mp3` | 145364 | 10 | 0.042 | -24.981 | -14.313 | 0 | -91.34 / -84.205 | 4.523 / 1.9 | 0.954 / 0.979 |
| `cage.ogg` | 241352 | 10 | 0.042 | -25.241 | -14.726 | 0 | -92.598 / -83.544 | 4.642 / 1.878 | 0.957 / 0.962 |
| `charge.mp3` | 128180 | 10 | 0.313 | -25.014 | -15.601 | 0 | -79.079 / -71.556 | 1.242 / 0.521 | 0.915 / 0.994 |
| `charge.ogg` | 189880 | 10 | 0.313 | -25.007 | -15.66 | 0 | -80.785 / -68.872 | 1.215 / 0.504 | 0.772 / 0.997 |
| `chips-1.mp3` | 16964 | 0.808 | 2.063 | — | -18.017 | 360 | -96.82 / -87.298 | — | — |
| `chips-1.ogg` | 19784 | 0.805 | 2.083 | — | -18 | 360 | -96.382 / -87.317 | — | — |
| `clip-1.mp3` | 4964 | 0.26 | 1.542 | — | -18.945 | 170 | -87.114 / -88.439 | — | — |
| `clip-1.ogg` | 8443 | 0.257 | 1.542 | — | -18.95 | 160 | -87.1 / -88.148 | — | — |
| `coil-1.mp3` | 15764 | 0.673 | 2.188 | — | -19.135 | 90 | -86.789 / -73.441 | — | — |
| `coil-1.ogg` | 16094 | 0.67 | 2.188 | — | -19.014 | 90 | -86.566 / -73.393 | — | — |
| `contact-1.mp3` | 5108 | 0.26 | 1.667 | — | -17.099 | 160 | -87.467 / -84.271 | — | — |
| `contact-1.ogg` | 8871 | 0.257 | 1.667 | — | -16.942 | 160 | -87.345 / -84.12 | — | — |
| `crack-1.mp3` | 5492 | 0.28 | 1.813 | — | -15.967 | 90 | -84.11 / -87.57 | — | — |
| `crack-1.ogg` | 8876 | 0.3 | 1.813 | — | -16.013 | 110 | -84.805 / -88.39 | — | — |
| `drums.mp3` | 138020 | 10 | 0.563 | -25.005 | -15.694 | 0 | -65.51 / -66.229 | 0.966 / 0.517 | 0.948 / 0.992 |
| `drums.ogg` | 230808 | 10 | 0.563 | -24.989 | -15.637 | 0 | -64.961 / -66.386 | 0.887 / 0.496 | 0.911 / 0.999 |
| `fill.mp3` | 167924 | 10 | 0.063 | -24.952 | -9.632 | 0 | -88.536 / -87.926 | 0.745 / 0.393 | 0.999 / 0.997 |
| `fill.ogg` | 317225 | 10 | 0.063 | -25.215 | -9.361 | 0 | -88.125 / -87.998 | 0.816 / 0.509 | 0.998 / 0.994 |
| `finish.mp3` | 175700 | 10 | 0.042 | -26.069 | -14.297 | 0 | -90.291 / -101.768 | 1.046 / 0.527 | 0.997 / 0.999 |
| `finish.ogg` | 234964 | 10 | 0.042 | -26.425 | -14.593 | 0 | -90.346 / -101.767 | 1.103 / 0.561 | 0.997 / 0.999 |
| `flap-1.mp3` | 5660 | 0.283 | 2.417 | — | -16.886 | 90 | -85.467 / -81.709 | — | — |
| `flap-1.ogg` | 8909 | 0.28 | 2.417 | — | -16.931 | 100 | -85.438 / -81.571 | — | — |
| `hood-1.mp3` | 10580 | 0.52 | 2.667 | — | -18.777 | 60 | -76.486 / -69.931 | — | — |
| `hood-1.ogg` | 13472 | 0.517 | 2.646 | — | -19.044 | 50 | -76.189 / -70.094 | — | — |
| `jars.mp3` | 141620 | 10 | 0.021 | -24.97 | -14.323 | 0 | -70.299 / -78.604 | 0.512 / 0.404 | 0.992 / 0.997 |
| `jars.ogg` | 216604 | 10 | 0.021 | -25.311 | -15.456 | 0 | -69.826 / -78.534 | 0.631 / 0.35 | 0.99 / 0.985 |
| `lance.mp3` | 179300 | 10 | 0.979 | -24.036 | -10.142 | 0 | -84.517 / -91.656 | 2.388 / 1.066 | 0.999 / 0.999 |
| `lance.ogg` | 354394 | 10 | 0.979 | -24.179 | -10.31 | 0 | -84.799 / -91.031 | 2.193 / 0.894 | 0.995 / 0.995 |
| `leaves.mp3` | 145508 | 10 | 0.042 | -24.928 | -10.934 | 0 | -86.167 / -90.955 | 0.46 / 0.257 | 0.997 / 0.998 |
| `leaves.ogg` | 263754 | 10 | 0.042 | -25.256 | -11.864 | 0 | -86.648 / -91.017 | 0.453 / 0.243 | 0.998 / 0.997 |
| `liquor.mp3` | 195860 | 10 | 0.042 | -25.988 | -10.208 | 0 | -92.544 / -94.047 | 1.052 / 0.423 | 0.981 / 0.993 |
| `liquor.ogg` | 413194 | 10 | 0.042 | -26.083 | -9.994 | 0 | -93.883 / -94.082 | 1.057 / 0.432 | 0.972 / 0.975 |
| `pad-1.mp3` | 4244 | 0.272 | 1.708 | — | -19.001 | 90 | -88.165 / -86.555 | — | — |
| `pad-1.ogg` | 8133 | 0.269 | 1.708 | — | -18.948 | 80 | -84.463 / -85.692 | — | — |
| `plate-1.mp3` | 3980 | 0.26 | 2.521 | — | -19.001 | 140 | -81.798 / -85.279 | — | — |
| `plate-1.ogg` | 8170 | 0.257 | 2.521 | — | -18.91 | 130 | -81.505 / -85.46 | — | — |
| `rail.mp3` | 133652 | 10 | 0.354 | -24.013 | -15.577 | 0 | -68.031 / -72.64 | 0.933 / 0.564 | 0.657 / 0.891 |
| `rail.ogg` | 197174 | 10 | 0.375 | -24.014 | -15.51 | 0 | -69.061 / -73.4 | 0.928 / 0.587 | 0.785 / 0.997 |
| `seal-1.mp3` | 7796 | 0.383 | 1.583 | — | -16.03 | 150 | -75.576 / -86.498 | — | — |
| `seal-1.ogg` | 11461 | 0.38 | 1.583 | — | -15.939 | 150 | -75.462 / -86.21 | — | — |
| `servo.mp3` | 143012 | 10 | 0.375 | -25.991 | -11.055 | 0 | -90.48 / -70.808 | 0.98 / 0.438 | 0.993 / 0.994 |
| `servo.ogg` | 256608 | 10 | 0.375 | -25.958 | -10.78 | 0 | -89.243 / -70.734 | 0.989 / 0.46 | 0.991 / 0.991 |
| `sickle.mp3` | 145076 | 10 | 0.042 | -26.016 | -12.696 | 0 | -93.715 / -80.611 | 1.226 / 0.599 | 0.985 / 0.991 |
| `sickle.ogg` | 226646 | 10 | 0.042 | -26.401 | -12.582 | 0 | -92.808 / -80.808 | 1.179 / 0.489 | 0.988 / 0.986 |
| `slab-1.mp3` | 11828 | 0.656 | 2.083 | — | -13.959 | 110 | -84.778 / -104.686 | — | — |
| `slab-1.ogg` | 14507 | 0.653 | 2.083 | — | -14.092 | 110 | -83.175 / -97.76 | — | — |
| `steam.mp3` | 137588 | 10 | 0.042 | -25.998 | -18.67 | 0 | -88.715 / -91.598 | 0.29 / 0.195 | 0.999 / 1 |
| `steam.ogg` | 213599 | 10 | 0.063 | -26.453 | -18.421 | 0 | -89.847 / -91.757 | 0.269 / 0.164 | 0.999 / 0.999 |
| `stir.mp3` | 132980 | 10 | 0.229 | -25.98 | -16.004 | 0 | -80.858 / -69.156 | 0.805 / 0.431 | 0.98 / 0.99 |
| `stir.ogg` | 198829 | 10 | 0.167 | -25.998 | -15.947 | 0 | -79.573 / -70.045 | 0.782 / 0.448 | 0.964 / 0.995 |
| `strap-1.mp3` | 15236 | 0.804 | 2 | — | -16.874 | 110 | -97.535 / -90.874 | — | — |
| `strap-1.ogg` | 18871 | 0.801 | 2 | — | -17.099 | 110 | -100.47 / -89.979 | — | — |
| `wash.mp3` | 139796 | 10 | 0.354 | -25.029 | -13.99 | 0 | -81.933 / -80.069 | 0.997 / 0.41 | 0.995 / 0.996 |
| `wash.ogg` | 259062 | 10 | 0.333 | -25.044 | -14.054 | 0 | -82.225 / -78.525 | 1.079 / 0.472 | 0.992 / 0.996 |

### 10.21. Artwork of the insides and of the building sites

`docs/BACKLOG.md#O1-124`, `docs/DESIGN_SYSTEM_APP.md` §14.237. Each building has
four pictures: the grounds, the structure, the semi-finished building and the
finished one, seen from the side and cut open. The 3D room and the building site
are built from them. The later artwork menu (O1.125) shows them.

- **Reference first.** Every call sends the picture of the map model
  (`building-<key>-3.webp`). A step also sends the retained finished picture of
  the same building, so the four belong together. The same rule holds for hulls,
  places and garrison pieces.
- **Prompt.** Three texts in order: the common frame and light, then the finished
  or the step text, then the place itself. The finished text keeps the work
  places inside the building. A generic row of benches in front is refused.
- **Steps.** Nothing is drawn in the air to announce the future shape. What nature
  put there, such as the crystal, is present from the first step.
- **Format.** `gpt-image-2.6`, 1536 × 1024, quality `high`, through
  `scripts/media-gen.mjs`. The PNG master stays untouched. A WebP copy at quality
  88 is the one to look at.
- **Versions.** A redrawn picture takes a suffix (`-b`). Nothing is overwritten.
  The latest one is retained.
- **Kept.** The retained version of each picture is in
  `docs/design/interiors/<key>/`. The game does not load it. The PNG masters stay
  on the working machine.
- **Record.** `REGISTER.md` keeps for each picture its prompt file, number of
  references, size, digest and time. The inventory `docs/inventory/O1-124.md`
  says which pictures exist.
