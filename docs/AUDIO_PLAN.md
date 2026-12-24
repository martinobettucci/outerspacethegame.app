# AUDIO PLAN — music, ambience & selection SFX (player-facing sound)

> Owner request (session, 2026-07-24): the game must have a **generated audio
> layer** — per-screen background music at *background volume*, **looping
> industrial ambience that depends on the buildings on the ground**, and a
> **StarCraft-style selection sound when a specific unit is selected**. Space
> game: industrial sound effects, atmospheric BGM.
>
> This document is the single spec for that layer. It resolves
> the historical finding IR-008 (JOURNAL.md) (theme-audio build scripts had no product
> spec) by defining the contract, the generation source, the mix policy, and
> the acceptance criteria. Backlog unit: `docs/BACKLOG.md` §A (Audio system).

## Current playback and archived material

The development client uses the public catalogue in
`game/packages/client/public/audio/`. Sections 8–10 extend the initial
catalogue and supersede the older generation and mixing steps for new
audio. Use Sound for new original material and the edit and verification
procedure in §§10.4–10.5. Sections 0–7 describe the original sources and
their acceptance history. The opening library and its verified files
can be used directly, with no external generation step at startup.

The old `assets/tunes` theme, silence and two shell scripts are retained
as historical files outside the game. They are excluded from the game's
inputs, playback, client build and regeneration procedure. One Ogg
and one MP3 for the same recording count as one sound. The catalogue
consists of 29 buildings, 3 original background contexts, 15 selections,
18 interface and event cues, 6 environments, 22 machines and 12 musical
passages. The procedural director chooses passages and adjusts their
transitions according to play (§10).

## 0. Scope (enumerable sets — delivered exhaustively, CLAUDE.md completeness rule)

Three audio families, every member of each set covered:

| Family | Members | Loop? | Bus | Trigger |
| --- | --- | --- | --- | --- |
| **BGM** | 3 contexts: `menu`, `galaxy`, `planet` | yes | `music` | active screen |
| **Building ambience** | **29** — one per `BuildingKey` | yes | `ambience` | building present on the planet ground |
| **Selection stinger** | **15** — 6 `UnitKey` + 9 hull keys | no (one-shot) | `sfx` | unit / ship / hull selected |

- **BuildingKey (29):** telescope, probe_pad, depot, warehouse, mine, farm,
  waterworks, smelter, crystal_extractor, refinery, fuelcell_plant, spaceport,
  workshop, market, residential, lab, clinic, obs_station, shipyard,
  military_district, weapon_foundry, research_center, diplomatic_district,
  casino, commerce_district, faction_hq, stargate_yard, terraformer,
  artificial_planet_yard.
- **UnitKey (6):** turret_light, turret_heavy, cannon, tank_ground,
  tank_antiair, tank_combined.
- **Hull keys (9):** combat_s, combat_m, combat_l, cargo_s, cargo_m, cargo_l,
  civil_s, civil_m, civil_l.

Owner decision (2026-07-24): building ambience is **one unique loop per
building** (not family beds); selection is **one stinger per unit type**.

**Wiring status of the 15 selection stingers (explicit, not silent —
completeness rule).** All 15 are generated and mapped in `@atg/shared`. The
**9 ship hulls** are wired now (GalaxyMap fires the stinger on ship selection).
The **6 ground units** (turret_light/heavy, cannon, tank_ground/antiair/
combined) exist in the client only as tech-tree cards — there is **no
battlefield unit-selection surface yet**. Their stingers are shipped and
mapped, and will fire the moment a ground-unit selection UI lands (one line:
`audio.playSelection(unitKey)`); no clip is missing, only its future trigger.

**Screen → BGM context** mapping (owner's three contexts are the only distinct
beds; `comms` and `market` are UI sub-screens that **reuse the `galaxy` bed** —
documented reuse, not a silent gap):

| View (`state.tsx`) | BGM context |
| --- | --- |
| Login (no session) | `menu` |
| `galaxy` | `galaxy` |
| `planet` | `planet` |
| `comms` | `galaxy` (reuse) |
| `market` | `galaxy` (reuse) |

## 1. Single source of truth (anti-drift)

The **mapping** (which clip belongs to which building / unit / context) and the
**default bus volumes** live in `@atg/shared` → `src/audio.ts`, never hardcoded
in the client:

- `AUDIO_BGM: Record<BgmContext, string>` — clip id per context.
- `AUDIO_AMBIENCE: Record<BuildingKey, string>` — clip id per building.
- `AUDIO_SELECTION: Record<SelectableKey, string>` — clip id per unit/hull.
- `AUDIO_BUS_DEFAULTS` — `{ master, music, ambience, sfx }`.
- `ALL_BGM_CONTEXTS`, `ALL_SELECTABLE_KEYS` completeness arrays for tests.

A unit test proves every `BuildingKey`, every `UnitKey`, and every hull key has
a manifest entry, and that every manifest id resolves to shipped files — so a
new building or hull cannot be added without its audio (or an explicit,
reviewed gap). The Codex renders volumes/contexts **live** from this module.

