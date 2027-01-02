/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/**
 * The review before a recycling order: who leaves the population, what comes
 * back to the store and how long it takes. The server is the authority; these
 * figures are the shared forecast of the same rule.
 */
import { Recycle, Users, Wrench } from 'lucide-react';
import { GAME_DAY_SECONDS, recycleLimit, recycleWorkersLost, type ResourceId } from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { useTimeBasis } from '../hooks/durations';
import { formatPeople, weight } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { ReviewBlock, SpendReview, TimeBlock } from '../unlock/SpendReview';
import { censusOf } from './colonyCensus';
import { recyclingPlan } from './orderRules';
import { ResourceIcon } from './InventoryVisuals';

/** The three readings of a number of Forged to recycle on this world. */
export function RecycleSummary({ planet, count }: { planet: PlanetDetail; count: number }) {
  const lang = useLanguage(), words = peopleLabels[lang], review = words.recycleReview, scale = useTimeBasis() ?? 0;
  const { workshop } = planet.peoples, counts = censusOf(planet).forged;
  const plan = recyclingPlan(planet, count, counts);
  const lost = recycleWorkersLost({ adults: planet.pyramid.actives, posts: workshop.recycle.posts, inService: plan.inService });
  // Asked for more than can leave, because the world keeps one inhabitant.
  const keepsOne = count > plan.take && recycleLimit(counts, planet.population) < counts.actives + counts.seniors;
  const figure = (n: number) => formatPeople(lang, n, 3);
  return (
    <>
      <ReviewBlock title={review.leaves} icon={<Users size={15} aria-hidden />}>
        <p><strong>{figure(plan.take)}</strong></p>
        <dl className="ls-factor-list">
          <div><dt>{words.chassis.worn}</dt><dd>{figure(plan.worn)}</dd></div>
          <div><dt>{words.chassis.service}</dt><dd>{figure(plan.inService)}</dd></div>
          {lost > 0 && <div data-tone="danger"><dt>{review.posts}</dt><dd>{figure(lost)}</dd></div>}
        </dl>
        {keepsOne && <p>{review.last}</p>}
      </ReviewBlock>
      <ReviewBlock title={review.comes} icon={<Wrench size={15} aria-hidden />}>
        <ul className="unlock-bill">
          {(Object.entries(plan.returns) as [ResourceId, number][]).map(([good, tons]) => (
            <li key={good}>
              <ResourceIcon resource={good} size={26} decorative />
              <span>{resourceName(lang, good)}</span>
              <strong>{weight(lang, tons)}</strong>
            </li>
          ))}
        </ul>
      </ReviewBlock>
      {plan.days !== null && plan.days > 0 &&
        <TimeBlock hours={plan.days * GAME_DAY_SECONDS / 3600} scale={scale} note={review.stop} />}
    </>
  );
}

export function RecycleReview({ planet, count, onOrdered, close }: {
  planet: PlanetDetail; count: number; onOrdered?: () => unknown; close: () => void;
}) {
  const words = peopleLabels[useLanguage()];
  return (
    <SpendReview title={words.recycleReview.title} where={planet.name} action={words.recycle}
      icon={<Recycle size={22} aria-hidden />} close={close}
      pay={async () => { await api.orderRecycle(planet.id, count); await onOrdered?.(); }}>
      <RecycleSummary planet={planet} count={count} />
    </SpendReview>
  );
}
