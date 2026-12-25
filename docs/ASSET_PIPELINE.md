# ASSET PIPELINE — sprites, layers, maps & prototyping props

> The contract between game design, artists and the engine. **§10 is in force:
> live geometry.** §§1–7 describe the 2D set of July, kept in `assets/game/`
> as an archive.
> The HTML **prop sheet** (`docs/design/props/index.html`) renders every
> element at its exact size from **generated stub images** — swap a stub file
> for real art (same path, same name) and the game reveals itself.
>
> Platform target: **desktop and tablets.** A phone shows the same layout
> scaled to its screen (DESIGN_SYSTEM_APP §7).

---

## 1. Canonical sprite sizes

| Element | Size (px) | Notes |
|---|---|---|
| Planet S | **128×128** | |
| Planet M | **256×256** | |
| Planet L | **512×512** | |
| Star / black hole (giants) | **2048×2048** | un-landable bodies |
| Building | **512×256** | isometric, 3 levels = 3 base sprites |
| Ship | **512×256** | isometric, 9 hulls (Combat/Cargo/Civil × S/M/L) |
| Ground unit | **512×256** | placed like a building — same dimensions (owner decision) |
| Portrait (player & NPC) | **512×1024** | full-height character |
| Card | **512×1024** (DOM) | composite: **512×512 sprite art** + text/stats zone (HTML, not baked in the image) |
| Resource icon | **256×256** | from the 2021 briefs |

## 1bis. File formats (owner decision)

- **All non-card props are ANIMATED GIFs** (`.gif`, ≥2 frames, loop): planets,
  stars, buildings, ships, units, portraits, resources — idle animation is
  part of the identity. **Card art stays static PNG** (`cards/*.png`).
- **Companion maps follow their sprite**: `X.bump.gif` / `X.light.gif`,
  **frame-synchronized** with `X.gif` (same frame count & timing) so relief
  and lights animate with the sprite. Card companions stay PNG.
- GIF constraints (engine + artists): ≤256 colors/frame, **binary
  transparency** — so in light maps the **intensity is carried by pixel
  brightness** (white = max), not by alpha; soft halos are the engine's job,
  never baked into edges.

## 2. The layer mechanic (universal)

**Base sprite + transparent overlay layers of the SAME size**, where only the
changes are drawn opaque. Applied everywhere:

- **Ships:** base hull + one overlay per installed upgrade/accessory
  (engine L1/L2, armor, cargo, weapons, harvest rig…). The fitted ship is the
  runtime composite `base + Σ overlays`.
- **Buildings:** base per level (l1/l2/l3) + **climate-adaptation overlays**
  (hot/cold/temperate) + condition overlays if needed.
- **Ground units:** base + variant/level overlays.
- **Planets:** base per climate×size + **weather/condition overlays** —
  `smog`, `ice`, `burn`, `poison`, `radio`… — to simulate changing conditions
  without redrawing worlds.
- Overlays stack in declared z-order; an overlay never resizes its base.

## 3. Companion maps (every image, no exception)

Each sprite file `X.png` ships with:

- **`X.bump.png`** — bump/height map (grayscale; mid-gray = neutral) used by
  the renderer to relight the 2D sprite with scene lighting and add depth.
- **`X.light.png`** — light-source map: fully transparent PNG where **white
  pixels (with alpha) mark emissive light sources** on the sprite (windows,
  engines, glowing cells). Alpha = intensity.

**Engine requirements (client renderer, see DAT §2):**
- WebGL 2D lighting pass: sprites lit by scene lights using their bump maps;
- every sprite's light map **emits into the scene**: light spreads to the
  environment and to nearby sprites (radius/falloff per light, additive);
- overlays contribute their own bump/light on top of the base's.

## 4. Folder & file naming (the swap contract)

Root: **`assets/game/`**. Real art replaces stubs **at the same path** —
no code/HTML change needed, ever.

```
assets/game/            # non-card files are .gif (animated)
├── planets/    planet_{climate}_{s|m|l}.gif          climate ∈ hot|cold|temperate|poison
│               planet_{climate}_{size}.ov.{cond}.png cond ∈ smog|ice|burn|poison|radio
├── stars/      star_{cold|hot|gas}.gif · blackhole.gif            (2048)
├── buildings/  building_{key}_l{1|2|3}.gif           key ∈ mine|refinery|spaceport|market|workshop|clinic|turret …
│               building_{key}_l{n}.ov.{hot|cold}.gif
├── ships/      ship_{combat|cargo|civil}_{s|m|l}.gif
│               ship_{cat}_{size}.ov.{upgrade}.gif — PER-HULL set, slot rules
│               enforced (weapons: Combat only; cargo: Cargo only; OBS: M/L
│               Combat; colony_fitting: Civil M/L); upgrades ×2 levels
│               (engine_1/2, armor_1/2, fuel_1/2, obs_1/2, weapon_a2a_1/2,
│               weapon_a2g_1/2, cargo_1/2) + accessories (harvest,
│               junk_collector, claim_rig, scanner, shield_hot/cold/radio)
│               + ship_personal.gif, ship_probe.gif
├── units/      unit_{key}_l{n}.gif  (512×256, placed like buildings)
├── portraits/  portrait_{human|forged|vess}_{role}_{nn}.gif
├── cards/      card_{building|npc|item}_{key}.png     (512×512 art only)
├── resources/  res_{key}.gif
└── fx/         (junk fields, explosions, gate effects — later)
```

