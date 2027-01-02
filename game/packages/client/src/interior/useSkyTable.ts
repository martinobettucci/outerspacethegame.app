/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
import { useEffect, useMemo, useState } from 'react';
import type { SkyObservation } from '@atg/shared';
import { api, type GalaxyBody, type ShipView } from '../api';
import { localFleet } from '../i18n/issuedNames';
import type { Language } from '../i18n/terms';
import { hullsOf, type ChartReading } from './telescope';

/** Time between two readings of the chart, in ms. The chart itself asks twice as often. */
export const TABLE_MS = 10_000;
type Contacts = NonNullable<Parameters<typeof hullsOf>[1]>;
export interface Frame { bodies: GalaxyBody[]; ships: ShipView[]; contacts: Contacts; skies: SkyObservation['skies'] }
/** The three readings of the chart, for the captain who reads them there. */
export async function readFrame(viewer: string, from: Pick<typeof api, 'galaxy' | 'fleet' | 'skies'> = api): Promise<Frame> {
  const [{ bodies, contacts }, { ships }, { skies }] = await Promise.all([from.galaxy(viewer), from.fleet(), from.skies(viewer)]);
  return { bodies, ships, contacts: contacts ?? [], skies };
}

/** Asks as long as somebody looks. A failed reading gives null: a world out of sight never stays on the table. */
export function watchTable(read: () => Promise<Frame>, show: (frame: Frame | null) => void) {
  let closed = false, busy = false;
  const ask = async () => {
    if (document.hidden || busy) return;
    busy = true;
    try {
      const frame = await read();
      if (!closed) show(frame);
    } catch {
      if (!closed) show(null);
    } finally {
      busy = false;
    }
  };
  void ask();
  const timer = setInterval(ask, TABLE_MS);
  document.addEventListener('visibilitychange', ask);
  return () => {
    closed = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', ask);
  };
}

/** What the galaxy chart holds, while a telescope that somebody serves is open. No `viewer`: nothing is asked. */
export function useSkyTable(viewer: string | null, lang: Language): ChartReading | null {
  const [frame, show] = useState<Frame | null>(null);
  useEffect(() => {
    if (!viewer) return;
    const stop = watchTable(() => readFrame(viewer), show);
    return () => { stop(); show(null); };
  }, [viewer]);
  return useMemo(() => frame && { bodies: frame.bodies, hulls: hullsOf(localFleet(frame.ships, lang), frame.contacts), skies: frame.skies }, [frame, lang]);
}
