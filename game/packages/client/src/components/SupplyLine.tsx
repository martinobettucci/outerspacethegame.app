/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/DIPLOMACY.md §1–7 | docs/EXCHANGE.md §1–8 | docs/COMBAT.md §1–8 */
import { resourceName } from '../i18n/terms';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { projectedBalance, TransferAdvice } from '../exchange/TransferAdvice';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { supplyNoun } from '../watch/crewReserves';
import { useState } from 'react';
import { ArrowRight, Fuel, Truck } from 'lucide-react';
import {
  containersUsedTotal,
  isExchangeResource,
  validExchangeQuantity,
  insideServiceRange,
  reserveGauge,
  SERVICE_POSITIONS,
  innatePriceMult,
  type ResourceId,
} from '@atg/shared';
import { api, type ApiError, type ShipView } from '../api';
import { Analog, Indicator, Switch } from './Hardware';
import { ResourceIcon } from './InventoryVisuals';
import { useDialogFocus } from './useDialogFocus';
import { createPortal } from 'react-dom';
import { routeValue } from '../i18n/issuedNames';
import { drawnFigure } from '../i18n/engravings';

const precise = (n: number) => String(Number(n.toFixed(6)));
const shown = (n: number, lang: 'en' | 'fr') => routeValue(Number(n.toFixed(6)), lang);
const lower = (n: number) => Math.floor(n * 1e6) / 1e6;
const canServe = (s: ShipView) =>
  SERVICE_POSITIONS.includes(s.status) &&
  !s.followShipId &&
  !s.transfer &&
  !s.anchoredProbeId &&
  !s.morphingShield &&
  !s.installingItem &&
  !s.harvestingStarId &&
  !s.claimingTargetId;
type Receivable = NonNullable<ReturnType<typeof reserveGauge>>;
type Completion = { ship: ShipView; refresh: () => Promise<void>; feedback: (s: ChartNotice) => void };
type Offers = Awaited<ReturnType<typeof api.innateOffers>>['offers'];

