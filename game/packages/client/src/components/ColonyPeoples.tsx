/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.129 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DESIGN_SYSTEM_APP.md §14.134 | docs/MANUAL_PLAN.md §10.117 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/**
 * The peoples of a world: who lives here, what each people takes every day, what
 * runs out first and the workshop of the Forged. The world figures come from
 * the server and the daily needs from the shared table, people by people.
 */
import { formatDeadline } from '../i18n/devClock';
import { useState } from 'react';
import { Hourglass, Users, Wrench } from 'lucide-react';
import { breathesFromStock, CHASSIS_COST, CHASSIS_ORDER_MAX, emptyResidents, foodOrder, headcount, OVERHAUL_COST, PEOPLE_UNIT, PEOPLES,
  recycleLimit,
  residentNeeds, type Climate, type Diner, type People } from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { formatMetric, formatPeople, formatWatch, peopleFieldName, weight } from '../i18n/displayUnits';
import { SupplyAdvice } from './teamWatch';
import { TradeMap } from './TradeMap';
import { mealWords } from '../i18n/mealWords';
import { peopleLabels } from '../i18n/peopleLabels';
import { resourceName } from '../i18n/terms';
import { foodShare } from './FoodValue';
import { PEOPLE_ICONS } from './peopleIcons';
import { ResourceIcon } from './InventoryVisuals';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { ForgedNotice, ForgedPace, ForgedSplit, worldForged, type ChassisCounts } from './ForgedReading';
import { RecycleReview } from './RecycleReview';
import { ToneIcon } from './SurfaceNotes';
import './colonyPeoples.css';

type Lang = 'en' | 'fr';
export { PEOPLE_ICONS };

export { weight };
/** A price breaks between two goods, never inside one. */
const bill = (lang: Lang, cost: Record<string, number>) =>
  Object.entries(cost).map(([key, tons]) => `${peopleLabels[lang].goods[key as 'silicon']} ${weight(lang, tons)}`.replaceAll(' ', '\u00a0')).join(' · ');
const percent = (lang: Lang, share: number) => formatMetric(lang, Math.round(share * 100), lang === 'fr' ? '%' : '', 0) + (lang === 'fr' ? '' : '%');

/** A census below the total of a world or a passenger list. */
export function PeopleMix({ counts, label, forged }: {
  counts: Record<People, number>; label?: string; forged?: ChassisCounts | null;
}) {
  const lang = useLanguage(), words = peopleLabels[lang];
  return (
    <ul className="people-mix" aria-label={label ?? words.mix}>
      {PEOPLES.filter(people => people === 'forged' && forged
        ? forged.actives + forged.seniors > 0 : counts[people] > 0).map((people) => {
        const Icon = PEOPLE_ICONS[people];
        if (people === 'forged' && forged) return (
          <li key={people} className="people-mix__forged">
            <span><Icon size={14} aria-hidden /> {words.names[people]}</span>
            <ForgedSplit lang={lang} counts={forged} />
          </li>
        );
        return (
          <li key={people}>
            <Icon size={14} aria-hidden /> {words.names[people]} <strong>{formatPeople(lang, counts[people])}</strong>
          </li>
        );
      })}
    </ul>
  );
}
export const countsOf = (census: PlanetDetail['peoples']['counts']): Record<People, number> =>
  ({ human: headcount(census.human), forged: headcount(census.forged), vess: headcount(census.vess) });

/** The surface inspector and Planet stats share one notice. */
export function DeskPeople({ planet, statsOpen, onWorkshop }: {
  planet: PlanetDetail; statsOpen: boolean; onWorkshop?: () => void;
}) {
  const lang = useLanguage();
  const forged = worldForged(planet), day = planet.ageForecast?.movements.forged;
  return <>
    <PeopleMix counts={countsOf(planet.peoples.counts)} forged={forged} />
    {day && headcount(forged) > 0 && <>
      <ForgedPace lang={lang} counts={forged} day={day} />
      <span className="ls-window-note">{peopleLabels[lang].chassis.work}</span>
      {!statsOpen && <ForgedNotice planet={planet} lang={lang} onWorkshop={onWorkshop} />}
    </>}
  </>;
}

