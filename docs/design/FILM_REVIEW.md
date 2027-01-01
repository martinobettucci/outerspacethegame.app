`@spec` docs/BACKLOG.md#O1-129 | docs/design/INTRO_STORYBOARD.md §3.2

# Film review: requirements

For films made of animated stills: painted pictures in depth under a moving camera, effects, real 3D models laid over them, seen through a light old television tube. The level asked is the opening of a major studio game.

## 1. Rules of judgement

1. The critic did not make the film and never reads the maker's report, intentions, or list of known limits. What is not on the screen or in the sound does not exist.
2. Movement is judged on **neighbouring pictures** (1/24 s apart) at full size. A contact sheet, one picture every few seconds, proves nothing about movement.
3. Measures point to moments; eyes decide. Every alert is looked at, then confirmed or dismissed with a reason. A shot without an alert is looked at all the same.
4. Gravity:
   - **blocking**: the film cannot be shown. The viewer sees that it is broken or unfinished, or the story is lost;
   - **serious**: a viewer who knows nothing of film-making notices it, or a line of the narrator is not served;
   - **minor**: seen by a trained eye only, or for an instant.
5. **One blocking or one serious fault: REFUSED.** Otherwise: ACCEPTED, with the list of minor faults to correct. There is no third verdict.
6. The same minor fault in three shots or more becomes serious: it is the way the film is made.
7. No praise, no average mark, no "apart from that". No excuse is accepted: "it is a style", "it is only a still", "the effect hides it", "there was no time". A style is accepted only if it holds in the whole film and serves the story.
8. Doubt is written as doubt. What could not be judged is listed, never counted as passed.

## 2. The measure

`node scripts/film-review.mjs <film.mp4> <folder>` writes:

| Output | Use |
|---|---|
| `measures.txt`, `measures.json` | changes of shot, cadence, stillness, camera, light, alerts in order of time |
| `changes/` | 16 neighbouring pictures of each change; `-difference` shows what changed from one to the next |
| `shots/` | overview of each shot, and slices through time: smooth movement draws a smooth line, held pictures draw stairs, stillness draws straight bands |
| `runs/` | 8 neighbouring pictures at the start, middle and end of each shot, with their differences; the same at full size in folders |
| `moments/` | the same around each worst moment: first what happens at one picture (jump, shake, swap, dip), then what lasts |

In a sheet of differences, black means "nothing moved". One lit picture, then two black ones, means a drawing held three pictures (8 a second).

## 3. Requirements

"Limit" is what fails the requirement. Alert names are those of `measures.txt`.

### Movement

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| M1 | **Cadence.** Everything that moves is redrawn at the cadence of the film, 24 a second. | `held-pictures`, `region-cadence`; runs: count the black differences. | A shot, or one region of it, redrawn 12 times a second or fewer. | blocking if it touches most of the film or sits beside a fluid movement; otherwise serious |
| M2 | **Evenness.** Camera, painting, models and effects share one cadence, and a movement keeps its step. | `uneven-steps`, `region-cadence`, slices through time. | Two cadences in one shot; more than 20 % of the pictures of a steady movement standing still; cadence changing from shot to shot. | serious |
| M3 | **No jump, no shake.** | `jump`, `shake`, `local-jump`, `drawing-swapped`; `moments/`. | Any picture where a body, a hand, an object or a light changes state without the pictures between; any shake with no cause in the story. | blocking on the main subject, serious elsewhere |
| M4 | **Life of every depth.** Foreground, middle and distance each have their own movement: breath, cloth, smoke, clouds, water, light. | `frozen-area`, `fluid-on-frozen`, `one-board`; look at each depth alone in the runs. | A detailed area still for more than 2 s with no reason in the story. A thing that must move by nature (smoke, flame, cloud, crowd, face) and does not. | blocking if most of the picture is frozen while something passes over it; otherwise serious |
| M5 | **Movement has weight and cause.** | Eyes, over the whole movement. | Straight line at constant speed for a body that has mass; identical movement for things that should differ; visible loop; an effect that comes from nowhere. | serious |

