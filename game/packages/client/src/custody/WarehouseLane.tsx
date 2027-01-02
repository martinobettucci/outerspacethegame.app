/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { gearPicture } from '../components/gearPicture';
import { gameNow, useClockSetting } from '../hooks/devClock';
import { useEffect, useState } from 'react';
import { LockedInventory } from './LockedInventory';
import { inventory, type Magazine, register } from './useCustody';
import type { Lang } from './CustodyCounter';
import { useAppState } from '../state';
import { LockKeyhole } from 'lucide-react';
export default function WarehouseLane({ lang, close }: { lang: Lang; close: () => void }) {
  const { me, view, setView } = useAppState();
  const host = view.kind === 'planet' ? view.planetId : null;
  const id = me?.localRegistry ? me.player.id : null;
  const [data, set] = useState<Magazine>();
  const [error, warn] = useState(false);
  const [stamp, tick] = useState(Date.now);
  const now = useClockSetting() ? gameNow() : stamp;
  useEffect(() => {
    if (!id || !host) return;
    let active = true,
      reading = false,
      offset = 0;
    async function load() {
      if (!id || !host || document.hidden || reading) return;
      reading = true;
      try {
        const response = await inventory(id, host);
        if (active) {
          offset = response.now - Date.now();
          set(response);
          tick(response.now);
          warn(false);
        }
      } catch {
        if (active) warn(true);
      } finally {
        reading = false;
      }
    }
    void load();
    const interval = window.setInterval(load, 4000);
    const seconds = window.setInterval(() => {
      if (!document.hidden) tick(Date.now() + offset);
    }, 1000);
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      clearInterval(interval);
      clearInterval(seconds);
      document.removeEventListener('visibilitychange', load);
    };
  }, [id, host]);
  if (!id || !me || !host) return null;
  const fr = lang === 'fr';
  const current = data?.id === host ? data : null;
  const labels = current ? register(current, me.player, lang) : [];
  const locked =
    current?.goods.flatMap((g, index) =>
      g.receipt
        ? [
            {
              id: g.id,
              label: labels[index]!.label,
              kind: g.kind,
              image: gearPicture(g.key),
              phase: g.receipt.phase,
              dueMs: g.receipt.dueMs,
              unlockMs: g.receipt.unlockMs,
            },
          ]
        : [],
    ) ?? [];
  const open = (subject?: string) => {
    close();
    setView({ kind: 'registry', custody: true, world: host, subject });
  };
  return (
    <section className="cmd-deck-bank" aria-label={fr ? 'Garde locale' : 'Local custody'}>
      <header>
        <span>
          <LockKeyhole size={15} />
          {fr ? 'Total occupé' : 'Total occupied'} {current && current.used + '/' + current.capacity}
        </span>
        <button type="button" className="ls-button" onClick={() => open()}>
          {fr ? 'Scellés' : 'Custody'}
        </button>
      </header>
      {error ? (
        <p role="alert">
          {fr ? 'Vérifiez les réservations au registre.' : 'Check held copies at the registry.'}
        </p>
      ) : (
        locked.length > 0 && <LockedInventory language={lang} items={locked} nowMs={now} open={open} />
      )}
    </section>
  );
}
