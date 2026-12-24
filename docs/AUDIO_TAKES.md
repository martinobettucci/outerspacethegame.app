# Sound production log

24 December 2026 · Original English speech and nonmusical foley for the development catalogue. Playback rules are in AUDIO_PLAN §11. All times are seconds from the start of the named source. An interval ends just before the out sample.

## Direction and selection

OpenAI Sound supplied four separate foley reels and 24 speech renders. The latter consist of 20 roles and four replacement performances. Speech used the VoiceCaster catalogue. Casting numbers below are local zero-based audition indices, meaningful only for this catalogue session. Only fixed fictional roles and the scripts printed here went to the voice service. Each final role has a different voice. Previews were used for casting only. No account data, bulletin, order text or player name was spoken.

Each speech reel is 30 s at the requested English setting. The script runs twice so that a damaged syllable can be replaced by the same speaker. The vocal direction quoted for each reel is the generation prompt. Requested timing supplied to Sound follows this table. It differs from the measured cuts below.

| Function | Take | Main slot | Spare slot |
|---|---|---|---|
| Station ident | 1 | 0.220–3.770 | 13.420–16.970 |
| Station ident | 2 | 4.620–8.170 | 17.820–21.370 |
| Station ident | 3 | 9.020–12.570 | 22.220–25.770 |
| Selection | 1 | 0.220–1.550 | 12.220–13.550 |
| Selection | 2 | 2.220–3.550 | 14.220–15.550 |
| Selection | 3 | 4.220–5.550 | 16.220–17.550 |
| Order receipt | 1 | 6.220–7.550 | 18.220–19.550 |
| Order receipt | 2 | 8.220–9.550 | 20.220–21.550 |
| Order receipt | 3 | 10.220–11.550 | 22.220–23.550 |

Order lines acknowledge an accepted command. None promises arrival, damage, a completed job or available cargo. The probe speaks as its data link. The three presenters announce only their station and name. The Exchange desk uses objects and mechanisms. The existing trade programme already contains its three passages, so this session requested no music.

## Editing chain

The sources are stereo 48 kHz signed 16-bit PCM. The game receives only the encoded pairs. Intervals marked with **+** are adjacent regions joined in listed order. Internal joins have linear 5 ms end and start ramps for voice or 45 ms for foley. The voice detector used 5 ms two-channel peaks and a floor of the greater of 24 PCM units or 0.6% of the slot peak. I checked the boundaries in the recordings, removed long pauses and changed individual cuts where needed.

1. Fold speech to centre mono with equal weights. Use a 135 Hz high-pass and 6.5 kHz low-pass for field radio. Add 1.6 dB at 2.16 kHz, Q 1. The heavy turret already has a radio texture and uses 100 Hz to 9.2 kHz without that boost. Studio idents use 85 Hz to 9.6 kHz, with Sable at 145 Hz to 7.1 kHz. Fade speech in over 3 ms and out over 45 ms.

2. Measure integrated speech loudness and true peak. Where the peak exceeds integrated loudness by over 15 dB, use peak compression at 2.3 to 1 with 0.25 ms attack, 65 ms release and a threshold 12 dB below the original peak, floored at −48 dBFS. Set constant gain toward −19 LUFS-I. Where predicted peaks exceed −5.25 dBTP, use an oversampled 192 kHz limiter at 0.546 with 4 ms attack, 55 ms release, latency compensation and no automatic boost. Recheck gain after limiting and return to 48 kHz. All gain and threshold values are in the CSV.

3. Keep stereo for foley. High-pass at 25 Hz, fade in over 1.5 ms and fade out over 18% of the cue up to 90 ms. Set peak targets of −7.5 dBFS for ticker, −8 for bell, −7 for teletype, −5.5 for load and −6 for delivery, constrained by a pre-encode true peak of −4.9 dBTP. I shortened quiet tails on bell 2, bell 3, load 1 and delivery 2 after checking the first exports.

