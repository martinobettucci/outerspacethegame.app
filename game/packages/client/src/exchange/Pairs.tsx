/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useState } from 'react';
import { ArrowLeftRight, ArrowRight, BadgeDollarSign, CirclePlus, Landmark, Route,
  Settings2, Warehouse } from 'lucide-react';
import {
  bestExchangeRoute, quoteExchangeLeg, remainingInputs, validExchangeQuantity, percentSign, type ExchangeLeg,
  type ExchangePair, type ExchangeParcel, type ExchangePath, type ResourceId,
} from '@atg/shared';
import { useAppState } from '../state';
import { FuelTender, useFuelReceipt } from '../payment/FuelTender';
import { purseOf, useFuelTender } from '../payment/tender';
import { Balance, Details, Empty, Flow, Form, Heading, Quantity, Resource, ResourceSelect } from './controls';
import { usePortText } from './portText';
import { useLanguage } from '../i18n/session';
import {packAfter,post,useDesk,type Market,type ReviewRow} from './desk';

import { AddLiquidity, Reserves, Withdrawal } from './Liquidity';
import { PoolDepth } from './PoolDepth';
import { MarketTerms } from './MarketTerms';

const room = ({tonnes, exchangeText: t}: ReturnType<typeof usePortText>, amount: number) => Number.isFinite(amount) ? tonnes(Math.max(0, amount)) : t.noLimit;

function legCharges({exchangeText: t, tonnes, resourceName}: ReturnType<typeof usePortText>, legs: ExchangeLeg[], markets: Market[]): ReviewRow[] {
  return legs.flatMap((leg): ReviewRow[] => {
    const where = markets.find((m) => m.id === leg.marketId)?.name;
    const rows: ReviewRow[] = [[`${where} · ${t.slot} ${leg.pair.index + 1}`,
      <span>{tonnes(leg.gaveT)} {resourceName(leg.give)} → {tonnes(leg.gotT)} {resourceName(leg.get)}</span>]];
    if (leg.pool) rows.push(
      [t.lpFee, <Resource id={leg.give} amount={leg.lpFeeT} />],
      [t.houseFee, <Resource id={leg.give} amount={leg.houseFeeT} />],
    );
    return rows;
  });
}

/** Previews and execution share one path finder. Any improvement in the displayed
 * output is accepted only if the resulting cargo still fits the named vessel. */
