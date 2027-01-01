<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 -->
<!-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 | docs/MANUAL_PLAN.md §10.184 -->
<!-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 | docs/MANUAL_PLAN.md §10.188 -->
<!-- @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 | docs/AUDIO_PLAN.md §18 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 -->
<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §16 | docs/ASSET_PIPELINE.md §10.19 | docs/DAT.md §14.188 -->
<!-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 -->
<!-- @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 -->

<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 -->
<!-- @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/DESIGN_SYSTEM_APP.md §14.167 -->
<!-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 -->
# AUDIO PLAN — music, ambience & selection SFX (player-facing sound)

> Owner request (2026-07-24): the game has a **generated audio layer** —
> per-screen background music at *background volume*, **looping industrial
> ambience that depends on the buildings on the ground**, and a
> **StarCraft-style selection sound when a specific unit is selected**. Space
> game: industrial sound effects, atmospheric BGM.
>
> This document is the single spec for that layer: contract, generation
> source, mix policy and acceptance criteria. Backlog units: P0.3-audio,
> O1.37, O1.45, O1.78, O1.90, O1.91 and O1.96.

## Catalogue in play

The client uses the public catalogue in `game/packages/client/public/audio/`.
Its files are used directly, with no external generation step at startup.
New audio follows Sound and the edit and verification procedure of
§§10.4–10.5. One Ogg and one MP3 for the same recording count as one sound.
The 2,236 pairs (4,472 files) cover 31 buildings, 3 background contexts, 15 selections,
18 interface and event cues, 6 environments, 59 machine loops, 11 machine contacts,
12 musical passages, the 15 Exchange sounds of §11 and the voices of each people, specified in §12
(1,968 `radio` and 18 `relay` recordings). The rooms account for 64 recordings (§§13 and 17). The sky adds 16 recordings (§8.4). The procedural director chooses
passages and adjusts their transitions according to play (§10). The files in
`assets/tunes` stay outside the game: no input, playback, build or
regeneration step uses them.

## 0. Scope (enumerable sets — delivered exhaustively, CLAUDE.md completeness rule)

Three audio families, every member of each set covered:

| Family | Members | Loop? | Bus | Trigger |
| --- | --- | --- | --- | --- |
| **BGM** | 3 contexts: `menu`, `galaxy`, `planet` | yes | `music` | active screen |
| **Building ambience** | **32** — one per `BuildingKey`, one of them borrowed | yes | `machines` | working building on the ground or in its monitor |
| **Selection stinger** | **15** — 6 `UnitKey` + 9 hull keys | no (one-shot) | `sfx` | unit / ship / hull selected |

- **BuildingKey (32):** telescope, probe_pad, depot, warehouse, mine, farm,
  waterworks, smelter, crystal_extractor, refinery, fuelcell_plant, spaceport,
  workshop, market, residential, lab, clinic, obs_station, shipyard,
  military_district, weapon_foundry, research_center, diplomatic_district,
  casino, commerce_district, faction_hq, stargate_yard, terraformer,
  artificial_planet_yard, solar_field, wind_turbine, artificial_land (its loop is
  `machine/platform`, §16).
- **UnitKey (6):** turret_light, turret_heavy, cannon, tank_ground,
  tank_antiair, tank_combined.
- **Hull keys (9):** combat_s, combat_m, combat_l, cargo_s, cargo_m, cargo_l,
  civil_s, civil_m, civil_l.

Owner decision (2026-07-24): building ambience is **one unique loop per
building** (not family beds); selection is **one stinger per unit type**.

**The 15 selection stingers.** All are mapped in `@atg/shared`. The 9 ship
hulls fire theirs on ship selection and the 6 ground units (turret_light/heavy,
cannon, tank_ground/antiair/combined) from the garrison.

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
- `AUDIO_BUS_DEFAULTS` — `{ master, music, ambience, machines, sfx }`.
- `ALL_BGM_CONTEXTS`, `ALL_SELECTABLE_KEYS` completeness arrays for tests.

A unit test proves every `BuildingKey`, every `UnitKey`, and every hull key has
a manifest entry, and that every manifest id resolves to shipped files — so a
new building or hull cannot be added without its audio (or an explicit,
reviewed gap). The Codex renders volumes/contexts **live** from this module.

## 2. Generation (owner's account)

- **Source:** text→audio through the script below, key `FAL_KEY` from the
  repo-root `.env` (never committed — same secret discipline as `OPENAI_KEY`
  for images, CLAUDE.md §3). Stereo WAV @44.1 kHz, `seconds_total` controls
  length.
- **Script:** `game/scripts/genAudio.mjs` — a manifest of all 49 prompts,
  submits to the queue, polls, downloads WAV, post-processes with ffmpeg,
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
3. **Encode dual codec**:
   **`.ogg` (Vorbis) primary + `.mp3` fallback** — broad browser
   coverage. The engine picks the first playable source.

Layout:

```
game/packages/client/public/audio/
  bgm/{menu,galaxy,planet}.{ogg,mp3}
  ambience/{buildingKey}.{ogg,mp3}          # 31
  select/{selectableKey}.{ogg,mp3}          # 15
```

**For the 49 sounds of §0, only the compressed `.ogg`/`.mp3` are tracked**
(≈10 MB). Raw WAVs are **not** archived (owner decision 2026-07-24): the
generation is the regeneration source — re-run `genAudio.mjs` to rebuild any
clip. The transient `game/scripts/.audio-tmp/` scratch is gitignored.

## 4. Mix model (buses & background volume)

Web Audio graph: `source → voiceGain → busGain → masterGain → destination`.

- **Five buses:** `master`, `music`, `ambience` (nature and the air of a
  place), `machines` (buildings, hulls, garrison, works, emergencies and the
  sounds of the rooms), `sfx`.
- **Background volume:** `music` bus defaults to **0.35** (low, under gameplay);
  `ambience` 0.50; `machines` 0.50; `sfx` 0.70; `master` 1.0. These are the "background volume"
  the owner asked for — BGM never competes with SFX.
- **Machine summing:** individual sources per installation, at most eight
  dominant local voices (§9.1).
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
  machines/sfx). Keyboard-accessible, focus-visible, labelled (CLAUDE.md §22).
  Beside the key, a line says when the sound is off: muted, the general level at
  zero or no audio device («Sound off»), or one of `ambience` and `machines` at
  zero.
- **An earlier setting is kept:** a stored profile without `machines` takes its
  `ambience` level for both.
- **Persistence (CLAUDE.md §11):** volumes + mute are an **explicit user
  setting** (dragging a slider / clicking mute = explicit action, category 3),
  persisted in `localStorage` under `atg.audio`. No consent modal is required
  because nothing is stored until the user acts; defaults apply otherwise.
  Refusing/ignoring the control never blocks any feature (audio simply plays at
  defaults or muted). No tracker, no cross-site id.

## 6. Definition of Done (this unit)

Accepted. The status is carried by BACKLOG P0.3-audio, O1.37 and O1.45.

## 7. Later families

Encounter sound is in §8, positional sound in §9, the score in §10, the rules
of speech and the Exchange sounds in §11 and the voices of every people in §12.

## 8. Bridge and encounter sound

O1, owner request of 2026-12-23. The bridge keeps the 49 clips of §0, their
three music beds and the reactive industrial ambience. Every hull and ground
selection triggers across Fleet, Defense and the chart, including a distinct
survey and Sovereign cue. Use original sound design for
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

Station hotkeys latch like their corresponding console keys. A fresh world
has no buildings yet, so the industrial layer has no source. Give each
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

### 8.4. Sky recordings (O1.96)

`public/audio/sky/` holds 13 stereo loops. Day and night each have a bed for
temperate, cold, hot and poison worlds. Rain, acid rain, wind, snow wind and
sand are separate layers. Each 16 s source gives 14 s with the overlap of §8.3.
The three single thunder strikes run from near to far. See the
[recording log](ROOM_SKY_TAKES.md) for levels, prompts and cuts.

The mix follows the sun curve of the picture (DESIGN_SYSTEM_APP §14.145).
Between heights −0.16 and +0.24 the share of day rises smoothly from zero to
one. Wind and dry thunder use wind, rain and thunderstorms use rain, snow
and blizzards use snow wind, dust and sandstorms use sand, and acid rain
and electric storms use acid rain. Calm and cloud cover leave the climate
alone. Each part takes 60 % of the power times its observed strength [TUNE].
Parts with the same recording share one voice. Divide the remaining power
between day and night. The gains are square roots, so the sum of their
squares stays one, even when both crossings coincide. A storm (thunderstorm,
electric storm, dry thunder, blizzard or sandstorm) then weighs its own
recording 3.24 times [TUNE] in proportion to its strength. At full strength
the sky gains 3.7 dB. Recorded on 2026-12-28, a storm stands 2.4 dB above a calm day. The bed of the
world and the thunder strikes keep their gain.

The sky uses half the climate trim [TUNE] before the site count and distance
of §14.1. A flash drawn on the colony triggers one of three strikes. Its
world and instant give a repeatable distance. The delays are 0.45, 1.25
and 2.25 real seconds from the first visible pulse [TUNE]. Thunder takes
0.45 times storm strength in gain, through the same attenuations.
No lightning in a still picture means no thunder. See DAT §14.161 for
limits, silence and fallback. The controls and their defaults stay the same.

`scripts/measureSky.ts` renders a half-active turbine at the centre, fully
near, and the sky at the default faders. The two formats each cover four
climates, three sun heights, calm and weather, including simultaneous
crossings. The 48 renders give at least 30.6 LU of separation and a maximum
combined peak of −6.59 dBTP or lower. The seam estimate raises no warning
on the 52 loop channels. These are sample measurements before the limiter.

`proof/skySounds.play.ts` records the browser, compares the two buses at the
turbine, then isolates the sky. The loop matcher needs confidence above
0.7 and gain above −50 dB. The distant thunder is faint in rain. Its
waveform match must exceed 0.08 at the original rate within 0.1 %. These
thresholds are estimates. Check the recording against the film by ear.

## 9. Acoustic perspective and radio responses

Owner instruction, 23 December 2026. Cover **every building, ground unit
and ship**, including survey probes and the Sovereign. Provide both a
continuous sound identity and a response to commands. Moving the view
toward an industrial site brings its machinery forward. Other sites
recede. Keep the listener in the same world as the camera.