Dust, grain, tube lines and a light that flickers are not life. They do not answer M4.

### Camera and space

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| C1 | **Eased camera.** It starts and stops gently. | `camera` of each shot (speed at start, middle, end); slices. | Abrupt start or stop, change of speed without cause, steps. | serious |
| C2 | **Motivated camera.** It discovers, follows, approaches or leaves something the line speaks about. | Eyes: say in one sentence why it moves. | No sentence possible; or a still camera for a whole shot that has nothing else to offer. | serious |
| C3 | **Parallax true to depth.** Near slides faster than far, in the right proportion and order. | `one-board`; compare the displacement of three depths between the start and end of the shot. | All depths slide together in a shot with a visible foreground; far faster than near; a layer that stretches or floats. | serious |
| C4 | **Perspective and scale of the models.** Same horizon, same lens, size consistent with what stands beside them. | For EACH model: trace the horizon and the vanishing lines of the picture, then those of the model, and compare the side it shows with where the camera stands. Then contact, overlap, size against windows, planets, other ships. | A model seen from another angle than the picture; a star the size of a ball; a near object passing behind a far one. | serious |
| C5 | **Crossing and contact are shown.** What enters, passes through, touches or draws from a thing does so visibly. | Runs around the contact. | The object shrinks to a dot, fades, or stops short instead of crossing or touching. | serious |

### Matter and light

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| L1 | **Model and picture in one light.** Direction, colour, intensity, shadow, reflection. | Full-size pictures: which side is lit, what does the nearby source do to it? | A model evenly lit in a picture with one source; no light from a source it passes; daylight on a night scene. | serious |
| L2 | **One haze, one sharpness, one grain.** | Full size: compare the edge and blacks of the model with the painting at the same depth. | The model is sharper, cleaner, more saturated or blacker than its surroundings. | serious |
| L3 | **Edges and holes.** | Full size on outlines, and behind what moves. | Stairs or halo on an outline, visible rectangle of a layer, hole, stretched or repeated background, effect cut by a straight edge. | blocking if a hole or rectangle is plain to see; otherwise serious |
| L4 | **Material detail.** Metal, glass, skin, smoke, ice read as such, and nothing looks like a toy. | Full size, closest view of each object. | Flat colour, neon shape without matter, toy proportions, smoke in hard lumps. | serious |
| L5 | **The picture can be read.** | `too-dark`, `dip`; eyes, as a player in a lit room. | The subject cannot be named within one second; brightest twentieth under 45/255 for more than 1.5 s without the dark being the subject. | serious; blocking when a line is lost |

### Living beings

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| H1 | **Faces live.** Eyes, breath, a shift of weight. | Runs at full size, start against end of shot. | A face in close view for more than 2 s without any movement of its own. | blocking in close-up, serious otherwise |
| H2 | **Hands act.** A hand laid on a control uses it; the gesture has a beginning, a middle and an end. | Runs around the gesture; `local-jump`, `jump`. | A hand that only lies there; pose replaced in one picture; wrong number of fingers; hand that changes shape. | serious |
| H3 | **A crowd is made of persons.** | Runs: follow three persons. | All frozen, all in step, or a cut-out sliding without walking. | serious |