function SwapForm({ path, pools = [] }: { path?: ExchangePath; pools?: ExchangePath[] }) {
  const messages=usePortText(); const {exchangeText: t, cargoProblem, resourceName, tonnes}=messages;
  const { local, ship, port, review } = useDesk();
  const pair = path?.pair;
  const resources = [...new Set(pools.flatMap(({ pair: p }) => p.mode === 'amm' ? [p.x, p.y] : []))];
  const choices = !pair ? resources : pair.mode === 'fixed' ? [pair.give] : [pair.x, pair.y];
  const [give, setGive] = useState<ResourceId>(choices.find((r) => ship?.cargo[r]) ?? choices[0]!);
  const [target, setTarget] = useState<ResourceId>(resources.find((r) => r !== give) ?? choices[0]!);
  const get = !pair ? target : pair.mode === 'fixed' ? pair.get : give === pair.x ? pair.y : pair.x;
  const [amount, setAmount] = useState('1');
  const giveT = Number(amount);
  const available = ship?.cargo[give] ?? 0;
  const cap = pair ? remainingInputs(pair, local.dailyMultiplier).left : Infinity;
  const leg = path ? quoteExchangeLeg(path, give, giveT, local.dailyMultiplier) : null;
  const legs = path ? leg ? [leg] : [] : bestExchangeRoute(pools, give, get, giveT, local.dailyMultiplier);
  const gotT = legs.at(-1)?.gotT ?? 0;
  const tender = useFuelTender({ bodyId: port.id, resource: give, dueT: giveT, buying: get,
    delivery: { resource: get, tons: gotT }, purse: ship && purseOf({ id: ship.id, cargo: ship.cargo, ...ship.reserves }) });
  const fuelRows = useFuelReceipt(tender);
  const max = Math.min(tender.affordableT, cap, pair?.mode === 'fixed' ? (pair.stockT ?? 0) / pair.rate : Infinity);
  const payment: ExchangeParcel = { kind: 'resource', key: give, tons: tender.goodT };
  const output: ExchangeParcel = { kind: 'resource', key: get, tons: gotT };
  const reason = !ship?.docked || !ship.capacity ? t.chooseShip
    : give === get ? t.choosePair
      : !validExchangeQuantity(giveT) ? t.tooSmall
        : cap < giveT ? t.capHit
            : pair?.mode === 'fixed' && giveT * pair.rate > (pair.stockT ?? 0) ? t.noStock
              : gotT <= 1e-9 ? t.noRoute
                : tender.reason || cargoProblem(ship, payment, output, tender.fromHold);
  const after = ship ? packAfter(ship, payment, output, tender.fromHold) : 0;
  const charges = legCharges(messages, legs, local.markets);
  const submit = () => {
    if (!ship) return;
    const order = { shipId: ship.id, giveT, expected: { give, get, minimumT: gotT },
      ...(tender.signature && { fuel: tender.signature }) };
    const request = !path ? { action: 'route', bodyId: port.id, give, get }
      : { action: path.pair.mode, marketId: path.marketId, slotIndex: path.pair.index,
        give: path.pair.mode === 'amm' ? give : undefined };
    review({
      title: t.swap, confirm: t.trade, transfer: !port.own, done: 'filled',
      rows: [
        [t.port, port.name], [t.vessel, ship.name], [t.pay, <Resource id={give} amount={tender.goodT} />], ...fuelRows,
        [t.minimum, <Resource id={get} amount={gotT} />], ...charges, [t.capacity, `${after} / ${ship.capacity}`],
      ],
      note: t.swapInfo, execute: () => tender.sign(() => post('swap', { ...order, ...request })),
    });
  };
  return <Form onSubmit={submit} label={t.quote} reason={reason}
    footnote={path ? t.swapInfo : t.routeHelp}>
    {!path && <p>{t.routeHelp}</p>}
    <div className="ex-fields">
      {pair?.mode !== 'fixed' && <ResourceSelect label={t.pay} value={give} choices={choices} stock={ship?.cargo}
        onChange={(id) => { if (!path && id === target) setTarget(give); setGive(id); }} />}
      {!path && <ResourceSelect label={t.receive} value={target} choices={resources.filter((r) => r !== give)}
        onChange={setTarget} />}
      <Quantity label={`${t.pay} · ${resourceName(give)} (T)`} value={amount} onChange={setAmount} fill={max}
        hint={`${t.availableHold} · ${tonnes(available)}`} />
    </div>
    <FuelTender tender={tender} />
    <Flow from={<Resource id={give} amount={giveT} />} to={<Resource id={get} amount={gotT} />} />
    {!!legs.length && <>
      {legs.some((l) => l.pool) && <>
        <PoolDepth legs={legs} multiplier={local.dailyMultiplier} />
        <Details rows={charges} />
      </>}
      {ship && <Balance label={t.capacity} used={after} max={ship.capacity} />}
    </>}
  </Form>;
}

function PairCard({ market, pair }: { market: Market; pair: ExchangePair }) {
  const messages=usePortText(); const {exchangeText: t, number}=messages;
  const lang = useLanguage();
  const { port, ship, board, local, open } = useDesk();
  const { index } = pair;
  const { daily, lifetime } = remainingInputs(pair, local.dailyMultiplier);
  const position = board.positions.find((p) => p.marketId === market.id && p.slotIndex === index);
  const terms: ReviewRow[] = [
    [t.dailyRoom, room(messages, daily)], [t.totalRoom, room(messages, lifetime)],
  ];
  if (pair.mode === 'amm') {
    terms.unshift([t.lpFee, `${number(pair.lpBp / 100)}${percentSign(lang)}`], [t.houseFee, `${number(pair.houseBp / 100)}${percentSign(lang)}`]);
    if (position) terms.push([t.share, `${number(position.share * 100)}${percentSign(lang)}`]);
  } else if (pair.stockT !== null) terms.unshift([t.available, <Resource id={pair.get} amount={pair.stockT} />]);
  const reason = !pair.available ? t.askOwner : !ship?.docked || !ship.capacity ? t.chooseShip : '';
  return <div className="ex-pair">
    <div className="ex-between">
      <span className="ex-kicker">{t.slot} {index + 1} · {pair.mode === 'fixed' ? t.fixed : t.pool}</span>
      {port.own && <button type="button" className="ex-action"
        onClick={() => open(t.changeTerms, <MarketTerms market={market} index={index} mode={pair.mode} pair={pair} />)}>
        <Settings2 size={16} aria-hidden />{t.manage}
      </button>}
    </div>
    {pair.mode === 'fixed' ? <Flow
      origin={port.own ? t.input : t.pay} destination={port.own ? t.payout : t.receive}
      from={<Resource id={pair.give} amount={1} size={34} />}
      to={<Resource id={pair.get} amount={pair.rate} size={34} />} />
      : <>
        <Reserves pair={pair} />
        <div className="ex-line ex-spot">
          <span>{t.spot}</span><Resource id={pair.x} amount={1} /><ArrowRight size={14} aria-hidden />
          <Resource id={pair.y} amount={pair.ry / pair.rx} />
        </div>
      </>}
    <Details rows={terms} className="ex-compact" />
    {reason && <p className="ex-hint">{reason}</p>}
    <div className="ex-actions">
      <button type="button" className="ex-action ex-primary" disabled={!!reason}
        onClick={() => open(t.swap, <SwapForm path={{ marketId: market.id, pair }} />)}>
        <ArrowLeftRight size={16} aria-hidden />{t.swap}
      </button>
      {pair.mode === 'amm' && (port.own || pair.acceptsVisitors) && <button type="button" className="ex-action"
        disabled={!port.own && !!reason} onClick={() => open(t.add, <AddLiquidity marketId={market.id} pair={pair} />)}>
        {t.add}
      </button>}
      {position && <button type="button" className="ex-action"
        onClick={() => open(t.remove, <Withdrawal position={position} />)}>{t.remove}</button>}
    </div>
  </div>;
}