## 2. Generation (fal, owner's account)

- **Source:** fal.ai `fal-ai/stable-audio` (text→audio), key `FAL_KEY` from the
  repo-root `.env` (never committed — same secret discipline as `OPENAI_KEY`
  for images, CLAUDE.md §3). Verified reachable 2026-07-24: 8 s stereo WAV
  @44.1 kHz, `seconds_total` controls length.
- **Script:** `game/scripts/genAudio.mjs` — a manifest of all 47 prompts,
  submits to the fal queue, polls, downloads WAV, post-processes with ffmpeg,
  writes the shipped `.ogg`/`.mp3` and discards the WAV. Idempotent (`--only <id>`,
  `--force`), same shape as `genSoil.mjs` / `genUiTextures.mjs`.
- **Prompt flavor:** industrial, diegetic, space-station/foundry textures for
  ambience; short mechanical/UI confirms for selection; atmospheric,
  low-energy, loop-friendly pads for BGM. Prompts are generation-time and live
  in the script; the id↔target mapping lives in shared (§1).
- **Target durations:** BGM ≈ 40 s · ambience ≈ 10 s · selection ≈ 1.2 s.

## 3. Post-processing & file contract

Per clip, ffmpeg:

1. **Loudness-normalize** (`loudnorm`) so families sit at consistent level.
2. **Seamless loop** (loops only): equal-power head/tail crossfade (`afade` +
   `acrossfade`) so the join is inaudible; verified with `ffprobe` duration.
3. **Encode dual codec** to match the existing `theme.ogg`/`theme.mp3`
   convention: **`.ogg` (Vorbis) primary + `.mp3` fallback** — broad browser
   coverage. The engine picks the first playable source.

Layout:

```
game/packages/client/public/audio/
  bgm/{menu,galaxy,planet}.{ogg,mp3}
  ambience/{buildingKey}.{ogg,mp3}          # 29
  select/{selectableKey}.{ogg,mp3}          # 15
```

**Only the compressed `.ogg`/`.mp3` the game actually loads are kept and tracked**
(≈10 MB). Raw WAVs are **not** archived (owner decision 2026-07-24): the fal
generation is the regeneration source — re-run `genAudio.mjs` to rebuild any
clip. The transient `game/scripts/.audio-tmp/` scratch is gitignored.

## 4. Mix model (buses & background volume)

Web Audio graph: `source → voiceGain → busGain → masterGain → destination`.

- **Four buses:** `master`, `music`, `ambience`, `sfx`.
- **Background volume:** `music` bus defaults to **0.35** (low, under gameplay);
  `ambience` 0.50; `sfx` 0.70; `master` 1.0. These are the "background volume"
  the owner asked for — BGM never competes with SFX.
- **Ambience summing:** on the planet, each **distinct building type present**
  contributes one looping voice; per-voice gain is normalized
  `1 / max(1, sqrt(distinctCount))` to prevent clipping when many types coexist.
  All distinct present types are mixed (no silent drop); a documented
  performance cap (8 concurrent voices, priority = rarest/most-recent) applies
  only as a safety and is logged if it ever engages.
- **Selection stinger:** one-shot on `sfx`; a new selection **interrupts** the
  previous stinger (StarCraft feel).
- **Context switch:** changing screen cross-fades the `music` bus between beds
  (200–400 ms) instead of hard-cutting.

## 5. Autoplay, mute & persistence

- **Autoplay policy:** browsers block audio before a user gesture. The
  `AudioContext` starts *suspended*; the first pointer/key interaction resumes
  it and starts the current context's BGM. No sound is forced before a gesture.
- **Controls (UI):** a compact control in the `GameShell` ribbon — Lucide
  `Volume2` / `VolumeX` mute toggle + per-bus sliders (master/music/ambience/
  sfx). Keyboard-accessible, focus-visible, labelled (§22).
- **Persistence (CLAUDE.md §11):** volumes + mute are an **explicit user
  setting** (dragging a slider / clicking mute = explicit action, category 3),
  persisted in `localStorage` under `atg.audio`. No consent modal is required
  because nothing is stored until the user acts; defaults apply otherwise.
  Refusing/ignoring the control never blocks any feature (audio simply plays at
  defaults or muted). No tracker, no cross-site id.

## 6. Definition of Done (this unit)

- [ ] `@atg/shared/audio.ts` manifest complete: 3 BGM, 29 ambience, 15
      selection; default buses; completeness arrays. Unit test proves total
      coverage of `BuildingKey` + units + hulls.
- [ ] `genAudio.mjs` generates all 47 clips via fal; ffprobe confirms codec,
      channels, and target durations; loops verified seamless.
- [ ] `AudioManager` (Web Audio) implements buses, autoplay-gesture gate,
      cross-fade, ambience summing, one-shot selection; unit-tested with a
      mocked Web Audio context.
- [ ] Wiring: BGM follows the active view; PlanetView drives ambience from the
      buildings on the ground; unit/ship/hull selection fires the stinger.