### Story

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| S1 | **The line is read in the picture.** | Without sound, say what the shot tells. Then read the line spoken on it. | The two do not meet, or the picture contradicts the line. | serious; blocking for a turning point of the story |
| S2 | **Composition.** One subject, found at once, in the place of strength while its line is spoken. | Overview; where does the eye go in the first second? | Subject cut by the frame, hidden or off to the side during its line; an unrelated object draws the eye. | serious |
| S3 | **The picture belongs to this film.** | Could it open any other film of the kind? Ask it of each shot by name, portraits first: a face in a helmet, a lone figure under stars, a planet on black. | Yes: a generic picture fails, however well painted. | serious |
| S4 | **Each picture answers its neighbours.** | Read the shots in order: what does this one add, what does it call for? | A shot that can be removed or moved without loss; two shots saying the same. | serious |
| S5 | **Event, not state.** What the line says happens, happens on screen. | Compare first and last picture of the shot. | "Became", "vanished", "fought", "cut" told over a picture where nothing of it occurs. | serious; blocking for a turning point |
| S6 | **Continuity of designs.** A people, ship, hand, object or place keeps its design, size and light. | Put side by side all the appearances of each. | The same thing with two designs; designs of the same world that belong to different films. | serious |
| S7 | **Rhythm.** Length follows the matter of the shot; tension rises. | Table of lengths; note the second where nothing new can be seen. | More than 4 s with nothing new to see; the strongest moment shorter or emptier than what surrounds it. | serious |
| S8 | **The end calls the viewer to play.** | The last ten seconds, as a player: what do I want to do? | No question, no promise, no gesture towards the viewer, no title or opening onto the game; film that stops on its last picture. | blocking |

### Change of shot

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| T1 | **A change is clean.** | `changes/`: the 16 neighbouring pictures, one by one. | `torn-change`: pictures that belong to neither shot; remains of one over the other; stray picture; effect cut before its end. | blocking |
| T2 | **A change has a reason.** Cut, dissolve or effect is chosen for what the two shots say to each other. | Name the link: matter, shape, movement, sound. | Same trick repeated without meaning; transition used to hide a lack; kinds mixed without rule. | serious |
| T3 | **The movement goes through the change.** | Last and first runs of the two shots. | Movement stops before the change or starts after it; ghost of a frozen picture under the next. | minor; serious if it is the rule in the film |

### Tube

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| U1 | **Constant look.** Lines, curve, corner, grain and glow belong to the screen and not to the shot. | `tube` of each shot: spacing of the lines, depth, corners; eyes on black and white pictures. | Spacing that changes; look present in some shots only; lines over black while the picture is absent. | serious |
| U2 | **Light and alive.** It is felt, not noticed. | Runs at full size. | It hinders reading; scratch always in the same place, same accident repeated. | minor; serious if it hinders reading |

### Sound

| # | Requirement | How it is judged | Limit | Gravity |
|---|---|---|---|---|
| A1 | **Level.** | `SOUND`. | True peak above −1 dBTP; loudness outside −24 to −14 LUFS; `no-sound`. | serious; blocking without sound |
| A2 | **Sound tied to the picture.** Each visible event is heard, each strong sound has a visible cause. | "nearest sound" of each change, jump and event; then ears. | The main event of a shot makes no sound; sound beside its picture by more than 2 pictures. | serious |
| A3 | **Silence is chosen.** | `silence`, from 2 s. | Digital nothing where the place should breathe; silence not prepared, or longer than what it tells. | serious |
| A4 | **The voice is served.** | Subtitles against shots. | A line over two unrelated shots; sound or effect covering it; picture arriving after its line. | serious |

## 4. Order of work

1. Run the measure. Read `measures.txt` to know where to look, and note the exact limits the tool used.
2. Look at the overview of every shot without reading the lines. Write what the film tells.
3. Shot by shot: slices through time, the three runs, full-size pictures, moments. Put M, C, L and H to the test.
4. Every change, picture by picture: T.
5. Read the lines against the shots: S. Then the sound: A. Then the film as a whole: U, S6, S7, M2, rule 6.
6. Last ten seconds again: S8.
7. Write the verdict.

## 5. Form of the verdict

1. `REFUSED` or `ACCEPTED`, and the count of blocking, serious and minor faults.
2. Faults in order of gravity, then of time. Each one: time, picture numbers, requirement, gravity, **what is seen**, **what would correct it**. What is seen comes before any explanation. The correction names a result, not a tool.
3. Shot by shot: every shot is named, with its faults or the words "no fault found".
4. Alerts dismissed, each with its reason.
5. What could not be judged, and why.

