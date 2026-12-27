/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.79 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/BALANCE_LOG.md Round 26 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/**
 * The one warning shown by every order that takes ore from a world. It states
 * what the order leaves and what that postpones. It never blocks the order.
 */
import { Pickaxe } from 'lucide-react';
import {
  firstMineShortfall,
  oreCargoBound,
  type FirstMineShortfall,
  type OreCarrier,
  type OreOrder,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { useLanguage } from '../i18n/session';
import { useFleetReading, useWorldReading } from '../hooks/useOreOutlook';
import '../styles/first-mine.css';

type Lang = 'en' | 'fr';

/** Rounds down: the notice must never promise more ore than there is. */
function tonnes(value: number, lang: Lang) {
  const shown = Math.floor(value * 10 + 1e-6) / 10;
  return shown.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US') + ' T';
}
const cost = (value: number, lang: Lang) =>
  value.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }) + ' T';

interface Phrase {
  lang?: Lang;
  /** Name of the world, for a panel away from its surface. */
  place?: string;
  /** The panel loads and unloads: say which of the two is meant. */
  loading?: boolean;
}

export function firstMineText(
  gap: FirstMineShortfall,
  { lang = 'en', place, loading = false }: Phrase = {},
): string {
  const left = tonnes(gap.leavesT, lang);
  const mine = cost(gap.needsT, lang);
  if (lang === 'fr') {
    const start = `${loading ? 'Charger laisse' : 'Laisse'} ${left} de minerai${place ? ' sur ' + place : ''}. `;
    if (gap.underWay) return start + `La mine de minerai en chantier doit encore en prendre ${mine} et s’arrêterait.`;
    return start + 'La première mine de minerai ' + (gap.research ? `demande ${mine} avec sa recherche` : `coûte ${mine}`) + ' et devrait attendre.';
  }
  const start = `${loading ? 'Loading leaves' : 'Leaves'} ${left} of ore${place ? ' on ' + place : ''}. `;
  if (gap.underWay) return start + `The ore mine under way still has ${mine} to take and would stop.`;
  return start + 'The first ore mine ' + (gap.research ? `takes ${mine} with its research` : `costs ${mine}`) + ' and would have to wait.';
}

type Props = OreOrder & {
  /** Lets the order button point at the notice with aria-describedby. */
  id?: string;
  /** Fleet rows already held by the panel. */
  ships?: readonly OreCarrier[];
  /** Ship this order loads. Its cargo is not a delivery. */
  loadingShipId?: string;
} & (
    | { world: PlanetDetail | undefined; worldId?: undefined }
    /** For panels away from the surface: the notice reads and names the world. */
    | { world?: undefined; worldId: string | null | undefined }
  );

export function FirstMineNotice({ id, ships, loadingShipId, world, worldId, ...order }: Props) {
  const lang = useLanguage();
  const remote = useWorldReading(order.oreT > 0 ? worldId : null);
  const site = world ?? remote;
  const gap = site ? firstMineShortfall(site, order, false) : null;
  const fleet = useFleetReading(!!gap && !ships);
  const carriers = ships ?? fleet.ships;
  if (!site || !gap) return null;
  // Wait for the first fleet answer, so that a delivery on its way never
  // makes the notice flash. A failed reading cannot rule the warning out.
  if (carriers ? oreCargoBound(site.id, carriers, loadingShipId) : !fleet.failed) return null;
  return (
    <div id={id} role="note" className="first-mine-notice" data-testid="first-mine-notice">
      <Pickaxe size={14} aria-hidden />
      <span>{firstMineText(gap, { lang, place: worldId ? site.name : undefined, loading: !!loadingShipId })}</span>
    </div>
  );
}