- [ ] `AudioControls` UI: mute + per-bus sliders, keyboard-accessible,
      persisted to `localStorage`.
- [ ] Tests: shared completeness (unit), AudioManager (unit), E2E for controls
      + mute + a deterministic `window.__atgAudio` event proving ambience/
      selection fired.
- [ ] Codex: an "Audio" section explaining the on-screen controls (spoiler-free,
      live numbers from shared).
- [ ] Docs kept in sync: this file, DESIGN_SYSTEM_APP §Audio, DAT, ASSET_PIPELINE
      §Audio, CHANGELOG, JOURNAL; IR-008 marked resolved.

## 7. Non-goals (first slice)

- No positional/3D audio, no per-building volume-by-level curve (ambience is
  per-type presence, not per-level), no combat/impact SFX layer, no voice
  lines. These are future backlog units; the mix model leaves room for them.

## 8. Bridge and encounter sound

O1, owner request of 2026-12-23. Audit the existing 47 clips, playback
logic and mix. Keep their three music beds and the reactive industrial
ambience. Complete all hull and ground selection triggers across Fleet,
Defense and the chart, including a distinct survey and Sovereign cue.
This extends the first slice in §0 and §7. Use original sound design for
the analog equipment. Aim for close, dry switch mechanisms and restrained
electronic acknowledgement, with enough space for the score.

* Map key presses, panel latches, on/off toggles, fader stops and rotary
  detents to the real controls. A keyboard action and a pointer action
  have the same sound. Rate-limit repeated gestures. Keep page focus,
  typing, pointer hover, loading and automatic polling quiet.
* Announce success or refusal only from a real response. First arrival of
  a new hail, a docking latch, ship thrust, building acceptance and a real
  salvo or impact should support the relevant visible action. Use modest
  left/right positioning for encounters. Avoid repeated salvos from a
  re-render and give silence priority when muted. No account data or
  private events leave the game.
* On the effects bus prepare short samples ahead of time, cap simultaneous
  voices and protect the final mix from clipping. A decode failure must
  leave the game responsive and use the alternative codec. Match §4 for
  master, ambience, music and SFX. No sound before player interaction.
  The mixer must open with keyboard and mouse, show live levels and allow
  immediate mute. Use the mechanical controls of DESIGN_SYSTEM_APP §14.4.
* New effects may use original Sound recordings, edited for tight attacks
  and natural decay. Keep prompts and edit decisions with the asset
  documentation. Ship only the two runtime formats in §3. No spoken lines
  or sampled franchise material.
* Verify every exported file with a decoder and inspect levels, duration
  and unexpected silence. Exercise input, levels, transitions, persistence
  and muted playback through the controls. Independently record the actual
  browser output and verify non-silence for the relevant isolated buses,
  muted silence and headroom. Keep measurement, subjective listening and
  automated event checks distinct.

### 8.1. Original source log

Sound, effects only. `game/scripts/editEffects.mjs` lists the cut-in and
cut-out times (seconds), stereo high pass, fades and individual peak trims.
The concentrated mechanical contacts permit real-time feedback without
long tails. The fourth action window contains the cannon. The fifth
contains an impact. The last window was silent apart from the extreme
end, so the final rupture uses a dedicated recording. Preserve the
private masters separately from the compressed runtime clips.

#### consolefx (12 s)

A professional game sound-effects library demo. A sequence of six independent, crisp foley sounds from a heavy analog starship flight console. Each sound has a fast precise attack, natural decay and an isolated quiet gap before the next sound. Close mic studio, dry clean silence between effects, no music, no voice, no hum or room tone. High fidelity tactile plastic and brushed metal. Retro hi-fi.

* 0–2 s. A single short and soft plastic keyboard button tap.
* 2–4 s. A firm low electromechanical push button, distinct press and rebound.
* 4–6 s. A short, sharp metallic aircraft breaker toggle flipping up.
* 6–8 s. The muted clunk of a heavy switch lever latching down.
* 8–10 s. A short burst of quiet, closely spaced rotary encoder detent ticks.
* 10–12 s. One short sliding ribbed fader with a delicate friction sound and a low stop.

#### signals (12 s)

A premium science fiction video game sound effects library reel. Six short retro electronic UI sounds from a futuristic 1990s command console. These are dry, focused analog gear speaker recordings with rich, pleasant midrange, gently softened transients. Each starts at the beginning of its 2-second window, shorter than 0.8 seconds and leaves silence. Separate, very clearly spaced individual sound effects, sharp immediate attacks, clean natural decays with silence between events, no leading sync tones, no speech, no music and no background sound.

* 0–2 s. A brief warm, upward two-note electronic confirmation chirrup.
* 2–4 s. A muted, very short descending raspy negative error double buzz.
* 4–6 s. Incoming radio signal, light static then a soft high-low-high pager call.
* 6–8 s. Soft relay thunk with a warm cathode monitor startup ping.
* 8–10 s. Bright precise short radar blip followed by one faint echo.
* 10–12 s. Low resounding sonar burst, short, like an enormous vessel being selected.