## 6. What the measures cannot tell

- Scale, light match, meaning, beauty, rightness of a gesture: eyes only.
- A still area can be right (a wall, a rock): the eyes decide whether the thing should move.
- Two shots of nearly the same composition, and a soft dissolve inside strong movement, can escape the list of changes.
- A very dark or flat area has no detail to follow: it is neither "moving" nor "still", and is left out.
- Loudness and silence are measured; music, acting and mix must be heard.

## 7. Proof of the critic

On 2027-01-01 the critic reviewed the refused « The Silence » without knowing what the owner had said of it.

| Remark of the owner | Found alone |
|---|---|
| movement in jumping steps | yes, blocking (B1) |
| still market behind a fluid passer-by | yes, blocking and serious (B2, G10) |
| ugly changes of shot | yes, blocking (B4) |
| an end that does not engage the player | yes, blocking (B8) |
| ships out of perspective | in part: scale, light and outlines, not the angle (G8, G9, G14, G16) |
| astronaut out of context | in part: frozen face, picture that contradicts the line, not « generic » (B2, G15) |

The two partial answers made C4 and S3 stricter. The sound is measured and never heard: the coordinator listens.

## 8. Faults already met

Drawn from the eight refused versions of the trial (gate and market), 2027-01-01. This section and §3 are joined to the mission of **every** shot
of the final film before it starts. The maker answers each line for its shot, with the pictures looked at, before the critic sees anything.
A new fault found by a critic is added here the same day.

### People

| # | Fault met | What prevents it |
|---|---|---|
| P1 | Painted arm or sleeve cut into a stump, shortened or floating when it rises | A painted limb moves in front of the body, never towards the camera. Otherwise the whole figure is painted in the pose and the limb does not move. Shoulder, elbow and wrist can be followed on every picture, at constant lengths. The sleeve runs into the garment with its seam and folds: never a closed dome, ball or tube standing beside the chest (shots 7 and 10). When the arm turns by more than about 20 degrees, the gesture is made of two or three whole paintings, body, arm and hand together, or made smaller. |
| P2 | Hand mounted backwards, wrist broken, elbow changing side | The rig is measured on every picture, the first included: wrist under 60 degrees, elbow on one side, sleeve inside its cuff. |
| P2b | Left hand on the right arm, or the reverse (seen by the owner on shot 2, missed by the maker, the coordinator and the critics of shots 3 and 12 bis) | For every readable hand, name the arm, then place the thumb. A right palm towards us with the fingers up has its thumb on the side of its own face, on the right of the picture when the person faces us. A right hand seen from the back is the contrary. The side is measured on the rig, and looked at enlarged for a palm, a back and a grip. Blocking. |
| P3 | Hand like a blade, fused fingers, no thumb | Each hand is painted doing its task, four fingers and a thumb, and enlarged three times at the start, middle and end. |
| P4 | Object never let go, or held by nothing | The gift is shown: the fingers open, the object rests, the hand withdraws without crossing it. |
| P5 | Gesture or pose held for seconds, dead second hand | One gesture with a beginning, a middle and an end; no pose identical for more than 2 s; the other hand holds or rests on something. |
| P6 | Face that changes from start to end | A painted head stays within 5 degrees of its pose. Nose, jaw and eye to chin stay within 4 % over the shot. Life comes from eyes, lids, smile and breath. |
| P7 | Eyes that look away from what the hand does or the story shows | The look goes to the thing before the hand does. |
| P8 | Blank heads, oval hands, mannequins or toys made of boxes, beside finished people | Every readable person is made the same way in every shot: painted on matching relief. Fewer and right; whoever cannot be made good is removed. |
| P9 | Crowd of statues | Several really walk, steps matched to the ground; the others shift, turn or hand something over, each at another moment. |
| P10 | Passers-by through each other, glued together, or a hat over the head of another | All the walks are laid on the floor plan: 1.2 m between two persons on every picture, heads clear of what is behind. |
| P11 | One face for two persons, one skin in two colours | Faces and skins of a shot are put side by side before rendering. |
| P12 | No shadow under the feet | A short soft shadow touches each sole and each object on the floor. |