4. Use FFmpeg’s asplit on the same processed signal. Encode Ogg Vorbis with libvorbis quality 6 and MP3 with libmp3lame quality 2 at 48 kHz. Strip input metadata. The duration column in the CSV is the edit length before coding. [MEASUREMENTS.csv](MEASUREMENTS.csv) contains actual decoded lengths. Neither voice speed nor pitch was shifted.

## Station idents

### 1 · Elias Venn · Human · `elias` · cast 145

> Read each station identification as an experienced news anchor looking straight down the lens at one viewer. Grounded and quietly reassuring. Say Elias as eh-LYE-us and Venn as in pen. A clean, compact introduction, a clear final consonant. A fresh take each time with a generous silent pause. Close, fixed studio microphone, dry isolated speech.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `relay/elias-1` | This is Relay One. I'm Elias Venn. | 0.125–1.900 + 2.375–3.795 | +13.820 |
| `relay/elias-2` | Elias Venn here. You're on Relay One. | 4.565–5.915 + 6.315–8.240 | +12.880 |
| `relay/elias-3` | Relay One, with Elias Venn. | 9.000–10.120 + 10.495–10.905 + 11.270–12.650 | +13.740 |

### 2 · Sable Nine · Forged · `sable` · cast 125

> Perform crisp, composed station identifications at a precise broadcast pace. Small pause after the station number. Slight downward inflection on the final word, each name clearly articulated. Distinct complete takes separated by generous silence. Close fixed studio microphone, dry isolated speech.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `relay/sable-1` | Relay Two. This is Sable Nine. | 0.180–1.430 + 1.705–3.895 | +13.750 |
| `relay/sable-2` | Sable Nine here, on Relay Two. | 4.530–6.070 + 6.510–8.205 | +12.050 |
| `relay/sable-3` | You're tuned to Relay Two, with Sable Nine. | 8.970–10.865 + 11.155–12.680 | +14.280 |

### 3 · Iri Vaal · Vess · `iri` · cast 107

> Address a single listener with poised, quiet warmth and graceful broadcast diction. Pronounce Iri as EE-ree and Vaal as VAHL. Keep the two words of the name clear, leave a small breath after the channel number. A new complete station identification each time, separated by generous silence. Close fixed studio microphone, dry isolated speech.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `relay/iri-1` | This is Relay Three. I'm Iri Vaal. | 0.130–1.915 + 2.290–3.870 | +20.000 |
| `relay/iri-2` | Iri Vaal here, on Relay Three. | 4.570–6.225 + 6.790–8.180 | +20.690 |
| `relay/iri-3` | You're on Relay Three, with Iri Vaal. | 8.970–10.930 + 11.210–12.585 | +20.570 |

## Selection and order receipts

### Light turret · `turret_light` · cast 47

> Quick, alert, and precise. A light turret operator answering a familiar command desk. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/turret_light-select-1` | Light turret here. | 0.160–1.625 | +22.970 |
| `radio/turret_light-select-2` | Light mount listening. | 2.165–3.595 | +25.430 |
| `radio/turret_light-select-3` | Light turret, go ahead. | 4.180–5.600 | +22.980 |
| `radio/turret_light-accept-1` | Light turret copies. | 6.155–7.585 | +23.600 |
| `radio/turret_light-accept-2` | Order received. | 8.200–9.670 | +27.810 |
| `radio/turret_light-accept-3` | Light mount, understood. | 10.165–11.605 | +24.030 |

### Heavy turret · `turret_heavy` · cast 106

> A heavy gunner in a quiet moment. Deliberate, rooted emphasis on the call sign, decisive receipts. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/turret_heavy-select-1` | Heavy turret. | 0.715–1.575 | +5.740 |
| `radio/turret_heavy-select-2` | Heavy mount here. | 2.300–3.655 | +9.190 |
| `radio/turret_heavy-select-3` | Heavy turret, go ahead. | 4.130–5.640 | +4.510 |
| `radio/turret_heavy-accept-1` | Heavy turret copies. | 6.190–7.635 | +8.880 |
| `radio/turret_heavy-accept-2` | Order acknowledged. | 8.210–9.635 | +6.650 |
| `radio/turret_heavy-accept-3` | Heavy mount, received. | 10.200–11.665 | +13.190 |

