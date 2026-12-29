/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-107 | docs/BACKLOG.md#O5-39 | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.190 | docs/MANUAL_PLAN.md §10.168 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §§14.117, 14.134 | docs/MANUAL_PLAN.md §10.117 */
/** The panel of a Forged workshop: its work for the day, what a Forged costs and
 * the order of new ones. */
import { useState } from 'react';
import { Hourglass, Users, Wrench } from 'lucide-react';
import { CHASSIS_COST, CHASSIS_ORDER_MAX, OVERHAUL_COST, PEOPLE_UNIT } from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { formatPeople, peopleFieldName, weight } from '../i18n/displayUnits';
import { peopleLabels } from '../i18n/peopleLabels';
import { problemText } from '../i18n/problems';
import { percentText } from '../i18n/tradeLabels';
import { useWorldOrder } from './useWorldOrder';
import '../styles/station-windows.css';
import './workshopDesk.css';

type Lang = 'en' | 'fr';
/** A price breaks between two goods, never inside one. */
const bill = (lang: Lang, cost: Record<string, number>) =>
  Object.entries(cost).map(([key, tons]) => `${peopleLabels[lang].goods[key as 'silicon']} ${weight(lang, tons)}`.replaceAll(' ', '\u00a0')).join('\u00a0· ');

export function WorkshopDesk({ planet, lang, onOrdered }: {
  planet: PlanetDetail; lang: Lang;
  /** Read the world again after the order. */
  onOrdered?: () => unknown;
}) {
  const { busy, problem, send } = useWorldOrder(onOrdered);
  const words = peopleLabels[lang], { capacity, order, overhauls, hold, crew } = planet.peoples.workshop;
  // Under one in two hundred the share would read as nothing.
  const overhaulShare = capacity > 0 && overhauls / capacity >= 0.005 ? overhauls / capacity : null;
  const [entry, setEntry] = useState('10');
  const count = Number(entry), valid = entry !== '' && Number.isInteger(count) && count > 0 && count <= CHASSIS_ORDER_MAX;
  // Who does the work and what it waits for are two sentences: both can be true.
  const best = formatPeople(lang, crew.best);
  const staffing = crew.state === 'best' || crew.state === 'none' ? null
    : crew.state === 'empty' ? words.crew.empty(best) : words.crew[crew.state](formatPeople(lang, crew.crew), best);
  const waiting = capacity === 0 || hold === null || hold === 'workshop' ? null
    : hold === 'room' ? words.hold.room : words.hold.stock(words.goods[hold as 'silicon']);
  return (
    <section className="ls-section workshop-desk" aria-label={words.workshop} data-testid="workshop-desk" data-use-target="workshop">
      <div className="ls-section-heading"><Wrench size={14} aria-hidden /> {words.workshop}</div>
      <p className="ls-window-note">{words.workshopHint}</p>
      <dl className="ls-factor-list">
        <div><dt>{words.capacity}</dt><dd>{formatPeople(lang, capacity, 3)}</dd></div>
        <div><dt>{words.waiting}</dt><dd>{formatPeople(lang, order, 3)}</dd></div>
        <div><dt>{words.buildCost}</dt><dd>{bill(lang, CHASSIS_COST)}</dd></div>
        <div><dt>{words.overhaulCost}</dt><dd>{bill(lang, OVERHAUL_COST)}</dd></div>
      </dl>
      {staffing && <p className="ls-window-note workshop-desk__hold"><Users size={14} aria-hidden /> {staffing}</p>}
      {overhaulShare !== null && <p className="ls-window-note workshop-desk__hold">
        <Wrench size={14} aria-hidden /> {words.overhaulShare(percentText(lang, Math.round(overhaulShare * 100)))}</p>}
      {waiting && <p className="ls-window-note workshop-desk__hold"><Hourglass size={14} aria-hidden /> {waiting}</p>}
      <div className="workshop-desk__order">
        <label className="ls-field">
          <span>{words.toBuild}</span>
          <span className="people-field">
            <input className="ls-input" type="number" min={1} max={CHASSIS_ORDER_MAX} step={1} value={entry}
              aria-label={peopleFieldName(lang, words.toBuild)} aria-invalid={!valid} onChange={(e) => setEntry(e.target.value)} />
            <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
          </span>
        </label>
        <button type="button" className="hw-key" data-use-key disabled={busy || !valid || capacity === 0}
          onClick={() => send(() => api.orderChassis(planet.id, count))}>{words.order}</button>
        {order > 0 && <button type="button" className="hw-key" disabled={busy}
          onClick={() => send(() => api.orderChassis(planet.id, 0))}>{words.stopOrder}</button>}
      </div>
      {problem !== null && <p role="alert" className="order-problem">{problemText(problem, lang)}</p>}
    </section>
  );
}
