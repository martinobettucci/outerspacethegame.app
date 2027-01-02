/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import { term, localeFor } from '../i18n/catalogue';
import { conditionAt, type StructureCondition } from '@atg/shared';
import { SiteConditionBar, type SiteConditionPhase } from './SiteConditionBar';
import './SiteConditionBar.css';

export type Sight = {
  phase: SiteConditionPhase;
  label: string;
  status: string;
  hp: number;
  maximum: number;
  abandoned: boolean;
  armour: string;
};

/** Physical damage and ability to work are independent. The domestic
 * repair clock may be sealed while the fire still cools in sector time. */
export function readSite(
  site: StructureCondition | undefined,
  status: string,
  now: number,
  scale: number,
  sealedAt: number | null = null,
  lang: 'en' | 'fr' = 'en',
): Sight | null {
  if (!site?.repairOre || site.hp <= 0 || site.maxHp <= 0) return null;
  const repairing = site.repairDueAt !== null;
  const hot = conditionAt(site, now, scale).hot > 0;
  const waiting = repairing && site.repairDueAt! <= (sealedAt ?? now);
  const phase = repairing
    ? waiting
      ? 'awaiting'
      : 'repair'
    : hot
      ? 'fire'
      : site.abandoned
        ? 'ruins'
        : 'damage';
  const fr = lang === 'fr';
  const primary = fr
    ? repairing
      ? waiting
        ? 'Confirmation de réparation en attente'
        : sealedAt !== null
          ? 'Réparation suspendue'
          : 'Réparation en cours'
      : hot
        ? 'Endommagé · Incendie'
        : site.abandoned
          ? 'Abandonné'
          : site.incidentAt !== null
            ? 'Endommagé · Traces de feu'
            : 'Endommagé'
    : repairing
      ? waiting
        ? 'Awaiting repair confirmation'
        : sealedAt !== null
          ? 'Repair paused'
          : 'Repair in progress'
      : hot
        ? 'Damaged · Fire'
        : site.abandoned
          ? 'Abandoned'
          : site.incidentAt !== null
            ? 'Damaged · Scorched'
            : 'Damaged';
  const label =
    site.abandoned && phase !== 'ruins' ? primary + (fr ? ' · Abandonné' : ' · Abandoned') : primary;
  return {
    phase,
    label,
    status: fr ? term(lang, status) : status.slice(0, 1).toUpperCase() + status.slice(1),
    hp: site.hp,
    maximum: site.maxHp,
    abandoned: site.abandoned,
    armour:
      site.hp.toLocaleString(localeFor(lang)) +
      ' / ' +
      site.maxHp.toLocaleString(localeFor(lang)) +
      (fr ? ' PV' : ' HP'),
  };
}

export function SightPlate({
  lang = 'en',
  sight,
  site,
  name,
  level,
}: {
  lang?: 'en' | 'fr';
  sight: Sight;
  site: string;
  name: string;
  level: number;
}) {
  return (
    <div className="surface-sight">
      <SiteConditionBar
        site={site}
        building={name}
        level={level}
        operation={sight.status}
        hp={sight.hp}
        maxHp={sight.maximum}
        phase={sight.phase}
        abandoned={sight.abandoned}
        lang={lang}
      />
    </div>
  );
}

export function ParcelStatus({ sight }: { sight: Sight | null }) {
  if (!sight) return null;
  return (
    <span className="surface-incident" data-phase={sight.phase}>
      <b>{sight.label}</b>
      <span>
        {sight.status} · {sight.armour}
      </span>
    </span>
  );
}
