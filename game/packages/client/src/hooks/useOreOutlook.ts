/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §8 */
/**
 * What the first mine notice reads when its panel does not already hold it.
 * Nothing is requested until a notice needs an answer, and every open notice
 * shares one fleet reading.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, type PlanetDetail, type ShipView } from '../api';

const READ_MS = 5_000;

export interface FleetReading {
  ships?: readonly ShipView[];
  /** The last request failed and no earlier answer is held. */
  failed: boolean;
}

const UNREAD: FleetReading = { failed: false };
let reading = UNREAD;
let edition = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function publish(next: FleetReading) {
  reading = next;
  listeners.forEach((listener) => listener());
}

function readFleet() {
  if (document.hidden) return;
  const current = ++edition;
  api.fleet().then(
    ({ ships }) => {
      if (current === edition) publish({ ships, failed: false });
    },
    () => {
      if (current === edition && !reading.ships) publish({ failed: true });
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
    edition++;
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
  const [world, setWorld] = useState<PlanetDetail>();
  useEffect(() => {
    if (!worldId) return;
    let live = true;
    const read = () => {
      if (document.hidden) return;
      api.planet(worldId).then(
        (detail) => {
          if (live) setWorld(detail);
        },
        () => undefined, // Without a reading the notice makes no claim.
      );
    };
    read();
    const poll = setInterval(read, READ_MS);
    return () => {
      live = false;
      clearInterval(poll);
    };
  }, [worldId]);
  return world?.id === worldId ? world : undefined;
}