### 9.1 Listening model

One location per installation.
Keep the 32 unique recordings. The one of the artificial land is `machine/platform` (§16).
Never collapse two independent smelters to the same point. Use rendered
projection for panning and the camera's focus, zoom and tilt to determine
distance. A turn of the camera carries the source across the stereo field.
Nearby sound regains treble, distant motion falls away. Use the same rule
for piers, vessels on the chart and units framed in Defense. Never use a
hidden entity, hidden plant state or an unobserved event as a cue.

The solar field has a quiet inverter and short adjusting movements of its drive.
The turbine has a rolling bearing and the passing of each blade. Their loops
follow delivered power without a crew. The field stores energy across the
day, so its converter can be heard while the tracker rests at night.
Both recordings run for 11.25 seconds in mono at 44.1 kHz. A 1.25 second
overlap closes the loop. The solar recording measures −23.1 LUFS and
−5.7 dBFS peak in Ogg, −23.0 and −5.8 in MP3. The wind recording measures
−23.2 LUFS and −4.9 dBFS peak in both formats.

A stopped machine is silent, after a short slow-down. Active industry follows
effective output, service activity follows staffing and paid work follows
its actual state. A derelict site without workers cannot sound like a
busy mill. Hear a fire while it burns, a repair crew only while deployed.
Give each ground family and hull its own loop. Account for a working
engine, deceleration and idle. Stored, stranded and abandoned equipment
is silent, on the chart and in its monitor. The bay can monitor the
selected machine at the dock.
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

## 11. Spoken replies, station idents and Exchange sounds

O1.37. The recordings of speech of this unit, 111 English lines without a people,
are replaced by the voices of §12. The Exchange keeps its 15 recordings, 30
files, prompts and cuts in AUDIO_TAKES.md.

- Six ground units, nine hulls, the probe link and the Sovereign's helm each
  have three selection lines and three order lines for each voice (§12.1).
  Buildings answer with machinery only. A line confirms receipt and never
  promises a result.
- One spoken line plays at a time and the latest accepted order wins. The
  machine sound stays when speech is off or missing. **Order reply** turns
  speech off.
- Each presenter names the station on tuning. Closing the set stops the voice.
- The Exchange has three takes each of ticker, bell, teletype, sealed loading
  and vault delivery. Loading and delivery play only on a confirmed parcel
  movement, never on a click.
- The Exchange is a bridge station and owns these sounds. Opening it plays the
  ticker, closing it stops them, and no television channel is involved. Folding
  or retuning the television leaves them alone.
- New speech sits between −19.6 and −18.5 LUFS with peaks under −4.8 dBTP.
  `scripts/checkAudio.mjs` decodes the whole catalogue and fails on a missing
  pair, a duplicate, a clipped sample, an incomplete family or a voice file
  whose name is not a line of `lines.jsonl`.

### 11.1. Listening on the bridge

After the development career has been prepared, use only game controls.
Run `proof/earMarket.play.ts` with the freight history and
`proof/relay.play.ts` with the gate history. The speech windows are compared
with every English take of that speaker, since the voice heard depends on the
holder of the post. The cargo selection and order need a crew awake aboard the
hauler. Music and ambience are each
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

### 11.2. Site camera perspective

Use the selected installation's existing spatial voices and its real operational state. Move its mechanical source to the visible moving equipment and its fire, construction or repair source to the main structure. The monitor temporarily takes priority over the underlying colony. Widening the view reduces proximity. A camera turn moves a sound to the other side when its source crosses the frame. A still frame or reduced motion is a visual aid. It does not stop simulation time or mute the sound. Do not layer another copy of the same machinery, restart a loop on every pointer movement, invent activity at an empty installation or start any sound from the development specimen. Return the listener to the previous view after signal loss or closure. Respect mute, user levels, backgrounding and the voice limit.

## 12. Every voice, for every people

O1.79. This chapter decides who speaks, when, with which words and which voice. The owner accepted the trial on 26 December 2026 and the full series is being recorded. The game asks for its files (§12.8) and stays on the sound of the machine for a file that is missing.

The series lives in `game/content/voices/`:

| File | Content |
|---|---|
| `text/human.mjs`, `forged.mjs`, `vess.mjs`, `link.mjs` | The lines, in both languages. **The only place where a line is changed.** |
| `cast.mjs` | The voice and the instructions of each speaker |
| `lines.jsonl` | The table read by `scripts/voice-batch.mjs`, written by `node scripts/voiceTable.mjs` from `game/`. Never edited by hand |
| `effects.json` | The sound treatment of each people |
| `trial.txt` | The 18 lines heard first |

### 12.1. Who speaks

| Speaker | Who can hold the post | Genders | Occasions | Lines |
|---|---|---|---|---:|
| Six ground units | Human, Forged, Vess | she, he, androgynous | selection, order | 648 |
| Nine hulls | Human, Forged, Vess | she, he, androgynous | selection, order | 972 |
| Six roles: pilot, engineer, merchant, diplomat, soldier, scientist | Human, Forged, Vess | she, he, androgynous | selection | 324 |
| Probe link | nobody aboard | one androgynous automatic voice | selection, order | 12 |
| Sovereign's helm | the craft answers its owner | one androgynous automatic voice | selection, order | 12 |
| Elias Venn, Sable Nine, Iri Vaal | themselves | he, androgynous, she | station name | 18 |
| **Total** | | | | **1,986** |

Each occasion has three takes in each of the two languages. No rule ties a post, a hull or a role to one people, so the three peoples and the three genders of O1.68 are complete everywhere.

- **A ship** speaks with the voice of the person who holds it: the awake pilot, otherwise the first awake character in the order of the crew manifest. A Forged on standby is not awake, and nobody is awake aboard a hull in cryogenic stasis. A ship without an awake character aboard keeps only its mechanical sound.
- **A ground unit** has no character in the game data. Its crew comes from the residents of its world: the world where the unit is kept (`ground_units.body_id`), or the mobile world whose warehouses hold it (`ship_id`, status `stored`). The people is drawn from those who live there, each in proportion of its number, the gender from the three, both from the identifier of the unit. Nothing is stored. The voice stays the same while the shares of the peoples hold. When they move, a unit only changes toward a people whose share grew; when a people disappears, only its units change, and they keep their gender. A unit carried as freight has no world. Without a world, or where the residents are not served to the player, the unit keeps only its mechanical sound.
- **The probe** has no crew (DESIGN_GUIDE §8.1). An automatic voice answers for the link. It is not a person and belongs to no people.
- **The Sovereign's ship** carries only the Sovereign, who has neither people nor gender in the game. Its automatic helm answers, never the Sovereign. The table needs a people for each line: `human` satisfies the format for these two speakers and `effects.json` gives them their own treatment.
- **A character** speaks by role when the player selects an available person in the crew manifest of a ship or among the candidates for governor. Both actions exist. The accepted order is answered as today, by the ship if there is one.
- **A presenter** is one known person with a voice that nobody else has. The canon gives a man for Elias and a woman for Iri. It gives no gender for Sable Nine: the voice is androgynous.

### 12.2. Occasions left out

These occasions exist in the game but are not in the table. Costs are the highest ones, for every people, gender and language with three takes, without remakes.

| Occasion | Lines | Cost |
|---|---:|---:|
| A character accepts an assignment or the office of governor | 324 | 1.11 $ |
| A ship or a unit reports that its order was refused | 810 | 2.74 $ |
| A ship reports its arrival | 486 | 1.62 $ |
| A ship or a unit reports that it is under fire | 810 | 2.74 $ |

The first is the best value. The last two answer an event and not an action of the player: they need a rule against repetition first.

### 12.3. Rules of writing

- A receipt says that the order was heard. It never says that it is done, that it will succeed or that a resource exists.
- No line names a people, a place, a technology or a danger. No line gives a number or a state that the game would have to check.
- The player is never given a gender, a name or a rank. French uses « vous ».
- French is written for itself. A word that describes the speaker agrees with the gender. The androgynous voice uses a form without a mark.
- Two lines of one speaker never repeat each other, nor do two lines of one people and gender in one language. The three genders of a people share their lines apart from the agreement.
- **Humans** are varied and direct. They use contractions and everyday words.
- **The Forged** are exact. They name the post, then state one fact. They never say « I » and never contract. Their covenant is named; an available character says that no post is assigned yet.
- **The Vess** never hurry. They answer in a whole, courteous sentence. At a post they often say « we ». A character alone says « I ».

### 12.4. Voices and instructions

One voice of the service for each people and gender, the same in both languages, and one more for the automatic links and for each presenter: 13 voices, none shared. Six roles and fifteen posts held by one voice differ by their words and by one word of manner. No instruction asks for a real person, a robot or a creature. The effects carry the machine and the stranger.

### 12.5. Effects

One treatment for each people, applied after the recording:

- **Human**: the radio band only.
- **Forged**: a robot, chosen by the owner on 26 December 2026 among three levels. An even level, an intonation flattened to one pitch for each gender (she 176 Hz, he 109 Hz, androgynous 182 Hz), mixed with a quarter of the natural voice, a resonance of metal tuned to that pitch and two very short reflections. Not in `effects.json` yet: `finish` must first accept the filter that flattens the pitch (O6.81).
- **Vess**: the voice and its resonance are lowered by 8 %, with a light doubling and a distant reflection.
- **Probe**: a narrow band, a coarse digital grain and a rapid flutter.
- **Sovereign's helm**: a wide band and a slow phase movement.
- **Presenters** keep a studio band. Sable Nine has the treatment of the Forged, one step lighter, at 120 Hz, Iri Vaal the treatment of the Vess.

Measured on 34 recordings of the first English series of §11, each finished with its treatments within the loudness of §11. A local speech recogniser then read the same words in the original and in the treated file:

| Treatment | Radio lines, 59 words | Station names, 59 words |
|---|---:|---:|
| Original, no treatment | 92 % | 69 % |
| Human | 92 % | 69 % |
| Forged | 90 % | 69 % |
| Vess | 90 % | 69 % |
| Probe | 90 % | not used |
| Sovereign's helm | 90 % | not used |
| Sable Nine | not used | 69 % |

