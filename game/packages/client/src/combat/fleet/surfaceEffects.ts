/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
import * as T from 'three';
import { soilStrike } from './soilStrike';
import { surveyVeil } from './surveyVeil';
import { aerosolCurtain } from './aerosolCurtain';
import { vectorWash } from './vectorWash';
import { cannonJet } from './cannonJet';
import { SALVO_IMPACT } from './salvoTrace';
import { fieldLevel } from '../battleField';

type Effect = { group: T.Group; dispose: () => void };
function install(scene: T.Scene, owned: Effect[]) {
  return <T extends Effect>(effect: T) => {
    scene.add(effect.group);
    owned.push(effect);
    return effect;
  };
}
function retire(effects: Effect[]) {
  for (const e of effects) {
    e.group.removeFromParent();
    e.dispose();
  }
  effects.length = 0;
}

/** Optical interference is purely a function of lost survey permission.
 * The volume has no slots, ties to hidden actors or per-building variations. */
export function observationCloud(scene: T.Scene, seed: number) {
  const owned: Effect[] = [];
  const haze = install(scene, owned)(aerosolCurtain(seed));
  haze.group.position.set(0, fieldLevel + 0.035, -0.66);
  haze.group.scale.set(1.42, 1.34, 1.46);
  return {
    tick: (clock: number, still: boolean) => haze.tick(clock, 0.72, still),
    dispose: () => retire(owned),
  };
}

/** A local sensor mark is not a weapon. Its disturbance contains no
 * information about the concealed source, even at full magnification. */
export function surfacePresence(scene: T.Scene, seed: number, obscured: boolean, airborne: boolean) {
  const owned: Effect[] = [],
    add = install(scene, owned);
  const region = obscured ? add(surveyVeil(seed)) : null;
  const thrust = airborne ? add(vectorWash(seed)) : null;
  return {
    tick(clock: number, still: boolean, position: T.Vector3, visible: boolean, sole: number) {
      if (region) {
        region.group.position.set(position.x, fieldLevel + 0.04, position.z);
        region.tick(clock, visible ? 0.96 : 0, still);
      }
      if (thrust) {
        thrust.group.position.set(position.x, fieldLevel + 0.053, position.z);
        thrust.tick(clock, visible ? 0.81 : 0, Math.max(0, position.y - fieldLevel - sole), still);
      }
    },
    dispose: () => retire(owned),
  };
}

/** A pooled pair of local effects runs on the replay timeline. Keep ejecta
 * alive after the bolt has vanished. Hide both as soon as the replay ends. */
export function ballisticResponse(scene: T.Scene, seed: number) {
  const owned: Effect[] = [],
    add = install(scene, owned);
  const direction = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0);
  let soil: ReturnType<typeof soilStrike> | undefined;
  let flame: ReturnType<typeof cannonJet> | undefined;
  function clear() {
    if (soil) soil.group.visible = false;
    if (flame) flame.group.visible = false;
  }
  return {
    clear,
    tick(age: number, from: T.Vector3, to: T.Vector3, jet: boolean, ground: boolean, lethal: boolean) {
      if (jet && age >= 0 && age < 0.84) {
        flame ??= add(cannonJet(seed));
        flame.group.position.copy(from);
        direction.subVectors(to, from);
        if (direction.lengthSq() > 1e-8) {
          flame.group.quaternion.setFromUnitVectors(axis, direction.normalize());
          flame.tick(age, lethal ? 1 : 0.79, false);
        }
      }
      if (ground && age >= SALVO_IMPACT && age < SALVO_IMPACT + 1.9) {
        soil ??= add(soilStrike(seed));
        soil.group.position.copy(to);
        soil.group.position.y = Math.max(fieldLevel + 0.025, to.y - 0.32);
        soil.group.visible = true;
        soil.tick(age - SALVO_IMPACT, lethal ? 1 : 0.72, false);
      }
    },
    dispose: () => retire(owned),
  };
}
