/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
import { useEffect } from 'react';
import type { ShipView } from '../api';
import type { Actor } from './listeningDesk';
import { hullSound } from './locations';
import { useAudio } from './useAudio';

/** The ships of the player and who answers for each, for the orders accepted on
 * this screen. */
export function useShipCast(ships: readonly ShipView[] | null) {
  const { manager } = useAudio();
  useEffect(() => {
    const key = {};
    const cast = new Map<string, Actor>();
    for (const ship of ships ?? []) {
      const actor = hullSound(ship);
      if (actor) cast.set(ship.id, { actor, voice: ship.voice });
    }
    manager.listener.register(key, cast);
    return () => manager.listener.clear(key);
  }, [ships, manager]);
}