function Slot({ market, index }: { market: Market; index: number }) {
  const {exchangeText: t}=usePortText();
  const { port, sales, open } = useDesk();
  const pair = market.slots[index];
  if (pair && pair.mode !== 'listing') return <PairCard market={market} pair={pair} />;
  return <div className="ex-pair ex-vacant">
    <span className="ex-kicker">{t.slot} {index + 1}</span>
    {pair ? <>
      <strong>{t.reserved}</strong>
      <button type="button" className="ex-action" onClick={() => sales('live')}>
        <BadgeDollarSign size={16} aria-hidden />{t.live}
      </button>
    </> : port.own ? <>
      <strong>{t.vacant}</strong>
      <div className="ex-actions">
        <button type="button" className="ex-action ex-primary"
          onClick={() => open(t.start, <MarketTerms market={market} index={index} mode="fixed" />)}>
          <CirclePlus size={16} aria-hidden />{t.start}
        </button>
        {market.level >= 2 && <button type="button" className="ex-action"
          onClick={() => open(t.seed, <MarketTerms market={market} index={index} mode="amm" />)}>{t.seed}</button>}
        <button type="button" className="ex-action"
          onClick={() => sales('sell', { marketId: market.id, slotIndex: index })}>{t.newListing}</button>
      </div>
    </> : <strong>{t.noPairs}</strong>}
  </div>;
}

export function Pairs() {
  const {exchangeText: t, number}=usePortText();
  const { port, local, ship, trade, open } = useDesk();
  const { setView } = useAppState();
  const pools = local.markets.flatMap((m) => m.slots.flatMap((pair): ExchangePath[] =>
    pair?.mode === 'amm' && pair.available ? [{ marketId: m.id, pair }] : []));
  if (!local.markets.length) return <Empty icon={Landmark} title={local.canTrade ? t.noMarket : t.restricted}
    message={port.own ? t.noMarketOwner : !local.canTrade ? t.orbitHelp : t.noMarketGuest} art="building-market-1">
    {port.own && <button type="button" className="ex-action ex-primary"
      onClick={() => setView({ kind: 'planet', planetId: port.id })}>{t.colony}</button>}
    <button type="button" className="ex-action" onClick={() => trade('warehouse')}>
      <Warehouse size={16} aria-hidden />{t.warehouse}
    </button>
  </Empty>;
  return <>
    <Heading icon={Landmark} title={t.slots} side={!!pools.length && <button type="button" className="ex-action"
      disabled={!ship?.docked || !ship.capacity} onClick={() => open(t.route, <SwapForm pools={pools} />)}>
      <Route size={16} aria-hidden />{t.route}
    </button>}>
      {port.own && `${t.dayBoost} ×${number(local.dailyMultiplier)}`}
    </Heading>
    {local.markets.map((market) => <section key={market.id} className="ex-market">
      <div className="ex-line">
        <img alt="" width={54} height={54} src={`/generated/models/building-market-${market.level}.webp`} />
        <h3>{market.name}</h3>
        <span className="ex-chip">{t.level} {market.level}</span>
      </div>
      <div className="ex-tiles">{market.slots.map((_, i) => <Slot key={i} market={market} index={i} />)}</div>
    </section>)}
  </>;
}
