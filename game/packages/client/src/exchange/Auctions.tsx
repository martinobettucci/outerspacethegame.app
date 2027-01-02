/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM.md §§6, 8, 9 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/MANUAL_PLAN.md §10.115 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §§14.124, 14.132 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/DESIGN_SYSTEM_APP.md §14.108 | docs/BACKLOG.md#O3-3 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { formatDeadline } from '../i18n/devClock';
import { clockSetting } from '../hooks/devClock';
import { levelMark } from '../i18n/catalogue';
import { useState } from 'react';
import { BadgeDollarSign, Gavel, History, ReceiptText, ShoppingBag, Tag } from 'lucide-react';
import { AUCTION_HOURS, AUCTION_MARKET_LEVEL, STAR_FUELS, validExchangeQuantity, type ExchangeAsset,
  type ExchangeBoard, type ExchangeDuration, type ExchangeListing, type ExchangeLot, type ResourceId } from '@atg/shared';
import { call } from '../api';
import { useAppState } from '../state';
import { FuelTender, useFuelReceipt, useParcelList } from '../payment/FuelTender';
import { fuelLabels } from '../i18n/fuelLabels';
import { purseOf, useFuelTender } from '../payment/tender';
import {
  ChoiceBar, Countdown, Details, Empty, Form, Heading, LotArt, LotLabel, LotPreview,
  PlanetDetails, Quantity, Resource, ResourceSelect, deliveryHelp, lotName,
} from './controls';
import { detailText } from '../i18n/problems';
import { useLanguage } from '../i18n/session';
import { usePortText } from './portText';
import type { HelpTopic } from '../codex/help';
import {post,useDesk,type Market,type ReviewRow,type SalePanel} from './desk';

import { AssetShelf } from './Warehouse';

function openSlots({exchangeText: t, lang}: ReturnType<typeof usePortText>, markets: Market[]) {
  return markets.flatMap((m) => m.slots.flatMap((pair, slotIndex) => pair ? [] : [{
    key: `${m.id}/${slotIndex}`, marketId: m.id, slotIndex, timed: m.level >= AUCTION_MARKET_LEVEL,
    label: `${m.name} · ${levelMark(lang, m.level)} · ${t.slot} ${slotIndex + 1}`,
  }]));
}

function custody({exchangeText: t}: ReturnType<typeof usePortText>, lot: ExchangeLot) {
  if (lot.kind === 'planet') return `${t.inherited} ${t.worldCustody}`;
  if (lot.kind === 'ship') return `${t.releaseCrew} ${t.custody}`;
  return t.custody;
}

/** The same lines on the form and the receipt, even when the hold covers the price. */
function saleRows({ lang, resourceName, tonnes }: ReturnType<typeof usePortText>, timed: boolean,
  source: ExchangeListing['rateSource'], rates: ExchangeListing['fuelRates'], pending = false): ReviewRow[] {
  if (!source || !rates) return [];
  const words = fuelLabels[lang];
  return [
    [words.saleRates, <>{source === 'port' ? words.salePort : words.saleFair}{' '}
      {pending ? words.saleFirstDeposit : timed ? words.saleRatesNote : words.saleFixed}</>],
    [words.rate, STAR_FUELS.map((fuel) => `${resourceName(fuel)} ${tonnes(rates[fuel])}`).join(' · ')],
  ];
}

