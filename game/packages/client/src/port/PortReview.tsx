/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.142, 14.156 | docs/MANUAL_PLAN.md §10.133 */
import { ResourceIcon } from '../components/InventoryVisuals';
import { durationPair, useTimeBasis } from '../hooks/durations';
import { orderWords } from '../i18n/orderWorks';
import { takeAtPace } from '../unlock/WorksPrice';
import { tonnes } from '../unlock/unlockCopy';
import { useEffect, useId, useRef, useState } from 'react';
import { PenLine, TriangleAlert } from 'lucide-react';
import {
  GAME_DAY_SECONDS, portRepairMs, steelChoices, type ResourceId,
  EXCHANGE_MIN_T, FOODS, isPortProvision, isStarFuel, KG_PER_TONNE, PORT_LEAVE_HOURS, portLineDue, portPreview, validExchangeQuantity, validPortCharge,
  type FoodId, type PortBoard, type PortOrder, type PortTill, type StarFuel,
} from '@atg/shared';
import type { ShipView } from '../api';
import { requestId } from '../hooks/requestId';
import { routeValue } from '../i18n/issuedNames';
import { kgText, storedKg, wholeGramRoom } from './kilograms';
import { FuelTender } from '../payment/FuelTender';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { reviewFuel, useFuelGuard, useFuelTender } from '../payment/tender';
import {
  available, chosenFood, decimal, dwell, linesFor, maximum, onSite, shipName, takesBerth, till,
  useCounter, type Choice, type FuelChoices, type Visit,
} from './counter';

type Part = ReturnType<typeof portPreview> & { before: PortTill };

function PaymentLine({ board, entry, fuel, pick, guard, approval }: {
  guard: ReturnType<typeof useFuelGuard>; approval: { key?: string; change: (key?: string) => void };
  board: PortBoard; entry: Part; fuel?: StarFuel; pick: (fuel: StarFuel) => void;
}) {
  const { t, serviceName, quantity, material, price, each, mass } = useCounter();
  const { line, before, parts } = entry;
  const { resource } = line.price;
  const due = portLineDue(line);
  const tender = useFuelTender({ bodyId: board.bodyId, resource, dueT: due, rates: board.rates?.[resource], mass,
    service: true, guard, approval, buying: isStarFuel(line.service) ? line.service : undefined,
    purse: { cargo: before.cargo, tank: { fuel: before.tank, units: before.tankT } }, selection: { fuel, pick } });
  return <section className="hw-block port-payment">
    <h3 className="hw-block__title">{serviceName(line.service)} · {quantity(line.service, line.quantity)}</h3>
    <dl>
      <div><dt>{t.cost}</dt><dd>{price(line.service, line.price)} · {each(line.service)}</dd></div>
      {due > 0 && <div><dt>{t.due}</dt><dd>{material(resource, due)}</dd></div>}
      {parts.goodT > 0 && <div><dt>{t.fromHold}</dt><dd>{material(resource, parts.goodT)}</dd></div>}
    </dl>
    <FuelTender tender={tender} />
    {tender.signature && <p>{t.maximum(mass(tender.signature.maxT))}</p>}
    {tender.reason && <p className="port-note">{tender.reason}</p>}
  </section>;
}

/** The stock and reserve are private. Show both full prices, not their sum. */
function DockSteel({ points, maxHp, rate }: { points: number; maxHp: number; rate: number }) {
  const { t, lang, resourceName } = useCounter();
  const scale = useTimeBasis();
  const day = GAME_DAY_SECONDS * 1000 / (scale ?? 1);
  const total = portRepairMs(points, maxHp, rate, day);
  return <section className="hw-block order-quote" data-part="dock-steel">
    <h3 className="hw-block__title">{t.metals}</h3>
    <p>{durationPair(total * (scale ?? 1), scale, lang)}</p>
    <p>{orderWords[lang].steel}</p>
    <ul className="unlock-bill">
      {steelChoices(points, {}).menus.map(price => {
        const good = Object.keys(price)[0] as ResourceId;
        const amount = price[good]! / 1e6;
        return <li key={good}>
          <ResourceIcon resource={good} size={26} decorative />
          <span>{resourceName(good)}</span><strong>{tonnes(amount, lang)}</strong>
          <small>{takeAtPace(amount * day / total, total, day, lang)}</small>
        </li>;
      })}
    </ul>
  </section>;
}

