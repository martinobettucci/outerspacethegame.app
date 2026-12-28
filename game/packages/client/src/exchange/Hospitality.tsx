/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.106 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93, §10.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { reservoirOf } from './reservoir';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { projectedBalance } from './TransferAdvice';
import { Switch } from '../components/Hardware';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useState } from 'react';
import { Fuel } from 'lucide-react';
import {
  reserveGauge,
  INNATE_TRADABLE,
  innatePriceMult,
  validExchangeQuantity,
  validateInnateOffer,
  type ExchangeParcel,
  type InnateOffer,
  type ResourceId,
} from '@atg/shared';
import { api } from '../api';
import { FuelTender, useFuelReceipt } from '../payment/FuelTender';
import { purseOf, useFuelTender } from '../payment/tender';
import {
  Balance,
  Details,
  Empty,
  Flow,
  Form,
  Heading,
  Quantity,
  Resource,
  ResourceSelect,
} from './controls';
import { usePortText } from './portText';
import {packAfter,post,useDesk,type Selected} from './desk';


type Supply = NonNullable<Selected['hospitality']>[number];
const terms = (offers: Supply[]) =>
  offers.map(({ sell, want, price, keepFloorT }) => ({ sell, want, price, keepFloorT }));

function EditSupplies({ current, index }: { current: Supply[]; index?: number }) {
  const {exchangeText: t, tonnes}=usePortText();
  const { port, local, review } = useDesk();
  const offer = index === undefined ? undefined : current[index];
  const choices = INNATE_TRADABLE.filter((r) => !current.some((s, i) => s.sell === r && i !== index));
  const [sell, setSell] = useState<ResourceId>(offer?.sell ?? choices[0]!);
  const [want, setWant] = useState<ResourceId>(offer?.want ?? 'ore');
  const [price, setPrice] = useState(String(offer?.price ?? 1));
  const [floor, setFloor] = useState(String(offer?.keepFloorT ?? 0));
  const next: InnateOffer = { sell, want, price: Number(price), keepFloorT: Number(floor) };
  const changed = terms(current);
  changed[index ?? changed.length] = next;
  const reason = sell === want ? t.choosePair : validateInnateOffer(next) ? t.tooSmall : '';
  return (
    <Form
      onSubmit={() =>
        review({
          title: t.host,
          rows: [
            [t.port, port.name],
            [t.input, <Resource id={want} amount={next.price} />],
            [t.payout, <Resource id={sell} amount={1} />],
            [t.floor, tonnes(next.keepFloorT)],
          ],
          note: t.floorNote,
          confirm: t.update,
          done: 'hospitalityDone',
          execute: () => api.setInnateOffers(port.id, changed),
        })
      }
      reason={reason}
      label={t.review}
      footnote={t.floorNote}
    >
      <div className="ex-fields">
        <ResourceSelect
          label={t.payout}
          value={sell}
          choices={choices}
          onChange={setSell}
          stock={local.stock}
        />
        <ResourceSelect label={t.input} value={want} onChange={setWant} />
        <Quantity label={t.floor} value={floor} min={0} onChange={setFloor} />
        <Quantity label={t.costPer} value={price} onChange={setPrice} />
      </div>
      <Flow
        origin={t.input}
        destination={t.payout}
        from={<Resource id={want} amount={next.price} />}
        to={<Resource id={sell} amount={1} />}
      />
    </Form>
  );
}

