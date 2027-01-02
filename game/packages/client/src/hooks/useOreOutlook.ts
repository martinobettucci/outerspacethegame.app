/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §8 */
/**
 * What the first mine notice reads when its panel does not already hold it.
 * Nothing is requested until a notice needs an answer, and every open notice
 * shares one fleet reading.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { api, type PlanetDetail, type ShipView } from '../api';
import { ReadingOrder } from './readingOrder';

const READ_MS = 5_000;

export interface FleetReading {
  ships?: readonly ShipView[];
  /** The last request failed and no earlier answer is held. */
  failed: boolean;
}

const UNREAD: FleetReading = { failed: false };
let reading = UNREAD;
const order = new ReadingOrder();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function publish(next: FleetReading) {
  reading = next;
  listeners.forEach((listener) => listener());
}

function readFleet() {
  if (document.hidden) return;
  const read = order.begin();
  api.fleet().then(
    ({ ships }) => {
      if (order.settle(read)) publish({ ships, failed: false });
    },
    () => {
      if (order.settle(read) && !reading.ships) publish({ failed: true });
    },
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    readFleet();
    timer = setInterval(readFleet, READ_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    // The next notice may belong to another account: keep nothing.
    clearInterval(timer);
    order.supersede();
    reading = UNREAD;
  };
}
const idle = () => () => undefined;

export function useFleetReading(wanted: boolean): FleetReading {
  return useSyncExternalStore(
    wanted ? subscribe : idle,
    () => (wanted ? reading : UNREAD),
    () => UNREAD,
  );
}

/** Reads one of the player's worlds for a panel that only knows its id. */
export function useWorldReading(worldId: string | null | undefined): PlanetDetail | undefined {
  return useWorkplace(worldId).world;
}

/** A station away from the surface can still give orders to this store.
 * A late poll must not undo the immediate reading after a command. */
export function useWorkplace(worldId: string | null | undefined) {
  const [world, setWorld] = useState<PlanetDetail>();
  const [requests] = useState(() => new ReadingOrder());
  const read = useCallback(async () => {
    if (!worldId || document.hidden) return;
    const turn = requests.begin();
    try {
      const current = await api.planet(worldId);
      if (requests.settle(turn)) setWorld(current);
    } catch (reason) {
      if (requests.settle(turn) && [401, 403, 404].includes((reason as { status: number })?.status))
        setWorld(undefined);
    }
  }, [requests, worldId]);
  useEffect(() => {
    if (!worldId) return;
    void read();
    const poll = setInterval(read, READ_MS);
    return () => {
      requests.supersede();
      clearInterval(poll);
    };
  }, [read, requests, worldId]);
  const refresh = useCallback(() => {
    requests.supersede();
    return read();
  }, [read, requests]);
  return { world: world?.id === worldId ? world : undefined, refresh };
}
