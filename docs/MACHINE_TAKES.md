<!-- @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 -->
# Machine recording log

[Order and phase](AUDIO_PLAN.md#15-the-sound-of-each-working-part-o190-o191)
· [Cut](ASSET_PIPELINE.md#1018-sounds-of-working-parts)
· [Drive](DAT.md#14170--local-machine-sounds-o190-o191)

Use the private WAVs. Each loop has a 14 s master. A group of three strikes
shares one master with silence between performances. Keep both formats of
each cut in the same directory. The 26 loops take 6,872,567 bytes and the 12
singles take 261,827. The total is 7,134,394 bytes, of which 3,409,962 are
Ogg and 3,724,432 are MP3. Only the files of audible objects are requested.
The public set contains no WAV or continuation data.

## Rebuild and check

From the repository root, set `masters` to the absolute path of the original
directory and `out` to an empty output directory with an absolute path.
For a first cut pass `machine/drill` in place of the empty argument and use
a different directory for the whole series. The last command checks the
catalogue installed in the game.

```sh
node game/scripts/editMachines.mjs "$masters" "" "$out"
(
  cd game/packages/server
  node --import tsx ../../scripts/measureMachines.ts "$out"/machine/*.* "$out"/room/*.*
)
node game/scripts/checkAudio.mjs
```

All pairs below read **Ogg / MP3** after decoding at 48 kHz. Cuts are in
seconds on the master. Peak means sample peak in dBFS. Hum is the greater
coherent amplitude of the two channels at 50 and 60 Hz in dBFS, per file.
A quiet interval is the longest run of 10 ms blocks below −65 dBFS RMS.
Peak estimates with interpolation stay at or below −6.618 dBTP on loops
and −13.935 dBTP on singles.

## Loops

Each decode lasts 10 s and has zero quiet blocks. Attack is the first
sample reaching a tenth of peak amplitude, in ms. Both join scores take
the weaker channel, first before and then after the game’s weld. The
minimum goes from 0.522 to 0.905 on a scale of zero to one.

Every 10 ms compare the energy of the next 100 and 250 ms with the median
of equal windows over the whole turn, including windows across the join.
The greatest absolute departures are 2.662 dB over 100 ms and 1.937 dB over
250 ms. The drill uses the start of the master so the overlap covers a dip.
The cable, drill, slide, irrigation, tray, taps, sampler, gate and platform
also take a 55 ms pass to reduce local changes of level.

The narrow peak check takes the mean power spectrum of each channel
in half-overlapping 16,384-sample Hann windows. From 800 Hz to 10 kHz
flag a local maximum over 8 dB above its neighbours 9–47 Hz away if
it carries over 0.016% of total power. No loop meets both conditions.
This check leaves the perceived tone and any repeated incident for
listening over several turns.

| № | File | Master · cut | LUFS | Peak | Attack | Hum | Raw join | Welded join | Pair bytes |
|---|---|---|---|---|---|---|---|---|---:|
| 01 | `machine/drill` | `drill` · 0–12 | −23.349 / −23.013 | −11.151 / −10.632 | 0.063 / 0.042 | −59.917 / −59.862 | 0.98 / 0.981 | 0.991 / 0.989 | 265,455 |
| 02 | `machine/cable` | `cable` · 1–13 | −24.086 / −24.005 | −13.113 / −12.78 | 0.146 / 0.146 | −61.953 / −61.714 | 0.562 / 0.946 | 0.997 / 0.999 | 254,055 |
| 03 | `machine/crusher` | `crusher` · 1–13 | −22.944 / −22.82 | −13.323 / −13.31 | 0.063 / 0.063 | −66.714 / −66.806 | 0.973 / 0.971 | 0.983 / 0.987 | 254,064 |
| 04 | `machine/belt` | `belt` · 1–13 | −25.228 / −24.995 | −15.5 / −15.075 | 0.167 / 0.146 | −72.796 / −73.991 | 0.983 / 0.919 | 0.991 / 0.991 | 254,393 |
| 05 | `machine/slide` | `slide2` · 1–13 | −25.384 / −25.022 | −15.143 / −15.08 | 0.042 / 0.042 | −77.764 / −77.661 | 0.99 / 0.904 | 0.997 / 0.996 | 260,439 |
| 06 | `machine/tyres` | `tyres` · 1–13 | −24.158 / −24.037 | −11.418 / −10.926 | 0.271 / 0.292 | −58.855 / −58.699 | 0.937 / 0.996 | 0.998 / 0.989 | 253,443 |
| 07 | `machine/compressor` | `compressor` · 1–13 | −23.111 / −22.997 | −13.724 / −13.557 | 0.625 / 0.583 | −58.094 / −58.162 | 0.985 / 0.993 | 0.995 / 0.995 | 253,995 |
| 08 | `machine/fan` | `fan` · 1–13 | −25.171 / −24.993 | −14.881 / −14.586 | 0.042 / 0.042 | −85.043 / −83.147 | 0.894 / 0.766 | 0.959 / 0.913 | 256,304 |
| 09 | `machine/relief` | `relief` · 1–13 | −25.164 / −24.994 | −15.144 / −15.119 | 0.042 / 0.042 | −69.939 / −70.223 | 0.998 / 0.952 | 0.968 / 0.977 | 261,659 |
| 10 | `machine/bottle` | `bottle` · 1–13 | −25.113 / −25.007 | −14.675 / −14.655 | 0.521 / 0.521 | −68.691 / −67.723 | 0.88 / 0.982 | 0.998 / 0.992 | 257,918 |
| 11 | `machine/separator` | `separator` · 1–13 | −23.235 / −22.945 | −14.007 / −13.743 | 0.021 / 0.042 | −65.096 / −64.555 | 0.972 / 0.955 | 0.98 / 0.977 | 274,234 |
| 12 | `machine/irrigation` | `irrigation` · 1–13 | −24.373 / −23.984 | −7.721 / −6.618 | 0.667 / 0.667 | −88.303 / −88.545 | 0.986 / 0.998 | 0.993 / 0.999 | 349,737 |
| 13 | `machine/dose` | `dose3` · 1–13 | −24.982 / −24.981 | −15.448 / −15.174 | 0.458 / 0.458 | −61.593 / −61.087 | 0.923 / 0.975 | 0.981 / 0.979 | 253,570 |
| 14 | `machine/shutter` | `shutter3` · 1–13 | −24.132 / −24.041 | −14.162 / −13.927 | 0.229 / 0.438 | −74.334 / −72.765 | 0.924 / 0.995 | 0.999 / 0.998 | 252,734 |
| 15 | `machine/tray` | `tray3` · 1–13 | −24.149 / −24.023 | −8.831 / −8.33 | 0.896 / 1.188 | −53.955 / −54.183 | 0.931 / 0.954 | 0.998 / 0.988 | 289,050 |
| 16 | `machine/vent` | `vent2` · 1–13 | −26.169 / −26.049 | −15.661 / −15.83 | 0.063 / 0.063 | −59.116 / −58.935 | 0.98 / 0.989 | 0.993 / 0.989 | 258,863 |
| 17 | `machine/channel` | `channel` · 1–13 | −24.332 / −24.018 | −15.051 / −14.378 | 0.146 / 0.146 | −92.118 / −92.9 | 0.998 / 0.995 | 0.997 / 0.999 | 266,690 |
| 18 | `machine/tap` | `tap` · 1–13 | −26.154 / −26.004 | −12.381 / −12.193 | 0.583 / 0.583 | −63.132 / −63.277 | 0.991 / 0.97 | 0.989 / 0.987 | 272,717 |
| 19 | `machine/sampler` | `sampler3` · 1–13 | −24.269 / −23.948 | −14.911 / −14.69 | 0.063 / 0.063 | −86.423 / −85.631 | 0.992 / 0.999 | 0.992 / 0.999 | 273,125 |
| 20 | `machine/draw` | `draw` · 1–13 | −24.359 / −23.974 | −13.681 / −13.11 | 0.063 / 0.042 | −70.722 / −69.58 | 0.996 / 0.998 | 0.999 / 0.999 | 277,386 |
| 21 | `machine/pump` | `pump2` · 1–13 | −23.159 / −22.965 | −13.064 / −13.046 | 0.146 / 0.208 | −55.933 / −55.938 | 0.951 / 1 | 0.992 / 1 | 251,174 |
| 22 | `machine/return` | `return` · 1–13 | −25.342 / −24.962 | −10.534 / −10.022 | 0.021 / 0.146 | −100.004 / −100.189 | 0.998 / 0.987 | 0.996 / 0.999 | 276,740 |
| 23 | `room/rollers` | `rollers` · 0–12 | −24.149 / −24.037 | −12.901 / −12.601 | 0.333 / 0.313 | −61.246 / −59.897 | 0.522 / 0.586 | 0.995 / 0.966 | 239,026 |
| 24 | `machine/gate` | `gate` · 1–13 | −24.084 / −24.017 | −15.275 / −14.553 | 0.125 / 0.104 | −64.666 / −64.701 | 0.99 / 0.994 | 0.991 / 0.992 | 261,370 |
| 25 | `machine/orbital` | `orbital` · 1–13 | −24.099 / −24.04 | −14.531 / −14.482 | 0.188 / 0.188 | −55.885 / −55.279 | 0.77 / 0.975 | 0.993 / 0.905 | 244,517 |
| 26 | `machine/dome` | `dome` · 1–13 | −26.018 / −25.981 | −16.115 / −16.198 | 1 / 0.979 | −54.851 / −54.586 | 0.914 / 0.933 | 0.943 / 0.994 | 259,909 |

## Singles

Length, attack and quiet intervals are in ms. The attack uses the same
threshold as above. The tail is the final full 10 ms block in dBFS RMS.
The two decoders can give slightly different lengths at the quiet end.
These contacts play once without a weld.

| № | File | Master · cut | Length | Peak | Attack | Quiet | Tail | Hum | Pair bytes |
|---|---|---|---|---|---|---|---|---|---:|
| 27 | `machine/tip-1` | `tip` · 0.204–0.804 | 620 / 600 | −14.005 / −13.967 | 2.354 / 2.354 | 120 / 100 | −126.011 / −96.95 | −83.086 / −82.842 | 29,390 |
| 28 | `machine/tip-2` | `tip` · 3.678–4.278 | 597 / 600 | −14.092 / −14.058 | 2.188 / 2.188 | 180 / 190 | −100.084 / −122.242 | −78.844 / −80.059 | 27,131 |
| 29 | `machine/tip-3` | `tip` · 7.203–7.803 | 597 / 600 | −14.099 / −13.983 | 2.333 / 2.333 | 150 / 160 | −109.719 / −129.092 | −84.846 / −83.977 | 28,597 |
| 30 | `machine/coupling-1` | `coupling` · 0.131–0.376 | 242 / 245 | −16.981 / −16.886 | 2.458 / 2.479 | 110 / 110 | −101.712 / −101.519 | −93.165 / −93.06 | 16,589 |
| 31 | `machine/coupling-2` | `coupling` · 3.086–3.331 | 265 / 245 | −16.934 / −17.012 | 2.729 / 2.729 | 110 / 90 | −121.034 / −100.802 | −93.821 / −93.128 | 16,832 |
| 32 | `machine/coupling-3` | `coupling` · 6.029–6.274 | 242 / 245 | −16.96 / −16.887 | 2.563 / 2.542 | 40 / 40 | −88.567 / −88.567 | −87.165 / −87.059 | 18,512 |
| 33 | `machine/dip-1` | `dip2` · 0.357–0.857 | 497 / 500 | −19.288 / −18.988 | 2.396 / 2.833 | 160 / 170 | −90.211 / −105.449 | −93.299 / −88.295 | 28,842 |
| 34 | `machine/dip-2` | `dip2` · 3.684–4.184 | 497 / 500 | −19.53 / −18.954 | 2.563 / 2.563 | 150 / 160 | −98.174 / −111.524 | −89.494 / −89.688 | 30,332 |
| 35 | `machine/dip-3` | `dip2` · 7.114–7.614 | 497 / 500 | −18.568 / −19.119 | 1.917 / 1.917 | 80 / 90 | −78.411 / −98.171 | −86.416 / −88.264 | 30,722 |
| 36 | `room/scale-1` | `scale` · 0.201–0.381 | 177 / 180 | −19.997 / −20.063 | 2 / 2.042 | 110 / 110 | −90.751 / −100.313 | −85.816 / −85.975 | 11,410 |
| 37 | `room/scale-2` | `scale` · 3.123–3.303 | 177 / 180 | −19.927 / −20.048 | 1.979 / 1.979 | 80 / 90 | −87.534 / −98.03 | −78.596 / −78.943 | 11,708 |
| 38 | `room/scale-3` | `scale` · 6.123–6.303 | 177 / 180 | −19.941 / −20.196 | 1.979 / 1.979 | 80 / 90 | −86.482 / −97.433 | −82.231 / −82.879 | 11,762 |

## Master orders

The master names below take the extension `.wav`. Only the selected
performances are listed. For a group, read the three cuts in order.
Orders 06 and 15 aim at 3 m and 1.5 m respectively. The selected tyre and
tray takes both request 2 m. The listener still follows the wheel or rail
through the camera and applies distance in the game.

**01 · `drill` · 14 s**

Dry industrial field recording, a single rotary mining drill biting into hard rock, three metres away. The very dense, rough grinding sound of a spinning tungsten carbide bit breaking stone to grit. Low heavy spindle friction and a constant fine granular rasp, with natural tiny random fluctuations. Full strong centred signal at even loudness. One sustained texture, already working and continuing at exactly the same speed and intensity to the end. Isolated seamless loop effect. No squeal, whistle or tonal whine, no hammer beats or distinct impacts, no start, stop, fade, other machines, reverb, speech, music or ambience.

**02 · `cable` · 14 s**

Close field recording at four metres of a taut braided steel rope continually winding onto a grooved winch drum under the load of an ore skip. A low dry rubbing growl, fine rope fibre rasp and muted gear rolling. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**03 · `crusher` · 14 s**

Four metres from the intake of a heavy ore crusher. Huge rough toothed steel rolls milling a continuous feed of stone. Very weighty low grinding with close crunchy, irregular gravel granulation, like a dense avalanche of crushed stone in a steel jaw. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**04 · `belt` · 14 s**

Two metres from an industrial rubber conveyor belt moving over many small steel idler bearings. Steady smooth rubbery friction with a slight fine, diffuse metallic chatter underneath. Quietly rolling, a close, soft, grainy mechanical swish. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**05 · `slide2` · 14 s**

Two metres away from a slow heavy hydraulic linear actuator moving a steel gate. Constant soft sliding friction of oiled steel under pressure, low soft metal rubbing and a fine diffuse hydraulic rushing sound. Long steady movement, never reaches either end. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**06 · `tyres` · 14 s**

From two metres off a mine truck wheel arch. The rolling tyres of an electric haul truck moving slowly at a constant walking pace on gritty concrete. Heavy soft rubber tread scuffing and tiny random gritty crunches. Strictly rolling contact alone, engine absent. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**07 · `compressor` · 14 s**

Industrial gas compression pump operating steadily, dry recording three metres away. Thick low-frequency loaded reciprocating piston rumble, dense fine vibration of packed steel cylinders, a little muffled rushing air. Far below the range of a whine. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**08 · `fan` · 14 s**

At two metres from guarded industrial cooling fans pushing a high volume of air. Soft diffuse spinning blade turbulence, smooth broadband whoosh and a subtle low texture from the bearing. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**09 · `relief` · 14 s**

Close sound four metres from a pneumatic pressure relief valve steadily venting compressed gas. Thick coarse diffused airy hiss, mid range and low rushing turbulence through a wide industrial vent stack. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**10 · `bottle` · 14 s**

Inside a small gas filling station two metres from a sealed brass socket, compressed air is continuously flowing through a braided hose into a steel bottle. Damp hollow rushing through a rubber hose with slight turbulent friction against the mesh. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**11 · `separator` · 14 s**

Three metres from a rotating industrial ore separator. A continuous granular rush of fine dry sand sifting inside an evenly spinning cylindrical steel drum, underpinned by very low rumbling bearings. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**12 · `irrigation` · 14 s**

Close to irrigation channels at two metres among rows of plants. Soft, thin widespread streams of water constantly dribbling through wet gravel and many quiet bubbling trickles flowing together. Dense micro droplets blended into a continuous wet texture. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**13 · `dose3` · 14 s**

Laboratory fluid metering equipment, low steady sound of a small spinning rubber impeller dosing continuous liquid at two metres. Soft sustained rolling and even watery whirr measured at the middle of a very long steady pumping interval. Dense almost static machine texture. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**14 · `shutter3` · 14 s**

An electric rolling shutter motor working under continuous load, two metres away. Soft sustained mechanical rumbling from rubber curtain ribs sliding in narrow rails, quiet uniform blurred rushing texture with a very even gentle level. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**15 · `tray3` · 14 s**

Two metres from the bearings under a motorised drawer table, a close constant stream of tiny ball bearings turning in brass rails, an extremely smooth rolling friction with slight muted motor texture in the low end. Continuous blurred texture like a tiny conveyor. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**16 · `vent2` · 14 s**

Two metres from the motor of a slowly turning industrial screw jack under load as it steers glass ventilation shutters. An even soft brush of air with a steady dry rubbing texture from a small greased toothed wheel. Low level, absolutely steady. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**17 · `channel` · 14 s**

Water treatment works, three metres away. A broad steady sheet of clean water pours gently over a smooth low weir into a shallow open concrete channel. Many small diffuse overlapping ripples and a rounded constant wash. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**18 · `tap` · 14 s**

Close recording two metres from a slowly turning industrial water valve. Fine rough bronze spindle turning inside a damp seal. Gentle smooth low rotational friction over muffled rushing water inside a cast iron pipe. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**19 · `sampler3` · 14 s**

Clear full-volume recording from two metres away of a running electric linear actuator with many rolling elements on precision brass rails. Bright metallic brushing and continuous fine mechanical whirring of the motor as the trolley travels horizontally for a long distance. Strong, constant sustained sound texture. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**20 · `draw` · 14 s**

Through the metal wall of a closed water tanker, two metres away. Water rushing continuously at high pressure into a submerged filling pipe. Deep resonant muffled splashing and churn, a steady pressurized stream, with a bassy fluid rumble. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**21 · `pump2` · 14 s**

Continuous field recording of an industrial waterworks pump circulating water, from two metres. The thick low rumble of a hydraulic pump with a faint wet rotary churning sound and soft metal vibration. Very even stationary mechanical noise all the way through. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**22 · `return` · 14 s**

Liquid continuously flowing fast through a narrow glass return bend, from two metres. A sustained cluster of tiny diffuse bubbles rushing around a U-shaped length of pipe. Close fine bubbly, fizzy, smooth wet texture. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**23 · `rollers` · 14 s**

Three metres from a powered bank of thirty two steel rollers turning continuously underneath a heavy steel shipping case. Thick granular rolling steel rumble over a fine, subdued gearbox vibration, under a constant load. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**24 · `gate` · 14 s**

Field recording effect of an enormous electrical induction ring continuously energized under heavy load, six metres away. Wide soft-edged electricity sizzling on the exposed coils, a dense air corona and a deep turbulent low vibration. Broad non-pitched textures only. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**25 · `orbital` · 14 s**

Huge orbital habitat lift bearing eight metres away, a gigantic rotating structure carrying immense weight. Very low dense broadband rumble of a massive spinning ring transmitted through the metal underfoot, and a faint wash of circulating coolant. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**26 · `dome` · 14 s**

From five metres outside the glass of a working sealed habitat. Soft filtered air recirculation with a quiet rotating dish motor behind thick glass. Warm low diffuse breathing HVAC air with a gentle close fan texture, muffled and smooth. Full signal, dry isolated industrial sound effect. Close fixed perspective, centred. Only continuous random mechanical detail at a constant level and speed, already underway on the first frame and continuing through the end. No startup or fade, salient event, sharp impact, whistle, squeal, electronic tone, pulsing rhythm, background action, voice or music.

**27–29 · `tip` · 10.5 s**

Three different isolated foley takes of the same sound effect. A short single load of coarse crushed rock tipped into a lined steel truck bed three metres away, a tight heavy gravel crash with a few small granules settling. Finished in under one second. Exactly three sounds, one at the start of each 3.5 second window. Each one decays quickly to absolute silence. At least two full seconds of dead silence between them. Sharp isolated attacks. Dry centered professional effects recording. No ambient noise, reverb, hum, voice or music.

**30–32 · `coupling` · 9 s**

Three different isolated foley takes of the same sound effect. A single heavy duty pneumatic hose quickly locks into the rubber lined brass socket on a steel bottle at two metres. Solid mechanical click with a very brief compressed air puff. Lasts a third of a second. Exactly three sounds, one at the start of each 3 second window. Each one decays quickly to absolute silence. At least two full seconds of dead silence between them. Sharp isolated attacks. Dry centered professional effects recording. No ambient noise, reverb, hum, voice or music.

**33–35 · `dip2` · 10.5 s**

Three separated close recordings of a probe going into water. A short natural water splash, lasting four tenths of a second, as a thick metal sampling tube dips into a tank of water. Small swish of water displacement, a little turbulence and several droplets falling back together. Compact wet sound, centered field recording from one and a half metres away. Three distinct variations of this same physical action separated by long gaps of absolute silence. No background, no extraneous clicks or taps, no music, no voice.

**36–38 · `scale` · 9 s**

Three different isolated foley takes of the same sound effect. A single short, light and precise mechanical click as a brass needle settles against a stop inside a mechanical weighing scale, in a steel case two metres away. Damped and dry, one fifth of a second. Exactly three sounds, one at the start of each 3 second window. Each one decays quickly to absolute silence. At least two full seconds of dead silence between them. Sharp isolated attacks. Dry centered professional effects recording. No ambient noise, reverb, hum, voice or music.
