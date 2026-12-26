# Sound production log

24 December 2026 · Original nonmusical foley of the Exchange desk. Playback rules are in AUDIO_PLAN §11. The spoken lines logged here before were replaced by the voices of each people (O1.79, AUDIO_PLAN §12), whose words are in `game/content/voices/`. All times are seconds from the start of the named source. An interval ends just before the out sample.

## Direction and selection

The sources are four separate foley reels. The Exchange desk uses objects and mechanisms. The existing trade programme already contains its three passages, so this session requested no music.

## Editing chain

The sources are stereo 48 kHz signed 16-bit PCM. The game receives only the encoded pairs. Intervals marked with **+** are adjacent regions joined in listed order, with 45 ms end and start ramps.

1. Keep stereo. High-pass at 25 Hz, fade in over 1.5 ms and fade out over 18% of the cue up to 90 ms. Set peak targets of −7.5 dBFS for ticker, −8 for bell, −7 for teletype, −5.5 for load and −6 for delivery, constrained by a pre-encode true peak of −4.9 dBTP. I shortened quiet tails on bell 2, bell 3, load 1 and delivery 2 after checking the first exports.

2. Use FFmpeg’s asplit on the same processed signal. Encode Ogg Vorbis with libvorbis quality 6 and MP3 with libmp3lame quality 2 at 48 kHz. Strip input metadata.

## Kept takes

On `exchange/delivery-3` the air release and the latch come from two adjacent delivery slots on the same reel.

## Exchange and sealed freight

### `floor` · 15 s

> Original precision foley for an orbital exchange desk. A reel of six distinct isolated nonmusical effects. Dry close microphones on an elegant vintage electromechanical quotation machine and a real small brass trading bell. A single event per slot, sharp detailed contact near the start, natural decay then a clear stretch of quiet between takes. Clean stereo studio, no room bed, speech, crowd, notification tunes or music.

| Requested slot | Label | Section direction |
|---|---|---|
| 0.000–2.000 | Ticker A | Three tight little hard clicks from a split-flap price display flipping one digit, light spring return, then silence. |
| 2.000–4.000 | Ticker B | Another compact ripple of moving Bakelite quote flaps, quick tick-tick-clack, tiny ratchet snap, then silence. |
| 4.000–7.000 | Bell A | One clean restrained metal striker on a small solid brass exchange bell, a clear short shimmering bloom dying away. |
| 7.000–10.000 | Bell B | A single lower, softly struck brass desk bell with a crisp felt damper settling onto its rim, then quiet. |
| 10.000–12.500 | Teletype A | A rapid irregular burst of an old electromechanical teleprinter punching a short paper strip. Crisp tapping relay clatter, swift paper feed clack and stop. |
| 12.500–15.000 | Teletype B | Another short decisive burst of staccato print hammers on a paper ticker tape ending with a soft return thunk and silence. |

| Kept stem | Audible cue | Source cuts | Gain dB |
|---|---|---|---|
| `exchange/ticker-1` | Split flap with a spring return | 0.087–0.460 | +13.531 |
| `exchange/teletype-1` | Short run of print hammers | 9.958–11.270 | +13.649 |
| `exchange/teletype-2` | Longer staccato paper feed | 12.546–13.775 | +17.446 |

### `hold` · 18 s

> Six isolated original sealed freight handling effects for a tactile science fiction shipping console. Close detailed stereo recording in a quiet cargo bay. Tactile metal, coated rails, rubber and pneumatics. Each single quick action starts right at the front of a three second slot, resolves within two seconds, leaves a second of clean silence. The first three are heavy cases pushed INTO a cradle and locked. Last three release the whole case OUT into a vault with a distinctive receipt stamp. No opening the case, no crowd, speech, music, synth notes or background drone.

| Requested slot | Label | Section direction |
|---|---|---|
| 0.000–3.000 | Load A | A short heave sends a sealed freight case skidding on tiny steel rollers, stops with a dull thud, two hard spring steel clips snap tight. |
| 3.000–6.000 | Load B | A heavy full container slides along a short ratcheting rail until the powered retaining jaws bite down with a thick ker-chunk. |
| 6.000–9.000 | Load C | A cargo crate is shoved on metal bearings and clicks abruptly into a hard rubber stop. Toggle clamp slams down with a satisfying catch. |
| 9.000–12.000 | Delivery A | A quick short puff of compressed air as clamps release, whole parcel rolls away, followed by a very distinct dry double receipt stamp. |
| 12.000–15.000 | Delivery B | Sharp hydraulic exhale, case glides off and settles in a padded vault, short conclusive embossing press ka-chunk. |
| 15.000–18.000 | Delivery C | Two locking bolts release with a rush of air, sealed container rolls down a short chute with a weighty thunk and a crisp metal document punch. |