### Orbital cannon · `cannon` · cast 56

> An orbital defence gunner taking a call. Neat separation, cool precision, dry confidence. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/cannon-select-1` | Cannon here. | 0.900–1.640 | +26.860 |
| `radio/cannon-select-2` | Orbital gun listening. | 2.180–3.605 | +23.170 |
| `radio/cannon-select-3` | Cannon, go ahead. | 4.175–4.690 + 4.960–5.615 | +22.790 |
| `radio/cannon-accept-1` | Cannon copies. | 6.205–6.740 + 6.955–7.625 | +28.230 |
| `radio/cannon-accept-2` | Gun control, received. | 8.190–9.645 | +22.500 |
| `radio/cannon-accept-3` | Order understood. | 10.180–10.730 + 10.915–11.605 | +23.410 |

### Ground tank · `tank_ground-b` · cast 1

> Answer the command desk calmly and confidently. Say Tracks as in railway tracks, with a clear TR attack. Enunciate both words of Ground Tank clearly, with a smooth and consistent speaking tone throughout. Speak clearly straight to the microphone, even on quiet words. Independent recordings for the same speaker. Natural connected conversational phrasing, one complete short phrase on each breath. Keep the delivery compact, clean consonants, a clear gap of silence between phrases. Fixed close studio microphone. Clean, dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/tank_ground-select-1` | Ground tank here. | 0.185–1.670 | +8.590 |
| `radio/tank_ground-select-2` | Tracks listening. | 2.150–3.625 | +11.810 |
| `radio/tank_ground-select-3` | Ground tank, go ahead. | 4.185–5.610 | +4.260 |
| `radio/tank_ground-accept-1` | Ground tank copies. | 6.185–7.760 | +9.690 |
| `radio/tank_ground-accept-2` | Tracks, understood. | 8.100–9.630 | +10.600 |
| `radio/tank_ground-accept-3` | Got your order. | 10.145–11.655 | +3.550 |

### Air defence · `tank_antiair-b` · cast 172

> An alert air defence operator, concentrated, measured and concise. Keep every consonant clear. Say the two words Sky Watch distinctly. Articulate the CH at the end of watch, as in wristwatch. No extra words. Independent recordings for the same speaker. Natural connected conversational phrasing, one complete short phrase on each breath. Keep the delivery compact, clean consonants, a clear gap of silence between phrases. Fixed close studio microphone. Clean, dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/tank_antiair-select-1` | Air defence here. | 0.230–1.590 | +15.850 |
| `radio/tank_antiair-select-2` | Sky watch listening. | 2.070–3.585 | +20.520 |
| `radio/tank_antiair-select-3` | Air guard, go ahead. | 4.190–5.610 | +14.870 |
| `radio/tank_antiair-accept-1` | Air defence copies. | 6.190–7.645 | +18.840 |
| `radio/tank_antiair-accept-2` | Sky watch, received. | 8.070–9.640 | +19.020 |
| `radio/tank_antiair-accept-3` | Order understood. | 10.200–11.585 | +23.490 |

### Combined tank · `tank_combined` · cast 50

> A combined armour operator. Calm authority, decisive short phrases, ready to listen. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/tank_combined-select-1` | Combined armour. | 0.390–1.590 | +6.020 |
| `radio/tank_combined-select-2` | Dual guard listening. | 2.190–3.535 | +2.940 |
| `radio/tank_combined-select-3` | Combined tank here. | 4.220–5.595 | +4.650 |
| `radio/tank_combined-accept-1` | Combined armour copies. | 6.180–7.540 | +8.180 |
| `radio/tank_combined-accept-2` | Dual guard, received. | 8.160–9.465 | +6.260 |
| `radio/tank_combined-accept-3` | Order acknowledged. | 10.270–11.580 | +3.950 |