#### actionfx (18 s)

A premium science fiction video game sound effects library reel. Six discrete industrial space opera action sounds from the perspective of a spacecraft pilot inside a huge ship, physically grounded and punchy. A clean separate sound starts at the beginning of each three-second window and dies away to silence. Separate, very clearly spaced individual sound effects, sharp immediate attacks, clean natural decays with silence between events, no leading sync tones, no speech, no music and no background sound.

* 0–3 s. Airlock locking, short pneumatic release and an emphatic chunky hard latch click.
* 3–6 s. A small spacecraft engine surges up into a broad powerful jet exhaust whoosh and rushes away.
* 6–9 s. Industrial assembly ending with a robotic servo motor and a heavy snap into place.
* 9–12 s. One short sharp sci-fi pulse cannon shot, energy snap then corkscrew discharge trail.
* 12–15 s. Single heavy ballistic impact on a metallic hull, clang, low muffled thud and falling fragments.
* 15–18 s. A powerful cinematic low explosion, forceful abrupt bass hit followed by rumbling decay and metal debris.

#### fracture (3.5 s)

Single original realistic cinematic starship explosion sound effect. Very loud, close and immediate, a powerful shock of bass and a broken steel hull ripping apart, midrange crack with weight, splintering shards and a short muffled rolling thunder tail, a desperate action moment amid interstellar combat. 3.5 second isolated dry stereo effect with sharp attack near the start, debris ringing out in the last second and fading to silence. No speech, no music, no background ambience.

With the development launcher active and music permitted, run
`node scripts/checkAudio.mjs` and `node packages/e2e/audio-output.mjs`
from `game/`. The Linux output check requires ffmpeg, Playwright Chromium
and PulseAudio or the PipeWire Pulse server. It routes only a separate
game browser into a temporary virtual output and only reads the stream
from that process. It saves the interleaved stereo float signal at 48 kHz
and its measurement windows under the ignored `e2e/captures/sound/`.

### 8.2. Listening position

The first digital recording exposed two silent controls. Station hotkeys
must latch like their corresponding console keys. A fresh world has no
buildings yet, so the existing industrial layer has no source. Give each
of the four climates its own quiet environmental loop. Mix this space
behind machinery, scaling the environment down as the distinct active
site count rises. Give an occupied flight deck and the loading bay their
own perspective. These additional loops use the ambience bus and move
with the active view. Keep the existing music mapping and verify that
the industrial layer changes the sound when the first structure appears.

### 8.3. Environment recordings

Sound. Six stereo 16-second environmental recordings. Preserve the final
14-second cyclic edit of each take with a two-second equal-power overlap.
A quiet ending on the hot planet (2.1 s) meets the beginning under the
crossfade. See `game/scripts/editEnvironments.mjs` for the precise filters.
Playback uses `game/packages/client/public/audio/environment/`. As in §3,
the tracked assets are the Ogg and MP3 files.

#### temperate

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. Alien river terrace on a lush, temperate planet. Soft wind in broad leaves, rich gentle moving water over pebbles, sparse distant birdlike trills and insect chatter high above the trees. Calm, intelligent, vivid alien biosphere. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

#### cold

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. A glacial shelf under two moons. A chilly airy wind skims granular ice, softly whistling over a ridge. Deep, subtle ice movement and a distant isolated glacier creak, snow hissing in the foreground. Sedate and stark. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

#### hot

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. Volcanic steppe on a scorching desert moon. A warm, dry wind buffs a broad granite ridge, carrying fine dust. Soft scattered grains of sand moving over stone, faint slow low rumbles of far-off volcanic activity and a very gentle geothermal hiss. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

#### poison

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. A sulfur delta beneath thick storm clouds on a beautiful but uninhabitable planet. Acidic mud slowly bubbles, thick liquid gurgling underfoot, dense damp wind around the banks and a very distant dull rolling rumble. Alive and quietly unsettling. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

#### bridge

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. Inside the large empty command bridge of a retro 1990s starship in orbit. Smooth low turbine hum, faint vintage electronics and the distant soft rush of ventilation through overhead ducts. Occasional very subtle low hull creaking. Comforting and unobtrusive. No beeps, no alerts. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

#### hangar

A continuous 16 second seamless ambient environmental recording for a premium live-action sci-fi strategy game. Inside an enormous enclosed orbital shipyard. A near constant discreet diesel-electric hum with pressurized air and distant hydraulic gantries, a couple of faint loose metal cable taps and cavernous short reflections. Realistic active shipping port, no voice, no alarms. Listened to from a stationary observer. Realistic layered stereo field, natural detail at low volume, subtle motion and convincing sense of distance. Consistent level, no start or ending, no fade, loopable, match start and end. Environmental sound only. No dialogue, no voice, no music and no rhythm.

## 9. Acoustic perspective and radio responses

Owner instruction, 23 December 2026. Cover **every building, ground unit
and ship**, including survey probes and the Sovereign. Provide both a
continuous sound identity and a response to commands. Moving the view
toward an industrial site brings its machinery forward. Other sites
recede. Keep the listener in the same world as the camera.

