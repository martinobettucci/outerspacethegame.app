/** @spec docs/BACKLOG.md#O2-48 | docs/DESIGN_SYSTEM_APP.md §14.134 | docs/MANUAL_PLAN.md §10.117 */
import { SCHOOL, TRADES, tradeCounts, tradeTargets } from '@atg/shared';
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/**
 * The peoples of a world: who lives here, what each people takes every day, what
 * runs out first, the workshop of the Forged and the order in which silicon is
 * served. Every figure of the world comes from the server. Only the daily needs
 * are read from the shared table, people by people.
 */
import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, CircuitBoard, Hourglass, Users, Wrench } from 'lucide-react';
import { breathesFromStock, CHASSIS_COST, CHASSIS_ORDER_MAX, emptyResidents, foodOrder, headcount, OVERHAUL_COST, PEOPLE_UNIT, PEOPLES,
  residentNeeds, type Climate, type Diner, type People, type SiliconLane } from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { formatMetric, formatPeople, formatWatch, peopleFieldName, weight } from '../i18n/displayUnits';
import { TradeMap } from './TradeMap';
import { mealWords } from '../i18n/mealWords';
import { peopleLabels } from '../i18n/peopleLabels';
import { resourceName } from '../i18n/terms';
import { foodShare } from './FoodValue';
import { PEOPLE_ICONS } from './peopleIcons';
import { ResourceIcon } from './InventoryVisuals';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { ToneIcon } from './SurfaceNotes';
import './colonyPeoples.css';

type Lang = 'en' | 'fr';
export { PEOPLE_ICONS };

export { weight };
/** A price breaks between two goods, never inside one. */
const bill = (lang: Lang, cost: Record<string, number>) =>
  Object.entries(cost).map(([key, tons]) => `${peopleLabels[lang].goods[key as 'silicon']} ${weight(lang, tons)}`.replaceAll(' ', '\u00a0')).join(' · ');
const percent = (lang: Lang, share: number) => formatMetric(lang, Math.round(share * 100), lang === 'fr' ? '%' : '', 0) + (lang === 'fr' ? '' : '%');