| Kept stem | Audible cue | Source cuts | Gain dB |
|---|---|---|---|
| `exchange/load-1` | Latch drawing shut | 0.080–0.975 | -1.945 |
| `exchange/delivery-1` | Vault clamp releasing | 8.985–10.698 | +10.278 |
| `exchange/delivery-3` | Pressure release, then a mechanical catch | 11.985–12.728 + 14.987–16.580 | -1.335 |

### `inserts` · 21 s

> Original dry stereo game sound design. Seven isolated field recording inserts for an analog trading exchange. Different real props at a fixed close distance. Each action starts sharply near the beginning of its own three-second slot then decays naturally to silence. Extra detail in the metal and sharp mechanical punctuation. No conversation, no music, no jingle, no alarm or room bed.

| Requested slot | Label | Section direction |
|---|---|---|
| 0.000–3.000 | Open | A single resonant heavy bronze handbell struck by a wooden mallet. Clear round ding, rich and loud, long shimmering sustain tapering away. |
| 3.000–6.000 | Feed | One short hungry step of a paper-feed gear, a crisp zip through a ratchet and two spaced out taps of a hard numbered wheel. |
| 6.000–9.000 | Lock | A heavy industrial ratchet strap tightens over a load with four distinct mechanical winding clacks and a short low bass lock, then quiet. |
| 9.000–12.000 | Record | A vintage telegraph page printer types a very short line on coarse paper, pronounced old typewriter clatter with an abrupt heavy carriage return. |
| 12.000–15.000 | Chamber | A soft hydraulic motor pulls a cargo platform inward then heavy steel cradle doors seal with a rubbery thump and metal locking bolt. |
| 15.000–18.000 | Counter | One short burst of a split-flap railway information board changing numbers. A few brisk staggered hollow plastic flaps, distinct abrupt stop. |
| 18.000–21.000 | Close | A real old shop service bell struck once. Piercing clean bright ding sustained sharply then stopped by a hand damping the brass bell. |

| Kept stem | Audible cue | Source cuts | Gain dB |
|---|---|---|---|
| `exchange/ticker-2` | Light rolling ratchet | 2.984–3.540 | +2.098 |
| `exchange/ticker-3` | Two firmer groups of flaps | 14.976–15.780 | -3.329 |
| `exchange/bell-1` | Round metal ring with a long tail | 0.000–1.760 | +12.157 |
| `exchange/bell-2` | Short bright striker | 17.978–18.700 | -1.130 |
| `exchange/load-3` | Powered cradle and heavy stop | 12.005–14.085 | +1.882 |

### `transfer` · 14 s

> Four original dry sound effects for a mechanical science-fiction trading post, captured from close by with crisp transients and natural acoustic bass. A collection of four completely different real physical sources with clear quiet air between. No people, voices, music, melody, background track or electronic beeps. Each action is immediate then dies away.

| Requested slot | Label | Section direction |
|---|---|---|
| 0.000–3.500 | Receipt | A dot matrix impact printer rasps out one very short two-line receipt with its stepper motor, zrrrt zrrrt, paper advances with a short jerk and stops. |
| 3.500–7.000 | Vault | A sealed parcel swooshes out of a pneumatic tube into a lined metal bin. Air rush, deep padded clunk, a satisfying dry ink stamp hitting thick paper. Stop. |
| 7.000–10.500 | Loading | A heavy metal container rolls down a short grated steel roller rack, hollow rattling bearings then two sharp clunking magnetic clamps secure the weight. |
| 10.500–14.000 | Auction | Single strong strike to a clear large brass auction bell. A woody attack, bright richly resonant bronze ring falling away naturally and smoothly into silence. |

| Kept stem | Audible cue | Source cuts | Gain dB |
|---|---|---|---|
| `exchange/bell-3` | Heavier attack with a ringing rim | 10.476–12.045 | -0.930 |
| `exchange/teletype-3` | Brief mechanical receipt | 0.488–1.320 | +3.819 |
| `exchange/load-2` | Roller bed and final lock | 7.015–9.485 | +1.568 |
| `exchange/delivery-2` | Air seal and a low thump | 3.508–5.405 | +0.590 |

## Source integrity

The following SHA-256 values identify the original WAVs for a future edit with the private masters. Keep source material and retrieval data out of the web tree. Only the numbered Ogg and MP3 exports belong in the catalogue.

| Source | Bytes | WAV SHA-256 |
|---|---|---|
| `floor` | 2880044 | `978f203b188e947e79b0aa8bdc9d7d1aaa5b598c8374f56627a51d90110d7099` |
| `hold` | 3456044 | `6d23738f3be22a2aa65b1e4cc98a6bc84573271b1b42a0713695b3c92ff80347` |
| `inserts` | 4032044 | `53dc368dee8969485ce2170360f2e50270cfbe04602cf8de25c5928834f10e1a` |
| `transfer` | 2688044 | `3d77ffe5443bb3d127085385465af967d4c19ce610dadbddb861ce12e73b65cd` |
