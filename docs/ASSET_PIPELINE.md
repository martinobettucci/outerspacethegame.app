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
identifiers. A shared test checks that every building key also has its file in
the archive `assets/game/buildings/`.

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
- **Enumerable coverage:** one loop per `BuildingKey` (29), one stinger per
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
storm cover, axial tilt and spin within the visible climate. Keep stable
geography across reloads. Derive variations from public identity only,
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
