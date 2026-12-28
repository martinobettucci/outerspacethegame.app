/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** The preview of the appointments that a founding makes by itself. The list
 * comes from the rule that the server applies, and each line reads like the
 * preview of an appointment. Nothing is chosen here. */
import { useEffect, useState } from 'react';
import {
  characterTerm, effectiveMask, foundingGovernors, governanceMultiplier, GOVERNORS_MAX, RARITY_TIER_INDEX,
  ROLE_TO_ARCHETYPE, councilNode, type NpcRole, type PlanetSize, type Rarity,
} from '@atg/shared';
import { api, type ShipView } from '../api';
import { term } from '../i18n/catalogue';
import { genderOf } from '../i18n/characterWords';
import { governorFoundingLabels } from '../i18n/governorFoundingLabels';
import { routeValue } from '../i18n/issuedNames';
import { useLanguage } from '../i18n/session';
import { CrewPortrait } from './CrewPortrait';
import { GovernanceMask } from './GovernanceMask';
import { SpecialityLines } from './SpecialityLines';
import './foundingSupplies.css';

export type Officer = Awaited<ReturnType<typeof api.npcs>>['npcs'][number];
interface Founding { world: string; size: PlanetSize; ships: readonly ShipView[] }

export function GovernorList({ world, size, ships, roster, failed }: Founding & { roster: Officer[] | null; failed: boolean }) {
  const lang = useLanguage();
  const words = governorFoundingLabels[lang];
  if (!GOVERNORS_MAX[size] || !ships.length) return null;
  const frame = (children: React.ReactNode) =>
    <section className="founding-review" aria-label={words.title}>
      <strong>{words.title}</strong>
      {children}
    </section>;
  if (!roster) return frame(<p data-alert={failed || undefined}>{failed ? words.unread : words.reading}</p>);
  const foundings = ships.map((ship) => ({
    ship,
    governors: foundingGovernors(
      roster.filter((n) => n.boundHostType === 'ship' && n.boundHostId === ship.id)
        .map((n) => ({ ...n, rarity: n.rarity as Rarity, role: n.role as NpcRole })),
      size,
    ),
  })).filter(({ governors }) => governors.length);
  if (!foundings.length) return null;
  return frame(<>
    {foundings.map(({ ship, governors }) => {
      const archetypes = governors.map((g) => ROLE_TO_ARCHETYPE[g.role]);
      const { g } = governanceMultiplier({
        size, installedTiers: governors.map((n) => RARITY_TIER_INDEX[n.rarity]), personalShipParked: false,
      });
      return <div key={ship.id} className="founding-governors">
        <p>{words.lead(ship.name, world, governors.length === 1)}</p>
        {governors.map((n) => (
          <span key={n.id} data-testid="founding-governor" className="insp-governor">
            <span aria-hidden="true"><CrewPortrait {...n} size={40} /></span>
            <span className="insp-line">
              {(['role', 'rarity', 'people'] as const).map((k) => characterTerm(lang, genderOf(n.gender), n[k])).join(' · ')} → {term(lang, ROLE_TO_ARCHETYPE[n.role])}
            </span>
            <SpecialityLines person={{ ...n, boundHostType: 'planet' }} />
          </span>
        ))}
        <span className="insp-line">→ {archetypes.map((key) => term(lang, key)).join(' + ')} · G ×{routeValue(g, lang)}</span>
        <GovernanceMask lost={[]}
          allowed={[...effectiveMask(archetypes)].filter(councilNode).length} />
      </div>;
    })}
    <p>{words.change}</p>
  </>);
}

/** Reads the roster only for a world that has a seat. */
export function FoundingGovernors(props: Founding) {
  const [roster, setRoster] = useState<Officer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const aboard = GOVERNORS_MAX[props.size] ? props.ships.map((s) => `${s.id}:${s.crewCount}`).join() : '';
  useEffect(() => {
    if (!aboard) return;
    let live = true;
    api.npcs()
      .then(({ npcs }) => { if (live) { setRoster(npcs); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [aboard]);
  return <GovernorList {...props} roster={roster} failed={failed} />;
}
