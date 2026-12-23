# AUDIO PLAN — music, ambience & selection SFX (player-facing sound)

> Owner request (session, 2026-07-24): the game must have a **generated audio
> layer** — per-screen background music at *background volume*, **looping
> industrial ambience that depends on the buildings on the ground**, and a
> **StarCraft-style selection sound when a specific unit is selected**. Space
> game: industrial sound effects, atmospheric BGM.
>
> This document is the single spec for that layer. It resolves
> `INCONSISTENCY_REPORT.md` §IR-008 (theme-audio build scripts had no product
> spec) by defining the contract, the generation source, the mix policy, and
> the acceptance criteria. Backlog unit: `docs/BACKLOG.md` §A (Audio system).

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
