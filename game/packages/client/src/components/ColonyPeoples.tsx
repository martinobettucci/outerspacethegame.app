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
import { ArrowDown, ArrowUp, CircuitBoard, Hourglass, Sprout, User, Users, Wrench, type LucideIcon } from 'lucide-react';
import { breathesFromStock, CHASSIS_COST, CHASSIS_ORDER_MAX, emptyResidents, headcount, OVERHAUL_COST, PEOPLE_UNIT, PEOPLES,
  residentNeeds, type Climate, type People, type SiliconLane } from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { formatMetric, formatPeople, formatWatch, peopleFieldName } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { problemText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { ToneIcon } from './SurfaceNotes';
import './colonyPeoples.css';

type Lang = 'en' | 'fr';
export const PEOPLE_ICONS: Record<People, LucideIcon> = { human: User, forged: CircuitBoard, vess: Sprout };

/** Small amounts read in kilograms, large ones in tonnes. */
export function weight(lang: Lang, tons: number): string {
  if (tons >= 1) return formatMetric(lang, tons, 'T', tons >= 100 ? 0 : 1);
  const kg = Math.round(tons * 10_000) / 10;
  return formatMetric(lang, kg, 'kg', kg < 10 && !Number.isInteger(kg) ? 1 : 0);
}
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
      {peoples.trades && <TradeSchool key={planet.id+JSON.stringify(peoples.trades.target)} planet={planet} busy={busy} send={send} />}
      {problem !== null && <p role="alert" className="colony-peoples__problem">{problemText(problem, lang)}</p>}
    </section>
  );
}

function PeopleCard({ people, planet, lang }: { people: People; planet: PlanetDetail; lang: Lang }) {
  const words = peopleLabels[lang], { counts, forged, vessEmergency, needs } = planet.peoples;
  const census = counts[people], count = headcount(census), Icon = PEOPLE_ICONS[people];
  const daily = residentNeeds({ ...emptyResidents(), [people]: census }, breathesFromStock(planet.climate as Climate), 0);
  const lines = (['food', 'cultured', 'water', 'oxygen', 'cells', 'coolant', 'parts'] as const).filter((key) => daily[key] > 1e-9);
  const hungry = people === 'vess' && planet.clockDeadlines.cultured !== undefined;
  const rows: [string, string, 'danger' | 'success' | undefined][] = people === 'forged'
    ? [[words.chassis.awake, formatPeople(lang, forged.awake), undefined],
      [words.chassis.standby, formatPeople(lang, forged.standby), forged.standby > 0 ? 'danger' : undefined],
      [words.chassis.worn, formatPeople(lang, census.seniors), undefined],
      [words.parts, percent(lang, forged.maintained), forged.maintained < 0.995 ? 'danger' : 'success']]
    : (['children', 'actives', 'seniors'] as const).map((age) => [words.ages[age], formatPeople(lang, census[age]), undefined]);
  if (people === 'vess' && needs.cultured > 0) rows.push([words.diet, hungry ? words.dietNone
    : vessEmergency > 0.005 ? words.dietEmergency(percent(lang, vessEmergency)) : words.dietMeals,
  hungry || vessEmergency > 0.005 ? 'danger' : 'success']);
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
            {lines.map((key) => <li key={key}>{words.goods[key]} <strong>{weight(lang, daily[key])}</strong></li>)}
          </ul>
        </div>
      </>}
    </article>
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
    [words.estimates.meals, (e) => percent(lang, e.meals)],
    [words.estimates.emergency, (e) => percent(lang, e.emergency)],
    [words.estimates.cells, (e) => weight(lang, Math.max(0, e.cellsPerDay)) + words.perDay],
  ];
  return (
    <article className="hw-block" data-testid="silicon-order" aria-labelledby={heading}>
      <div className="hw-block__title" id={heading}><CircuitBoard size={15} aria-hidden /> {words.silicon}</div>
      <p className="ls-window-note">{words.siliconHint(weight(lang, silicon.floorT))}</p>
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

function TradeSchool({planet,busy,send}:{planet:PlanetDetail;busy:boolean;send:Send}) {
  const lang=useLanguage(), fr=lang==='fr';
  const names=fr ? {civilian:'Civils',engineer:'Ingénieurs',medic:'Médecins',official:'Fonctionnaires',soldier:'Soldats'}
    : {civilian:'Civilians',engineer:'Engineers',medic:'Medics',official:'Officials',soldier:'Soldiers'};
  const roll=planet.peoples.trades!;
  const active=tradeCounts(roll.active,planet.pyramid.actives), senior=tradeCounts(roll.senior,planet.pyramid.seniors);
  const [target,setTarget]=useState(roll.target??tradeCounts({},100));
  const valid=tradeTargets(target), total=TRADES.reduce((n,k)=>n+target[k],0);
  const goal=fr?'Part visée':'Target share';
  const effects=fr ? {civilian:'Tous les travaux',engineer:'Extraction plus rapide',medic:'Plus de vivres et de médicaments',official:'Plus d’acier et d’eau',soldier:'Plus de piles'}
    : {civilian:'Every job',engineer:'Faster mining',medic:'More food and medicine',official:'More steel and water',soldier:'More fuel cells'};
  const housed=planet.buildings.some(b=>b.key==='residential' && b.status==='active');
  return <article className="hw-block trade-school" data-testid="trade-school">
    <h4>{fr?'Métiers':'Trades'}</h4>
    <p className="ls-window-note">{fr?`Formation dans les logements · ${SCHOOL.days} jour de jeu sans tenir son poste · acier léger pour ${formatPeople(lang,1)} formés : `:
      `Training in housing · ${SCHOOL.days} game day away from work · light steel per ${formatPeople(lang,1)} trained: `}{weight(lang,SCHOOL.kg/1000)}</p>
    {!housed && <p className="ls-window-note trade-school__idle" role="status">{fr?'Aucun logement en service : personne ne peut être formé.':'No housing in service: nobody can be trained.'}</p>}
    {TRADES.map(k=><label key={k}>
      <span><strong>{names[k]} · {formatPeople(lang,active[k])}</strong><br/>
        {effects[k]}<br/>
        {fr?'Retraite':'Retired'} {formatPeople(lang,senior[k])}
        {k!=='civilian' && <> · {fr?'En formation':'Training'} {formatPeople(lang,roll.training?.[k]??0)}</>}
      </span>
      <span>{goal} %<input className="ls-input" aria-label={`${names[k]} · ${goal} %`} type="number" min={0} max={100} step={1}
        value={Number.isNaN(target[k])?'':target[k]} onChange={e=>setTarget({...target,[k]:e.target.valueAsNumber})}/></span>
    </label>)}
    <div className="people-order"><span role="status">{Number.isFinite(total)?formatMetric(lang,total,'%',0):'—'} / 100 %</span>
      <button className="hw-key" type="button" disabled={busy||!valid} onClick={()=>send(()=>api.orderTrades(planet.id,target))}>
        {fr?'Fixer les parts':'Set shares'}</button></div>
  </article>;
}