The words missed in the originals are names and homophones (« Bee » read as « B », « Nine » as « 9 »). A treatment costs one word at most: « Light freight » is read « Like freight ». French is not measured, because no French recording exists yet. The ear decides during the trial.

### 12.6. Size and cost

1,986 lines and 62,507 characters. Highest cost 6.74 $, instructions included, and 7.75 $ with 15 % of the lines made again. Humans take 1.84 $, the Forged 2.18 $, the Vess 2.72 $: they speak in longer sentences. The limit set for this series is 8 $, so nothing was removed. If the trial shows a higher price, the roles go first, because they do not speak today. A people, a gender or a language never goes.

At the present quality, both formats of a line weigh about 25 KB for each second. The series would weigh about 110 MB for some 75 minutes of speech, at 14 characters a second. The game loads one take at a time, on demand.

### 12.7. The trial

`trial.txt` gives one line for each people, gender and language: 18 lines that also cover the ground units, the hulls and the roles. The owner hears them with their treatment before the series. The automatic links and the presenters are not among them: hear their first line before their own part of the series. The accepted lines belong to the series and are not paid again.

### 12.8. Playback

1. **Voice of the holder.** `audioManager.respond` receives the people and the gender with the actor, and `recordingBank` and `recordingSources` of `shared/src/audio.ts` choose the file from the speaker, people, gender, language, occasion and take. The file keeps the identifier of the table, under `radio/`, or `relay/` for the presenters. The automatic links always use the pair of the table. The 111 recordings of the first series are removed when the new files arrive.
2. **Ships.** `GET /fleet` and the combat board serve `voice: {people, gender} | null` for the ships of the player, computed by `shipVoice` (`shared/src/voices.ts`) and read for a whole fleet by `server/src/services/voices.ts`. A contact never carries the field: the crew of another player stays unknown. Callers: `FleetScreen.tsx`, `GalaxyMap.tsx`, `FlightDeck.tsx`.
3. **Ground units.** The garrison and the combat board serve the same `voice` on the units of the player only, computed by `unitVoice`. It is `null` as freight and on a world that the player does not own, since the residents are served to the owner alone. Caller: `Garrison.tsx`. A card of the production list is a model without a crew and keeps its mechanical sound.
4. **Characters.** `audioManager.hail` answers for a person selected in the crew manifest (`components/CrewBoard.tsx`) or among the candidates for governor (`scenes/PlanetView.tsx`). A person has no machine sound.
5. **Accepted orders.** `audio/orders.ts` gives the subject of the order and `ListeningDesk.identify` finds its actor. The voice travels with the actor in the `cast` that `FlightDeck.tsx`, `Garrison.tsx` and, through `audio/useShipCast.ts`, the chart and the fleet list register. An actor known without its holder keeps the mechanical sound. The other tab that hears a receipt finds the voice from its own data: the receipt never carries it.
6. **Language.** The language of the interface (`i18n/session`) chooses the file, presenters included. Changing it stops the line being spoken and applies to the next one.
7. **Silence.** With **Order reply** off, no unit, ship or character speaks. A missing or unreadable file leaves the sound of the machine, never a voice of another people, gender or language. One line at a time (§11). A take is loaded when it is drawn, never in advance.
8. **Catalogue.** `game/scripts/checkAudio.mjs` expects 1,968 pairs in `radio` and 18 in `relay`, and the names of `lines.jsonl`. `recordings.test.ts` expects 4,002 files with the Exchange. Both fail until the recordings are in the catalogue.
9. **Notice.** The game says that its voices are made by AI, in the Audio chapter of the Codex (`codex/strings.ts`, `codex/stringsFr.ts`) and in the Credits, opened from the login screen and from Bridge settings (DESIGN_SYSTEM_APP §14.131).
10. **Codex.** `reply` also explains that the voice is that of the people and gender of the holder, that a ship without an awake crew does not speak, and that a selected character answers.

## 13. The rooms seen from the side

O1.59, O1.78. Every sound of a room comes from a thing on the screen. Its movement
starts it and stops it, and its place gives left and right, near and far. The
room uses the engine of §§8–9: the same buses, volumes, mute and voice limit.
`sideview/chorus.ts` names what sounds and where, `sideview/microphone.ts` turns
it into what the player hears. All of it is machine sound: it follows the
`machines` slider, short sounds included.

### 13.1. What sounds

| Thing | When | Recording |
|---|---|---|
| The building | While it is served. Low, under everything, at the same level at every zoom | `ambience/warehouse`, `ambience/spaceport`, `ambience/depot`, `ambience/waterworks`, `ambience/residential`, `ambience/mine`, `ambience/farm`, `ambience/smelter`, `ambience/crystal_extractor`, `ambience/workshop`, `ambience/refinery`, `ambience/fuelcell_plant`, `ambience/clinic`, `ambience/market`, `ambience/lab`, `ambience/telescope`, `ambience/obs_station`, `ambience/research_center`, `ambience/probe_pad`, `ambience/shipyard` |
| A hull on its berth | While the port is lit. A visitor under its cover is silent: nobody knows its engine | `machine/<hull>` |
| Somebody who welds | While the arc burns | `machine/repair` |
| Crane | The hook takes its load, the load comes down, the hook lets go | `exchange/load-1`, `load-3`, `delivery-1` |
| Crane | The bridge travels, the winch turns | `room/crane`, `room/hoist` |
| Weighing gantry (O1.59) | The winch winds, the head locks and releases, the lot rests on the rollers | `room/hoist`, `exchange/load-1`, `delivery-1`, `load-3` |
| Depot rollers and scale | Travel with the lot and strike at the top of the lift | `room/rollers`, `room/scale` |
| Water plant (§§14.181, 14.233 of DAT) | The first rotor turns, water falls from the canal into the tanks, the second rotor turns, the bridge travels, the return bend runs | `pump`, `channel`, `fan`, `sampler`, `return` |
| Water plant | The probe enters the canal, the arm comes down, seats, draws and lets go | `dip`, `slide`, `coupling`, `draw`, `release` |
| Homes (§14.187 of DAT) | The ladle turns in the pot, water leaves the can, the fire glows in the circle | `tap`, `irrigation`, `vent` |
| Homes | A block is set down, two residents talk: a murmur with no words | `room/case`, `room/talk` |
| Mine (§14.197 of DAT) | The drills bite, the belts run, the winder turns, the crusher works, the skip takes stone and tips it | `drill`, `belt`, `cable`, `crusher`, `tip` |
| Mine, gas | The compressor and separator run and gas rises in the pipe | `compressor`, `separator`, `bottle` |
| Mine, passenger cage | Doors slide at their landing, the rope winds with the cage | `room/cage`, `cable` |
| Crystal extractor (§§14.201, 14.237 of DAT) | The bed shakes, an arm travels, its beam cuts, the rollers run, the jets wash, coolant circulates and the towers turn | `shaker`, `slide`, `room/beam`, `belt`, `jet`, `pump`, `fan` |
| Crystal extractor, a piece | It breaks free, hits steel and settles in a padded drawer | `room/crack`, `room/chips`, `room/pad` |
| Farm (§14.196 of DAT) | The boom travels and sprays, the mixer and drum turn, the tray rises and the belt runs | `slide`, `room/leaves`, `room/stir`, `room/wash`, `tray`, `belt` |
| Farm, staple rations | The press strikes the slab and the oven burns | `tray`, `machine/press`, `flare` |
| Farm, preserved food | Jars pass through steam and stop to fill | `room/jars`, `room/steam`, `dose` |
| Farm, cultured meals | The paddles turn, the arm travels and dips | `room/stir`, `sampler`, `machine/dip` |
| Farm, sickle | The blade sweeps across the stubble | `room/sickle` |
| Smelter (§14.199 of DAT) | The furnace works, metal pours, the belt runs, the skip climbs, the fan turns, the moulds move and rollers carry steel away | `furnace`, `pour`, `belt`, `room/rail`, `fan`, `rolling`, `room/rollers` |
| Smelter, casting | The ladle car rolls, the lance opens the tap, the bell vents, steam rises and the cast drops before strapping | `room/rail`, `room/lance`, `relief`, `room/steam`, `room/bar` or `room/slab`, `room/strap` |
| Smelter, burn | The burner draws and drums roll into the feed box | `flare`, `belt`, `room/drums`, `room/flap` |
| Refinery | The bath bubbles, liquor rises, cells fill and lids close | `room/bath`, `room/liquor`, `room/fill`, `room/seal` |
| Fuel cell plant | The blade spins, plates land, contacts close, banks charge, bells seat and the coil releases | `saw`, `room/plate`, `room/contact`, `room/charge`, `room/bell`, `room/coil` |
| Workshop | The wrist and hood travel, the hood closes, a plate clips onto the shell or lands in the bin | `room/servo`, `room/hood`, `room/clip`, `room/bin` |
| Weapon foundry | The hoist carries the gauge over the skid while the tap runs. The router uses the bench below. Each pair of shutters shares a voice. The alignment head and the extractor are heard only where fitted. All rest with the shift. | `room/rail`, `cable`, `sampler`, `pour`, `room/finish`, `vent`, `wheel`, `fan`, `room/keys`, steps and treads |
| Solar field (§14.244 of DAT) | Each converter fan turns, the open winding hums, the bearing slews | `fan`, `room/charge`, `room/servo` |
| Workshop, refinery and cell plant | A tool works on an article | `room/finish` |
| Valve wheel, rake, lance | The wheel turns, the rake is drawn, the jet is open | `machine/wheel`, `machine/rake`, `machine/jet` (§16) |
| Forklift, cart | They roll. Faster is louder and higher | `room/forklift`, `room/cart` |
| Forks | They rise or come down with their load, and the pallet meets the floor | `room/forks`, `room/pallet` |
| Somebody who walks | Each time a foot lands, on concrete or on steel | `room/step`, `room/tread` |
| Somebody who carries | The case leaves its stand, the case is set down | `room/lift`, `room/case` |
| Desk, two people who talk | While the hands type, while one of them speaks | `room/keys`, `room/talk` |