### Bee · `combat_s` · cast 39

> A focused fighter pilot. Quick, direct, youthful energy with an easy smile, precise call sign. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/combat_s-select-1` | Bee here. | 0.955–1.635 | +16.520 |
| `radio/combat_s-select-2` | Bee listening. | 2.100–2.685 + 2.848–3.540 | +17.560 |
| `radio/combat_s-select-3` | Go ahead, Bee here. | 4.162–5.550 | +16.660 |
| `radio/combat_s-accept-1` | Bee copies. | 6.095–6.725 + 6.870–7.620 | +17.530 |
| `radio/combat_s-accept-2` | Bee, understood. | 8.090–8.615 + 8.845–9.655 | +18.290 |
| `radio/combat_s-accept-3` | Got your order. | 10.170–10.630 + 10.810–11.620 | +16.490 |

### Bird · `combat_m` · cast 96

> A seasoned wing leader. Watchful, spare delivery, speaking to the same controller every time. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/combat_m-select-1` | Bird here. | 0.780–1.645 | +11.580 |
| `radio/combat_m-select-2` | Bird listening. | 2.190–3.645 | +18.160 |
| `radio/combat_m-select-3` | Bird, go ahead. | 4.140–4.705 + 4.850–5.635 | +12.350 |
| `radio/combat_m-accept-1` | Bird copies. | 6.180–7.650 | +11.510 |
| `radio/combat_m-accept-2` | Bird, received. | 8.170–9.600 | +16.870 |
| `radio/combat_m-accept-3` | Order understood. | 10.200–11.635 | +14.740 |

### Crusader · `combat_l` · cast 165

> A capital ship officer at the bridge microphone. Quiet weight and authority, with a firm ending. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/combat_l-select-1` | Crusader here. | 0.530–1.640 | +7.860 |
| `radio/combat_l-select-2` | Crusader listening. | 2.335–3.600 | +7.940 |
| `radio/combat_l-select-3` | Crusader bridge. | 4.525–5.675 | +8.600 |
| `radio/combat_l-accept-1` | Crusader copies. | 6.295–7.620 | +10.370 |
| `radio/combat_l-accept-2` | Bridge, order received. | 8.220–9.710 | +10.010 |
| `radio/combat_l-accept-3` | Crusader, understood. | 10.215–11.575 | +8.520 |

### Courier · `cargo_s-b` · cast 95

> A light courier pilot checking in during a routine freight shift. Informal, economical, cheerful without joking. Pronounce freight to rhyme with eight. The same person speaks every line. Independent recordings for the same speaker. Natural connected conversational phrasing, one complete short phrase on each breath. Keep the delivery compact, clean consonants, a clear gap of silence between phrases. Fixed close studio microphone. Clean, dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/cargo_s-select-1` | Courier here. | 0.165–1.580 | +16.180 |
| `radio/cargo_s-select-2` | Light freight listening. | 2.115–3.615 | +18.110 |
| `radio/cargo_s-select-3` | Courier, go ahead. | 4.140–5.665 | +12.010 |
| `radio/cargo_s-accept-1` | Courier copies. | 6.195–7.630 | +15.240 |
| `radio/cargo_s-accept-2` | Light freight, received. | 8.140–9.650 | +15.020 |
| `radio/cargo_s-accept-3` | Got your order. | 10.190–11.605 | +13.300 |

### Freighter · `cargo_m` · cast 60

