/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
import * as T from 'three';
import { CLAIM_HOURS, claimTimeMult } from '@atg/shared';
import type { DerelictView, JunkFieldView, ShipView } from '../../api';
import { disposeTree, seedOf } from './atelier';
import { dredger } from './dredger';
import { salvageWire } from './salvageWire';

type Position = { x: number; y: number };
type Connection = {
  fx: ReturnType<typeof salvageWire>;
  target: Position & { id: string };
  until: number;
  length: number;
};

/** Claim duration follows the equipment fitted to the rescuer and the game clock.
 * The visual latch never confers ownership. Only a change of roster can do that. */
export function mooringProgress(endMs: number, durationMs: number, atMs: number) {
  const remaining = (endMs - atMs) / durationMs;
  return Number.isFinite(remaining) && durationMs > 0 ? T.MathUtils.clamp(1 - remaining, 0, 1) : 0;
}

export function recoveryLines(scene: T.Object3D) {
  const wires = new Map<string, Connection>(),
    scoops = new Map<string, Connection>();
  const endpoint = new T.Vector3(),
    origin = new T.Vector3();
  function drop(list: Map<string, Connection>, id: string) {
    const c = list.get(id);
    if (!c) return;
    list.delete(id);
    c.fx.root.removeFromParent();
    disposeTree(c.fx.root);
  }
  function scoop(ship: string, field: Position & Pick<JunkFieldView, 'id'>, nowMs: number) {
    drop(scoops, ship);
    const fx = dredger(seedOf(field.id));
    fx.root.name = 'intake-' + ship;
    scene.add(fx.root);
    const length = 1650;
    scoops.set(ship, {
      fx,
      target: { id: field.id, x: field.x, y: field.y },
      length,
      until: nowMs + length,
    });
  }
  function update(
    fleet: ReadonlyArray<Pick<ShipView, 'id' | 'claimingTargetId' | 'claimsAt' | 'accessories'>>,
    wrecks: ReadonlyArray<Pick<DerelictView, 'id' | 'x' | 'y'>>,
    scale: number,
  ) {
    const active = new Set<string>();
    for (const s of fleet) {
      if (!s.claimingTargetId || !s.claimsAt) continue;
      const w = wrecks.find((h) => h.id === s.claimingTargetId);
      const until = Date.parse(s.claimsAt);
      if (!w || !Number.isFinite(until) || !(scale > 0)) continue;
      active.add(s.id);
      const name = 'line-' + s.id + '-' + w.id;
      const length = (CLAIM_HOURS * 3600000 * claimTimeMult(s.accessories)) / scale;
      const prior = wires.get(s.id);
      if (prior?.fx.root.name === name) {
        Object.assign(prior, { target: w, length, until });
        continue;
      }
      drop(wires, s.id);
      const fx = salvageWire(seedOf(w.id));
      fx.root.name = name;
      scene.add(fx.root);
      wires.set(s.id, { fx, target: w, until, length });
    }
    for (const id of wires.keys()) if (!active.has(id)) drop(wires, id);
    for (const id of scoops.keys()) if (!fleet.some((s) => s.id === id)) drop(scoops, id);
  }
  function tick(
    sources: ReadonlyMap<string, { anchor: T.Vector3 }>,
    nowMs: number,
    t: number,
    still: boolean,
    ties?: ReadonlyMap<string, T.Vector3>,
  ) {
    for (const list of [wires, scoops]) {
      const hauling = list === scoops;
      for (const [id, c] of list) {
        const source = sources.get(id);
        if (!source || (hauling && (still || nowMs >= c.until))) {
          drop(list, id);
          continue;
        }
        // Preserve precision out at the corners of a million-parsec map.
        // Anchor to the actual packed berth when rotating, zooming or stacking.
        c.fx.root.position.copy(source.anchor);
        const anchor = ties?.get(c.target.id);
        if (anchor) {
          endpoint.copy(anchor);
          // Successful scoops can empty the field on the next poll.
          if (hauling) {
            c.target.x = anchor.x;
            c.target.y = anchor.z;
          }
        } else endpoint.set(c.target.x, hauling ? 0 : 1, c.target.y);
        endpoint.sub(source.anchor);
        const progress = mooringProgress(c.until, c.length, nowMs);
        c.fx.tick(t, hauling ? endpoint : origin, hauling ? origin : endpoint, progress, still);
      }
    }
  }
  return { update, scoop, tick };
}
