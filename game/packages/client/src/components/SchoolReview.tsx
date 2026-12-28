/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
import { DueTime } from './DueTime';
import { formatDeadline } from '../i18n/devClock';
import {
  GAME_DAY_SECONDS, SCHOOL_WORK, builtMs, isFood, tradeTotal, workDone,
  type ResourceId, type SchoolPlan,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { formatPeople } from '../i18n/displayUnits';
import { useLanguage } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { percentText, tradeLabels } from '../i18n/tradeLabels';
import { massOf } from '../watch/supplyScale';
import { ResourceIcon } from './InventoryVisuals';

/** Only the finite part already included in the dates, in the same units
 * as the order. The ledger displays the separate, instantaneous flow. */
export function SchoolForecast({ planet, lang }: { planet: PlanetDetail; lang: 'en' | 'fr' }) {
  const bill = planet.table?.training?.charged;
  const goods = (Object.keys(bill ?? {}) as ResourceId[]).filter(good => (bill?.[good] ?? 0) > 0);
  if (!bill || !goods.length) return null;
  return (
    <p className="ls-window-note trade-forecast" data-testid="school-forecast">
      <strong>{tradeLabels[lang].forecast}</strong>
      {goods.map(good => <span key={good}>
        <ResourceIcon resource={good} size={16} decorative /> {resourceName(lang, good)} <b>{massOf(bill[good]!, lang)}</b>
      </span>)}
    </p>
  );
}

const lack = (goods: ResourceId[]) =>
  goods.includes('fuel_cells') ? goods.some(isFood) ? 'both' : 'cells' : 'food';

interface ReviewProps {
  planet: PlanetDetail;
  plan: SchoolPlan;
  housed: boolean;
  draft: boolean;
  compact?: boolean;
}

/** The order in force stays visible while another is drawn. A clock can
 * advance the progress bar, never the number of qualified specialists. */
export function SchoolReview({ planet, plan, housed, draft, compact }: ReviewProps) {
  const lang = useLanguage(), words = tradeLabels[lang], scale = useTimeBasis(), now = useGameClock();
  const { school, trades } = planet.peoples;
  const work = planet.worksStore.queue.find(w => w.id === SCHOOL_WORK);
  const pupils = tradeTotal(trades?.training);
  const { stop } = plan;
  const asOf = school?.asOfMs;
  const untilCount = school ? Math.max(0, Math.round(school.nextCountMs - school.asOfMs)) : 0;
  const firstWait = stop && stop.atMs <= untilCount;
  const until = asOf != null && stop ? asOf + stop.atMs : null;
  const done = !work ? 0 : asOf == null ? work.doneMs : builtMs({
    ...work, asOf: new Date(asOf).toISOString(), stop: until == null ? null : { at: new Date(until).toISOString() },
  }, now);
  const progress = percentText(lang, work ? Math.floor(100 * done / work.totalMs) : 0);
  const waiting = work?.state === 'waiting' || (work && until != null && now >= until && done < work.totalMs);
  const count = formatPeople(lang, pupils);
  const graduatedAtCount = pupils > 0 && (!work || workDone(work) || done >= work.totalMs);
  const state = !housed && (!pupils || graduatedAtCount) ? words.noSchool
    : graduatedAtCount ? words.graduating
    : work?.state === 'held' ? words.held
    : waiting ? words.wait[lack(work?.waitingFor.length ? work.waitingFor : stop?.goods ?? [])]
    : work ? words.school(count, progress)
    : !plan.people ? plan.goal ? words.complete : words.nobody
    : firstWait ? words.wait[lack(stop.goods)] : words.next;
  const goods = [...new Set([...Object.keys(plan.daily), ...Object.keys(plan.total)])] as ResourceId[];
  const warning = !housed || !!waiting || (!work && !!firstWait);
  return (
    <section className="trade-review" data-testid={draft ? 'trade-draft' : 'trade-order'}>
      <p className="trade-review__title">{draft ? words.draft : words.accepted}</p>
      <p className="trade-review__state" role="status" data-wait={warning || undefined}
        data-testid={draft && trades?.target ? 'trade-draft-state' : 'trade-state'}>
        {state}{plan.goal > 0 && <> · {words.trained(formatPeople(lang, plan.trained), formatPeople(lang, plan.goal))}</>}
        {waiting && work && <span>{words.paused(count, progress)}</span>}
      </p>
      {!compact && school && (pupils > 0 || (housed && plan.people > 0)) && <p>{words.due}{' '}
        <DueTime lang={lang} at={school.nextCountMs} seconds />
      </p>}
      {!compact && goods.length > 0 && <>
        <dl className="trade-review__goods">
          {goods.map(good => (
            <div key={good} data-good={good}>
              <dt><ResourceIcon resource={good} size={16} decorative /> {resourceName(lang, good)}</dt>
              <dd>{words.daily} <strong>{massOf(plan.daily[good] ?? 0, lang)}</strong></dd>
              <dd>{words.total} <strong>{massOf(plan.total[good] ?? 0, lang)}</strong></dd>
            </div>
          ))}
        </dl>
        <p>{words.cover(durationPair(plan.coverDays * GAME_DAY_SECONDS * 1000, scale, lang))}</p>
        <p className={stop ? 'trade-school__idle' : undefined} data-testid="trade-shortage">
          {stop ? words.short(words.wait[lack(stop.goods)],
            until == null || stop.atMs === 0 ? words.now : formatDeadline(lang, until, true))
            : !housed && pupils > 0 ? words.untilCount : words.enough}
        </p>
        <p className="ls-window-note">{words.estimate}</p>
      </>}
    </section>
  );
}
