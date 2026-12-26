/** @spec docs/BACKLOG.md#O1-35 | docs/EXCHANGE.md §2/10.1 | docs/GAME_BOOK.md §9/13 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { useEffect, useState } from 'react';
import { api, call } from '../api';
import type { ExchangeBoard } from '@atg/shared';

type Rights = Pick<
  NonNullable<ExchangeBoard['selected']>,
  'bodyId' | 'publicWarehouse' | 'canBrowse' | 'canTrade' | 'stock'
>;
export function publicDisplay(port: string, selected: Rights | null) {
  if (
    !selected ||
    selected.bodyId !== port ||
    !selected.canTrade ||
    !selected.canBrowse ||
    !selected.publicWarehouse
  )
    return null;
  const stock = Object.entries(selected.stock)
    .map(([resource, tonnes]) => ({ resource, amountT: Math.floor(tonnes * 10) / 10 }))
    .filter((x) => Number.isFinite(x.amountT) && x.amountT > 0)
    .sort((a, b) => a.resource.localeCompare(b.resource));
  return { public: true, stock };
}

/** Each view owns both requests. Switching ships hides the earlier
 * response in the same render, before the next effect runs. */
export function useVisitorStock(shipId: string | undefined, port: string | null) {
  const address = port && shipId ? shipId + '/' + port : null;
  const [view, setView] = useState<{
    address: string;
    warehouse: ReturnType<typeof publicDisplay>;
    offers: Awaited<ReturnType<typeof api.myManualOffers>>['offers'];
  }>();
  const [revision, refresh] = useState(0);
  useEffect(() => {
    setView(undefined);
    if (!port || !address) return;
    let current = true;
    let running = false;
    const update = async () => {
      if (running || document.hidden) return;
      running = true;
      try {
        const board = await call<ExchangeBoard>('GET', '/exchange?bodyId=' + encodeURIComponent(port));
        if (!current) return;
        const warehouse = publicDisplay(port, board.selected);
        if (!warehouse) {
          setView(undefined);
          return;
        }
        const { offers } = await api.myManualOffers();
        if (current) setView({ address, warehouse, offers });
      } catch {
        if (current) setView(undefined);
      } finally {
        running = false;
      }
    };
    void update();
    const poll = window.setInterval(update, 15000);
    document.addEventListener('visibilitychange', update);
    return () => {
      current = false;
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', update);
    };
  }, [address, port, revision]);
  const observed = view?.address === address ? view : undefined;
  return {
    warehouse: observed?.warehouse ?? null,
    myOffers: observed?.offers ?? [],
    refreshManual: () => refresh((n) => n + 1),
  };
}