### 9.1 Listening model

This expands the first mix in §§4, 7 and 8.2. One location per installation
replaces distinct-type averaging. Keep the 29 existing unique recordings.
Never collapse two independent smelters to the same point. Use rendered
projection for panning and the camera's focus, zoom and tilt to determine
distance. A turn of the camera carries the source across the stereo field.
Nearby sound regains treble, distant motion falls away. Use the same rule
for piers, vessels on the chart and units framed in Defense. Never use a
hidden entity, hidden plant state or an unobserved event as a cue.

A stopped machine has a quiet standby state. Active industry follows
effective output, service activity follows staffing and paid work follows
its actual state. A derelict site without workers cannot sound like a
busy mill. Hear a fire while it burns, a repair crew only while deployed.
Give each ground family and hull its own loop. Account for a working
engine, deceleration and idle. Inactive stored equipment has no live
drive on the chart. The bay can monitor the selected machine at rest.
Never sustain thrust after a ship changes state or leaves the scene.
Climate, bridge, score and interface remain independent of positioning.

Maintain a logical source per object. Mix up to eight dominant local
voices with smooth changes of priority, favouring the point of interest
and nearby activity. Normalize competing energy without flattening
distance. Repeated polls must preserve sample position and stereo balance.
Use deterministic offsets for duplicate loops. Keep sample buffers,
active voices, transitions and device resources bounded. Dispose
retired voices and owners. Silence outranks an in-progress decode.

### 9.2 Acknowledgements

Give each asset a brief recognizable selection and an appropriate
response to an accepted order. Use the game's language. Use original
recordings for this universe. Separate command confirmation from
completion, acceptance from refusal and speech from machine noise.
Do not imply a successful hit, a completed job or an available resource
when the server accepted only the order. The player can suppress
transmissions while retaining physical feedback. One speaker at a
time. Keep rapid repeated clicks intelligible and avoid a backlog.
A failed command, hover, keyboard focus, re-render or poll must never
announce acceptance. Keep visible status and the controls usable with
audio off, without a device and when a clip cannot be decoded.

### 9.3 Evidence

Validate the catalogue against all current building, ground and
hull keys. Check clarity, quiet tails, intensity and loop joins.
Test the gain, pan, sharpness, priority, fades, rapid selection,
reversal, disposal and unavailable-device paths. Measure the actual
stereo browser signal during a keyboard and mouse journey. Isolate
effects, ambience, speech, a close-up, a retreat and a turn. Check
muting, zero levels, reopening and accelerated time. Preserve concise
recordings of the final game mix for the owner. See OVERHAUL §O6.11.

## 10. Procedural score and variation

Owner instruction, 23 December 2026. A factory accepting work, a live
negotiation, an attack and the quiet that follows have their own music.
The console can echo that change. Preserve the player's music level.
Keep every transmission and audible command intelligible under load.

### 10.1 Direction

* Start in the existing local atmosphere. Order, construction, paid
  assembly or repair bring in industrial motion. An open trading floor
  introduces lighter interlocking phrases. Negotiation gains emphasis on
  a confirmed transaction. A witnessed live engagement or a fresh local
  attack takes precedence. Give the aftermath a distinct resolution.
  Opening a historic report, reading an old log, selecting a ship or
  looking at an intact defense post cannot start a war.
* Use an original, **procedurally arranged** instrumental score. Author
  compatible recorded passages for each situation and intensity. A live
  director chooses the next passage, running length, timing, dynamics
  and transition from player activity, recent history and an independent
  variation seed. Vary the order without immediate repeats. Never simply
  loop a short cue per tab. Ease into a different layer, leave room for
  dialogue and preserve continuity across routine data refreshes.
* Short-lived events survive a poll. Add hysteresis to prevent repeated
  restarting across screens or a mass of orders. Hold a coherent musical
  pace while the dev clock accelerates. Stop playback on mute or logout.
  No musical, visual or random choice may affect simulation.

### 10.2 Individual responses

Several alternatives per element and situation. Keep each installation
or machine recognizable. Change the transient, natural tuning, placement,
timing or recording between uses. Avoid mechanical alternation and quick
repetition. Use multiple authentic readings per radio function and
distinct appropriate responses to selection and accepted orders.
A readable refusal takes priority over decorative feedback. Limit
the number and lifetime of sounds, leave a gap between replies, let an
urgent cue duck the rest of the scene and recover smoothly. Preserve the
last relevant order instead of queuing stale acknowledgements. Repeated
focus, idle poll and zero movement do not retrigger a response.

### 10.3 Accessible console

Carry the same decision to instrument light, with a slow transition from
the normal sea green to foundry gold, trading cyan or restrained red,
then back to sea green. Preserve warning semantics, legibility, focus,
manual CRT settings and stable camera colours. Do not recolour chart
intelligence or the world. The player can leave the console at its
default colour. Motion reduction gives an immediate, stable state. The
mix desk identifies the current situation even with music muted.
See DESIGN_SYSTEM_APP §14.20 and OVERHAUL §O6.12.

