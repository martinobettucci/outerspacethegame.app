/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-27 | docs/ARTIFICIAL_WORLDS.md §3 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/MANUAL_PLAN.md §10.103 */
/** @spec docs/BACKLOG.md#O5-21 | docs/BACKLOG.md#O2-39 | docs/ARTIFICIAL_WORLDS.md §3 | docs/DESIGN_SYSTEM.md §6.4/§9 | docs/DESIGN_SYSTEM_APP.md §14.122 | docs/DAT.md §14.104 | docs/MANUAL_PLAN.md §10.103 */
import { isFood, type FoodId, type PeopleSupply } from '@atg/shared';
import { ForgedSplit, type ChassisCounts } from '../components/ForgedReading';
import { PEOPLE_ICONS, weight } from '../components/ColonyPeoples';
import { formatPeople } from '../i18n/displayUnits';
import { industryLabels } from '../i18n/industryLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { resourceName } from '../i18n/terms';

type Good = FoodId | 'food' | 'cells' | 'water';

/** What each people takes from the yard world, and how long it lasts for them. */
export function CabinSupplies({ lines, lang, duration, forged }: {
  forged?: ChassisCounts;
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
            const good = isFood(resource) ? resource : kind;
            takes.set(good, (takes.get(good) ?? 0) + tons);
          }
          if (!takes.size && Number.isFinite(ration.days)) takes.set(kind, 0);
          if (water.tons > 0 || Number.isFinite(ration.days)) takes.set('water', water.tons);
          // Compared as the screen writes them, in whole days.
          const together = Math.floor(ration.days) === Math.floor(water.days);
          return (
            <li key={people} data-people={people}>
              <span className="orbit-people">
                <Icon size={14} aria-hidden /> {words.names[people]}
                {(people !== 'forged' || !forged) && <b>{formatPeople(lang, count)}</b>}
              </span>
              {people === 'forged' && forged && <ForgedSplit lang={lang} counts={forged} />}
              <span className="orbit-takes">
                {[...takes].map(([good, tons]) => <span key={good}>{isFood(good) ? resourceName(lang, good) : words.goods[good]} <b>{weight(lang, tons)}</b> </span>)}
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