- Companions always: `{name}.bump.{gif|png}`, `{name}.light.{gif|png}` —
  same folder and the same extension as the base file.
- Names are lowercase snake_case; keys match `docs/DESIGN_GUIDE.md` identifiers.
- `docs/design/props/manifest.json` lists every expected file with a human
  description of what the art must depict (kept in sync with stubs).

## 5. Stub images (archive of July)

All files under `assets/game/` are **programmatically generated placeholders**
(script: `docs/design/props/generate_stubs.py`):

- exact final dimensions; dark `#111A30` field, hairline border, diagonal
  hatching;
- a **clear printed label**: element type, key, size, and `STUB` marker;
- `.bump.png` stubs = neutral gray with faint shape; `.light.png` stubs =
  transparent with a few white emissive dots (so the lighting pass is
  testable before real art exists).

Regenerate anytime: `python3 docs/design/props/generate_stubs.py`.

**Current coverage: 597 assets (×3 files = 1 791)** — full v0 catalog: 29
buildings (clinic and warehouse included) ×3 levels ×(base+hot+cold), 11 ships
with per-hull overlay sets, 15 ground units, 18 portraits (full 3-peoples ×
6-roles matrix — any people, any role), 44 cards, 31 resources, 12 planets +
weather overlays on every
climate×size, 4 giants. Browse: `docs/design/props/gallery.html`
(auto-generated).

## 6. HTML props (fixed-size components)

`docs/design/props/index.html` + `props.css` — the **prop sheet**: one fixed,
pixel-exact HTML component per element (planet S/M/L, star, building, ship
with live overlay toggles, unit, portrait, card with stats zone, resource
icon, layer-stack demo, light-glow demo). Open in a desktop browser
(≥1280 px). Props use plain `<div class="prop-…">` + `<img>` layers —
copy-pasteable into any future client as the DOM contract.

- Cards are **composite props**: the 512×512 art sits in the top square; the
  bottom 512×512 zone renders name, category badge, cost chips and stat rows
  in HTML (design-system tokens) — text is never baked into card art.
- The prop sheet fakes light spread with CSS glows for preview; the real
  engine does it in WebGL per §3.

## 7. Iterating the design system with gpt-image-2

Feeding the **actual prop HTML** (structure + CSS) inside the gpt-image-2
prompt produces far more faithful renders than prose alone. Loop:
prop HTML → gpt-image-2 render → vision review vs tokens → amend
DESIGN_SYSTEM_APP/prompts → regenerate. Renders live in
`docs/design/prototypes/`; findings in `DESIGN_SYSTEM_APP.md` §11.

## 8. Platform

**Desktop-first, tablets supported.** Minimum viewport 1280×800; touch pan/zoom
for tablets; no mobile breakpoints anywhere. A phone shows the whole layout
scaled to its screen (DESIGN_SYSTEM_APP §7, BACKLOG O6.46).

## 9. Audio pipeline

Full spec: [`AUDIO_PLAN.md`](AUDIO_PLAN.md). Same secret discipline as the image
pipeline (§7), different generator. Unlike the image pipeline, **no raw source
is archived** — only the compressed clips the game loads are kept (owner
decision 2026-07-24); re-run the generator to rebuild any clip.

Opening catalogue of July. Later recordings follow AUDIO_PLAN §§8–11.

- **Generator:** `game/scripts/genAudio.mjs` → fal `fal-ai/stable-audio`
  (`FAL_KEY` from repo-root `.env`, never committed). Text→WAV, 44.1 kHz stereo,
  `seconds_total` per family (BGM ≈40 s, ambience ≈10 s, selection ≈1.2 s).
- **Post-process (ffmpeg):** `loudnorm` → seamless loop crossfade (loops only)
  → dual encode **`.ogg` (Vorbis) + `.mp3`** (same convention as
  `assets/tunes/theme.*`). The engine plays the first supported source.
- **Layout:** shipped under `game/packages/client/public/audio/{bgm,ambience,
  select}/`. The id↔building/unit/context mapping is `@atg/shared/audio.ts`
  (anti-drift), not the filenames alone. No raw WAV is kept.
- **Enumerable coverage:** one loop per `BuildingKey` (29), one stinger per
  unit/hull (15), three BGM contexts — verified by a shared completeness test.

## 10. Live geometry (O1)

The owner's 2026-12-23 direction supersedes the sprite-only runtime in §§1–7.
Keep the historic prop sheet and paths as an archive and interchange reference.
Active game scenes use 3D geometry with material and equipment layers. Shared
catalogue keys identify hulls, fittings, structures, levels, resources and
units across the scene, hand, hold and storage. A missing raster skin must
leave a recognizable model. Never bake text, action controls, quantities,
fictional inventory or another ship into a background. Record any new image
prompts and served files together. Keep the reference palette and legibility
of §7 while permitting lighting, fog and self-shadowing on real volumes.

### 10.1. Material and lighting acceptance

The owner rejected the visual quality of the first untextured contact
sheets. They were a blockout for coverage and silhouettes. Close views must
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

AUDIO_PLAN §8 supplements the original fal collection in §9. Produce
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
