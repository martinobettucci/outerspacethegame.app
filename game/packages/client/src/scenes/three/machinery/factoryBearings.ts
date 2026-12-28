/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
/** Centres shared by the drawn joints and by the microphones of the five
 * factories. They load without the geometry of the sections. */
// Smelter: axis of the shaft, foot of the skip, pass line of the rolls, filter tower.
export const shaftX = -.25, shaftZ = -.17, skipX = -.065;
export const passX = .1, passY = .18, passZ = .19;
export const fumeX = .345, fumeZ = -.27;
// Refinery: stirred vessel, two columns, tray of cells and flare.
export const vatX = -.31, vatZ = -.02, stillAX = -.1, stillAZ = -.24, stillBX = .115, stillBZ = -.25;
export const fillX = .16, fillY = .19, fillZ = .19, flareX = .4, flareZ = -.36;
// Crystal extractor: axis of the crystal, height of its cuts, shaft of the shaker.
export const gemX = -.04, gemZ = -.11, cutY = .43, shakeY = .2, shakeZ = .115;
// Fuel cell plant: feet of the leaning cores, turntable, blade and high coil.
export const coreXs = [-.27, -.05, .17] as const, coreY = .2, coreZ = -.15, coreLean = .3;
export const turretX = -.05, turretY = .17, turretZ = .215, coilX = .365, coilZ = -.2;
// Workshop: axis of the turning fixture, press, hoist rail and overhead beam.
export const jigY = .44, jigZ = -.03, pressX = .35, hoistZ = -.405, hoistY = .845, beamY = .75, reelX = -.37;
