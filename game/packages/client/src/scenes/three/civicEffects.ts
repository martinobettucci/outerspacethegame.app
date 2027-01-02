/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import type { BuildingKey } from '@atg/shared';
import { Group, Mesh, MeshBasicMaterial } from 'three';
import type { DriveFrame } from './architecture/buildingDrive';
import type { CivicPiece } from './architecture/civicWork';
import { lattice } from './lattice';
import { reactorHoist } from './reactorHoist';
import { scrubCloud } from './scrubCloud';
import { weatherTower } from './weatherTower';

// The outermost torch reaches X 1.134. Even a free spark at the end
// of its path stays in a cylinder of radius 1.25, above Y −.22.
export const overhead = { scale: .4, height: 1 };

/** Fit the high work once per project. The solid on the plot stays on
 * its seat during a stoppage. There is no second clock for the sparks. */
export function projectEffects(model: Group, seed: number, piece: CivicPiece, inside = false) {
  const field = piece === 'field';
  const base = field ? weatherTower(seed) : lattice(seed,true);
  // The cloud covers the entire colony. Only the tower stands on this pad.
  const upper = field ? inside ? undefined : scrubCloud(seed) : reactorHoist(seed,true);
  const rig = new Group();
  rig.add(base.root);
  if (upper) rig.add(upper.root);
  rig.visible = false;
  if (field) upper?.root.position.set(-model.position.x, 0, -model.position.z);
  else {
    rig.position.y = overhead.height;
    rig.scale.setScalar(overhead.scale);
  }
  const light: Mesh[] = [];
  rig.traverse(o => {
    o.raycast = () => {};
    if (!field && o instanceof Mesh && o.material instanceof MeshBasicMaterial) light.push(o);
  });
  model.add(rig);
  let last: CivicPiece | undefined;
  return (drive: DriveFrame | undefined, reduced: boolean) => {
    const work = drive?.civic;
    rig.visible = !!(work?.piece && (work.piece === 'field') === field && (!field || drive?.activity));
    if (!rig.visible || !drive) { last = undefined; return; }
    // A real hull still occupies its berth with the power off.
    for (const effect of light) effect.visible = drive.activity > 0;
    const still = reduced || !!drive.still || !drive.activity;
    // A press of Still keeps the exposure already on screen. Fit the
    // hoist once even when the clock crosses its threshold under Still.
    if (still && work?.piece === last) return;
    last = work?.piece;
    base.tick(drive.seconds, work?.progress ?? 0, still);
    upper?.tick(drive.seconds, work?.progress ?? 0, still);
  };
}

/** Reserve headroom from the first view. A reading can fit the
 * assembly later without moving the lens or replacing the building. */
export function inspectionProject(model: Group, seed: number, key: BuildingKey) {
  if (key !== 'artificial_planet_yard' && key !== 'terraformer') return;
  let show: ReturnType<typeof projectEffects> | undefined;
  return {
    // The tilt raises the far edge of the truss in the opening view.
    // Leave room for its approach as well as for the upright height.
    height: key === 'terraformer' ? .8 : overhead.height + .8 * overhead.scale,
    tick(frame: DriveFrame | undefined, still: boolean) {
      if (!show && frame?.civic?.piece) show = projectEffects(model,seed,frame.civic.piece,true);
      show?.(frame,still);
    },
  };
}