export function ColonyPeoples({ planet, onOrdered }: { planet: PlanetDetail; onOrdered?: () => unknown }) {
  const lang = useLanguage(), words = peopleLabels[lang];
  const { peoples } = planet;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const send = async (order: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await order();
      await onOrdered?.();
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  };
  const next = peoples.next;
  const tone = !next ? 'success' : next.now || next.supply === 'oxygen' ? 'danger' : 'warning';
  return (
    <section className="colony-peoples" aria-label={words.title} data-testid="colony-peoples">
      <header>
        <h4><Users size={16} aria-hidden /> {words.title}</h4>
        <p className="ls-window-note">{words.hint}</p>
      </header>
      <div className="ls-demographic-grid">
        {PEOPLES.map((people) => <PeopleCard key={people} people={people} planet={planet} lang={lang} />)}
      </div>
      <article className="ls-survival-alert" data-tone={tone} data-testid="next-shortage">
        <ToneIcon tone={tone} size={16} />
        <span className="ls-survival-alert__body">
          <strong>{words.nextShortage}{next && ` · ${words.goods[next.supply]}`}</strong>
          {next ? <>
            <span className="ls-survival-alert__deadline">
              {next.now ? words.since : formatDeadline(lang, Date.parse(next.at), false)}
            </span>
            <span>{words.effects[next.supply]}</span>
            <SupplyAdvice world={planet} family={next.supply} lang={lang} />
          </> : <span>{words.none}</span>}
        </span>
      </article>
      <WorkshopDesk planet={planet} lang={lang} busy={busy} send={send} onOrdered={onOrdered} />
      {peoples.trades && <TradeMap key={planet.id} planet={planet} busy={busy} send={send} />}
      {problem !== null && <p role="alert" className="colony-peoples__problem">{problemText(problem, lang)}</p>}
    </section>
  );
}

