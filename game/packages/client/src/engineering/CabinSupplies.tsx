/** @spec docs/BACKLOG.md#O5-21 | docs/BACKLOG.md#O2-39 | docs/ARTIFICIAL_WORLDS.md §3 | docs/DESIGN_SYSTEM.md §6.4/§9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/DAT.md §14.104 | docs/MANUAL_PLAN.md §10.103 */
import type { PeopleSupply, ResourceId } from '@atg/shared';
import { PEOPLE_ICONS, weight } from '../components/ColonyPeoples';
import { formatPeople } from '../i18n/displayUnits';
import { industryLabels } from '../i18n/industryLabels';
import { peopleLabels } from '../i18n/peopleLabels';

type Good = keyof (typeof peopleLabels)['en']['goods'];
/** Meals of the first two grades read as food, as in the needs of a world. */
const GOODS: Partial<Record<ResourceId, Good>> = {
  food_1: 'food', food_2: 'food', food_3: 'cultured', silicon: 'silicon', fuel_cells: 'cells',
};

/** What each people takes from the yard world, and how long it lasts for them. */
export function CabinSupplies({ lines, lang, duration }: {
  lines: readonly PeopleSupply[];
  lang: 'en' | 'fr';
  duration: (days: number) => string;
}) {
  if (!lines.length) return null;
  const words = peopleLabels[lang], legends = industryLabels[lang];
  return (
    <>
      <ul className="orbit-peoples" aria-label={legends.suppliesByPeople}>
        {lines.map(({ people, count, ration, water }) => {
          const Icon = PEOPLE_ICONS[people];
          const kind: Good = people === 'forged' ? 'cells' : 'food';
          const takes = new Map<Good, number>();
          for (const [resource, tons] of Object.entries(ration.takes)) {
            const good = GOODS[resource as ResourceId] ?? kind;
            takes.set(good, (takes.get(good) ?? 0) + tons);
          }
          if (!takes.size && Number.isFinite(ration.days)) takes.set(kind, 0);
          if (water.tons > 0 || Number.isFinite(ration.days)) takes.set('water', water.tons);
          // Compared as the screen writes them, in whole days.
          const together = Math.floor(ration.days) === Math.floor(water.days);
          return (
            <li key={people} data-people={people}>
              <span className="orbit-people">
                <Icon size={14} aria-hidden /> {words.names[people]} <b>{formatPeople(lang, count)}</b>
              </span>
              <span className="orbit-takes">
                {[...takes].map(([good, tons]) => <span key={good}>{words.goods[good]} <b>{weight(lang, tons)}</b> </span>)}
              </span>
              {together && Number.isFinite(water.days) && <span className="orbit-lasts">{legends.lasts(duration(water.days))}</span>}
              {!together && Number.isFinite(ration.days) && (
                <span className="orbit-lasts">{legends.supplyLasts(words.goods[kind], duration(ration.days))}</span>
              )}
              {!together && Number.isFinite(water.days) && (
                <span className="orbit-lasts">{legends.supplyLasts(words.goods.water, duration(water.days))}</span>
              )}
            </li>
          );
        })}
      </ul>
      {lines.some((line) => line.people === 'forged' && Number.isFinite(line.ration.days)) && <p>{legends.forgedUseDrive}</p>}
    </>
  );
}