The build finds 25 loops and 39 single sounds in `public/audio/room/`.
Steps and treads each have six takes. Lifts, cases, pallets and the scale each have three.
The short names in the table stand for these numbered takes. See ASSET_PIPELINE
§§10.17–10.20 for levels and the [room](ROOM_SKY_TAKES.md) and [machine](MACHINE_TAKES.md) logs for cuts.
A missing pair stays silent in play and fails the catalogue check.

### 13.2. Who listens

The camera is the listener. The middle of the picture is in front of it, a slide
moves everything across, a zoom comes nearer. What is deeper in the room is
softer. What is outside the picture, or hidden by the cut frame of the building,
is softer and duller, and fades with the distance to the edge. It never stops
at once.

The tone of the building is the voice that the colony already plays, with the
same name: it goes on when the player enters and when they leave, and it never
plays twice. The wind of the world stays outside. When the room closes, the
colony is heard again from its own camera. A monitor that the player opens over
the room takes the sound, as it does over the colony.

### 13.3. Silence

- A workplace that needs staff has no tone or movement without them. An
  automatic machine follows the work it actually does. In the solar field,
  the `solar_field` tone, fans and winding follow the meter, including when
  the table lies flat. Only an audible turn drives the servo. At a stop, the
  wind can move the sleeve in silence. The field has no footsteps.
  Residents are not staff: with nobody on duty their steps and their talk are heard.
- A line that stops fades with its machines, in about three seconds, and so does the
  tone of its building. The last steps and tools are heard until the crew waits. Then
  the hall is silent. Under reduced motion it is silent at once.
- The stage tells the microphone once when its pictures stop. Without that last word
  the sounds of the last moving picture would go on (`stageChange.test.ts`).
- A short team makes fewer sounds: only the people and the machines that the
  picture shows.
- A damaged building is softer, as on the colony.
- Reduced motion stops the picture, not the sound. The building and the hulls go
  on. Nothing else moves, so nothing else is heard.
- In a tab that is hidden the room stands still: only the building and the hulls
  go on.
- Eight steady voices at most, as everywhere, and six short ones, which never
  take the place of a key of the console.

### 13.4. Evidence

`solar.test.ts` checks the fan positions, winding and gear against their
motion. `solarRoom.play.ts` records at the foot of the mast before, during
and after a stop. The existing takes cover the actions. A dedicated inverter
winding, large tracking gear and wind in the sleeve remain to be recorded.

`microphone.test.ts` and `chorus.test.ts` prove the place, the level, the step
at the landing, the absent thing, the limits and the silence on leaving.
`interiors.play.ts` records the sound of a visit with the picture, takes the low
hum out, and compares left and right with the place of the crane: left when it
takes its load, right when it sets it down and takes it again, left when it
brings it back, about 12 dB apart, in the port and warehouse.
`depotRoom.play.ts` records the wide French visit on Rysh with the music down.
It measures both channels on either side of the weighing gantry, checks the
recordings of the building, hoist, roller bed and scale, and keeps the visit with its stereo sound.
`waterRoom.play.ts` films each visit of the water plant with its sound, at work, paused, at rest and with nobody. `water.test.ts` ties each of its sounds to the part that moves.
`mineRoom.play.ts` films each visit of the five mines of its world with their sound: at work, paused, with an empty deposit, being fitted and with nobody.
`mine.test.ts` ties each of these sounds to the part that moves.

The mine checks distinguish the cage from the winder when the crew leaves.
The farm checks follow the boom and the turn of the jar table. Only the
strongest food line supplies the building voice. The extractor checks follow
each fragment from the break to the drawer. Smelter checks distinguish both
steels and the separate drum feed during a burn.

At level three the water visit checks the wheel, rake and jet after panning.
The depot scene test checks the side and height of each strike at the lock,
landing, weighing and release.

On the refinery apron the fan over the cabin is at the left. The bath and
first column feed the bubbling and rising liquid. The filling heads and press
sound with the tray. The blue pump, tanks and exchanger fan are to the right.
Steel treads follow the inspector on the spiral. The flare sounds at the head
of the stack, softly on the pilot and louder during release, while the line
turns. The independent finishing tool sounds at the bench in the cabin.
`refineryRoom.play.ts` listens at ground level and at the top.

The refinery and cell plant checks follow the fill, stack and charge on their
own clocks. The workshop checks distinguish the bin from the shell. In each
of these seven rooms, the scene test checks the sources and the corresponding
`Room.play.ts` visit records the mix. `interiors.spec.ts` checks both formats
in the browser. The mix needs a recorded visit and a listening pass.

The clinic is the quietest room. `room/talk` is the doctor and the patient,
`room/step` the crew, `room/tread` the two flights, `room/lift` and `room/case` a box
taken and set down. The lift with its doors, and the samples of level three, turn on
`machine/slide`, very low. A stop leaves only what
still moves. `clinic.test.ts` ties each sound to its part, `clinicRoom.play.ts` films
the visit. Recordings of its own that the clinic would gain: quiet air with a soft
monitor, a glass door that slides, low voices in a waiting room, leaves in a light wind, and the
hum of an analysis drum.

The market sounds with its trades. `room/hoist` follows the two lifts of a counter and
the panoramic lift, `slide` a good on its rollers, `room/rest` the good that lands on its
pan, `room/scale` the beam and `room/release` the good that leaves. `room/talk` is a
customer and whoever serves them, `room/step`, `room/lift` and `room/case` are the crew,
`room/tread` their feet on the stairs of the tower and of the galleries. A
day without a trade leaves the voices, the steps and the cases. `market.test.ts` ties each sound
to its part, `marketRoom.play.ts` films the visit. Recordings of its own that the market
would gain: an open square with many low voices, its wind and its rain on cloth awnings, the brass bell of the
auction floor, a shutter that comes down, and bags and drums set on a metal pan.

The lab plays recordings that the other rooms have. `room/stir` is the reactor,
`machine/dose` the grain that falls in the cup, `machine/cable` the cup on its mast,
`machine/slide` the table, the lift and its doors, `room/fill` the filling head, `machine/belt` the packing,
`machine/vent` the extractors from level two, `room/finish` the hoop of the bench and
`machine/wheel` the valves. The contacts are the filling head that comes down and lets
go, the press that seals a pack, the cup that empties, and a case that is picked up or
set down. `room/tread` is a step on the spiral stair. A stop leaves the bench, the steps and
the lift that brings its rider down. `lab.test.ts` ties each sound to
its part, `labRoom.play.ts` films the visit. Recordings of its own that the lab would
gain: glass set on a steel rack, a small powder scale, liquid stirred in thick glass,
and a sachet that is sealed.

The telescope is nearly silent. `machine/slide` is the turn of the great dish, very
low, `room/finish` the arm of the bench while its order advances, `room/step` and
`room/tread` the crew on the floor and on the stairs, `room/lift` and `room/case` the
case of plates. A stop leaves nothing. `telescopeRoom.test.ts` ties each sound to its
part, `telescopeRoom.play.ts` films the visit. Recordings of its own that the telescope
would gain: the hum of a slow azimuth drive, a glass plate laid on a light table, wind
and rain in the open and on the roof of a low house, and the soft noise of a receiver.

The observation station is a quiet watch. `machine/slide` is the sight on its track and
the ring of the receiver, as loud as they are fast, `room/keys` the desks, `room/talk`
the officers, `room/finish` the tool of the bench while an article is made, and
`room/step` the crew. A single `contact` tells that the three columns meet, or that a
shot has reached its target on the table. No gun is heard: it belongs to the combat
console. `obs.test.ts` ties each sound to its part and
`obsRoom.play.ts` films the visit. Recordings of its own that the station would gain: a
heavy turntable on its ring, the soft hiss of a radio receiver, the relays of the timing
columns, and a low alert tone.

The research center is the quietest hall. `machine/wheel` is the carousel and, at level
three, the heads, `machine/slide` the lens and very low the bands, `machine/tray` the
drawers of the archive, each as loud as it is fast. `room/keys` is the index of the
table and the comparison desk, `room/talk` the two people over the drawing,
`room/finish` the tool of the bench while an accessory is made, `room/step` the crew,
`room/lift` and `room/case` the case of samples. A cloth on a lens makes no sound. A stop
leaves nothing. `researchRoom.test.ts` ties each sound to its part and
`researchRoom.play.ts` films the visit. Recordings of its own that the center would gain:
a page or a sheet turned, a cloth on glass, a glass turntable that stops on its notch, a
file drawer on its rails, and the breath of a cold store.

The probe pad stands in the open. Each sound comes from its machine: the wings and the
trolley over the table, the umbilicals at the tower. `machine/vent` is the pair of wings, as loud as
they are fast, `machine/sampler` the trolley, the umbilicals and the lens carriage,
`machine/slide` the jaws of the coupling, `room/finish` the tool of the bench while an
article is made, `room/keys` the test console, and `room/step`, `room/lift` and
`room/case` the crew and its cases. No engine is heard, because nothing leaves. A stop
leaves nothing. `probe.test.ts` ties each sound to its part and `probeRoom.play.ts` films
the visit. Recordings of its own that the pad would gain: wind along a tall tower, the hinge of a folding sail, a fine carriage on a rail, and the relay of a
ramp lamp.

A building site plays recordings that the rooms have. `room/crane` is the load that travels
under the jib, `room/hoist` its winch, each as loud as it is fast, `repair` the torch while
it burns, `room/step` the crew. The contacts are the hook that takes, sets down and lets go
of a load, and a case that is picked up or set down. A stop leaves nothing but the last
steps to the duty lamp. `siteRoom.test.ts` ties each sound to its part and `siteRoom.play.ts`
films the visit. Recordings of its own that a site would gain: a digger, soil that falls on a
heap, a mixer drum, a rake in fresh concrete, and wind in a scaffold.

The shipyard is heard at its slip. `machine/repair` is the torch of the portal, and lower
the torch of each easel: each one sounds only while it touches. `room/crane` and
`room/hoist` are the crane and the mast of the portal, `room/servo` the weld trolley,
`rolling` the forming rolls for a medium hull, `room/rail` the red gauge for a large one,
`room/finish` the arm of the bench. `room/hook` tells that a plate leaves its bay,
`room/plate` that the portal holds it, `room/step`, `room/lift` and `room/case` the crew.
An empty slip leaves nothing but the bench. `yard.test.ts` ties each sound to its part,
`shipyardRoom.play.ts` films the visit. Recordings of its own that the shipyard would
gain: the long ring of a large hull that is struck, a heavy plate set against a frame,
the open air over a high deck, with wind in the lattice of a crane, and the slow roll of a portal on its rails.