### Places, objects and ships

| # | Fault met | What prevents it |
|---|---|---|
| Q1 | The nearest place is the poorest: bare blocks, flat windows, plain disc | The foreground is as rich as the distance. Each object is named, has a use and holds when enlarged twice. |
| Q2 | Furniture floating above the floor | Everything standing is followed down to its contact and its shadow. |
| Q3 | Coarse square noise, false letters or digits | Panels, seams and wear at the scale of the thing; no lettering. |
| Q4 | Ships that turn back, overlap, or seem to miss their goal | One readable line of traffic, clear space between hulls on every picture, each one drawn on the plan first. |
| Q5 | Ship that fades where it stands, or cut before it has crossed | A ship never loses opacity: it gets smaller, goes behind something, or is still there at the cut. |
| Q6 | Great event drawn as an oval growing from nothing | Light and matter are born on the thing that makes them, uneven, with a hesitation, a burst and a settling. |
| Q6b | Finished event that comes undone for a few pictures (hole in the closed gate, missed by two critics) | After its peak an event only settles. The thirty pictures after every peak are laid side by side and looked at one by one. |
| Q7 | Hard shapes, straight edges or lone marks in smoke, light or water | Continuous threads and sheets, blurred by their own depth. |
| Q8 | Light without a source, beam that stops short, same sweep three times, patch burnt to white | Each patch has its beam and its source on screen; each sweep differs; nothing above 85 % white. |
| Q9 | Edges that crawl, saw-tooth shadows | More samples on thin and slanted edges; looked at on neighbouring pictures. |
| Q10 | Haze that changes without the distance changing, veil on the blacks at the opening | Haze follows distance only; blacks stay black. |

### Story and sound

| # | Fault met | What prevents it |
|---|---|---|
| R1 | The picture does not show its line | For each sentence, the thing it speaks of is the clearest thing on screen from the first word. |
| R1b | Event shown far smaller than what is said: a civilisation ends and every building stands (owner, shot 13) | The picture has the scale and the gravity of the line. The thing destroyed is seen before, during and after, and nothing that should have been hit is intact. |
| R2 | Event without a cause | Somebody's visible gesture comes just before it. |
| R3 | Main gesture at the edge of the picture | The object of the sentence is near the centre, or brighter than its neighbours for a second. |
| R4 | Event without its sound, or sound beside it | The maker lists every visible event with its picture, its sound and the measured rise: two pictures apart at most, heard under the voice. |

### Order of work for a shot

1. Grey layout in motion: camera, floor plan, walks, lines of ships, one sentence per picture. Judged on Q4, P10, R1 and R2 before anything is painted.
2. One single request for every painting of the shot, hands and poses included, from P1, P3, P6 and P8.
3. Paintings looked at enlarged before use.
4. Render, then §3 and this section line by line on the film, then the critic.

A shot is judged alone as soon as it is ready, then the whole film once more for what ties the shots together.

## 9. Ten versions at most

Owner, 2027-01-01. Each shot has a count of its versions, written in the register of missions.

1. Up to version 8, every fault is corrected, minor ones included. The count stops as soon as a critic accepts a version and finds nothing left to correct.
2. Versions 9 and 10 correct only blocking and serious faults, the cheapest cure first: remove, simplify, shorten. Nothing accepted is touched. From version 8 on, an accepted version is kept as it is.
3. The tenth version is accepted whatever the verdict. The last review of a shot is kept in `docs/design/film-reviews/<shot>.md`: faults left, time, gravity, what would correct them.
4. A fault of sound drawn from a measure alone is a doubt, never a reason to refuse. The owner heard the lamp that a critic had called silent.

Every version of every shot is sent to the owner as soon as its critic has
judged it, accepted or refused, and a refused one comes with its reasons in
plain words (owner, 2027-01-01).