### 10.4 Source takes and local edit

The Sound catalogue adds four 72-second instrumental recordings, four
multi-effect reels and six individual replacements. The source direction
below records the intent. The times are the requested recording intervals,
not a claim that the performer matched a particular key or tempo exactly.

Use `node scripts/editLiveSound.mjs <private-master-folder>` from `game/`
with FFmpeg. Each WAV uses the heading as its basename. The script keeps
existing pairs. The game ships the resulting Ogg and MP3, never signed
retrieval links. Each score chapter has three independent 24-second
passages. The four chapters are work, trade, battle and release. The
six single recordings replace the corresponding sections on the first
effect reels. The `machines` table in the editor is the exact cut list.
A one-off level scan sets constant gain before the cyclic edit. For
each point source retain eight seconds after rotating the splice. At
playback the local buffer cache repairs residual discontinuities
independently for either decoded format. Leave musical timing intact.

#### foundry · 72 s

Original instrumental science fiction television space opera score. Three distinct but related chapters for work in a shipyard. Precise warm optimism and patient engineering. Layer interlocking felt piano, restrained violas and softly struck tuned metal over filtered bass and dry gated percussion. Broad ribbon of tape synth like light along a rising scaffold. Steady 80 BPM, 4/4, D minor colour. Each eight bar passage forms a complete arc with a soft suspended tail and a fresh downbeat for the next. Wide film mix, natural dynamics, high fidelity. Pure instrumental soundtrack, no vocals, no dialogue or scene effects.

Genre direction · cinematic, orchestral, ambient electronic.

* 0–24 s · Sparse brushed taps answer the syncopated keys as the foundry doors open.
* 24–48 s · Interlocking strings and tiny metallic strikes build a calm feeling of industrious cooperation.
* 48–72 s · A confident low horn answers the keys, fuller rhythm, the light of a vessel lifting away.

#### exchange · 72 s

Original instrumental science fiction television space opera score. Three distinct but related chapters for crossing a crowded orbital market. Light, conspiratorial and elegant. Muted electric marimba, pizzicato cello and brushed skins over a deep, wide vintage polysynth. A lyrical alto woodwind weaves luminous lines. Keep clear space for ambient detail. Steady 80 BPM, 4/4, D minor colour. Each eight bar passage forms a complete arc with a soft suspended tail and a fresh downbeat for the next. Wide film mix, natural dynamics, high fidelity. Pure instrumental soundtrack, no vocals, no dialogue or scene effects.

Genre direction · cinematic, orchestral, ambient electronic.

* 0–24 s · An alert plucked ostinato with an airy suspended chord and a shy reply.
* 24–48 s · A nimble exchange between woody mallets and strings, a little doubt, a little danger.
* 48–72 s · Syncopated confirmation, strings rounding off the pulse, a buoyant restrained flourish.

#### siege · 72 s

Original instrumental science fiction television space opera score. Three distinct but related chapters for a fleet under sustained attack. Grave, high stakes, restrained martial urgency. Bowed metallic harmonics, tense staccato violas and low pulse synth answered by distressed French horns and toms recorded in a large scoring stage. Leave room for orders. Steady 80 BPM, 4/4, D minor colour. Each eight bar passage forms a complete arc with a soft suspended tail and a fresh downbeat for the next. Wide film mix, natural dynamics, high fidelity. Pure instrumental soundtrack, no vocals, no dialogue or scene effects.

Genre direction · cinematic, orchestral, ambient electronic.

* 0–24 s · Uncertain low strings with military pulse, a rising alarm in the brass.
* 24–48 s · Massed short cello accents in counter rhythm with horns and double time taiko.
* 48–72 s · Maximum tension, widely separated drum impacts and a cold heroic soaring instrumental melody.

#### release · 72 s

Original instrumental science fiction television space opera score. Three distinct but related chapters for checking for survivors under a blue dawn. Solemn slow exhale. Atmospheric bowed glass, analog tape hiss very low, distant muted horn and floating bass clarinet, spacious intimate low chamber strings and felted piano. A long resolving breath after danger. Steady 80 BPM, 4/4, D minor colour. Each eight bar passage forms a complete arc with a soft suspended tail and a fresh downbeat for the next. Wide film mix, natural dynamics, high fidelity. Pure instrumental soundtrack, no vocals, no dialogue or scene effects.

Genre direction · cinematic, orchestral, ambient electronic.

* 0–24 s · A solitary echo of horns gives way to a high glass veil and whispered bass clarinet notes.
* 24–48 s · Quiet question and answer between felt piano and cello, vulnerable, steady.
* 48–72 s · A tender major lift, humble strings in close harmony and a gentle trailing return to stillness.

#### batteries · 60 s

A professional collection of distinct, isolated science fiction machine field recordings, separated by an abrupt change of source every ten seconds. All recorded from a fixed, nearby perspective in a dry environment. Analog film detail and well defined midrange, controlled bass, no music or speech. Each recording is steady, starts already active and ends with the same level and texture so it can play continuously. No fade-ins, starts or shutdowns. A single machine at a time.