> A practical freighter dispatcher. Brisk businesslike rhythm, friendly but preoccupied. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/cargo_m-select-1` | Freighter here. | 0.655–1.600 | +10.340 |
| `radio/cargo_m-select-2` | Cargo deck listening. | 2.185–3.560 | +10.680 |
| `radio/cargo_m-select-3` | Freighter, go ahead. | 4.145–5.650 | +10.440 |
| `radio/cargo_m-accept-1` | Freighter copies. | 16.115–16.695 + 6.910–7.665 | +16.000 |
| `radio/cargo_m-accept-2` | Cargo deck, received. | 8.160–9.625 | +14.470 |
| `radio/cargo_m-accept-3` | Order understood. | 10.175–11.585 | +13.240 |

### Heavy hauler · `cargo_l` · cast 91

> A veteran heavy hauler on a long route. Patient and unhurried but concise, slight emphasis on the first two words. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/cargo_l-select-1` | Heavy freight here. | 0.190–1.012 + 1.130–1.635 | +15.010 |
| `radio/cargo_l-select-2` | Hauler listening. | 2.160–2.770 + 2.890–3.575 | +14.210 |
| `radio/cargo_l-select-3` | Heavy lift, go ahead. | 4.160–5.635 | +13.280 |
| `radio/cargo_l-accept-1` | Hauler copies. | 6.195–6.750 + 6.880–7.610 | +14.990 |
| `radio/cargo_l-accept-2` | Heavy freight, received. | 8.156–9.640 | +14.900 |
| `radio/cargo_l-accept-3` | Order acknowledged. | 10.130–11.650 | +14.520 |

### Shuttle · `civil_s` · cast 83

> A local shuttle pilot. Welcoming and nimble, speaking personally to the dispatcher. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/civil_s-select-1` | Shuttle here. | 0.840–1.675 | +21.440 |
| `radio/civil_s-select-2` | Shuttle listening. | 2.220–3.525 | +23.100 |
| `radio/civil_s-select-3` | Go ahead, shuttle here. | 4.200–5.630 | +21.140 |
| `radio/civil_s-accept-1` | Shuttle copies. | 6.230–7.560 | +24.760 |
| `radio/civil_s-accept-2` | Shuttle, understood. | 8.220–9.595 | +21.620 |
| `radio/civil_s-accept-3` | We have your order. | 10.235–11.530 | +16.540 |

### Ferry · `civil_m` · cast 167

> A ferry officer speaking across the bridge desk. Even, clear, a little lift on the invitation to speak. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/civil_m-select-1` | Ferry here. | 0.675–1.610 | +7.500 |
| `radio/civil_m-select-2` | Ferry deck listening. | 2.100–3.625 | +13.250 |
| `radio/civil_m-select-3` | Ferry, go ahead. | 4.055–5.615 | +10.810 |
| `radio/civil_m-accept-1` | Ferry copies. | 6.035–7.600 | +14.430 |
| `radio/civil_m-accept-2` | Ferry, received. | 8.095–9.585 | +15.740 |
| `radio/civil_m-accept-3` | Order understood. | 10.165–11.610 | +15.810 |

### Liner · `civil_l` · cast 119

> A passenger liner captain. Quietly assured, articulate and relaxed, a light touch on every acknowledgement. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/civil_l-select-1` | Liner here. | 0.810–1.610 | +16.130 |
| `radio/civil_l-select-2` | Liner bridge listening. | 2.180–3.610 | +15.300 |
| `radio/civil_l-select-3` | Liner, go ahead. | 4.155–4.750 + 5.000–5.615 | +14.700 |
| `radio/civil_l-accept-1` | Liner copies. | 6.165–6.740 + 6.890–7.580 | +20.380 |
| `radio/civil_l-accept-2` | Liner bridge, received. | 8.130–9.675 | +15.620 |
| `radio/civil_l-accept-3` | Order acknowledged. | 10.165–11.620 | +19.240 |

### Uncrewed probe link · `probe-b` · cast 126

> An automated survey link. Even, measured articulation. Sound the opening PR consonant blend of probe distinctly every time. Keep the two words Probe link connected and intelligible. Each response is delivered calmly, at the same distance. Independent recordings for the same speaker. Natural connected conversational phrasing, one complete short phrase on each breath. Keep the delivery compact, clean consonants, a clear gap of silence between phrases. Fixed close studio microphone. Clean, dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/probe-select-1` | Probe link. | 0.455–1.650 | +15.990 |
| `radio/probe-select-2` | Survey channel. | 2.150–2.845 + 2.985–3.530 | +16.770 |
| `radio/probe-select-3` | Probe selected. | 4.280–5.635 | +17.850 |
| `radio/probe-accept-1` | Probe, command received. | 6.240–7.630 | +14.030 |
| `radio/probe-accept-2` | Survey link copies. | 8.160–9.605 | +13.600 |
| `radio/probe-accept-3` | Instruction accepted. | 10.210–11.595 | +15.930 |