function PeopleCard({ people, planet, lang }: { people: People; planet: PlanetDetail; lang: Lang }) {
  const words = peopleLabels[lang], { counts, forged } = planet.peoples;
  const census = people === 'forged' ? worldForged(planet) : counts[people];
  const count = headcount(census), Icon = PEOPLE_ICONS[people];
  const share = percent(lang, planet.population > 0 ? count / planet.population : 0);
  const daily = residentNeeds({ ...emptyResidents(), [people]: census }, breathesFromStock(planet.climate as Climate), 0);
  const lines = (['food', 'water', 'oxygen', 'cells', 'coolant', 'parts'] as const).filter((key) => daily[key] > 1e-9);
  const rows: [string, string, 'danger' | 'success' | undefined][] = people === 'forged'
    ? [[words.parts, percent(lang, forged.maintained), forged.maintained < 0.995 ? 'danger' : 'success']]
    : (['children', 'actives', 'seniors'] as const).map((age) => [words.ages[age], formatPeople(lang, census[age]), undefined]);
  return (
    <article className="hw-block people-card" data-people={people}>
      <div className="hw-block__title"><Icon size={15} aria-hidden /> {words.names[people]}</div>
      {count === 0 ? <p className="ls-window-note">{words.nobody}</p> : <>
        {people === 'forged' ? <>
          <ForgedSplit lang={lang} counts={census} share={share} standby={forged.awakeShare == null
            ? forged.standby : census.actives * (1 - forged.awakeShare)} />
          {planet.ageForecast && <ForgedPace lang={lang} counts={census} day={planet.ageForecast.movements.forged} />}
        </> : <strong className="ls-stat-tile__value">
          {formatPeople(lang, count)} <small>{share}</small>
        </strong>}
        <dl className="ls-factor-list">
          {rows.map(([label, value, tone]) => <div key={label} data-tone={tone}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div>
          <span className="people-card__daily">{words.daily}</span>
          <ul className="people-card__needs">
            {lines.map((key) => <li key={key}>{key === 'food' ? mealWords[lang].realMeals : words.goods[key]} <strong>{weight(lang, daily[key])}</strong></li>)}
          </ul>
        </div>
        {people !== 'forged' && <PeopleTable people={people} table={planet.peoples.table} need={planet.peoples.needs.meals[people]} ration={daily.food} lang={lang} />}
      </>}
    </article>
  );
}

/** What a people eats now: each food, its tonnes a day and what it is worth for
 * this people, then the real meals received against its ration.
 * @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.117 */
function PeopleTable({ people, table, need, ration, lang }: {
  people: Diner; table: PlanetDetail['peoples']['table']; need: number;
  /** The ration written above, for a whole number of residents. */
  ration: number; lang: Lang;
}) {
  const words = mealWords[lang].desk, served = table.served[people];
  // Under half a percent the line would say that a full ration is short.
  const share = need > 1e-9 ? Math.min(1, served / need) : 1, short = share < 0.995;
  const plate = foodOrder(people).filter((food) => (table.eaten[people][food] ?? 0) > 1e-9);
  return (
    <div className="people-table" data-testid={'table-' + people}>
      <span className="people-card__daily">{words.eats}</span>
      {plate.length === 0 ? <p className="people-table__none">{words.nothing}</p> : (
        <ul className="people-table__foods">
          {plate.map((food) => (
            <li key={food} data-food={food}>
              <ResourceIcon resource={food} size={18} />
              <span>{resourceName(lang, food)}</span>
              <strong>{weight(lang, table.eaten[people][food]!)}</strong>
              <small>{words.worth(foodShare(lang, food, people))}</small>
            </li>
          ))}
        </ul>
      )}
      <dl className="ls-factor-list">
        <div data-tone={short ? 'danger' : 'success'}>
          <dt>{words.served}</dt><dd>{weight(lang, ration * share)} / {weight(lang, ration)}</dd>
        </div>
      </dl>
    </div>
  );
}

type Send = (order: () => Promise<unknown>) => void;

function WorkshopDesk({ planet, lang, busy, send, onOrdered }: {
  planet: PlanetDetail; lang: Lang; busy: boolean; send: Send; onOrdered?: () => unknown;
}) {
  const words = peopleLabels[lang], { capacity, order, overhauls, hold, crew, recycle } = planet.peoples.workshop;
  // Under one in two hundred the share would read as nothing.
  const overhaulShare = capacity > 0 && overhauls / capacity >= 0.005 ? overhauls / capacity : null;
  const [entry, setEntry] = useState('10');
  const count = Number(entry), valid = entry !== '' && Number.isInteger(count) && count > 0 && count <= CHASSIS_ORDER_MAX;
  // Who does the work and what it waits for are two sentences: both can be true.
  const best = formatPeople(lang, crew.best);
  const staffing = crew.state === 'best' ? null : crew.state === 'none' ? words.hold.workshop
    : crew.state === 'empty' ? words.crew.empty(best) : words.crew[crew.state](formatPeople(lang, crew.crew), best);
  const waiting = capacity === 0 || hold === null || hold === 'workshop' ? null
    : hold === 'room' ? words.hold.room : words.hold.stock(words.goods[hold as 'silicon']);
  return (
    <article className="hw-block" data-testid="forged-workshop">
      <div className="hw-block__title"><Wrench size={15} aria-hidden /> {words.workshop}</div>
      <p className="ls-window-note">{words.workshopHint}</p>
      <dl className="ls-factor-list">
        <div><dt>{words.capacity}</dt><dd>{formatPeople(lang, capacity, 3)}</dd></div>
        <div><dt>{words.waiting}</dt><dd>{formatPeople(lang, order, 3)}</dd></div>
        {recycle.order > 0 && <div><dt>{words.recycling}</dt><dd>{formatPeople(lang, recycle.order, 3)}</dd></div>}
        <div><dt>{words.buildCost}</dt><dd>{bill(lang, CHASSIS_COST)}</dd></div>
        <div><dt>{words.overhaulCost}</dt><dd>{bill(lang, OVERHAUL_COST)}</dd></div>
      </dl>
      {staffing && <p className="ls-window-note people-hold"><Users size={14} aria-hidden /> {staffing}</p>}
      {overhaulShare !== null && <p className="ls-window-note people-hold">
        <Wrench size={14} aria-hidden /> {words.overhaulShare(percent(lang, overhaulShare))}</p>}
      {waiting && <p className="ls-window-note people-hold"><Hourglass size={14} aria-hidden /> {waiting}</p>}
      <div className="people-order">
        <label className="ls-field">
          <span>{words.toBuild}</span>
          <span className="people-field">
            <input className="ls-input" type="number" min={1} max={CHASSIS_ORDER_MAX} step={1} value={entry}
              aria-label={peopleFieldName(lang, words.toBuild)} aria-invalid={!valid} onChange={(e) => setEntry(e.target.value)} />
            <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
          </span>
        </label>
        <button type="button" className="hw-key" disabled={busy || !valid || capacity === 0}
          onClick={() => send(() => api.orderChassis(planet.id, count))}>{words.order}</button>
        {order > 0 && <button type="button" className="hw-key" disabled={busy}
          onClick={() => send(() => api.orderChassis(planet.id, 0))}>{words.stopOrder}</button>}
      </div>
      <RecycleOrder planet={planet} lang={lang} busy={busy} send={send} onOrdered={onOrdered} />
    </article>
  );
}

/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171
 * The number of Forged to recycle, reviewed before the order. */
function RecycleOrder({ planet, lang, busy, send, onOrdered }: {
  planet: PlanetDetail; lang: Lang; busy: boolean; send: Send; onOrdered?: () => unknown;
}) {
  const words = peopleLabels[lang], { capacity, recycle } = planet.peoples.workshop;
  const [entry, setEntry] = useState('10');
  const [asked, setAsked] = useState<number | null>(null);
  const count = Number(entry), valid = entry !== '' && Number.isInteger(count) && count > 0 && count <= CHASSIS_ORDER_MAX;
  const forged = worldForged(planet);
  if (forged.actives + forged.seniors <= 0 && recycle.order <= 0) return null;
  return (
    <div className="people-order" data-testid="recycle-order">
      <label className="ls-field">
        <span>{words.toRecycle}</span>
        <span className="people-field">
          <input className="ls-input" type="number" min={1} max={CHASSIS_ORDER_MAX} step={1} value={entry}
            aria-label={peopleFieldName(lang, words.toRecycle)} aria-invalid={!valid} onChange={(e) => setEntry(e.target.value)} />
          <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
        </span>
      </label>
      <button type="button" className="hw-key" data-destroys="true"
        disabled={busy || !valid || capacity === 0 || recycleLimit(forged, planet.population) <= 0}
        onClick={() => setAsked(count)}>{words.recycle}</button>
      {recycle.order > 0 && <button type="button" className="hw-key" disabled={busy}
        onClick={() => send(() => api.orderRecycle(planet.id, 0))}>{words.stopRecycle}</button>}
      {asked !== null && <RecycleReview planet={planet} count={asked} onOrdered={onOrdered} close={() => setAsked(null)} />}
    </div>
  );
}
