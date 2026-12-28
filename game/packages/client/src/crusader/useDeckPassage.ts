/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { COMBAT, type CombatBoard, type CombatOperation, type CombatReport } from '@atg/shared';
import { call, type GalaxyBody, type ShipView } from '../api';
import { useDefenseFeed } from '../combat/useDefense';
import { commandShip, lossReason, readDeck, type Loss } from './manifest';

/** Only the last accepted fleet answer can keep a deck open. A loss
 * receipt explains a closed view and can never authorise opening one. */
export function useDeckPassage(
  id: string | undefined, ships: readonly ShipView[], chart: readonly GalaxyBody[] | null, received: boolean, scale = 1,
) {
  const carrier = id && received ? commandShip(id, ships) : null;
  const [revision, advance] = useState(0);
  // A complete boarding can fit between two ordinary polls on the fast
  // clock. Keep within the cadence already used by the battle watch.
  const halfBoarding = COMBAT.boardingHours * 3_600_000 / (2 * scale);
  const cadence = Math.max(1500, Math.min(3000, halfBoarding));
  const feed = useDefenseFeed<CombatBoard>(carrier ? '/combat' : null, revision, cadence);
  const board = feed.stale ? null : feed.value;
  const deck = useMemo(() => carrier ? readDeck(carrier.id, ships, chart ?? [], board) : null,
    [carrier, ships, chart, board]);
  const [reason, explain] = useState<Loss>();
  const last = useRef<{ id: string; boarding?: CombatOperation; destroyed?: boolean }>();
  const sequence = useRef(0);

  useEffect(() => {
    if (!id || !received) {
      // Retire the feed revision even when the same hull becomes readable
      // again. No stale turn can train the guns on the first frame back.
      if (last.current) advance((v) => v + 1);
      last.current = undefined;
      return;
    }
    if (carrier) {
      if (last.current?.id !== id) {
        sequence.current++;
        explain(undefined);
        last.current = { id };
      }
      // Completion removes an operation from Defence. Its receipt can arrive
      // before or after the fleet update, so keep its identity for this visit.
      if (deck?.boarding) last.current.boarding = deck.boarding;
      if (board?.latestSalvo && lossReason(id, [board.latestSalvo]) === 'destroyed')
        last.current.destroyed = true;
      return;
    }
    const witnessed = last.current;
    if (!witnessed || witnessed.id !== id) {
      if (!reason) explain('gone');
      return;
    }
    last.current = undefined;
    advance((v) => v + 1);
    const visit = ++sequence.current;
    if (witnessed.destroyed) {
      explain('destroyed');
      return;
    }
    explain('gone');
    void call<CombatReport[]>('GET', '/combat/reports').then((reports) => {
      if (visit === sequence.current) explain(lossReason(id, reports, witnessed.boarding));
    }).catch(() => undefined);
  }, [id, received, carrier, board, deck?.boarding, reason]);

  useEffect(() => () => { sequence.current++; }, []);
  useEffect(() => {
    if (!reason || id) return;
    const timeout = window.setTimeout(() => {
      sequence.current++;
      explain(undefined);
    }, 12000);
    return () => window.clearTimeout(timeout);
  }, [reason, id]);

  return { deck, reason: deck ? undefined : reason };
}