### Sovereign’s helm · `personal` · cast 73

> A discreet flight officer speaking to one person. Respectful, economical, and quietly self-assured. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

| Pair stem | Script | Source cuts | Gain dB |
|---|---|---|---|
| `radio/personal-select-1` | Sovereign flight. | 0.065–1.600 | +20.770 |
| `radio/personal-select-2` | Your helm here. | 2.190–3.590 | +20.460 |
| `radio/personal-select-3` | Sovereign, go ahead. | 4.195–5.645 | +19.520 |
| `radio/personal-accept-1` | Helm copies. | 6.140–7.675 | +23.580 |
| `radio/personal-accept-2` | Your order, received. | 8.155–9.665 | +18.930 |
| `radio/personal-accept-3` | Understood, Sovereign. | 10.175–11.480 | +19.270 |

## Retakes and repairs

The four original reels below were superseded in full. They used the same scripts as their replacements. Each reason records a listening judgment. The spare take on the Sable reel also had an unclear name and was discarded. All three kept idents come from its first set.

**`tank_ground` · original cast 1 → `tank_ground-b` · cast 1**
The opening cluster in “Tracks” was unclear.

> A seasoned ground tank driver. Speak plainly with brisk, matter of fact confidence. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

**`tank_antiair` · original cast 172 → `tank_antiair-b` · cast 172**
The end of “watch” sounded like “wash”.

> An alert air defence operator, concentrated, measured and concise. Keep every consonant clear. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

**`cargo_s` · original cast 170 → `cargo_s-b` · cast 95**
The light freight readings changed timbre and one final consonant was unclear. I changed the speaker.

> A light courier pilot checking in during a routine freight shift. Informal, economical, cheerful without joking. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

**`probe` · original cast 126 → `probe-b` · cast 126**
The opening “pr” in “probe” was indistinct.

> An automated survey link. Evenly articulated, clipped and calm, each packet clearly separated. Six independent short voice cues. For the first three takes answer a call and listen for instructions. For the next three, confirm receipt only, a little firmer. Natural compact conversational speed, each phrase on one breath, crisp endings. Leave a clean silent gap after every line. Fixed close studio microphone. Dry speech alone.

For `combat_s-select-1` I kept a single complete “Bee here” after a repeated entrance. For `cargo_m-accept-1` I joined the clean “Freighter” from the spare read to “copies” from the first accepted-order take. The table gives the actual intervals. The other multi-part edits shorten natural pauses. On `exchange/delivery-3` the air release and the latch come from two adjacent delivery slots on the same reel.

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

The following SHA-256 values identify the original WAVs for a future edit with the private masters. Keep source material and retrieval data out of the web tree. Only the numbered Ogg and MP3 exports belong in the catalogue. [SHA256SUMS](SHA256SUMS) covers those public files.