## 14. A working place is heard (O1.90)

Rule: DESIGN_SYSTEM_APP §14.143. From far, one hears the city. Close to one
thing that works, its loop is clearly heard above the score and nature at the
default levels.

### 14.1. Nearness

The mix of §9 gives each voice a proximity between 0 and 1, from the zoom and
the distance to the middle of the picture. Above `from`, the voice is lifted
progressively, in full at `full`. For the lift, the distance counts `spread`
times less than for the level: a thing a fifth of the width aside, fully zoomed
in, is still close. The value of `from` is just over the
proximity of the middle of a room, so that rooms keep their mix. An inspection
(site monitor, hull monitor, single unit profile) is lifted whatever its camera
shows; its proximity is the focus of that camera to the power `inspect`, so that
the closer shot is still plainly the louder one. A lifted voice also has its recording brought to a common loudness, and
the range of its activity narrowed, so that a slow line is still heard.

| Value `[TUNE]` | Meaning |
|---|---|
| `NEARNESS.from` 0.56, `full` 0.92 | proximity where the lift starts and is complete |
| `NEARNESS.spread` 2 | how much farther from the middle the lift reaches |
| `NEARNESS.inspect` 0.6 | power of the focus in an inspection; the two shots of a site monitor stand 2.9 dB apart before the limiter, and the whole view stays over the score |
| hull monitor: camera zoom × 2.7 | its single shot; the quietest hull, the probe, stays over the score |
| `NEARNESS.lift` 3.2 (+10 dB) | gain of a voice in full lift |
| `NEARNESS.floor` 0.7 | level of the least activity when close; full activity is 1; zero is silent |
| `NEARNESS.nature` 0.35 (−9 dB) | what remains of the environment when something works close |
| `ENVIRONMENT_TRIM` climates 0.30 to 0.33 | nature, about 5 dB under its former level |
| `LOOP_REFERENCE` −21.5 LUFS, `LOOP_PEAK` +1 dBFS | common loudness of the loops, limited by their peak |
| `UNIT_WATCH` 0.6 | power of a powered unit on watch |

A voice in full lift goes above unity; the stage holds it under a gain of 6 and
the master limiter holds the sum. The energy budget of §9 is applied before the
lift.

**The building aimed at.** On the map it is the one whose plot is nearest the
middle of the picture. Its general loop, its parts and their short contacts
take the proximity of that plot for level, lift and brightness: a tall or set
back part is as near as its building. Its side and its fade at the edge stay
where the part is drawn. Its loops are then held to what they would add up
to, each at its own distance, at the loudness of their recordings: what is
heard of the building changes, not how much. The other buildings keep their
own distances. The monitor looks at one building, which is the one aimed at.

`LOOP_LOUDNESS` keeps the integrated loudness and the peak of each shipped loop,
read from its Ogg. For §15 use the game’s loudness meter on both decoded channels.
Other series use the procedure in §10. A new or replaced loop takes a line there.

### 14.2. What sounds, and where

