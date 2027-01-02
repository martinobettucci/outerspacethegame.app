/** @spec docs/BACKLOG.md#O1-59 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.134 | docs/MANUAL_PLAN.md §10.117 */
/** The panel of a Forged workshop: its work for the day, what a Forged costs, the
 * order of new ones and the number to take apart. */
import { useState } from 'react';
import { Hourglass, Users, Wrench } from 'lucide-react';
import { CHASSIS_COST, CHASSIS_ORDER_MAX, OVERHAUL_COST, PEOPLE_UNIT } from '@atg/shared';
import { canRecycle, RECYCLE_DEFAULT } from './orderRules';
import { api, type PlanetDetail } from '../api';
import { formatPeople, peopleFieldName, weight } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { problemText } from '../i18n/problems';
import { percentText } from '../i18n/tradeLabels';
import { censusOf } from './colonyCensus';
import { PanelBlock } from './panel/PanelBlock';
import { RecycleReview } from './RecycleReview';
import { useWorldOrder } from './useWorldOrder';
import '../styles/station-windows.css';
import './workshopDesk.css';

type Lang = 'en' | 'fr';
/** A price breaks between two goods, never inside one. */
const bill = (lang: Lang, cost: Record<string, number>) =>
  Object.entries(cost).map(([key, tons]) => `${peopleLabels[lang].goods[key as 'silicon']} ${weight(lang, tons)}`.replaceAll(' ', '\u00a0')).join('\u00a0· ');

/** One number of Forged, in thousands, typed before its key. */
function ForgedCount({ name, lang, value, onValue }: { name: string; lang: Lang; value: string; onValue: (text: string) => void }) {
  return (
    <label className="ls-field">
      <span>{name}</span>
      <span className="people-field">
        <input className="ls-input" type="number" min={1} max={CHASSIS_ORDER_MAX} step={1} value={value}
          aria-label={peopleFieldName(lang, name)} aria-invalid={!wholeOrder(value)} onChange={(e) => onValue(e.target.value)} />
        <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
      </span>
    </label>
  );
}
const wholeOrder = (text: string) => {
  const count = Number(text);
  return text !== '' && Number.isInteger(count) && count > 0 && count <= CHASSIS_ORDER_MAX ? count : null;
};

export function WorkshopDesk({ planet, lang, onOrdered }: {
  planet: PlanetDetail; lang: Lang;
  /** Read the world again after the order. */
  onOrdered?: () => unknown;
}) {
  const { busy, problem, send } = useWorldOrder(onOrdered);
  const words = peopleLabels[lang], { capacity, order, overhauls, hold, crew, recycle } = planet.peoples.workshop;
  // Under one in two hundred the share would read as nothing.
  const overhaulShare = capacity > 0 && overhauls / capacity >= 0.005 ? overhauls / capacity : null;
  const [entry, setEntry] = useState('10');
  const count = wholeOrder(entry);
  const [parting, setParting] = useState(String(RECYCLE_DEFAULT));
  const [asked, setAsked] = useState<number | null>(null);
  const leaving = wholeOrder(parting), forged = censusOf(planet).forged;
  // Who does the work and what it waits for are two sentences: both can be true.
  const staffing = crew.state === 'best' || crew.state === 'none' ? null : words.crew[crew.state];
  const waiting = capacity === 0 || hold === null || hold === 'workshop' ? null
    : hold === 'room' ? words.hold.room : words.hold.stock(words.goods[hold as 'silicon']);
  return (
    <PanelBlock id="forged" icon={Wrench} target="workshop" warn={!!waiting} figure={order > 0 && formatPeople(lang, order, 3)}>
      <div className="workshop-desk" data-testid="workshop-desk">
      <p className="ls-window-note">{words.workshopHint}</p>
      <dl className="ls-factor-list">
        <div><dt>{words.capacity}</dt><dd>{formatPeople(lang, capacity, 3)}</dd></div>
        <div><dt>{words.waiting}</dt><dd>{formatPeople(lang, order, 3)}</dd></div>
        {recycle.order > 0 && <div><dt>{words.recycling}</dt><dd>{formatPeople(lang, recycle.order, 3)}</dd></div>}
        <div><dt>{words.buildCost}</dt><dd>{bill(lang, CHASSIS_COST)}</dd></div>
        <div><dt>{words.overhaulCost}</dt><dd>{bill(lang, OVERHAUL_COST)}</dd></div>
      </dl>
      {staffing && <p className="ls-window-note workshop-desk__hold"><Users size={14} aria-hidden /> {staffing}</p>}
      {overhaulShare !== null && <p className="ls-window-note workshop-desk__hold">
        <Wrench size={14} aria-hidden /> {words.overhaulShare(percentText(lang, Math.round(overhaulShare * 100)))}</p>}
      {waiting && <p className="ls-window-note workshop-desk__hold"><Hourglass size={14} aria-hidden /> {waiting}</p>}
      <div className="workshop-desk__order" data-room-desk="forged">
        <ForgedCount name={words.toBuild} lang={lang} value={entry} onValue={setEntry} />
        <button type="button" className="ls-button" data-use-key disabled={busy || count === null || capacity === 0}
          onClick={() => count !== null && send(() => api.orderChassis(planet.id, count))}>{words.order}</button>
        {order > 0 && <button type="button" className="ls-button" disabled={busy}
          onClick={() => send(() => api.orderChassis(planet.id, 0))}>{words.stopOrder}</button>}
      </div>
      {(forged.actives + forged.seniors > 0 || recycle.order > 0) && <div className="workshop-desk__order" data-testid="recycle-order" data-room-desk="recycle" data-use-target="recycle">
        <ForgedCount name={words.toRecycle} lang={lang} value={parting} onValue={setParting} />
        <button type="button" className="ls-button ls-button--danger"
          data-use-key disabled={busy || leaving === null || !canRecycle(capacity, forged, planet.population)}
          onClick={() => setAsked(leaving)}>{words.recycle}</button>
        {recycle.order > 0 && <button type="button" className="ls-button" disabled={busy}
          onClick={() => send(() => api.orderRecycle(planet.id, 0))}>{words.stopRecycle}</button>}
      </div>}
      {asked !== null && <RecycleReview planet={planet} count={asked} onOrdered={onOrdered} close={() => setAsked(null)} />}
      {problem !== null && <p role="alert" className="order-problem">{problemText(problem, lang)}</p>}
      </div>
    </PanelBlock>
  );
}
