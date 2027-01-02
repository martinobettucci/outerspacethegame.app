/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import type { ShipView } from '../api';
import { reserveFill, totalFuelUnits } from '@atg/shared';
import type { GateCheck, GateMeasure } from './ConditionRack';
import type { Language, WorldSnapshot } from './logbook';

/** Only the server can clear an order. Quote a local reading when the viewer
 * owns the instrument. A quote or access rule at a remote port can be hidden. */
export function measureCheck(
  c: GateCheck,
  s: ShipView,
  lang: Language,
  home?: WorldSnapshot,
  away?: WorldSnapshot,
): GateMeasure {
  const counter = (n: number, suffix: string, threshold: number): GateMeasure => {
    if (!Number.isFinite(n)) return pending;
    const lower = Math.floor(n * 1000) / 1000;
    return {
      status: n >= threshold ? 'ok' : 'blocked',
      text:
        (lang === 'fr' ? 'Relevé ' : 'Reading ') +
        new Intl.NumberFormat(lang, { maximumFractionDigits: 3 }).format(lower) +
        suffix,
    };
  };
  const pending: GateMeasure = {
    status: 'unknown',
    text: lang === 'fr' ? 'Contrôle au départ' : 'Checked at service',
  };
  if (c.kind === 'stock') {
    const data = c.port === 'home' ? home : away;
    return data ? counter(data.stock[c.resource]?.amount ?? 0, ' T', c.floor) : pending;
  }
  if (!('minimumPercent' in c)) return pending;
  const fill =
    c.kind === 'fuel'
      ? totalFuelUnits(s.fuel) / s.tankU
      : c.kind === 'hull'
        ? s.hull.hp / s.hull.maxHp
        : reserveFill(s, c.kind);
  return fill == null || !Number.isFinite(fill)
    ? pending
    : counter(Math.max(0, Math.min(100, fill * 100)), '%', c.minimumPercent);
}