* 0–10 s · Deep breech pump, slow heavy reciprocating ram, hollow barrel resonance.
* 10–20 s · Quick servo bearing turns with small brass selector ticks, intermittent light belt buzz.
* 20–30 s · Weighty yaw drive with deep double clunks from its big tungsten loading ring.
* 30–40 s · Irregular muffled diesel idle, soft caterpillar chatter and hot valve train.
* 40–50 s · Fast-scanning radar whirr atop a compact fluttering turbine, narrow electronic chirp.
* 50–60 s · Armored twin engine and phased crawler drive, occasional hydraulic hiss.

#### cruisers · 50 s

A professional collection of distinct, isolated science fiction machine field recordings, separated by an abrupt change of source every ten seconds. All recorded from a fixed, nearby perspective in a dry environment. Analog film detail and well defined midrange, controlled bass, no music or speech. Each recording is steady, starts already active and ends with the same level and texture so it can play continuously. No fade-ins, starts or shutdowns. A single machine at a time.

* 0–10 s · Fighter nacelle, high strung miniature turbine revving very lightly.
* 10–20 s · A medium warship, crisp intake howl against a pulsing hard-edged exhaust.
* 20–30 s · Vast capital ship, grinding nuclear bass, resonant pressure vents, layered slow reactor.
* 30–40 s · Futuristic luxury executive shuttle flying stealthily. Silky bright twin rotors and a fast magnetic spark.
* 40–50 s · A remote survey probe. Tiny tracking motors click among gentle dry scanning electronics.

#### ferries · 60 s

A professional collection of distinct, isolated science fiction machine field recordings, separated by an abrupt change of source every ten seconds. All recorded from a fixed, nearby perspective in a dry environment. Analog film detail and well defined midrange, controlled bass, no music or speech. Each recording is steady, starts already active and ends with the same level and texture so it can play continuously. No fade-ins, starts or shutdowns. A single machine at a time.

* 0–10 s · Light shuttle at constant idle. Breath-like pressure circulation under electric propeller wash.
* 10–20 s · Large passenger vessel, stable turbine singing with a very soft vibrating window rattle.
* 20–30 s · Hospital transport, low-octave cyclotron drone and measured life-support bellows.
* 30–40 s · Small freighter drive, workmanlike rattly engine with a skipping tappet.
* 40–50 s · A medium container barge. Clattering gimbal clips over a staggered pair of pneumatic drives.
* 50–60 s · A huge superfreighter. Oceanic low-end wash interrupted by very slow groans of metal under load.

#### works · 50 s

A professional collection of distinct, isolated science fiction machine field recordings, separated by an abrupt change of source every ten seconds. All recorded from a fixed, nearby perspective in a dry environment. Analog film detail and well defined midrange, controlled bass, no music or speech. Each recording is steady, starts already active and ends with the same level and texture so it can play continuously. No fade-ins, starts or shutdowns. A single machine at a time.

* 0–10 s · Localized jet of hot flames rushing through torn insulation, glowing pieces snapping irregularly.
* 10–20 s · A close repair drone, whirring and sputtering spot welds and light ratchet sounds.
* 20–30 s · Rhythmic heavy construction machinery, hoist squeak, muffled pneumatic pounding and steel cable winding.
* 30–40 s · Angled reverse thrust, pressurized vent hiss against a droning flywheel.
* 40–50 s · A spacecraft afterburner, constant roar, turbulent flutter and thin plasma sizzle cutting through.

#### brake · 11 s

Rapid depressurization through a warm ceramic engine nozzle on a giant aerospace vehicle. A broad close constant white airy hiss with faint, slowing bearings and deep resonance, a wash of air as a strong brake. Dry clean perspective. No mechanical chatter or music. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

#### burner · 11 s

Thunderous hot jet propulsion exhaust, impressive sustained blast with deep physical impact, very detailed supersonic upper hiss and a burbling thin-edged flame. Cinematic movie effect from a safe middle distance in open air. No starts, stops or rattling. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

#### radar · 11 s

Active military scanning radar dish whirring around its spindle some metres away. Brief ringing high electronic pings over a steadily turning precise gear, soft hiss. Very dry, close functional electronics scan in regular 3 second sweeps. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

#### loader · 11 s

Enormous industrial hydraulic weapon loader arm in a steel enclosure mashing steel slugs into the main breech. Powerful rhythmic hydraulic hisses, intermittent heavy clunks, metallic reverb. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

#### passenger · 11 s

A large science fiction passenger ferry onboard life support console running, hollow fluid pump pulsing in the hold, a gentle revolving electric motor and little softly resonant confirming blips. Near field monitor. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

#### hybrid · 11 s

A huge armoured combined ground and air defence vehicle at idle. A dark turbine drone with a little metal caterpillar vibration and a prominent smooth rising and falling hydraulic sweep. Close outside the cab, forceful hum without clicks. Steady from the opening instant to the matching end. Continuous isolated loop, fixed point of view. High fidelity sound effect alone, no voice, music or fades.