function ListingForm({ lot }: { lot: ExchangeAsset }) {
  const messages=usePortText(); const {exchangeText: t, wallDuration}=messages;
  const { port, local, review, displaySlot, sales } = useDesk();
  const scale = useAppState().me?.timeScale ?? 1;
  const slots = openSlots(messages, local.markets);
  const preferred = slots.find((s) => displaySlot?.marketId === s.marketId && displaySlot.slotIndex === s.slotIndex);
  const [address, setAddress] = useState((preferred ?? slots[0]!).key);
  const slot = slots.find((s) => s.key === address)!;
  const [timed, setTimed] = useState(false);
  const [hours, setHours] = useState<ExchangeDuration>(AUCTION_HOURS[0]);
  const [resource, setResource] = useState<ResourceId>('ore');
  const [asking, setAsking] = useState('1');
  const reserveT = Number(asking);
  const cells = local.stock.fuel_cells ?? 0;
  const tender = useFuelTender({ bodyId: port.id, resource: 'fuel_cells', dueT: lot.bond, purse: { cargo: local.stock } });
  const fuelRows = useFuelReceipt(tender);
  const terms = local.listingTerms;
  const quote = saleRows(messages, timed, terms?.rateSource, terms?.fuelRates[resource]);
  const reason = !quote.length ? fuelLabels[messages.lang].saleMissing
    : !validExchangeQuantity(reserveT) ? t.tooSmall
    : timed && !slot.timed ? t.levelHelp : tender.reason;
  const submit = () => {
    const rows: ReviewRow[] = [[t.port, port.name], [t.slot, slot.label], [t.asset, lotName(messages, lot)],
      [t.format, timed ? t.auction : t.buyNow], [timed ? t.reserve : t.price, <Resource id={resource} amount={reserveT} />],
      ...quote, [t.bond, <Resource id="fuel_cells" amount={tender.goodT} />], ...fuelRows];
    if (timed) rows.push([t.duration, `${hours} ${t.gameHours}`],
      [t.wallTime, wallDuration(hours, scale)]);
    const worldName = lot.kind === 'planet' ? lot.name : undefined;
    review({
      title: t.reviewSale, rows, dangerous: !!worldName, worldName, confirm: t.list,
      note: <>{custody(messages, lot)} {t.bondHelp} {t.proposalProtection}</>, done: 'listed', after: () => sales('live'),
      // The offer lasts while this slot still holds our open listing.
      standing: (board) => !board.selected || board.selected.listings.some((l) =>
        l.own && l.status === 'open' && l.marketId === slot.marketId && l.slotIndex === slot.slotIndex),
      execute: () => tender.sign(() => post('list', {
        bodyId: port.id, marketId: slot.marketId, slotIndex: slot.slotIndex, assetId: lot.id, kind: lot.kind,
        resource, reserveT, bond: lot.bond, hours: timed ? hours : undefined, confirmedName: worldName,
        ...(tender.signature && { fuel: tender.signature }),
      })),
    });
  };
  return <Form onSubmit={submit} label={t.reviewSale} reason={reason} footnote={t.bondHelp} useKey>
    <LotPreview lot={lot} />
    <p>{custody(messages, lot)}</p>
    <label className="ex-field">
      <span>{t.slot}</span>
      <select value={address} onChange={(e) => {
        setAddress(e.target.value);
        if (!slots.find((s) => s.key === e.target.value)?.timed) setTimed(false);
      }}>
        {slots.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
    </label>
    <div className="ex-choice" role="group" aria-label={t.format}>
      <button type="button" aria-pressed={!timed} onClick={() => setTimed(false)}>
        <ShoppingBag size={16} aria-hidden />{t.buyNow}
      </button>
      <button type="button" aria-pressed={timed} disabled={!slot.timed} onClick={() => setTimed(true)}>
        <Gavel size={16} aria-hidden />{t.auction}
      </button>
    </div>
    {!slot.timed && <p>{t.levelHelp}</p>}
    {timed && <label className="ex-field">
      <span>{t.duration}</span>
      <select value={hours} onChange={(e) => setHours(Number(e.target.value) as ExchangeDuration)}>
        {AUCTION_HOURS.map((h) => <option value={h} key={h}>
          {h} {t.gameHours} · {wallDuration(h, scale)}{clockSetting()?.speed !== 0 && ` ${t.realTime}`}
        </option>)}
      </select>
    </label>}
    <div className="ex-fields">
      <ResourceSelect label={t.payment} value={resource} onChange={setResource} />
      <Quantity label={timed ? t.opening : t.fixedPrice} value={asking} onChange={setAsking} />
    </div>
    <Details rows={[...quote, [t.bond, <Resource id="fuel_cells" amount={lot.bond} />],
      [t.stock, <Resource id="fuel_cells" amount={cells} />]]} />
    <FuelTender tender={tender} />
  </Form>;
}

function Seller() {
  const messages=usePortText(); const {exchangeText: t, lotBlock}=messages;
  const lang = useLanguage();
  const { port, local, board, trade, visit, open, nowMs } = useDesk();
  const homes = board.ports.filter((p) => p.own);
  if (!port.own) return <Empty icon={Tag} title={t.mySales} message={t.sellHome}>
    {homes.map((p) => <button key={p.id} type="button" className="ex-action"
      onClick={() => visit(p.id)}>{p.name}</button>)}
  </Empty>;
  const slots = openSlots(messages, local.markets);
  const noSlot = !slots.length ? <Empty icon={Tag} title={t.slots} art="building-market-1"
    message={!local.markets.length ? t.noMarketOwner : t.noSlot}>
    <button className="ex-action" type="button" onClick={() => trade('pairs')}>{t.slots}</button>
  </Empty> : null;
  if (!local.assets.length) return noSlot ?? <Empty icon={Tag} title={t.unlisted} message={t.unlistedHelp} />;
  const reason = (lot: ExchangeAsset) => detailText(lot.blockedDetail, lang) || (lot.blocked && lotBlock(lot.blocked)) ||
    (lot.relistAt && Date.parse(lot.relistAt) > nowMs ? `${t.unlock} · ${formatDeadline(lang, Date.parse(lot.relistAt), false, false)}` : '');
  /** Fuel can replace the missing cells: the port says it, and the sale stays open. */
  const caution = (lot: ExchangeAsset) => reason(lot) || ((local.stock.fuel_cells ?? 0) < lot.bond ? t.noBond : '');
  return <>
    <Heading title={t.mySales} icon={Tag}>{t.bondHelp}</Heading>
    {noSlot}
    <AssetShelf assets={local.assets} info={(lot) => <>
      <small>{t.bond} · <Resource id="fuel_cells" amount={lot.bond} size={20} /></small>
      {!!caution(lot) && <small className="ex-caution">{caution(lot)}</small>}
    </>} controls={(lot) => <>
      <button type="button" className="ex-action" onClick={() => open(lotName(messages, lot), <LotPreview lot={lot} />)}>
        {t.inspect}
      </button>
      {lot.public === false
        ? <button type="button" className="ex-action" onClick={() => trade('warehouse')}>{t.warehouse}</button>
        : <button type="button" className="ex-action ex-primary" disabled={!slots.length || !!reason(lot)}
            onClick={() => open(t.list, <ListingForm lot={lot} />)}>{t.newListing}</button>}
    </>} />
  </>;
}

function Buyer({ sale: initial }: { sale: ExchangeListing }) {
  const [sale, setSale] = useState(initial);
  const messages=usePortText(); const {exchangeText: t, tonnes}=messages;
  const words = fuelLabels[messages.lang];
  const parcels = useParcelList();
  const { port, ship, review, nowMs, sales, claims } = useDesk();
  const { reserveT, resource, endsAt, lot } = sale;
  const held = sale.myBidT ?? 0;
  const [maximum, setMaximum] = useState(String(held || reserveT));
  const amountT = Number(maximum);
  const debit = amountT - held;
  const available = ship?.cargo[resource] ?? 0;
  const tender = useFuelTender({ bodyId: port.id, resource, dueT: debit,
    rates: sale.fuelRates,
    purse: ship && sale.fuelRates && purseOf({ id: ship.id, cargo: ship.cargo, ...ship.reserves }) });
  const fuelRows = useFuelReceipt(tender);
  const closed = endsAt && Date.parse(endsAt) <= nowMs;
  const quote = saleRows(messages, !!endsAt, sale.rateSource, sale.fuelRates, sale.ratePending);
  const reason = closed ? t.ended
    : !quote.length ? words.saleMissing
    : !ship?.docked || !ship.capacity || sale.bodyId !== port.id ? t.vesselNeeded
      : !validExchangeQuantity(amountT) || debit <= 0 || amountT < reserveT ? t.bidFloor
        : tender.reason;
  const rows: ReviewRow[] = [
    [endsAt ? t.reserve : t.price, <Resource id={resource} amount={reserveT} />],
    [t.availableHold, <Resource id={resource} amount={available} />],
  ];
  if (endsAt) rows.push([t.held, tonnes(held)], [t.debit, <Resource id={resource} amount={Math.max(0, tender.goodT)} />]);
  if (endsAt && sale.myDeposit) rows.push([words.deposit, parcels(sale.myDeposit)]);
  rows.push(...quote);
  const help = deliveryHelp(messages, lot);
  const submit = () => {
    const receipt: ReviewRow[] = [[t.asset, lotName(messages, lot)], [t.port, sale.port], [t.seller, sale.seller],
      [t.vessel, ship?.name], ...quote, [t.debit, <Resource id={resource} amount={tender.goodT} />], ...fuelRows];
    if (endsAt) receipt.push([t.myBid, <Resource id={resource} amount={amountT} />], [t.closes, formatDeadline(messages.lang, Date.parse(endsAt), false, false)]);
    review({
      title: endsAt ? t.reviewBid : t.reviewPurchase, rows: receipt, transfer: !endsAt,
      note: endsAt ? <>{help} {t.sealedHelp} {!!(tender.signature || sale.myDeposit) && words.depositNote}{' '}
        {t.bidProtection}</> : help,
      confirm: endsAt ? held ? t.raise : t.bid : t.buyNow, done: endsAt ? 'signed' : 'bought',
      after: () => !endsAt && lot.kind === 'item' ? claims('collect') : sales('history'),
      execute: () => tender.sign(() => post('purchase', {
        listingId: sale.id, shipId: ship?.id, amountT, action: endsAt ? 'bid' : 'buy',
        ...(tender.signature && { fuel: tender.signature }),
      })).catch(async (error: unknown) => {
        // The modal pauses board refresh. Going back after a refusal must
        // get a new sale quote, never the default rates of the host.
        const board = await call<ExchangeBoard>('GET', `/exchange?bodyId=${encodeURIComponent(port.id)}`)
          .catch(() => undefined);
        const fresh = board?.selected?.listings.find((l) => l.id === sale.id);
        setSale(fresh ?? { ...sale, fuelRates: undefined, rateSource: undefined });
        throw error;
      }),
    });
  };
  return <Form label={endsAt ? t.reviewBid : t.reviewPurchase} onSubmit={submit} reason={reason}
    footnote={endsAt ? <>{help} {t.sealedHelp}</> : help}>
    <LotPreview lot={lot} />
    {endsAt && <>
      <Countdown until={endsAt} />
      <Quantity label={t.maxBid} value={maximum} onChange={setMaximum}
        min={reserveT} fill={held + available} />
    </>}
    <Details rows={rows} />
    <FuelTender tender={tender} />
  </Form>;
}

function SaleActions({ sale, history }: { sale: ExchangeListing; history: boolean }) {
  const messages=usePortText(); const {exchangeText: t}=messages;
  const { port, board, sales, visit, claims, open, review, nowMs } = useDesk();
  const { setView } = useAppState();
  const { lot, endsAt } = sale;
  const inspect = <button type="button" className="ex-action"
    onClick={() => open(t.inspect, <LotPreview lot={lot} />)}>{t.inspect}</button>;
  if (sale.status === 'open' && sale.own) return <>{inspect}
    {sale.canCancel && (!endsAt || Date.parse(endsAt) > nowMs) ? <button type="button" className="ex-action ex-critical"
      onClick={() => review({
        title: t.withdraw, rows: [[t.port, sale.port], [t.asset, lotName(messages, lot)]], dangerous: true,
        confirm: t.withdraw, note: t.withdrawInfo, done: 'returned',
        execute: () => post('withdraw', { listingId: sale.id }),
      })}>{t.withdraw}</button> : <small>{t.committed}</small>}
  </>;
  if (history) return <>
    {inspect}
    {sale.status === 'open' && board.ports.some((p) => p.id === sale.bodyId) &&
      <button type="button" className="ex-action" onClick={() => { visit(sale.bodyId); sales('live'); }}>
        {t.viewSales}
      </button>}
    {sale.won && lot.kind === 'ship' && <button type="button" className="ex-action"
      onClick={() => setView({ kind: 'galaxy', fleet: true, shipId: lot.id })}>{t.fleet}</button>}
    {sale.won && lot.kind === 'unit' && <button type="button" className="ex-action"
      onClick={() => setView({ kind: 'combat', tab: 'garrison', bodyId: sale.bodyId })}>{t.units}</button>}
    {sale.won && lot.kind === 'planet' && board.ports.some((p) => p.own && p.id === lot.id) &&
      <button type="button" className="ex-action"
        onClick={() => setView({ kind: 'planet', planetId: lot.id })}>{t.colony}</button>}
    {board.claims.some((c) => c.bodyId === sale.bodyId) && <button type="button" className="ex-action"
      onClick={() => claims('collect')}>{t.claims}</button>}
  </>;
  const label = endsAt ? sale.myBidT ? t.raise : t.bid : t.buyNow;
  return <>{inspect}
    <button type="button" className="ex-action ex-primary"
      disabled={sale.bodyId !== port.id || (!!endsAt && Date.parse(endsAt) <= nowMs)}
      onClick={() => open(label, <Buyer sale={sale} />)}>{label}</button>
  </>;
}

function SaleCard({ sale, history = false }: { sale: ExchangeListing; history?: boolean }) {
  const messages=usePortText(); const {exchangeText: t, tonnes, date}=messages;
  const parcels = useParcelList();
  const { lot, endsAt, paidT, closedAt, status, myBidT } = sale;
  const state = sale.won ? t.boughtHere : status === 'sold' && !sale.own ? t.outbid : t.states[status];
  const info: ReviewRow[] = [[sale.own ? t.port : t.seller, sale.own ? sale.port : sale.seller],
    [endsAt ? t.reserve : t.price, <Resource id={sale.resource} amount={sale.reserveT} />]];
  if (sale.own && status === 'open') info.push(...saleRows(messages, !!endsAt, sale.rateSource, sale.fuelRates, sale.ratePending));
  if (myBidT !== null) info.push([t.myBid, tonnes(myBidT)]);
  if (status === 'open' && sale.myDeposit) info.push([fuelLabels[messages.lang].deposit, parcels(sale.myDeposit)]);
  if (paidT !== null) info.push([t.paid, <Resource id={sale.resource} amount={paidT} />]);
  if (closedAt) info.push([t.settle, date(closedAt)]);
  if (!closedAt && endsAt) info.push([t.closes, formatDeadline(messages.lang, Date.parse(endsAt), false, false)]);
  return <article className="ex-card ex-sale">
    <div className="ex-between">
      <span className="ex-kicker">{endsAt ? t.auction : t.buyNow} · {history ? sale.port : `${t.slot} ${sale.slotIndex + 1}`}</span>
      {history ? <span className="ex-chip" data-highlight={sale.won || undefined}>{state}</span>
        : endsAt ? <Countdown until={endsAt} /> : sale.own && <span className="ex-chip">{t.own}</span>}
    </div>
    <div className="ex-line"><LotArt lot={lot} size={78} /><LotLabel lot={lot} /></div>
    <Details rows={info} />
    {lot.planet && <PlanetDetails planet={lot.planet} />}
    {sale.reason && <small>{sale.reason}</small>}
    {sale.won && <small>{deliveryHelp(messages, lot)}</small>}
    <div className="ex-actions"><SaleActions sale={sale} history={history} /></div>
  </article>;
}

export function Auctions({ panel, topic }: { panel: SalePanel; topic: HelpTopic }) {
  const {exchangeText: t}=usePortText();
  const { board, local, port, sales, trade, ship } = useDesk();
  return <ChoiceBar<SalePanel> topic={topic} label={t.salesDesk} value={panel} onChange={(id) => sales(id)} options={[
    { id: 'live', title: t.live, icon: Gavel, count: local.listings.length },
    { id: 'sell', title: t.mySales, icon: Tag },
    { id: 'history', title: t.receipts, icon: History },
  ]}>
    {panel === 'live' && (!local.listings.length
      ? <Empty icon={Gavel} title={t.noSales} message={port.own ? t.noSalesOwn :
          local.canTrade ? t.noSalesGuest : t.vesselNeeded}>
          {port.own ? <button type="button" className="ex-action ex-primary"
            onClick={() => sales('sell')}>{t.newListing}</button>
            : <button type="button" className="ex-action"
              onClick={() => trade('warehouse')}>{t.warehouse}</button>}
        </Empty> : <>
          <Heading icon={BadgeDollarSign} title={t.live}>{!port.own && (!ship?.docked || !ship.capacity) && t.vesselNeeded}</Heading>
          <div className="ex-tiles">{local.listings.map((l) => <SaleCard sale={l} key={l.id} />)}</div>
        </>)}
    {panel === 'sell' && <div data-use-target="auction"><Seller /></div>}
    {panel === 'history' && (!board.history.length
      ? <Empty icon={History} title={t.noReceipts} message={t.noReceiptsHelp} />
      : <>
        <Heading title={t.receipts} icon={ReceiptText} />
        <div className="ex-tiles">{board.history.map((l) => <SaleCard key={l.id} sale={l} history />)}</div>
      </>)}
  </ChoiceBar>;
}