| Source | Bytes | WAV SHA-256 |
|---|---|---|
| `floor` | 2880044 | `978f203b188e947e79b0aa8bdc9d7d1aaa5b598c8374f56627a51d90110d7099` |
| `hold` | 3456044 | `6d23738f3be22a2aa65b1e4cc98a6bc84573271b1b42a0713695b3c92ff80347` |
| `inserts` | 4032044 | `53dc368dee8969485ce2170360f2e50270cfbe04602cf8de25c5928834f10e1a` |
| `transfer` | 2688044 | `3d77ffe5443bb3d127085385465af967d4c19ce610dadbddb861ce12e73b65cd` |
| `elias` | 5760044 | `c2c2a5808ef1878b06bd19a41009fe2ae9fedde3b92d0d1322b57aacd1819fc4` |
| `sable` | 5760044 | `a11f871781366b28f3ea663b3ba96f35fa393a7c74221ea7726a7f1b64d6736e` |
| `iri` | 5760044 | `0a344b991bcef1091a108e0595c06a695c63377efaa1364e55648c27e9ec42bf` |
| `turret_light` | 5760044 | `5cc5d3cd60ee9c5b4f996cdc640853cd8b834447573df2e6d6e4170ba668de6f` |
| `turret_heavy` | 5760044 | `b30f9a01dbc6b8c368770892267f60aa3d2fa7960ba9cd2767363896e2be266a` |
| `cannon` | 5760044 | `cc6f4480d23fcb9c443819b9a59ba4559e0194d28f3bde6972cb32956838d62c` |
| `tank_ground` | 5760044 | `75f6d068c40d57bc75fd1a6973c9b1b2a75394488e3af0be9a09f163d175c7ee` |
| `tank_antiair` | 5760044 | `8d707b2fb5d4785248f15fad45a44de8c89b1e703dd86c0f9a6927cd80723433` |
| `tank_combined` | 5760044 | `1c71872f6ef251865f24423c9c9bb81852e3f290941f7e31be94b77175106769` |
| `combat_s` | 5760044 | `48106d173dfec6ed3d486a3fccf53f9029db55d16e20a94a12a613bf6808c521` |
| `combat_m` | 5760044 | `ee9f6323d74794011c6fd3715699136c9d8ba7337238c1898fa86f93f837517c` |
| `combat_l` | 5760044 | `f0634ad545a81cf82ae3c54589993fcc490c1d0c79ff1efac4eff7db4e939a12` |
| `cargo_s` | 5760044 | `51855139947c65df8b4647672b3e838d4dbb7c18fa1075723d6950cb7868b568` |
| `cargo_m` | 5760044 | `6cc53e63c514f75eaa1f5a20dc9fb309f0cd34a5fe7e4f9bc7639335a4a0b94e` |
| `cargo_l` | 5760044 | `83e396d0142c738a7053f5cf5565b358eae84ae5a722f3e0c74bfd46a0c9caa7` |
| `civil_s` | 5760044 | `929bd92f524824b011dd36b5c488c98178a69a33b7e4d83ec153e51c074dc20a` |
| `civil_m` | 5760044 | `495fb480e7223d1740c29ec5277e8debbdeb502e6f483245727bfdd60d5cccff` |
| `civil_l` | 5760044 | `db3a88918f7a5e04de405cc10f383c4f229a01e8bf11c99e2df398c4b99e6459` |
| `probe` | 5760044 | `833cdb54a6d4543bc9508b67aadde789d54aa4af89fc48ab8077752dccd08c28` |
| `personal` | 5760044 | `e9fc90af8bf265f9f767251c3ccb1d3e2ff96ef65698d4a22d3c600e84874c1a` |
| `tank_ground-b` | 5760044 | `25f41542f877bf1afd2ac79010d0f1532fe7ab10714ba2c61734cdd9219f20be` |
| `tank_antiair-b` | 5760044 | `e7777ac8e47b3f7cf9f598351db8af86ca97bbd7ffcbdacafd57628b3878d05c` |
| `cargo_s-b` | 5760044 | `54935e422b5c1a01672d0c3265782674ddc0ad2dd3b92005d11216cc05a137be` |
| `probe-b` | 5760044 | `e9471221d66ba44b6ffb899666dc375af375f95e8c749e352fd0e323f896a86c` |