function BuySupplies({ supply, index }: { supply: Supply; index: number }) {
  const {exchangeText: t, cargoProblem, resourceName, tonnes, number}=usePortText();
  const lang = usePanelLanguage();
  const legends = bridgeLabels[lang];
  const { port, ship, review } = useDesk();
  const [amount, setAmount] = useState('1');
  const [direct, route] = useState(false);
  const buyT = Number(amount);
  const { sell, want, price, availableT } = supply;
  const multiplier = innatePriceMult(ship?.hull.accessories ?? []);
  const maxT = buyT * price * multiplier;
  const gauge = ship ? reserveGauge(ship.reserves, sell) : null;
  const stores = direct && gauge != null;
  const tender = useFuelTender({ bodyId: port.id, resource: want, dueT: maxT, buying: sell,
    delivery: stores ? undefined : { resource: sell, tons: buyT },
    purse: ship && purseOf({ id: ship.id, cargo: ship.cargo, ...ship.reserves }) });
  const fuelRows = useFuelReceipt(tender);
  const give: ExchangeParcel = { kind: 'resource', key: want, tons: tender.goodT };
  const get: ExchangeParcel = { kind: 'resource', key: sell, tons: buyT };
  const available = ship?.cargo[want] ?? 0;
  const receipt = stores ? undefined : get;
  const maxDelivery = Math.min(
    availableT,
    tender.affordableT / (price * multiplier),
    stores ? gauge.room : Infinity,
  );
  const reason =
    !validExchangeQuantity(buyT) || buyT > availableT || !Number.isFinite(maxT)
      ? t.tooSmall
      : stores && buyT > gauge.room
        ? t.overfill
        : tender.reason || cargoProblem(ship, give, receipt, tender.fromHold);
  const after = ship ? packAfter(ship, give, receipt, tender.fromHold) : 0;
  return (
    <Form
      label={t.review}
      reason={reason}
      onSubmit={() =>
        review({
          title: t.host,
          transfer: true,
          rows: [
            [t.port, port.name],
            [t.vessel, ship?.name],
            [t.pay, <Resource id={want} amount={tender.goodT} />],
            ...fuelRows,
            [t.receive, <Resource id={sell} amount={buyT} />],
            [t.destination, stores ? t.destinationNames[reservoirOf(gauge.slot)] : t.destinationNames.cargo],
            [t.priceCeiling, number(maxT) + ' T ' + resourceName(want)],
            [
              t.estimatedBalance,
              stores
                ? projectedBalance(gauge.amount+buyT,gauge.slot==='fuel',lang) + (gauge.slot === 'fuel' ? ' u' : ' T')
                : tonnes((ship?.cargo[sell] ?? 0) + buyT),
            ],
            [t.capacity, `${after} / ${ship?.capacity}`],
          ],
          confirm: t.purchase,
          done: 'filled',
          execute: () =>
            tender.sign(() => post('supply', {
              bodyId: port.id,
              shipId: ship?.id,
              offerIndex: index,
              buyT,
              stores,
              expected: { sell, want, maxT },
              ...(tender.signature && { fuel: tender.signature }),
            })),
        })
      }
    >
      {gauge && (
        <label className="line-route">
          <Switch
            checked={stores}
            onChange={(e) => route(e.target.checked)}
            aria-label={`${legends.directDelivery} ` + resourceName(sell)}
          />
          {stores ? t.destinationNames[reservoirOf(gauge.slot)] : t.destinationNames.cargo}
        </label>
      )}
      {stores && (
        <Balance
          label={t.destinationNames[reservoirOf(gauge.slot)]}
          used={gauge.amount + buyT}
          max={gauge.capacity}
        />
      )}
      <Quantity
        label={`${t.receive} · ${resourceName(sell)} (T)`}
        value={amount}
        onChange={setAmount}
        fill={Math.floor(maxDelivery * 1e6) / 1e6}
        hint={`${t.available} · ${tonnes(availableT)} ${resourceName(sell)}`}
      />
      <Flow from={<Resource id={want} amount={maxT} />} to={<Resource id={sell} amount={buyT} />} />
      <Details rows={[[t.availableHold, <Resource id={want} amount={available} />]]} />
      <FuelTender tender={tender} />
      {ship && <Balance label={t.capacity} used={after} max={ship.capacity} />}
    </Form>
  );
}

export function Hospitality() {
  const {exchangeText: t, tonnes}=usePortText();
  const { local, port, ship, open, review } = useDesk();
  const offers = local.hospitality;
  if (!offers) return <Empty icon={Fuel} title={t.host} message={t.hospitalityNote} />;
  const price = port.own ? 1 : innatePriceMult(ship?.hull.accessories ?? []);
  const remove = (index: number) => {
    const original = offers[index]!;
    review({
      title: t.removeOffer,
      rows: [
        [t.port, port.name],
        [t.payout, <Resource id={original.sell} amount={1} />],
        [t.input, <Resource id={original.want} amount={original.price} />],
      ],
      dangerous: true,
      confirm: t.removeOffer,
      done: 'hospitalityDone',
      execute: () => api.setInnateOffers(port.id, terms(offers.filter((_, i) => i !== index))),
    });
  };
  return (
    <>
      <Heading
        title={t.host}
        icon={Fuel}
        side={
          port.own &&
          offers.length < INNATE_TRADABLE.length && (
            <button
              type="button"
              className="ex-action ex-primary"
              onClick={() => open(t.supply, <EditSupplies current={offers} />)}
            >
              {t.supply}
            </button>
          )
        }
      >
        {t.hospitalityNote}
      </Heading>
      {!offers.length && <p className="ex-hint">{t.noSupply}</p>}
      <div className="ex-tiles">
        {offers.map((offer, i) => (
          <article className="ex-card" key={offer.sell}>
            <Flow
              from={<Resource id={offer.want} amount={offer.price * price} />}
              to={<Resource id={offer.sell} amount={1} />}
              origin={port.own ? t.input : t.pay}
              destination={port.own ? t.payout : t.receive}
            />
            <Details
              rows={[
                [t.visitorOffer, tonnes(offer.availableT)],
                [t.floor, tonnes(offer.keepFloorT)],
              ]}
            />
            <div className="ex-actions">
              {port.own ? (
                <>
                  <button
                    type="button"
                    className="ex-action"
                    onClick={() => open(t.change, <EditSupplies current={offers} index={i} />)}
                  >
                    {t.change}
                  </button>
                  <button type="button" className="ex-action ex-critical" onClick={() => remove(i)}>
                    {t.removeOffer}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="ex-action ex-primary"
                  disabled={!ship?.capacity || !offer.availableT}
                  onClick={() => open(t.purchase, <BuySupplies supply={offer} index={i} />)}
                >
                  {t.purchase}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
