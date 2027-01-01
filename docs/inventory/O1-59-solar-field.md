# O1.59 · Solar field

`@spec` docs/BACKLOG.md#O1-59 | docs/INTERIORS.md row 30 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247
Updated 2027-01-01. Drawn with `rg 'solar_field|isGenerator|powerStop|hasRoom'` in game/packages, then read against BUILDINGS, BUILDING_POSTS, SOLAR_SKY, SKY_WEATHERS, generationAt, GeneratorPanel, BuildingPanel, solarField, powerPlant, skyDrive, the room registry, the Codex, proof/views.ts and campaign.json. Weather includes the full shared catalogue, even where no plot can be built.

| Place | What it needs | State | Proof |
|---|---|---|---|
| Row 30 · `solar_field` | Enter the standing field and return to the same building | done | roomPlan.test.ts, interiors.test.ts and solarRoom.play.ts. Live return below. |
| Artwork and exterior | Check the actual meshes beside the finished artwork and three portraits with no title | done | Compared the actual cut and details with the artwork and all three colony models in offline renders. The six live visits are listed below. |
| Level 1 | 0.564 pivot, two leaves, plain mast, one open converter | done | solarPlan.test.ts and solar.test.ts compare joints, corners and machines with the exterior. |
| Level 2 | 0.666 pivot, four leaves, two steel braces, two converters | done | solarPlan.test.ts and solar.test.ts compare joints, corners and machines with the exterior. |
| Level 3 | 0.714 pivot, six leaves, crosspiece, dark stays, upper bars and three converters | done | solarPlan.test.ts and solar.test.ts compare joints, corners and machines with the exterior. |
| Collector surface | Leave the metal frame weathered and the blue cells under intact glass | done | solarPlan.test.ts, silicon on the glazed faces, close views of the collector and the cut bearing |
| Plinth and mast | Concrete, bolts, three collars, ladder, gallery, cut bearing and drive | done | generatorPlant.ts and solarMast.ts, continuous clearance in solarPlan.test.ts |
| Converters | Leads, paired blue drums, louvres, fan, coil and bus bars in the open cabinet | done | generatorPlant.ts and generatorCurrent.ts, meter and movement in solar.test.ts, fittings in solarPlan.test.ts |
| Cut below the slab | Cables to the cell racks, with current and no local stock | done | generatorPlant.ts and generatorCurrent.ts, meter and movement in solar.test.ts, fittings in solarPlan.test.ts |
| Site to standing building | Keep the three first works stages and their actual construction hands, then open the field | done | roomPlan.test.ts and the site dispatch in rooms.ts. First works use siteLooks.solar_field. |
| Running | Read the owner’s matching power site, including short days and weather | done | interior/solar.test.tsx and solarSky.test.ts, real sky directions at both clock speeds |
| Paused | The stop switch holds the pose, dark and silent | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Full store | No output or private pile, with a different mark from pause | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Sealed | Stop without hiding the sky | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Unpowered plot | Stop at loss of artificial land supply | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Stopped or unavailable | No production on a world at rest or without the matching site reading | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Missing meter | Stay quiet with no sign for an absent power reading | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Missing sky | Show the waiting message and keep the last owner power reading independent | done | interior/solar.test.tsx, 20 checks including the backup list, loss of a sky reading and focus in English and French |
| Works · level up | Show work at the foot of the standing mast, no made-up crew | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Works · held | Distinguish a halted job, including shortage and suspension | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Dismantling | Keep the standing level, dark plant and visible work | done | interior/solar.test.tsx, solar.test.ts and roomCheck.solar.test.ts |
| Damaged | Guard the break, respect the actual rate while HP remains positive | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Ruined | Zero HP stops generation | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Repair | Guarded work on the broken part with the plant off | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Repair · waiting, held or suspended | Mark the tools at rest and retain the order | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Abandoned | Dark empty plant | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Restart | Turn lights, current, fan and sound off and back on without replacing the view | done | solar.test.ts and stageRooms.test.ts check stops, restart and the very first lighting of a repair |
| Dawn | Follow the low sun from the horizontal berth | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Morning | Align the receiver with the rising sun | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Noon | Align the receiver at the top of the local arc | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Afternoon | Follow the sun to the opposite side | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Dusk | Ease down near the horizon | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Night | Park flat while the daily yield may continue | done | solarPlan.test.ts, 1,441 directions. solar.test.ts checks the flat table and the active meter at night. |
| Short and long days | Read the served direction and day share for this world | done | interior/solar.test.tsx and solarSky.test.ts, real sky directions at both clock speeds |
| Wind | Move only exposed fittings with the observed wind | done | 68/68 checks, 600 s each after 1.5 s of motion, 30 updates per second. Variable wind and a full day at each level, no reported contact. |
| Passing weather | Keep the hour and weather live without rebuilding the field | done | solarSky.test.ts checks live changes, moving roofs and a dry cut |
| Rain runoff | Catch drops on the moving glass and keep the cable gallery dry | done | solarSky.test.ts checks live changes, moving roofs and a dry cut |
| Snow runoff | Shed snow at the edge, with no fall below the slab | done | solarSky.test.ts checks live changes, moving roofs and a dry cut |
| Surface traces | Carry local deposits to both shoulders of the open cut | done | solarSky.test.ts and solarPlan.test.ts cover both edges at all levels. Checked the ground in the 19 offline views of natural weather. |
| Season | Use climate, local arc and surface traces | not concerned | No separate season in SkyPicture or PowerSiteSummary |
| Sky · `clear` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `heat_haze` | Refract the distant ridge in daylight and hold it with reduced motion | done | solarSky.test.ts checks daylight, the ripple clock, reduced motion and a weather change. Offline view of the hot ridge. |
| Sky · `wind` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `none` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `high_cloud` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `low_mist` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `cloudy` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `overcast` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `fog` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `ice_fog` | Keep the ice left on the slab distinct from snow | done | solarSky.test.ts checks the ice and snow readings separately. Offline view of the iced ground. |
| Sky · `spores` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `rain` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `snowfall` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `acid_rain` | Keep the share, light and weather of the world | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `thunderstorm` | Read SOLAR_SKY and park under storm cover | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `dry_thunder` | Read SOLAR_SKY and park under storm cover | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `electric_storm` | Read SOLAR_SKY and park under storm cover | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `blizzard` | Park flat and blow cold snow over the field | done | solarSky.test.ts separates drifting snow from dust through a change in the wind. Offline views of both storms. |
| Sky · `dust` | Read SOLAR_SKY and park under storm cover | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Sky · `sandstorm` | Read SOLAR_SKY and park under storm cover | done | solar.test.tsx covers every weather, day share and level. solarSky.test.ts checks light and fall. |
| Head and help | Keep the ordinary entrance, return and Codex | done | roomPlan.test.ts and the common panel and Codex entrance. Live visit below. |
| Power · meter | Unfold Power and reach Stop or Start without sending it | done | interior/solar.test.tsx, folded GeneratorPanel with and without a switch in both languages |
| Power · figures | Leave present rate, average, next level, hours, weather and supply in Power | done | GeneratorReadings.tsx and solar.ts take the same site. The visit checks the three columns, comparison and weather. |
| Transformation · level plate | Unfold the level control when it is offered and ready | done | roomPlan.test.ts and solar.test.tsx, available upgrade and ceiling. solarRoom.play.ts checks focus without placing an order. |
| Transformation · dismantle | Leave the destructive order in the panel | not concerned | TransformationBlock.tsx keeps demolition separate from the level control |
| Integrity | Keep damage and repair accessible without placing an order | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Works block | Keep the order, supplies, assigned builders and suspension in the panel | done | interior/solar.test.tsx covers both blocks. roomCheck.solar.test.ts covers seven conditions per level for ten minutes each. |
| Effects | Keep the level comparison in its panel | done | Unchanged EffectsBlock in BuildingPanel.tsx, no order of its own |
| Keyboard | Reach the objects, focus their block, climb, return and leave | done | solarSky.test.ts checks positions, picking and camera keys. solarRoom.play.ts covers real input below. |
| Touch and pointer | Visible spacing and picking on real objects with the panel folded or open | done | solarSky.test.ts checks target spacing, ascent and both ends of the slide. The visit checks the transparent edges of the targets. |
| interior/signs.ts · solar desks | Keep the full touch area apart from adjacent controls, the camera keys and the bottom edge through zoom, slide and lift | done | solarSky.test.ts checks 13 layouts and both ends of a slide at every level. 95,256 level projections and 848,232 through the climb keep each visible target whole, apart and clear of the keys. |
| styles/interior.css | Keep 44 px of reach around each sign and let the list start below the actual plate | done | Minimum target 44 × 44 px including the transparent edge. The backup list follows the measured plate. Live size check in solarRoom.play.ts. |
| Screen reader and backup list | Use the same names, choices and focus without the picture | done | InteriorView.tsx uses objectName and act for both lists. solar.test.tsx checks the two languages. |
| Reduced motion | Hold all joints and the fall, retain readings, light and building tone | done | solar.test.ts, direct reading and repeated zero-duration frames |
| English | Room name, signs and accessible text | done | interiorLabels.ts and solar.test.tsx |
| French | Room name, signs and accessible text | done | interiorLabels.ts and solar.test.tsx |
| Codex · Buildings · English | Entry, reading the field, choosing an object and listening | done | solarInside.test.ts, both languages, sections.tsx and strings in both languages |
| Codex · Buildings · French | Entry, reading the field, choosing an object and listening | done | solarInside.test.ts, both languages, sections.tsx and strings in both languages |
| Codex · Power | Keep night, weather and the existing figures consistent in both languages | done | Checked the existing daylight and upkeep explanation against skyPower.ts and GeneratorReadings.tsx in both languages. |
| Codex · Weather | Keep the bulletin in the world header | done | Checked the bulletin entry in both languages and the lack of a bulletin key in GeneratorPanel. |
| Spatial sound | Use existing pairs for the field, fan, electrical hum and drive, respecting stops and damage | done | solar.test.ts checks clip, place, gain, quiet and restart. Missing takes in AUDIO_PLAN §§13 and 17. |
| Opening | Build in slices, freeze static parts first and weigh the room | done | 8 to 10 slices. In 204 builds, up to 62 batches, 167,420 triangles and 10 maps. In 42 offline views, up to 112 draw calls and 180,813 triangles. Built page timing below. |
| Camera · wide | 1440 × 900, first view, climb and full view | done | solarSky.test.ts checks pins and ascent. roomSky.test.ts checks the cut at eight sizes. Live visits below. |
| Camera · small | 1152 × 720, first view, climb and full view | done | solarSky.test.ts checks pins and ascent. roomSky.test.ts checks the cut at eight sizes. Live visits below. |
| Camera · phone | Pixel 7 sideways, first view, climb and full view | done | solarSky.test.ts checks pins and ascent. roomSky.test.ts checks the cut at eight sizes. Live visits below. |
| Camera · edges | Both ends at minimum zoom including 1920 px, no slit under the cut | done | solarSky.test.ts checks pins and ascent. roomSky.test.ts checks the cut at eight sizes. Live visits below. |
| interior/solar.test.tsx | Check readings, causes, objects, panel and two languages | done | interior/solar.test.tsx, 20 checks including the backup list, loss of a sky reading and focus in English and French |
| interior/roomPlan.test.ts | Keep an unserved example and test entry | done | 17/17 including first works, standing solar field and the casino without a room |
| sideview/solarPlan.test.ts | Compare with the outside builder and cover every angle between frames | done | 16/16 including the full tilt, sockets, cable clearances and ground on both sides |
| sideview/solar.test.ts | Exercise real parts, pace, lights and spatial sources | done | 9/9 including rest, resumed motion, sound and the matrix of the table |
| sideview/solarSky.test.ts | Test actual roofs, sky, ground, picking and framing | done | 25/25 including local light, ground traces, runoff, picking, the climb and the full reach of each desk up to the last visible pixel |
| sideview/roomCheck.solar.test.ts | Ten minutes per level and state after 1.5 s of motion | done | 68/68 checks, 600 s each after 1.5 s of motion, 30 updates per second. Variable wind and a full day at each level, no reported contact. |
| sideview/spared.test.ts | Verify moving matrices after settling the structure | done | 43/43 including the moving assemblies of the solar field |
| sideview/roomSky.test.ts | Include the open field in the shared projection test | done | 63/63 across the 22 rooms at all three levels, including the sides of the open field |
| sideview/standby.test.ts | Check the distinction between building and outdoor light | done | 39/39 including the dark field and the difference between sunlight and service lamps |
| sideview/rooms.test.ts | Check the parts, geometry and picture limits | done | 43/43 including the weight of the solar field in a storm |
| sideview/stageRooms.test.ts | Include a live sample and transitions | done | 23/23 including the very first lighting after a change of state |
| codex/solarInside.test.ts | Check both passages and their placement | done | 4/4 including the four names and the night berth in both languages |
| shared/src/interiors.test.ts | Check row 30 and the served count | done | 54 checks, including the field, all catalogue rows and the total |
| server/test/integration/interiorPrivacy.test.ts | Write the owner and unauthorized cases for the field and power | done | Added owner, docked viewer with a telescope, outsider and anonymous requests. Runs below. |
| e2e/proof · seed | Prepare one field per world with all visited states and skies | done | prepareCareer.ts, solarRoomProof.ts and solarRoomWorlds.test.ts. At 24 starting times, 1,728 offline readings match the visit. Actual preparation below. |
| e2e/proof/solarRoom.play.ts | Write and review the visits twice with clinic and extractor, including stereo | done | Reviewed twice against extractorRoom.play.ts and clinicRoom.play.ts. Power, level, repair and works have separate stops. Six live visits below. |
| e2e/campaign.json | Register each screen and language, check configuration | done | Six titles using weather solar, verified in localRun.test.ts |
| sideview/stageChange.test.ts | Keep the camera, service and changes of level working together | done | 13/13 in the shared change of view and level |
| server/src/db/prepareCareer.ts | Limit preparation to a fresh local proof account | done | weather solar, entry guard and database guard in solarRoomProof.ts |
| server/test/unit/solarRoomWorlds.test.ts | Select worlds by the same sky the game shows | done | Two universes, eight worlds each, nine checks per world over forty minutes |
| e2e/proof/plantFilm.ts | Use the existing stereo visit, pictures and levels | done | The solar-room folder accepts the six titles. The visit specifies running and quiet samples. Recording below. |
| e2e/localRun.test.ts | Verify the six campaign titles and their preparation | done | Six titles in one entry, test:config |
| README.md | Explain the normal-clock career and the visits | done | weather solar in the list and the visit instructions |
| DAT §14.244 | Specify facts, scale, axes, shared components and checks | done | Cross-checked against the solar building, skyPower.ts and GeneratorReadings.tsx |
| DESIGN_SYSTEM_APP §14.247 | Specify the place and each choice | done | Cross-checked against the solar building, skyPower.ts and GeneratorReadings.tsx |
| ANIMATION §44 | Specify the sweep, currents, weather and stops | done | Cross-checked against the solar building, skyPower.ts and GeneratorReadings.tsx |
| AUDIO_PLAN §13 | State what is heard and what recordings are missing | done | Sections 13, 16 and 17, field tone and three existing sources |
| MANUAL_PLAN §10.221 | Specify both passages | done | Cross-checked against the solar building, skyPower.ts and GeneratorReadings.tsx |
| DESIGN_STATE | Update availability and scope | done | Row 30, O1.59, dedicated inventory and remaining proofs |
| INTERIORS | Serve row 30 and update the count | done | interiors.test.ts, 22 served of 56 |
| BACKLOG | Keep O1.59 open with its remaining proofs | done | Row 30, O1.59, dedicated inventory and remaining proofs |
| JOURNAL | Record choices, checks and limits | done | O1.59, row 30, under the date 2027-01-01. Choices, measured limits and remaining live checks. |
| CHANGELOG | One player line under Non publié | done | Player line under Non publié |
| inventory/O1-59.md | Link this inventory and its visits | done | Row 30, O1.59, dedicated inventory and remaining proofs |
| Shared unit suite | Run the shared package | done | 3,502/3,502 in 166 files including 54 registry checks |
| Client unit suite | Run the client package | done | 18,593/18,593 tests in 835 distinct files. The six groups cover 833 files. The other two cover 13 audio checks. |
| Server unit suite | Run the server package without integration | done | 4,351 pass, none excluded, 2027-01-01 |
| Campaign settings suite | Check all journeys without playing | done | 135 checks including the campaign slot and player input |
| Types | Check the affected packages | done | All four packages passed. The two server proofs also passed a separate strict no-emit check. |
| Build | Build from this checkout | done | The shared library, server and client built successfully. |
| Service shift and duty board | No permanent crew | not concerned | runsAlone and jobsOptimal |
| Occupied post | No place on a ground front for a field that runs alone | not concerned | standingSite in groundAssault.ts excludes runsAlone |
| Character | No character bench | not concerned | BUILDING_POSTS.solar_field is null |
| Article | No accessory bench | not concerned | No matching fabrication host |
| Recipe and refit pairs | No production lines | not concerned | BUILDINGS.solar_field has no recipe or line |
| Bulletin key | No separate desk | not concerned | GeneratorPanel has only its run switch |
| Local stock | No inventory or separate battery | not concerned | production.ts posts fuel cells to the world |
| No wind | No solar stop for a calm sky | not concerned | powerReasons only applies no_wind to wind turbines |
| solarRoom.play.ts · wide-en | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| solarRoom.play.ts · wide-fr | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| solarRoom.play.ts · small-en | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| solarRoom.play.ts · small-fr | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| solarRoom.play.ts · phone-en | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| solarRoom.play.ts · phone-fr | Play and inspect the pictures | done | Played on 1 January 2027, pictures looked at |
| Demo career | Prepare and inspect the eight worlds against actual owner data | done | Eight worlds prepared in both paired bases and entered in the six visits |
| Dedicated recordings | Check the inverter winding, tracking gear and wind in the sleeve | to do | AUDIO_PLAN §§13 and 17 |
| Privacy ×1 | Run the integration case at normal speed | done | 2/2 at normal speed, 1 January 2027 |
| Privacy ×3600 | Run the integration case at accelerated speed | done | 2/2 at accelerated speed, 1 January 2027 |
| Built client | Measure cold and warm opening, page holds and drawing time | to do | Coordinator |
| Film and sound | Watch one stereo visit and listen | to do | Coordinator |
| Land of the world | Show around the mast the ground and plants of the world one stands on, now always dry hills outside snow | to do | Seen on a forested island in all six visits. To be written in generatorLand.ts with the wind turbine, which shares it |
| Campaign and publication review | Play the full campaign and review the integrated screens | to do | Coordinator |

Count: 148 places, 133 done, 5 to do.