| Thing | Recording | Submitted by |
|---|---|---|
| 32 buildings | `ambience/<building>`, the water plant for the artificial land | colony, site monitor, room |
| Water plant (O1.91) | `ambience/waterworks` per station and the parts in §15 on the two pads | colony or site monitor, same id and priority given to the open monitor |
| Pit or gas well (O1.91) | `ambience/mine` and the working pit or well parts in §15 | colony or site monitor, same site id |
| Farm (O1.91) | `ambience/farm` at a different pitch per fitted food and its own working parts in §15 | colony or site monitor, same site and food ids |
| Five factories (O1.91) | `ambience/smelter`, `ambience/refinery`, `ambience/crystal_extractor`, `ambience/fuelcell_plant` or `ambience/workshop` and the working parts of [DAT §14.184](DAT.md#14184-five-factories-opened-o191-o194), with the takes of §§15–16 | colony or site monitor, same site id |
| Homes (O1.91) | `ambience/residential` follows occupancy, even without a birth service team | colony or site monitor, same site id |
| Depot and warehouse (O1.91) | `ambience/depot` or `ambience/warehouse` only during actual handling and braking | colony or site monitor, same site id |
| Autonomous Generic Mine (O5.34, O5.51) | `ambience/mine` at a lower pitch and `machine/separator` at the arm on the plot or the active spout in section | colony and site monitor |
| 9 hulls, personal ship, probe | `machine/<hull>` | chart, hull monitor, colony (hulls drawn on the ground and at berths), rooms, unit and hull profile |
| 6 ground units | `machine/<unit>` | colony (posts of the garrison), unit profile, replayed encounter of Defense |
| Crusader | `machine/combat_l`, included in the nine hulls | as a hull |
| Gate | `machine/gate` while charging or active | chart and gate inspection |
| Artificial world | `machine/orbital` near a claimed platform | chart and colony |
| Settlement dome | `machine/dome` on a living site | colony |
| Fire, repair, construction, thrust, braking | `machine/fire`, `repair`, `building`, `hot`, `coast` | colony, monitor, chart |

A thing whose activity is zero is silent: an idle or closed building, an
unpowered unit, a stored or stranded hull. A loop without its own brake
slows and dies in about a second and a half. A sound that leaves the
picture fades at once.

The water plant uses the brake in [ANIMATION §21](ANIMATION.md#21-the-water-plant-o191).
With activity A, its level before the camera is 0.88 × A and its playback
rate is 0.86 + 0.16 × A. Below A = 0.2, ease the near floor and the retreat
of nature down to zero with the same cubic curve. At rest release the voice
without another spin down. Keep the line audible under Reduce or Still.
Keep fire, repair and construction on their own strips. The moving pumps,
taps, sampler, footsteps and water contacts follow §15.

Pits and gas wells follow the same brake, level and rate as water. The
rotary separator follows output on both views even with nobody on site.
Its room has moving machinery and no footsteps. A pause, full store, ruin
or work stops the production sounds. Its building loop takes
0.8 of that level at 0.74 + 0.13 × A. In the close view the rotor follows
its moving mouth at 1.14 × (0.74 + 0.26 × A) and rises at each discharge.

Each food follows [its own bearing](ANIMATION.md#23-from-the-face-and-the-growing-bed-to-the-loading-bay-o191).
With line activity L, the level is 0.88 × L. Add 0.16 × L to the starting
rates of 0.82 for staples, 0.86 for preserves and 0.90 for cultures. A
line at rest gives no voice. The same voice keys follow the camera
through a visit. Keep the existing limit of eight nearby voices. See
[MOVEMENTS](MOVEMENTS.md#02--mine) and §15 for the part on each shaft.

For [homes and stores](ANIMATION.md#24-homes-and-stores-o191-o194), use the
same level and speed as the water motor, including its brake. Inventory alone
makes no noise. Only one eligible line speaks for a change of the common
reserve. A held picture keeps its voice until the motor stops. The room
has its own listening rule in §13. No separate recording exists for the
lift, shuttle, washing, blinds, fans, rollers, scale, hoppers, valves,
hoist, doors, truck, forks, crane, wash drum, exchanger, screw, screen,
stirrer, circulation pump, piston, sorting conveyor, press, stacker or cooler.

### 14.3. Evidence

`client/src/audio/nearSound.test.ts` computes, for every building, hull and
unit, the level near and far from the loudness of its recording, against the
score and nature; it also proves the silence at zero, the voice limit and the
separate faders. `proof/nearSound.play.ts` measures the same families at the
output of the browser. The journey `proof/waterMoves.play.ts` also records
the approach, inspection, stop and restart in both languages and keeps
each measured level beside the film. The mine and farm journey
`proof/mineMoves.play.ts` shares its capture and level meters. It also checks
the sorter’s pair, the dry pit and the individual voices before, during and
after a stop of the preserves line. Take one reading per audible source and
recording after its pan, with its first, last and strongest time in the stereo
section. Check the maximum number of voices and both channels after the trim.
The same capture in `proof/storeMoves.play.ts` covers approach to the homes, a
held lift, both stores at rest, a withdrawal, a receipt and a crew stop. Those
recordings and their review are pending.
The same meters in `proof/tradeMoves.play.ts` compare the first approach
with the distant colony, record each of the five plots and a full stroke
of each open machine and check the clinic with its team away and back.
These recordings and their review are pending.
The meter compares families with the ear weighting of loudness
measurement (a high shelf at 1.7 kHz, a high-pass at 38 Hz) and prints the plain
levels beside it: the score carries far more low energy than the loops.
`client/src/audio/aimedBuilding.test.ts` proves, for the building aimed at, the
level of a set back furnace, the voices of its running parts and the sum of a
crowded colony.

## 15. The sound of each working part (O1.90, O1.91)

### 15.1. Recording order

One centred, dry effect per row. Keep the listener still at the stated distance.
No music, speech, siren, whistle or neighbouring machine. Run the loops under
steady load throughout, with no identifiable event. Take 14 s for a 10 s loop,
including handles and a 2 s overlap. For each family of singles record three
different contacts with at least two seconds of silence between them. Start
each cut within 5 ms of its attack and keep the decay. Figures are integrated
LUFS for loops and dBFS at the peak for singles. The paths start in
`public/audio/`. Both formats carry the same cut.

| Order | File | Moving matter and perspective | Cut | Level | Place and phase at full output |
|---:|---|---|---|---:|---|
| 01 | `machine/drill` | Rotary carbide bit grinding gritty rock, 3 m | loop 10 s | −23 | Pit drill and L3 counter-drill while turning, bite during dust at 1–2 and 9–10 s |
| 02 | `machine/cable` | Taut steel cable on a grooved winding drum, 4 m | loop 10 s | −24 | Pit crown while the skip rises 2–5 and lowers 6.8–9.8 s |
| 03 | `machine/crusher` | Heavy toothed steel rolls, gravel under pressure, 4 m | loop 10 s | −23 | Pit jaw, one turn in 2.5 s, loaded at the rock transfer to the throat |
| 04 | `machine/belt` | Rubber conveyor and small steel idlers, 2 m | loop 10 s | −25 | Pit main belt 5–7.5 and 8–14 s, outlet belts 8–9.4 and 10–14 s including the empty return |
| 05 | `machine/slide` | Steel hopper slide rubbing its guides, 2 m | loop 10 s | −25 | Pit outlet slide 8.4–9.3 and 11–11.8 s, alternate outlets from L2 |
| 06 | `machine/tyres` | Loaded rubber tyres on gritty concrete, 3 m | loop 10 s | −24 | Pit and gas truck axles, out 3–8 and back 12–15.5 s, at the chassis |
| 07 | `machine/compressor` | Gas piston and packed steel cylinder, 3 m | loop 10 s | −23 | Gas well compressor, L3 opposed cooler, each 2.5 s stroke |
| 08 | `machine/fan` | Axial cooling blades moving air through a steel guard, 2 m | loop 10 s | −25 | Well fans at 72 rpm, water condenser pair at 72 and −69 rpm, and the fan of each solar converter while turning |
| 09 | `machine/relief` | Dry turbulent gas escaping a relief stack, 4 m | loop 10 s | −25 | Each well vent follows its own flare and plume, cycle fractions 0–0.67 with offsets 0, 0.12, 0.5 |
| 10 | `machine/bottle` | Compressed gas flowing through a braided hose, 2 m | loop 10 s | −25 | Well outlet, sealed flow 9.3–11 s only |
| 11 | `machine/separator` | Rotary steel bearing carrying a skirt of mineral grains, 3 m | loop 10 s | −23 | Rotary mine distributor, one revolution in 7.5 s, grain over each of twelve mouths within 0.045 rad |
| 12 | `machine/irrigation` | Thin wet feed running through planted gutters, 2 m | loop 10 s | −24 | Each farm line at the terraces it feeds, including liquid culture, while supplied |
| 13 | `machine/dose` | Small peristaltic doser and viscous fluid in narrow tubes, 2 m | loop 10 s | −25 | Farm L3 paired dosing heads while their feed moves, third fitted food or first if fewer |
| 14 | `machine/shutter` | Ribbed metal shutter in rubber guides, 2 m | loop 10 s | −24 | At each farm door, lift 1–3 and close 13–15 s |
| 15 | `machine/tray` | Short steel tray running on brass rails, 1.5 m | loop 10 s | −24 | At each farm tray, out 3.5–7 and home 9–12.5 s |
| 16 | `machine/vent` | Window gear and hinged greenhouse flap, 2 m | loop 10 s | −26 | Farm vault and L2 nursery while turning, reverse every 4 s on their own lines |
| 17 | `machine/channel` | Moving sheet of water over a concrete lip, 3 m | loop 10 s | −24 | Water gallery, riser and rake as long as water circulates |
| 18 | `machine/tap` | Bronze valve stem in a packed seal, 2 m | loop 10 s | −26 | Water tank taps, six-second swings offset by their X coordinates |
| 19 | `machine/sampler` | Light electric bogie on twin brass rails, 2 m | loop 10 s | −24 | Water bridge, travel at 3–12 and 15–24 s, extra L3 stop 18–21 s |
| 20 | `machine/draw` | Water under pressure filling a closed metal tank, 2 m | loop 10 s | −24 | Water receiver and L3 meter, 5–9 s of each 12 s delivery |
| 21 | `machine/pump` | Water pump gland, rocking beam and wet piston, 2 m | loop 10 s | −23 | Water inspection pump and opposed L2 pump, one cycle in 2.5 s |
| 22 | `machine/return` | Bubbling liquid in a narrow folded pipe, 2 m | loop 10 s | −25 | Heavy-water return bend only, both views, with the second pass |
| 23 | `room/rollers` | Geared steel rollers under a sealed lot, 3 m | loop 10 s | −24 | Depot weighing bed under the load, 1–8 and 23–30 s of the 32 s traverse |
| 24 | `machine/gate` | Broad electrical corona and loaded induction coils, 6 m | loop 10 s | −24 | Gate ring charging and open on chart and in gate inspection |
| 25 | `machine/orbital` | Massive lift ring bearing and circulating coolant, 8 m | loop 10 s | −24 | Artificial world's deck while inhabited or propelled, at its visible centre |
| 26 | `machine/dome` | Filtered recirculating air and a quiet motor behind glass, 5 m | loop 10 s | −26 | Living settlement dome with cabin and watch dish in service |
| 27 | `machine/tip-1` | Broken stone striking a lined truck bed, 3 m | single 0.5–1.2 s | −14 | Pit stream opens at 9.4 s, at the receiving outlet |
| 28 | `machine/tip-2` | Second fall of stone into steel, 3 m | single 0.5–1.2 s | −14 | Same outlet contact on a subsequent load |
| 29 | `machine/tip-3` | Third fall of stone into steel, 3 m | single 0.5–1.2 s | −14 | Same outlet contact on a subsequent load |
| 30 | `machine/coupling-1` | Steel socket clicks into a rubber collar, 2 m | single 0.15–0.5 s | −17 | Gas bottle seats at 9.3 s, water filler seats at 5 s |
| 31 | `machine/coupling-2` | Second sealed steel coupling, 2 m | single 0.15–0.5 s | −17 | Same contact at the nozzle |
| 32 | `machine/coupling-3` | Third sealed steel coupling, 2 m | single 0.15–0.5 s | −17 | Same contact at the nozzle |
| 33 | `machine/dip-1` | Slim metal probe breaks the water, 1.5 m | single 0.15–0.55 s | −19 | Water sampler tip crosses the surface on entry at each stop |
| 34 | `machine/dip-2` | Second small splash of a metal probe, 1.5 m | single 0.15–0.55 s | −19 | Same downward contact under the bridge |
| 35 | `machine/dip-3` | Third small splash of a metal probe, 1.5 m | single 0.15–0.55 s | −19 | Same downward contact under the bridge |
| 36 | `room/scale-1` | Short brass settling click in a steel scale, 2 m | single 0.12–0.4 s | −20 | Depot scale at the top of the lift, 14.5 s |
| 37 | `room/scale-2` | Second brass scale click, 2 m | single 0.12–0.4 s | −20 | Same end of lift at the dial |
| 38 | `room/scale-3` | Third brass scale click, 2 m | single 0.12–0.4 s | −20 | Same end of lift at the dial |

### 15.2. What shares a recording

Use the existing steel tread for each water operator foot plant. The operator's
limbs have no separate drive. The winch and lock sounds in §13 stay on the
weighing head. A skip, its sheaves and the wound rope have one speed and one
cable. Slats, idlers and their load travel together. Truck axles have one
chassis. Dust and fragments belong to the drill or rolls. The separator
arm on the map and the drum in section share a phase. Follow the arm on
the map and the nearest discharge in the row on the stand. The operator
at a fixed console needs no walking sound. The pressure dial and sight glasses
indicate flow without another motor. The gas risers and heat exchanger belong
to the compressor. The steel guides of the pit door, the bottle hose and the tanker nozzle
share the slide. Both couplings strike when seated. Shoots
bend in the vault air. Lamps, needles and highlights add no impact. Wind on
passive sails and vanes belongs to the sky. A gate under assembly has no
energised passage. A closed gate, a ruin, a sealed colony and a wreck are
quiet. Do not invent a crossing, a cargo delivery or a new occupation.
Catalogues and distant symbols supply no private activity.

The factories share these cable, feed, guide and fan sounds. Their own tools follow §16 and DAT §14.184.

### 15.3. Hearing the movement

Use the same visible seconds and phase as the joint, including each food's
own brake. Use the position of each tool in the active view. The open
filter, beams, meter, conveyors, pressure stages and trays have their own
bearings. The solar hall and the wind transmission use their generator's
existing site loop. At distance leave
only the building mix. Close up, ease in the working parts on Machines with
their own travel speed, projected side and distance. Keep the eight loop voices and
the common six short voices. Of the eight, the general loop and the running
parts of the building aimed at come first: what turns or blows for as long as
its line does (furnace, fans, returns, channels, the refinery pump, drills and
jaws, irrigation, separator, shaker, the plot flare). A pour, a saw cut, a
slide or a belt moves in strokes and shares the others by rank. Take contacts on the crossing
between two visible readings. An opening view, held movement, another view
taking the ear or a gap never owes the player a contact. Under Reduce and
Still keep the live service and line levels, with the phase held. In rooms
apply §13.3. A missing recording leaves the picture and other voices running.
Keep 1.5 dB of headroom after the general limiter, including on the meter.

The [cut and measurement log](MACHINE_TAKES.md) covers 26 loops and 12 singles.
The three Ogg and three MP3 files for each contact family carry the same three
performances. Ask for the takes only while a visible part can make the sound.
Once read, a contact stays in memory outside the budget of the loops. A slow
machine can strike a minute after its view opened, when several loops have
already taken the place of the oldest recordings.

### 15.4. Where and how loud

On the map, use the same proximity curve and edge fade as the near lift in
§14.1, measured from the plot for the building aimed at. In the monitor, use full detail on both shots, with the same edge fade
for each part. At full detail keep 57% of the station loop or 70% of each
food loop. A shared bed must leave room for the workings of a quieter line.
Each working part takes its own fraction of 0.88 × shaft activity, weighted by
detail and by its present speed before the listener chooses the eight voices.
The eased slides take the derivative of their stroke. Compare the distance
per second of each leg with that of the fastest leg. The empty return of the
truck runs faster, and the last part of each belt turn creeps. The drill and
jaws keep running between loads. At the top and bottom of a rocking stroke
the pump packing rests. A short contact takes its pan at the crossing.

Use the visible public state of the model. The ring takes 0.4 while charging
and 0.86 while open, with the ignition of the inspection. A claimed artificial
world on the chart takes 0.72. On the surface use the greater of the visible
platform load and engine drive. The living dome takes 0.52. A sealed surface
gives neither voice. These figures precede distance, movement and the mixer.

## 16. Five factories, three water tools and artificial land

Record one dry, centred effect at a time. No speech, music, whistle or
background action. Take 14 seconds of steady load for each loop, with no
distinct beat or incident. Record the two contacts together, separated by
at least two seconds of silence. Levels are integrated LUFS for loops and
peak dBFS for singles. Times follow the drive in each view.

| File | Motion, material and distance | Cut | Level | Source and phase |
|---|---|---|---:|---|
| `machine/furnace` | Forced air through a hot refractory shaft, 5 m | loop 10 s | −24 | Smelter hearth under blast while running |
| `machine/pour` | Liquid steel rushing into an iron mould, 3 m | loop 10 s | −24 | Tap during flow, 1.9–6.5 s in section, runners from 1.9 to 7.4 s with delays of 0–1.4 s, stream at 2–6.5 and ladle outlet at 9.2–12.3 s on plot |
| `machine/rolling` | Red hot billet squeezed between steel rolls, 3 m | loop 10 s | −23 | L2 stand in section during the draw at 8.2–15.6 s, strongest in the nip |
| `machine/arc` | Welding arc sizzling on plate, 2 m | loop 10 s | −25 | Workshop at each lit torch along the seam, staggered by 0.35 s on plot |
| `machine/discharge-1` | Short electrical snap between brass points, 3 m | single 0.15–0.5 s | −18 | L3 cell coil at the flash, 12 s on plot, 0.1 s into each second at successive tips in section |
| `machine/transformer` | Low loaded vibration of a laminated steel core, 4 m | loop 10 s | −26 | L2 cell transformer at the live bus |
| `machine/flare` | Surplus gas burning over steel stack, 6 m | loop 10 s | −25 | L3 refinery flame. Pilot and surge on the plot and during the visit. The inspection section uses 3–7.4 s of each 8 s |
| `machine/saw` | Diamond rim grinding crystal, 3 m | loop 10 s | −25 | Extractor at each fitted cutter only while biting, stroke above 0.86 |
| `machine/press-1` | Hydraulic ram seating on steel, 3 m | single 0.25–0.7 s | −15 | Cell heads reach bottom at 0.8, 4.8 and 8.8 s, workshop L2 ram at 2.4 s in section |
| `machine/shaker` | Loaded steel bed vibrating against mineral chips, 3 m | loop 10 s | −24 | Extractor bed at 0.2–15.8 s and moving L3 sorting comb |
| `machine/rake` | Steel teeth dragging through wet sand, 2 m | loop 10 s | −26 | Water plant, at the screen of the canal raked from its walkway |
| `machine/jet` | Pressurised water striking sheet metal, 2 m | loop 10 s | −25 | Water hall at the lance while the jet is open |
| `machine/wheel` | Stiff handwheel turning a packed bronze stem, 1.5 m | loop 10 s | −26 | Water hall at the valve while turned by hand |
| `machine/platform` | Low motors loading a steel deck over water, 8 m | loop 10 s | −26 | Artificial land, while its plots have power |

## 17. Working parts inside the rooms (O1.59, O1.90)

Recording order for §13. Times are seconds on the part's own clock, including
its brake and any offset. Paths start in `public/audio/`. Record a dry centred
source, no voice, music, whistle or room wash. Take fourteen seconds under
constant load per loop, free of beats and isolated events. Leave at least two
seconds of silence between single contacts in a take. Keep the attack within
5 ms. Levels are integrated LUFS for loops and peak dBFS for contacts.

| File | Motion, material and distance | Cut | Level | Room, part and phase |
|---|---|---|---:|---|
| `room/bath` | Dense fine bubbles breaking in a hot liquid bath, 3 m | loop 10 s | −25 | Refinery bath surface while bubbles rise |
| `room/liquor` | Liquid climbing a glass riser with entrained air, 2 m | loop 10 s | −26 | Refinery first sight glass during circulation |
| `room/fill` | Thin pressurised stream filling small metal cells, 2 m | loop 10 s | −25 | Refinery nozzle only as the fill rises, 3.9–6.8 |
| `room/seal-1` | Steel die crimping a lid onto a cell, 2 m | single 0.15–0.65 s | −16 | Refinery press as caps appear at 3.9 |
| `room/rail` | Loaded steel wheels rolling on rails, 3 m | loop 10 s | −24 | Smelter skip on ascent 4–14 and descent 18.4–28.4, ladle car while rolling |
| `room/lance` | Long steel rod grinding hot refractory, 3 m | loop 10 s | −24 | Smelter lance tip while the tapper drives it into the hole |
| `room/steam` | Steam hissing off hot steel, 3 m | loop 10 s | −26 | Smelter first mould under the tundish during the pour, 10.9–14.4 per line. Farm steam vessel while jars pass through |
| `room/bar-1` | Light steel bars dropping onto steel, 3 m | single 0.3–1.2 s | −15 | Smelter light steel, cast leaving the last mould in each knock-out box |
| `room/slab-1` | Heavy steel slab dropping onto steel, 3 m | single 0.3–1.2 s | −14 | Smelter heavy steel at the same crossing of mould place 6.4 |
| `room/strap-1` | Metal band pulled tight and locked, 2 m | single 0.25–0.95 s | −17 | Smelter bundler as the strapped bundle starts sliding out, tug load at 4 |
| `room/drums` | Sealed steel drums rumbling over conveyor idlers, 3 m | loop 10 s | −25 | Smelter burn feed while drums travel on the charge belt |
| `room/flap-1` | Steel feed shutter snapping shut, 3 m | single 0.15–0.7 s | −17 | Smelter burn only, each drum passing out of sight inside the closed feed box, never on entry to the room |
| `room/beam` | Low diffuse induction buzz of a loaded cutting head, 3 m | loop 10 s | −25 | Extractor beam at its face while extended, opening at 2.5 and closing by 6.4 per arm |
| `room/crack-1` | Brittle crystal splitting under stress, 2 m | single 0.15–0.75 s | −16 | Extractor at the break on the spire as each piece starts falling, 3.2, 4.4 and 5.6 |
| `room/chips-1` | Small crystal fragments landing on sheet steel, 2 m | single 0.25–1 s | −18 | Extractor at the piece on landing on the vibrating bed after 0.8 s of fall |
| `room/pad-1` | Solid crystal settling into a felt lining, 2 m | single 0.12–0.55 s | −19 | Extractor at the chosen drawer when the piece completes its drop |
| `machine/saw` | Diamond rim grinding crystal, 3 m | loop 10 s | −25 | Fuel cell plant blade turning at 2.4–10.8, reuse §16 |
| `room/plate-1` | Thin crystal and silicon plates meeting flat, 1.5 m | single 0.12–0.55 s | −19 | Fuel cell press stack at the end of each fall, 3.95 plus the plate index |
| `room/contact-1` | High-voltage copper contactor closing under load, 2 m | single 0.12–0.6 s | −17 | Fuel cell bank shoe fully down at 3.2, 6.1 and 9 |
| `room/charge` | Low broad electrical vibration of a charging bank, 3 m | loop 10 s | −25 | Fuel cell plant, at the foot of each great bank (§14.239 of DAT), rise in pitch with charge, fade with the light before the shoe opens. In the solar field the open winding follows the meter (§14.244 of DAT) |
| `room/bell-1` | Hollow steel bell settling onto a gasket, 2 m | single 0.2–0.75 s | −17 | Fuel cell turret when the pair of bells seats at 3.7 |
| `room/coil-1` | Soft electrical fizz dying between copper tips, 3 m | single 0.2–0.8 s | −19 | Fuel cell plant level three, above the control house at the tips, rising glow crossing 0.6 |
| `room/servo` | Small quiet geared servo under load, 1.5 m | loop 10 s | −26 | Workshop couch wrist travelling in any axis, hood on its moving carriage. Solar table drive while the bearing turns |
| `room/clip-1` | Thin spring plate clicking onto a metal shell, 1.5 m | single 0.12–0.5 s | −19 | Workshop assembly and overhaul, wrist lets go at 12.4 of each trip |
| `room/bin-1` | Small plate laid into a lined sorting bin, 1.5 m | single 0.15–0.6 s | −19 | Workshop dismantling, wrist lets go at 12.4 over the bin |
| `room/hood-1` | Sliding cover settling on rubber buffers, 2 m | single 0.2–0.75 s | −19 | Workshop couch at the end of hood closure, 3.4 |
| `room/finish` | Fine powered finishing tip brushing metal, 1.5 m | loop 10 s | −26 | Workshop article tip during its oval stroke. Refinery and cell plant accessory tips during the two working passes |
| `room/jars` | Steel indexing table turning under glass jars, 2 m | loop 10 s | −25 | Farm preserves ring while stepping, 0–1.3 of its four-second beat |
| `room/sickle` | Steel blade brushing through straw, 1.5 m | loop 10 s | −26 | Farm sickle at its tip on both sweeps, quiet at reversal |
| `room/leaves` | Fine irrigation spray pattering on leaves, 2 m | loop 10 s | −25 | Farm below the moving boom only during rain |
| `room/wash` | Wet produce tumbling inside a turning steel drum, 3 m | loop 10 s | −25 | Farm washing drum only as it turns |
| `room/stir` | Paddles stirring thick liquid in steel, 2 m | loop 10 s | −26 | Farm mixer shafts and culture paddles while turning |
| `machine/dose` | Pump forcing viscous liquid through a tube, 2 m | loop 10 s | −25 | Farm jar filler seated over the front jar, reuse §15 |
| `machine/flare` | Gas burning under draft, 6 m | loop 10 s | −25 | Farm oven behind its windows while the staple line runs, reuse §16 |
| `machine/press-1` | Ram meeting steel, 3 m | single 0.68 s | −15 | Farm staple press at bottom of stroke, reuse §16 |
| `room/cage` | Sliding steel mesh doors running in guides, 2 m | loop 10 s | −25 | Mine at each landing during opening and closing only |
| `machine/cable` | Steel rope winding under load, 4 m | loop 10 s | −24 | Mine at the moving cage as its rope changes length, reuse §15 |
| `machine/bottle` | Compressed gas flowing in a line, 2 m | loop 10 s | −25 | Mine gas riser while gas rises in a well or beside solid seams, reuse §15 |

The mine doors slide on steel guides. The cage rope shares the winder take.
Gas rises in a visible line. No pick, shaft bell, gallery fan or sump waterfall
moves here. In the farm the jar table has its own drive. The washing drum,
paddles, spray and sickle sound at their own parts. The rake keeps its own
stroke. The press, oven and metering pump share matching machine recordings.
The burner window
has a fixed lid when making steel. Its feed is closed around the moving
drums, so the shutter contact belongs to the feed and never to the window.
The water plant, homes, port, warehouse and depot keep their §13 recordings.

Use the camera and Machines limits of §13. Never replay a past impact when
entering a room. A held part, empty station or finished brake adds no sound.
A missing file costs only its own voice. Measure both formats as in
ASSET_PIPELINE §10.19 and leave the listening decision to a person.

## 18. Port, pad and instruments (O1.91, O1.94)

Use the four site recordings for the continuous sound. A listener without a shaft takes the service and its damage. On both equipment views the shaft already gives the reduced activity, so apply wear once. Up close, mix the following existing machine loops at the bearings in [MOVEMENTS](MOVEMENTS.md#berths-readiness-and-aiming). A common shaft has one voice. When the section exposes that shaft place the voice there. Leave the other devices at the building behind it. The weight of a stroke follows its speed, zero at a reversal. The Machines control, distance, level, crew, damage, service and camera follow §15.

| Site | Joint and recording |
|---|---|
| Port | `wheel` for the watch, `vent` for the dishes and the outer small arms, `slide` for the guides and bridges. Each of the six possible drives listens to its own berth. |
| Pad | `vent` for the wing hinges, `sampler` for the spreader with both arms and separately for the optical test, `slide` for the anchoring jaws. Each higher test goes quiet at its own stock limit. |
| Telescope | `wheel` for the azimuth drive and the fitted filter wheel, `vent` for elevation and the two side dishes, `sampler` for focus and the exposed scan reader. |
| OBS | `wheel` for the sweeping table and the upper rotating feed, `vent` for elevation, `shutter` for the coupled leaves, `slide` for the first and last masts, `sampler` for the measuring rail and its mast. |

The operator stands at the desk. Glass, the console strip, marks and lamps have no moving contact. No recording plays for a target, a cargo, a departing probe or a shot. The shafts stop where they are and their motors go quiet on loss of service. A held picture alone leaves them audible. A future recording session could distinguish a radar gearbox, a berth sleeve, a probe hinge, a fine focus motor and a telescoping aerial.

### Bearings borrowed for medicine, study, care and trade (O1.91)

The five site loops keep their place. In each view `tradeVoices.ts` puts existing recordings at the moving bearings, within eight simultaneous sources including the site. A slide is heard only in travel. Stationary structure, lights, fixed dials and an operator watching the controls add no voice. The positions and stops follow MOVEMENTS sheets 08, 13–15 and 22.

| Site | On the plot | On the open bench |
|---|---|---|
| Laboratory | Three metering shoes use `dose`. The roof extractors use `fan`. A suspended sample and the points of light have no bearing. | `channel` for the mixture, `slide` then `dose` at the head. Packs ride the `tray`. The lift uses `cable`, hood `fan` and guard `shutter`. |
| Research center | The file uses `tray`. The bands and the arc show light. | `wheel` for the indexed table and high scanner, `slide` for the lens and `tray` for the drawer. |
| Clinic | Ward, recovery and bay air use `fan`, the aerial `wheel`. The vehicles stay parked. | `sampler` for the arch, `slide` for the bed and `fan` at both air paths. No patient or alarm is heard. |
| Market | `wheel` at the globe. Each slot mark is a light. | Both pans hang from the beam and share its `wheel`. The bid cover uses `vent`. |
| Commerce district | `wheel` at the globe, `sampler` under the train and `cable` at the lift. The courier stays on deck. | Both readers use `sampler`. Each counting drum and the totaliser use `wheel`. |

There is no dedicated recording of a paddle in liquid, a specimen index and optics, an examination arch, a bed lift, a suspended balance, a small bid cover, a globe or aerial bearing, the office train or a register drive. These uses of the library require listening in both views. No new recording is part of this set.

## 19. Hulls, gate sectors, weapons and ground units (O1.91, O1.94)

Keep one existing ambience loop per staffed site. The faster of the
two live drives sets the level of that loop. A detail source reads
the speed of its own drive. The two drives can stop separately. The
plot and the open machine share one clock for each. Hear the selected
view once. Use the existing loops below at their actual bearings
in [MOVEMENTS](MOVEMENTS.md#assembly-floors).

| Site | On the plot | On the open floor |
|---|---|---|
| Shipyard | `slide` on the portal and each trolley, `rolling` at each medium feed and `sampler` on the large gauge. | `sampler` at the keel gauge and high reader. `rolling` at both forming rolls. |
| Gate yard | `wheel` at the former, `sampler` on the crown feed, `wheel` at the rim tracker. | `wheel` on the bending wheel and sight, `slide` on the setting head and `cable` on the lift. |
| Weapon foundry | `sampler` on the caliper, one `vent` per pair of leaves, `wheel` on the optical station and `fan` at the extractor. | `sampler` on the reader, `wheel` on the alignment light and `fan` at the exhaust. |
| Military district | `sampler` on the inspection head, `wheel` at the sight and radar, `slide` on the high gauge and `fan` at each cooler. | `sampler` on the side probe, `wheel` on the sight checker and `slide` on the clearance frame. |

Use `wheel` for the equipment spindle in each yard and the district,
only on a bench order. A slide is quiet when reversing. On the gate
the four following rollers share the sound of the driven rim. On
the foundry each upper leaf shares the lower leaf's linkage. The
operator stays at the controls. The lamps, steel, crystals and
clamped workpiece have no moving contact. No shot, launch, gate
transit or arrival plays. The bed and the tools go quiet together
when the last local drive loses its order, supplies or crew. A hold
alone keeps the real load audible. The supply deadlines apply even
between two pictures. Repairs and fire have their own sources.

There is no dedicated recording for the heavy portal wheels, trolley
ropes, keel reader, forming die, gate rim and its idlers, alignment
optics, high clearance yoke or small bench spindle. Listen to the
borrowed bearings on approach, open and with a crew sent away.
`audio/yardVoices.test.ts` checks positions, gain selection, fitting
and silence within the voice budget. The six `yardMoves` visits
record the samples that reach the listener for review.

## 20. Civic desks, projects and ballast (O1.91, O1.94)

Use the existing recordings at the working part. Respect distance, frame,
voice limit and the single listener when changing views. A still picture
keeps the sound of the actual work. Cut it with the interlock, including
at a deadline between two readings. The automatic deck has its pump
bearing even with no workers. See DAT §14.215 and MOVEMENTS §§16–18,
28–29 and 32 for the bearings and silent members.

| Site | Outside | At the machinery |
|---|---|---|
| Diplomatic district | `shutter` at each consulate, `wheel` at each beacon | `wheel` at each horn and the relay head, `sampler` on the test bar, `shutter` at the two link doors |
| Casino | `wheel` at the sign, `fan` at each roof vent | `rolling` at the drum, `wheel` at the upper gear, `sampler` on the rule |
| Faction HQ | `fan` at each exchanger, `wheel` under each lookout | `sampler` on the reader, `wheel` at the dies, `cable` on the file lift |
| Terraformer | `compressor` around the vessel, `fan` at each duct | `compressor` at the vanes, `fan` at both inlets, `slide` on the nozzle |
| Artificial planet yard | `orbital` at the shell, `slide` at each sight | `sampler` on the seam guide, `slide` on the gauge, `cable` on the bridge |
| Artificial land | `pump` at each wheel of the retained plots | `pump` at each wheel and `slide` on its jack |

The worker stands at the desk. The flags follow the wind, the vane
follows the treatment cycle and the floats follow the waves. None has a
separate motor. A lamp, the pressure reading, the field and its mist add
no mechanical source. The frame, fitted cores and pod rest
on the stocks. Each pair of rods travels with its yoke. The pointer and
the water follow the pump. The high lattice, sheaves and lift share the
orbital bearing. The buoy light and welding sparks add no hit. Keep the
site recording under the bearings. Give the building crew its own works
sound when a shore cell changes. No call, crowd, wager or speech is implied.

The library lacks distinct close takes of the horn pivots, link doors,
fee drum, seal carousel, file carrier, air injector, orbital sight,
habitat bridge and ballast jack. Use the existing loops above. The
contactless readers share the travelling sampler. Its gain falls to
zero at each reversal. `audio/civicVoices.test.ts` checks the fitted
joints, positions, silent companions, screen edges and eight-voice
limit. Review the real stereo samples, including cuts and returns, in
the six `civicMoves` visits.

## 21. Near a working hull (O1.92)

Use [§14.1](#141-distance), MOVEMENTS H01–H13 and DAT §14.221. The
existing eleven beds cover the nine sized hulls, personal ship and all
probe levels. The Crusader takes `machine/combat_l`. The large liner takes
`machine/civil_l`. Emit once per visible id, with its projected position,
on Machines. Keep the same ids through a poll. Let the closest monitor
take over the map. A hull at rest on service has a low bed. Damage reduces
level and pace. A lost, carried, stored, sealed or unpowered ship has no
machine voice. A held picture does not mute a working ship.

| Bearing or action | Existing recording | Cut |
|---|---|---|
| Jet and counter burn | `machine/hot`, `machine/coast` | End of thrust or return |
| Legs, locks and flying clamps | `machine/slide` | Stop reached |
| Airlock, freight panels and probe cover | `machine/shutter` | Each end of travel |
| Cooler banks | `machine/vent` | Service off |
| Watch head, dish and crane | `machine/wheel` | Watch off or crane at rest |
| Gun bearing, tracking panels and arm | `room/servo` | Drive off or at the stop |
| Live tanker hose | `machine/bottle` | Transfer ends |
| Lowered extractor | `machine/crystal_extractor` | End of the order |
| Stellar collector | `machine/pump` | End of collection |
| Claim drum and grapnel | `machine/cable` | Withdrawal or end of the claim |

Keep small sounds at the mounted part when near. Pool identical bearings
on one assembly. Respect the shared voice limit. Structure, lamps and
locked hardware are silent. No replay of combat or conversation comes
from a working watch. There are no separate recordings for the shock
strut, magnetic lock, pressure seal, radiator hinge, mast gearbox, turret
race, induction ring, tracking hinge, folding boom or pump of the tanker.
The table reuses the existing sounds. No new sample is required.