type Props = {
  board: PortBoard; ship: ShipView; fleet: ShipView[]; visit: Visit; action: Choice;
  cancel: () => void; submit: (bill: PortOrder) => void; busy: boolean;
};

export function PortReview({ board, ship, fleet, visit, action, cancel, submit, busy }: Props) {
  const { t, number, lang, resourceName, parcel, quantity } = useCounter();
  const cancelKey = useRef<HTMLButtonElement>(null);
  const payers = [ship, ...fleet.filter(other => other.id !== ship.id && other.hullCategory !== 'probe' &&
    onSite(other, board.bodyId) && other.status !== 'warehoused' && !other.custody)];
  const [payerId, choose] = useState(ship.id);
  const payer = payers.find(p => p.id === payerId);
  const [choices, setChoices] = useState<FuelChoices>({});
  const [exceptions, allow] = useState<Record<string, string | undefined>>({});
  const [food, pickFood] = useState<FoodId>(() => chosenFood(ship));
  const [ref, setRef] = useState(() => requestId());
  const days = action === 'parking' || action === 'landing';
  const askAmount = action !== 'crew' && (action !== 'landing' ||
    (takesBerth(ship) && board.prices.berth.unitT > 0));
  const byMass = isPortProvision(action);
  const field = useId(), help = useId();
  const room = action === 'crew' ? 1 : maximum(ship, board, action);
  const cap = byMass ? wholeGramRoom(room) : room;
  const amountText = (n: number) => byMass ? kgText(n, lang) : routeValue(n, lang);
  const [input, write] = useState(() => amountText(Math.min(byMass ? 1 / KG_PER_TONNE : 1, cap)));
  const amount = !askAmount ? 1 : byMass ? storedKg(input) : decimal(input);
  const valid = validExchangeQuantity(amount) && amount <= cap && (!days || Number.isInteger(amount));
  const lines = valid ? linesFor(board, ship, action, amount, food) : [];
  const allowed = action === 'crew' ? lines.length > 0 : visit.freight
    ? board.parking && !board.excluded : available(ship, board, action);
  const fits = lines.every(validPortCharge);
  const parts: Part[] = [];
  let left = till(payer ?? ship);
  for (const line of lines) {
    const rates = board.rates?.[line.price.resource];
    if (!rates) break;
    const entry = portPreview(line, rates, left, choices[line.service]);
    parts.push({ ...entry, before: left });
    left = entry.left;
  }
  const needsFuel = parts.some(p => p.parts.replacedT > 0);
  const guard = useFuelGuard(needsFuel ? payer?.id : undefined);
  const limits = fuelLimitLabels[lang];
  let pending = false;
  for (const { line, before, parts: split } of parts) {
    if (!line.fuel || !guard.guard || split.shortT) continue;
    const bill = reviewFuel(guard.guard, before.cargo, before.tankT, line.price.resource,
      { fuel: line.fuel.resource, rate: line.rate!, parts: split }, true);
    if (!bill.needsConsent) continue;
    if (exceptions[line.service] === bill.key) line.fuel.cross = bill.crossed;
    else pending = true;
  }
  const funded = !!payer && lines.length === parts.length && parts.every(p => p.ready);
  const problem = !payer ? t.gone : !allowed ? t.stop : !valid || !fits ? t.invalid
    : guard.loading ? limits.reading : guard.failed ? limits.failed : pending ? limits.confirm : !funded ? t.missing : '';
  const label = days ? t.days : action === 'repair' ? t.points : isStarFuel(action) ? t.units : t.kilograms;
  const delivered = isStarFuel(action) && payer?.id === ship.id && valid ? amount : 0;
  const remaining = left.tankT + delivered;
  const hasMeals = FOODS.some(good => available(ship, board, good));
  const reset = () => { setRef(requestId()); setChoices({}); allow({}); };
  useEffect(() => {
    reset();
    cancelKey.current?.focus();
  }, [board]);
  function sign() {
    if (busy || problem || !payer) return;
    submit({ ref, payerId: payer.id, hostId: board.hostId, bodyId: board.bodyId, ally: board.ally,
      lines: parts.map(p => p.line), ...(visit.freight && { freightId: visit.freight.id }) });
  }

  return <div className="port-review">
    <div className="port-actions">
      <button type="button" className="hw-key" ref={cancelKey} disabled={busy} onClick={cancel}>{t.cancel}</button>
      <h3>{t.review}</h3>
    </div>
    <p>{t.receivedBy} · <strong>{shipName(visit.freight ?? ship)}</strong></p>
    <fieldset className="port-form" disabled={busy}>
      {askAmount && <div className="port-quantity">
        <label htmlFor={field}>{label}</label>
        <span className="port-number">
          <input id={field} className="port-amount" aria-invalid={!valid || !fits}
            aria-describedby={byMass || !valid || !fits ? help : undefined} inputMode={days ? 'numeric' : 'decimal'} autoComplete="off"
            value={input} onChange={e => { write(e.target.value); reset(); }} />
          <button type="button" className="hw-key" onClick={() => { write(amountText(cap)); reset(); }}>
            {t.maximum(byMass ? quantity(action, cap) : number(cap))}
          </button>
        </span>
        {(byMass || !valid || !fits) && <small id={help} className={valid && fits ? undefined : 'port-note'}>
          {byMass && !valid ? t.range(number(EXCHANGE_MIN_T * KG_PER_TONNE), number(cap * KG_PER_TONNE))
            : (!valid || !fits) && t.invalid} {byMass && t.gram}
        </small>}
      </div>}
      {action === 'crew' && hasMeals && <label>{t.food}
        <select value={food} onChange={e => { pickFood(e.target.value as FoodId); reset(); }}>
          {FOODS.map(good => <option key={good} value={good}>{resourceName(good)}</option>)}
        </select>
      </label>}
      <label>{t.payer}
        <select className="port-payer" value={payerId} onChange={e => { choose(e.target.value); reset(); }}>
          {payers.map(p => <option key={p.id} value={p.id}>{shipName(p)}</option>)}
        </select>
      </label>
    </fieldset>
    {action === 'landing' && <p>{t.limit(number(dwell(board, ship)))}</p>}
    {days && askAmount && <p>{t.visit} {action === 'parking' ? t.parkEnd : t.berthEnd(number(PORT_LEAVE_HOURS))}</p>}
    {action === 'repair' && <>
      <p>{t.advanced}</p>
      {valid && !!board.repairRate && <DockSteel points={amount} maxHp={ship.hull.maxHp} rate={board.repairRate} />}
    </>}
    {valid && action !== 'crew' && !days && <p>{t.line} · {quantity(action, amount)}</p>}
    <fieldset className="port-lines" disabled={busy}>
      {parts.map(entry => {
        const key = entry.line.service;
        return <PaymentLine key={key} board={board} entry={entry} fuel={choices[key]}
          guard={guard} approval={{ key: exceptions[key], change: value => allow(prev => ({ ...prev, [key]: value })) }}
          pick={fuel => { setRef(requestId()); allow({}); setChoices(prev => ({ ...prev, [key]: fuel })); }} />;
      })}
    </fieldset>
    {payer && <section className="hw-block port-left">
      <h3 className="hw-block__title">{shipName(payer)}</h3>
      <dl>
        <div><dt>{t.hold}</dt><dd>{parcel(left.cargo, t.empty)}</dd></div>
        <div><dt>{t.tank}</dt><dd>{number(remaining)} {t.fuelUnit} · {resourceName(left.tank)}</dd></div>
      </dl>
      <meter min={0} max={Math.max(payer.tankU, EXCHANGE_MIN_T)} value={remaining} aria-label={t.tank} />
      <p>{t.route}</p>
    </section>}
    {action === 'repair' && valid && <p className="works-short-soon port-note" role="note">
      <TriangleAlert size={16} aria-hidden /> {t.waits}
    </p>}
    {problem && (!askAmount || problem !== t.invalid) && <p role="status" className="port-note">{problem}</p>}
    <div className="port-actions">
      <button type="button" disabled={busy || !!problem} className="hw-key port-sign" onClick={sign}>
        <PenLine size={17} aria-hidden />{busy ? t.signing : t.sign}
      </button>
    </div>
  </div>;
}
