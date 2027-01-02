/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191 */
import { DueTime } from './DueTime';
import { formatDeadline } from '../i18n/devClock';
import {
  GAME_DAY_SECONDS, SCHOOL_WORK, SPECIALISTS, builtMs, classEndMs, isFood, schoolStage, tradeTotal, workDone,
  type CourseState, type ResourceId, type SchoolPlan,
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

const lack = (goods: ResourceId[]) =>
  goods.includes('fuel_cells') ? goods.some(isFood) ? 'both' : 'cells' : 'food';

interface ReviewProps {
  planet: PlanetDetail;
  plan: SchoolPlan;
  housed: boolean;
  draft: boolean;
  compact?: boolean;
}

/** The order in force stays visible while another is drawn: it says today’s
 * facts, a draft says what the new shares would take. The bar counts the
 * qualified specialists, so only a daily count moves it. */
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
  const course: CourseState | null = graduatedAtCount ? 'done' : !work ? null
    : work.state === 'held' ? 'held' : waiting ? 'waiting' : 'running';
  // The class is counted here only, with its trades.
  const taught = SPECIALISTS.flatMap(trade => {
    const seats = trades?.training?.[trade] ?? 0;
    return seats > 0 ? [words.seats(formatPeople(lang, seats), words.names[trade])] : [];
  });
  const who = taught.length > 1 ? words.mixed(count, taught.join(', ')) : taught[0] ?? count;
  const stage = draft || !trades ? 'idle' : schoolStage(trades, planet.pyramid.actives, course, housed);
  const ordered = !!trades?.target;
  const trained = words.trained(formatPeople(lang, plan.trained), formatPeople(lang, plan.goal));
  const state = !housed && (!pupils || graduatedAtCount) ? words.noSchool
    : graduatedAtCount ? words.graduating
    : work?.state === 'held' ? words.held
    : waiting ? words.wait[lack(work?.waitingFor.length ? work.waitingFor : stop?.goods ?? [])]
    : work ? words.school(who, progress)
    : !plan.people ? plan.goal ? words.complete : words.nobody
    : firstWait ? words.wait[lack(stop.goods)] : words.next;
  // A course taught or waiting names its class in its own phrase.
  const named = !!work && !graduatedAtCount && course !== 'held';
  const renewal = stage === 'renewal';
  const end = stage !== 'idle' && work && school
    ? classEndMs(work, school.asOfMs, school.nextCountMs, planet.worksStore.dayMs) : null;
  const goods = [...new Set([...Object.keys(plan.daily), ...(renewal ? [] : Object.keys(plan.total))])] as ResourceId[];
  const partly = (good: ResourceId) => (plan.charged[good] ?? 0) > 0 && massOf(plan.charged[good] ?? 0, lang) !== massOf(plan.total[good] ?? 0, lang);
  const warning = !housed || !!waiting || (!work && !!firstWait);
  // The state above already names this wait.
  const told = stage === 'idle' && !(draft && ordered) && !!stop && state === words.wait[lack(stop.goods)];
  // A draft over an order in force says nothing of today’s class.
  if (draft && ordered && !goods.length) return null;
  return (
    <section className="trade-review" data-testid={draft ? 'trade-draft' : 'trade-order'}>
      <p className="trade-review__title">{draft ? words.draft : renewal ? words.renewal : words.accepted}</p>
      {stage !== 'idle' ? (
        <div className="trade-review__class" role="status" data-testid="trade-state">
          {renewal ? <p className="trade-review__state">{words.newAdults(who)}</p> : <>
            <p className="trade-review__state">{trained}</p>
            <progress max={plan.goal} value={plan.trained} aria-hidden />
            <p>{words.todayClass(who)}</p>
          </>}
          {end != null && <p>{words.ends}{' '}<DueTime lang={lang} at={end} seconds /></p>}
        </div>
      ) : (!draft || !ordered) && <>
        <p className="trade-review__state" role="status" data-wait={warning || undefined} data-testid="trade-state">
          {state}{plan.goal > 0 && <> · {trained}</>}
          {waiting && work && <span>{words.paused(who, progress)}</span>}
          {pupils > 0 && !named && <span>{words.inClass(who)}</span>}
        </p>
        {school && (pupils > 0 || (housed && plan.people > 0)) && <p>{words.due}{' '}
          <DueTime lang={lang} at={school.nextCountMs} seconds />
        </p>}
      </>}
      {!compact && goods.length > 0 && <>
        <dl className="trade-review__goods">
          {goods.map(good => (
            <div key={good} data-good={good}>
              <dt><ResourceIcon resource={good} size={16} decorative /> {resourceName(lang, good)}</dt>
              <dd>{words.daily} <strong>{massOf(plan.daily[good] ?? 0, lang)}</strong></dd>
              {!renewal && <dd>{words.total} <strong>{massOf(plan.total[good] ?? 0, lang)}</strong></dd>}
              {/* The supply dates count what the store can pay. That part is said only when it is not the whole bill. */}
              {!draft && !renewal && partly(good) && <dd data-testid="school-counted">{words.forecast}{' '}
                <strong>{massOf(plan.charged[good] ?? 0, lang)}</strong></dd>}
            </div>
          ))}
        </dl>
        {!renewal && <p>{words.cover(durationPair(plan.coverDays * GAME_DAY_SECONDS * 1000, scale, lang))}</p>}
        {!told && (!renewal || stop) && <p className={stop ? 'trade-school__idle' : undefined} data-testid="trade-shortage">
          {stop ? words.short(words.wait[lack(stop.goods)],
            until == null || stop.atMs === 0 ? words.now : formatDeadline(lang, until, true))
            : !housed && pupils > 0 ? words.untilCount : words.enough}
        </p>}
        {!renewal && <p className="ls-window-note">{words.estimate}</p>}
      </>}
    </section>
  );
}