### 10.5 Measurements in development

Use `node scripts/checkAudio.mjs` to fully decode each format and compare
duration, peak, energy and distinct PCM. Run
`packages/server/node_modules/.bin/tsx scripts/measureSound.ts` with no
arguments for the 51 Ogg loops and with `--mp3` for their alternate
encodings. Resample to 48 kHz mono. Estimate discontinuities relative to
the nearby slopes before and after the runtime repair, then compare all
1,275 envelope pairs. Both checks are heuristics. Neither certifies
mastering quality or artistic independence.

The separate `stereo.play.ts` and `war.play.ts` journeys use an isolated
stereo Chromium sink in local development on Linux. Only that browser's
playback stream is recorded. Run the measurement command with its
`signal` folder for a stereo meter and a match against the original
passages. The meter estimates programme loudness and reconstructed peaks.
Match confidence is a heuristic. Reject low values for source attribution.
For the single telescope check, staffing is 7/10 with full working
efficiency and 0.972 playback rate. Keep access to the mix and full
instrumentation independent of a device being present.

This delivery includes individual mechanical replies and visible status
text. Spoken transmissions remain pending. A provider catalogue preview
failed during casting. No speech recording or substitute was shipped.

## 11. Spoken replies, station idents and Exchange sounds

O1.37. 126 recordings, 252 files, prompts and cuts in AUDIO_TAKES.md.

- Six ground units, nine hulls, the probe link and the Sovereign's helm each
  have three selection lines and three order lines. Buildings answer with
  machinery only. A line confirms receipt and never promises a result.
- One spoken line plays at a time and the latest accepted order wins. The
  machine sound stays when speech is off or missing. **Order reply** turns
  speech off.
- Each presenter names the station on tuning. Closing the set stops the voice.
- The Exchange has three takes each of ticker, bell, teletype, sealed loading
  and vault delivery. Loading and delivery play only on a confirmed parcel
  movement, never on a click.
- New speech sits between −19.6 and −18.5 LUFS with peaks under −4.8 dBTP.
  `scripts/checkAudio.mjs` decodes the whole catalogue and fails on a missing
  pair, a duplicate, a clipped sample or an incomplete family.

### 11.1. Listening on the bridge

After the development career has been prepared, use only game controls.
Run `proof/earMarket.play.ts` with the freight history and
`proof/relay.play.ts` with the gate history. Music and ambience are each
set to zero with the mixer. Capture only the receiving Chromium stream
with the local monitor in `proof/studio.ts`. Preserve the recording
directory until the offline check has run. From `game/` run
`packages/server/node_modules/.bin/tsx scripts/measureExchange.ts`
with the two `signal/` directories as arguments. Decoding the complete
catalogue separately takes `node scripts/checkAudio.mjs`.

The verifier compares recorded windows and the original Ogg sources at
8 kHz mono. Estimate the time offset, playback rate and gain before
scoring normalized waveform correlation. A score of 0.70 is the floor
and the lead over another family must be at least 0.16. Correlation is
not a probability. A passing response in the network log or a rise in
level alone cannot identify a take. Compare the mechanical selection on
its own and with the voice. Reject recognizable radio leakage with Order
reply off or a peak above −65 dBFS during quiet intervals.

Measured on 24 December in two independent local games.

| Event | Recording | Score | Best other family |
| --- | --- | ---: | ---: |
| Quotations | ticker-3 | 0.972 | 0.172 |
| Order | teletype-1 | 0.998 | 0.400 |
| Execution | bell-2 | 0.995 | 0.301 |
| In hold | load-1 | 0.995 | 0.146 |
| At destination | delivery-1 | 0.998 | 0.182 |
| Elias Venn | elias-1 | 0.945 | 0.154 |
| Sable Nine | sable-3 | 1.000 | 0.252 |
| Iri Vaal | iri-2 | 1.000 | 0.122 |
| Helm | personal-select-1 | 0.964 | 0.211 |
| Reply off | mechanical selection cargo_s | 0.992 | 0.058 |
| Reply on | cargo_s-select-1 | 0.980 | 0.294 |
| Water loaded | cargo_s-accept-3 | 0.944 | 0.230 |

The five Exchange rates ranged from 0.98582 to 1.02617. All six
spoken lines were at 1.00000. Both idle checks and the muted television
read the meter floor. These are measurements of those actions and
variants. The file and unit checks cover the remaining takes.

### 11.2. Site camera perspective

Use the selected installation's existing spatial voices and its real operational state. Move its mechanical source to the visible moving equipment and its fire, construction or repair source to the main structure. The monitor temporarily takes priority over the underlying colony. Widening the view reduces proximity. A camera turn moves a sound to the other side when its source crosses the frame. A still frame or reduced motion is a visual aid. It does not stop simulation time or mute the sound. Do not layer another copy of the same machinery, restart a loop on every pointer movement, invent activity at an empty installation or start any sound from the development specimen. Return the listener to the previous view after signal loss or closure. Respect mute, user levels, backgrounding and the voice limit.