function QuantityControl({
  amount,
  limit,
  busy,
  setAmount,
  title,
}: {
  amount: string;
  limit: number;
  busy: boolean;
  setAmount: (s: string) => void;
  title: string;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const max = lower(Math.max(0, limit));
  const tons = Number(amount);
  const step = Math.max(0.000001, 10 ** Math.floor(Math.log10(Math.max(0.000001, max) / 40)));
  return (
    <div className="line-strip">
      <Analog
        kind="horizontal"
        disabled={busy || max <= 0}
        min={0}
        max={Math.max(step, max)}
        step={step}
        value={Number.isFinite(tons) ? Math.min(Math.max(0, tons), max) : 0}
        formatted={shown(tons, lang) + ' T'}
        onValue={(v) => setAmount(precise(v))}
        name={legends.faderOf(title)}
      />
      <input
        type="number"
        step="any"
        min={0}
        aria-label={title}
        value={amount}
        disabled={busy}
        onChange={(e) => setAmount(e.target.value)}
      />
      <button type="button" disabled={busy || !max} onClick={() => setAmount(precise(max))}>
        {legends.fit} {shown(max, lang)} T
      </button>
    </div>
  );
}

function Receiving({ gauge, tons }: { gauge: Receivable; tons: number }) {
  const lang = usePanelLanguage();
  const after = gauge.amount + (validExchangeQuantity(tons) ? tons : 0);
  const unit = gauge.slot === 'fuel' ? ' u' : ' T';
  const pct = (n: number) => 100 * Math.min(1, n / Math.max(1e-9, gauge.capacity)) + '%';
  return (
    <div className="line-level" data-alarm={after > gauge.capacity + 1e-9}>
      <span>
        <span>
          {projectedBalance(gauge.amount,gauge.slot==='fuel',lang)}
          {unit}
        </span>
        <ArrowRight size={14} aria-hidden />
        <strong>
          {projectedBalance(after,gauge.slot==='fuel',lang)} / {shown(gauge.capacity, lang)}
          {unit}
        </strong>
      </span>
      <div>
        <i style={{ width: pct(after) }} />
        <b style={{ width: pct(gauge.amount) }} />
      </div>
    </div>
  );
}

export function SupplyLine({ ship, fleet, refresh, feedback }: Completion & { fleet: ShipView[] }) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const [recipient, to] = useState(ship.id);
  const [selected, choose] = useState<ResourceId>();
  const [amount, adjust] = useState('1');
  const [busy, wait] = useState(false);
  const stopped = fleet.filter((s) => canServe(s) && insideServiceRange(s, ship));
  const vessels = stopped
    .map((v) => ({
      vessel: v,
      matches: Object.keys(ship.cargo)
        .filter(isExchangeResource)
        .filter((key) => ship.cargo[key]! > 0 && reserveGauge(v, key)),
    }))
    .filter((v) => v.matches.length);
  if (!canServe(ship) || !vessels.length) return null;
  const chosen =
    vessels.find((v) => v.vessel.id === recipient) ?? (recipient === ship.id ? vessels[0] : undefined);
  const dest = chosen?.vessel;
  const match = chosen?.matches;
  if (!dest || !match)
    return (
      <section className="line-desk">
        <p>{legends.recipientOutOfRange}</p>
        <button type="button" onClick={() => to(ship.id)}>
          {legends.checkNearbyShips}
        </button>
      </section>
    );
  const key = selected && match.includes(selected) ? selected : match[0]!;
  const gauge = reserveGauge(dest, key)!;
  const limit = Math.min(ship.cargo[key]!, gauge.room);
  const tons = Number(amount);
  const valid = validExchangeQuantity(tons) && tons <= limit && limit > 0;
  async function pump() {
    if (busy || !valid || !dest) return;
    wait(true);
    try {
      const result = await api.transferStores(ship.id, { shipId: dest.id, resource: key, tons });
      feedback(tellChart('pumped', dest.name, result.after, result.slot));
      await refresh();
    } catch (error) {
      feedback(tellChart('failed', error));
    } finally {
      wait(false);
    }
  }
  return (
    <section aria-label={legends.supplyLine} className="line-desk">
      <strong>
        <Fuel size={15} /> {legends.supplyLine} <Indicator on={valid} />
      </strong>
      <label>
        {legends.receiver}
        <select
          value={dest.id}
          disabled={busy}
          onChange={(e) => {
            to(e.target.value);
            choose(undefined);
            adjust('1');
          }}
        >
          {vessels.map(({ vessel: v }) => (
            <option key={v.id} value={v.id}>
              {v.id === ship.id ? `${legends.thisShip} ` : ''}
              {v.name}
              {v.id !== ship.id ? ' · ' + routeValue(Math.hypot(v.x - ship.x, v.y - ship.y), lang, 2) + ' pc' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="line-freight">
        {match.map((res) => (
          <button
            type="button"
            aria-pressed={key === res}
            key={res}
            disabled={busy}
            onClick={() => {
              choose(res);
              adjust('1');
            }}
          >
            <ResourceIcon resource={res} size={38} />
            <span>
              {resourceName(lang, res)}
              <small>{shown(ship.cargo[res] ?? 0, lang)} T</small>
            </span>
          </button>
        ))}
      </div>
      <Receiving gauge={gauge} tons={tons} />
      <QuantityControl
        amount={amount}
        setAmount={adjust}
        limit={limit}
        busy={busy}
        title={legends.supplyAmount}
      />
      <button type="button" disabled={!valid || busy} className="chart-key chart-key--hot" onClick={pump}>
        {busy
          ? legends.pumping
          : limit <= 0
            ? legends.reservoirFull
            : !valid
              ? legends.adjustQuantity
              : legends.pumpTarget[gauge.slot]}
      </button>
    </section>
  );
}

interface Quote {
  resource: ResourceId;
  tender: ResourceId;
  price: number;
  sellT: number;
  buyT: number;
  after: number;
  stores: boolean;
  fee: string;
  slot?: string;
}
function SupplyInvoice({
  quote,
  ship,
  busy,
  back,
  order,
}: {
  quote: Quote;
  ship: ShipView;
  busy: boolean;
  back: () => void;
  order: () => void;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const ref = useDialogFocus(() => {
    if (!busy) back();
  });
  const unit = quote.slot === 'fuel' ? ' u' : ' T';
  return createPortal(
    <div
      className="crew-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) back();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        ref={ref}
        className="course-slip line-review"
        aria-label={legends.reviewSupplies}
      >
        <header>
          <div>
            <span className="atg-kicker">{legends.orbitalHospitality}</span>
            <h2>{legends.reviewSupplies}</h2>
            <strong>{ship.name}</strong>
          </div>
          <ResourceIcon resource={quote.resource} size={86} />
        </header>
        <dl>
          <dt>Destination</dt>
          <dd>{quote.stores ? (quote.slot === 'fuel' ? legends.fuelTank : legends.crewStores) : legends.cargoHold}</dd>
          <dt>{legends.receive}</dt>
          <dd>
            {routeValue(quote.buyT, lang)} T · {resourceName(lang, quote.resource)}
          </dd>
          <dt>{legends.unitPrice}</dt>
          <dd>
            {routeValue(quote.price, lang)} T · {resourceName(lang, quote.tender)}
          </dd>
          <dt>{legends.payAtMost}</dt>
          <dd>
            {drawnFigure(quote.fee, lang)} T · {resourceName(lang, quote.tender)}
          </dd>
          <dt>{legends.estimatedBalance}</dt>
          <dd>
            {projectedBalance(quote.after,quote.slot==='fuel',lang)}
            {unit}
          </dd>
        </dl>
        <p>
          {legends.paymentComesFromTheHold}
        </p>
        <p className="line-alert"><TransferAdvice /></p>
        <footer>
          <button type="button" disabled={busy} className="chart-key" onClick={back}>
            {legends.adjustQuantity}
          </button>
          <button type="button" disabled={busy} className="chart-key chart-key--hot" onClick={order}>
            {busy ? legends.ordering : legends.confirmPurchase}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export function SupplyOrder({
  ship,
  offer,
  world,
  refresh,
  feedback,
}: Completion & { offer: Offers[number]; world: string }) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const [amount, adjust] = useState('1');
  const [direct, route] = useState(false);
  const [draft, review] = useState<Quote>();
  const [busy, wait] = useState(false);
  const { sell, want, price, offerIndex, availableT } = offer;
  if (!isExchangeResource(sell) || !isExchangeResource(want)) return null;
  const gauge = reserveGauge(ship, sell);
  const stores = direct && !!gauge;
  const buyT = Number(amount);
  const perTon = price * innatePriceMult(ship.accessories);
  const sellT = buyT * price * innatePriceMult(ship.accessories);
  const funds = ship.cargo[want] ?? 0;
  const limit = Math.min(funds / perTon, availableT, stores ? gauge.room : Infinity);
  const cargo = { ...ship.cargo, [want]: funds - sellT, [sell]: (ship.cargo[sell] ?? 0) + buyT };
  const room =
    stores || containersUsedTotal(cargo, ship.itemCargo, ship.vehicleContainers) <= ship.containers;
  const canBuy = validExchangeQuantity(buyT) && buyT <= limit && sellT <= funds && room && canServe(ship);
  const quote: Quote = {
    resource: sell,
    tender: want,
    price: perTon,
    buyT,
    sellT,
    after: stores ? gauge.amount + buyT : cargo[sell]!,
    slot: stores ? gauge.slot : undefined,
    stores,
    fee: String(sellT),
  };
  async function order() {
    if (!draft || busy) return;
    wait(true);
    try {
      const result = await api.innateTrade(world, {
        offerIndex,
        shipId: ship.id,
        buyT: draft.buyT,
        stores: draft.stores,
        expected: { sell: draft.resource, want: draft.tender, maxT: draft.sellT },
      });
      feedback(tellChart('served', result.paidT, draft.tender, result.boughtT, draft.resource));
      await refresh();
    } catch (error) {
      feedback(tellChart('failed', error));
    } finally {
      review(undefined);
      wait(false);
    }
  }
  return (
    <div className="line-desk">
      <strong>
        <ResourceIcon resource={sell} size={36} />
        {resourceName(lang, sell)} · {shown(availableT, lang)} {legends.tOnOffer}
      </strong>
      <span>
        {shown(perTon, lang)} T {resourceName(lang, want)} {legends.perTonne} {shown(funds, lang)} {legends.tAboard}
      </span>
      {gauge && (
        <label className="line-route">
          <Switch
            checked={stores}
            disabled={busy}
            onChange={(e) => route(e.target.checked)}
            aria-label={`${legends.directDelivery} ` + resourceName(lang, sell)}
          />
          {stores ? (gauge.slot === 'fuel' ? legends.pumpIntoTank : legends.fillCrewStores) : legends.deliverToHold}
        </label>
      )}
      {stores && <Receiving gauge={gauge} tons={buyT} />}
      <QuantityControl
        amount={amount}
        setAmount={adjust}
        limit={limit}
        busy={busy}
        title={`${legends.buy} ` + resourceName(lang, sell)}
      />
      <button type="button" className="chart-key" disabled={!canBuy || busy} onClick={() => review(quote)}>
        <Truck size={15} /> {legends.buy}
      </button>
      {(!room || !canBuy) && (
        <span>
          {!room
            ? legends.insufficientCargoSpace
            : limit === 0
              ? legends.checkPaymentAndReceivingCapacity
              : legends.checkTheQuantityAndShip}
        </span>
      )}
      {draft && (
        <SupplyInvoice
          ship={ship}
          quote={draft}
          busy={busy}
          back={() => review(undefined)}
          order={order}
        />
      )}
    </div>
  );
}