/** One line under a population: who lives here. */
export function PeopleMix({ counts, label }: { counts: Record<People, number>; label?: string }) {
  const lang = useLanguage(), words = peopleLabels[lang];
  return (
    <ul className="people-mix" aria-label={label ?? words.mix}>
      {PEOPLES.filter((people) => counts[people] > 0).map((people) => {
        const Icon = PEOPLE_ICONS[people];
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
              {next.now ? words.since : formatWatch(lang, Date.parse(next.at), false)}
            </span>
            <span>{words.effects[next.supply]}</span>
          </> : <span>{words.none}</span>}
        </span>
      </article>
      <div className="colony-peoples__orders">
        <WorkshopDesk planet={planet} lang={lang} busy={busy} send={send} />
        {peoples.silicon && <SiliconDesk key={peoples.silicon.order.join()} silicon={peoples.silicon} planetId={planet.id} lang={lang} busy={busy} send={send} />}
      </div>
      {peoples.trades && <TradeMap key={planet.id} planet={planet} busy={busy} send={send} />}
      {problem !== null && <p role="alert" className="colony-peoples__problem">{problemText(problem, lang)}</p>}
    </section>
  );
}

function PeopleCard({ people, planet, lang }: { people: People; planet: PlanetDetail; lang: Lang }) {
  const words = peopleLabels[lang], { counts, forged } = planet.peoples;
  const census = counts[people], count = headcount(census), Icon = PEOPLE_ICONS[people];
  const daily = residentNeeds({ ...emptyResidents(), [people]: census }, breathesFromStock(planet.climate as Climate), 0);
  const lines = (['food', 'water', 'oxygen', 'cells', 'coolant', 'parts'] as const).filter((key) => daily[key] > 1e-9);
  const rows: [string, string, 'danger' | 'success' | undefined][] = people === 'forged'
    ? [[words.chassis.awake, formatPeople(lang, forged.awake), undefined],
      [words.chassis.standby, formatPeople(lang, forged.standby), forged.standby > 0 ? 'danger' : undefined],
      [words.chassis.worn, formatPeople(lang, census.seniors), undefined],
      [words.parts, percent(lang, forged.maintained), forged.maintained < 0.995 ? 'danger' : 'success']]
    : (['children', 'actives', 'seniors'] as const).map((age) => [words.ages[age], formatPeople(lang, census[age]), undefined]);
  return (
    <article className="hw-block people-card" data-people={people}>
      <div className="hw-block__title"><Icon size={15} aria-hidden /> {words.names[people]}</div>
      {count === 0 ? <p className="ls-window-note">{words.nobody}</p> : <>
        <strong className="ls-stat-tile__value">
          {formatPeople(lang, count)} <small>{percent(lang, planet.population > 0 ? count / planet.population : 0)}</small>
        </strong>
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

function WorkshopDesk({ planet, lang, busy, send }: { planet: PlanetDetail; lang: Lang; busy: boolean; send: Send }) {
  const words = peopleLabels[lang], { capacity, order, overhauls, hold, crew } = planet.peoples.workshop;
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
    </article>
  );
}

function SiliconDesk({ silicon, planetId, lang, busy, send }: {
  silicon: NonNullable<PlanetDetail['peoples']['silicon']>; planetId: string; lang: Lang; busy: boolean; send: Send;
}) {
  const words = peopleLabels[lang], heading = useId();
  const [draft, setDraft] = useState<SiliconLane[]>(silicon.order);
  const changed = draft.some((lane, i) => lane !== silicon.order[i]);
  const reading = (order: readonly SiliconLane[]) => silicon.estimates.find((e) => e.order.every((lane, i) => lane === order[i]))!;
  const now = reading(silicon.order), then = reading(draft);
  const move = (from: number, to: number) => {
    const next = [...draft];
    [next[from], next[to]] = [next[to]!, next[from]!];
    setDraft(next);
  };
  const rows: [string, (e: typeof now) => string][] = [
    [words.estimates.parts, (e) => percent(lang, e.parts)],
    [words.estimates.meals, (e) => weight(lang, Math.max(0, e.mealsPerDay)) + words.perDay],
    [words.estimates.cells, (e) => weight(lang, Math.max(0, e.cellsPerDay)) + words.perDay],
  ];
  return (
    <article className="hw-block" data-testid="silicon-order" aria-labelledby={heading}>
      <div className="hw-block__title" id={heading}><CircuitBoard size={15} aria-hidden /> {words.silicon}</div>
      <p className="ls-window-note">{words.siliconHint}</p>
      <ol className="silicon-lanes">
        {draft.map((lane, i) => (
          <li key={lane}>
            <span>{i + 1}</span>
            <strong>{words.lanes[lane]}</strong>
            <button type="button" className="hw-key" disabled={busy || i === 0} aria-label={words.raise(words.lanes[lane])}
              title={words.raise(words.lanes[lane])} onClick={() => move(i, i - 1)}><ArrowUp size={16} aria-hidden /></button>
            <button type="button" className="hw-key" disabled={busy || i === draft.length - 1} aria-label={words.lower(words.lanes[lane])}
              title={words.lower(words.lanes[lane])} onClick={() => move(i, i + 1)}><ArrowDown size={16} aria-hidden /></button>
          </li>
        ))}
      </ol>
      <table className="silicon-estimate">
        <caption>{words.estimate}</caption>
        <thead><tr><td /><th scope="col">{words.current}</th>{changed && <th scope="col">{words.changed}</th>}</tr></thead>
        <tbody>
          {rows.map(([label, read]) => (
            <tr key={label}><th scope="row">{label}</th><td>{read(now)}</td>
              {changed && <td data-moved={read(now) !== read(then) || undefined}>{read(then)}</td>}</tr>
          ))}
        </tbody>
      </table>
      <p className="ls-window-note" role="status">{silicon.short ? words.siliconShort : words.siliconOk}</p>
      <div className="people-order">
        <button type="button" className="hw-key" disabled={busy || !changed}
          onClick={() => send(() => api.orderSilicon(planetId, draft))}>{words.apply}</button>
        {changed && <button type="button" className="hw-key" disabled={busy} onClick={() => setDraft(silicon.order)}>{words.reset}</button>}
      </div>
    </article>
  );
}
