/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
import { humanTime } from '../hooks/devClock';
import { Switch } from '../components/Hardware';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18 | docs/DESIGN_SYSTEM.md §6–§9 | docs/DESIGN_SYSTEM_APP.md §5, §5.1, §7–§9, §14 | docs/MANUAL_PLAN.md §5–§6 */
import { useState } from 'react';
import { AMM_MIN_RESERVE_T, EXCHANGE_MAX_T, validExchangeQuantity, type ExchangePair,
  type ExchangeTerms, type ResourceId } from '@atg/shared';
import { useAppState } from '../state';
import { api } from '../api';
import { Details, Flow, Form, Quantity, Resource, ResourceSelect } from './controls';
import { usePortText } from './portText';
import {post,useDesk,type Market,type ReviewRow} from './desk';


interface Props {
  market: Market;
  index: number;
  mode: ExchangePair['mode'];
  pair?: ExchangePair;
}

function Limits({ terms, update, scope, setScope }: {
  terms: ExchangeTerms; update: (terms: ExchangeTerms) => void;
  scope: string; setScope: (value: string) => void;
}) {
  const {exchangeText: t, number, wallDuration, resourceName}=usePortText();
  const { local, board, account } = useDesk();
  const scale = useAppState().me?.timeScale ?? 1;
  const [daily, setDaily] = useState(String(terms.dailyLimitT));
  const [lifetime, setLifetime] = useState(String(terms.absoluteLimitT));
  const contacts = [...board.contacts, ...terms.whitelist.filter((id) =>
    id !== account && !board.contacts.some((p) => p.id === id)).map((id, i) => ({ id, name: `${t.visitor} ${i + 1}` }))];
  const change = (next: string) => {
    setScope(next);
    update({ ...terms, whitelist: next === 'only' ? [account] : [] });
  };
  return <fieldset className="ex-limits">
    <legend>{t.limits}</legend>
    <div className="ex-fields">
      <Quantity label={t.daily} value={daily} min={0}
        onChange={(v) => { setDaily(v); update({ ...terms, dailyLimitT: Number(v) }); }}
        hint={`${t.dayBoost} ×${number(local.dailyMultiplier)}`} />
      <Quantity label={t.lifetime} value={lifetime} min={0}
        onChange={(v) => { setLifetime(v); update({ ...terms, absoluteLimitT: Number(v) }); }} />
    </div>
    <p>{t.capHelp}</p>
    <div className="ex-between">
      <small>{t.dayWindow}</small>
      <span className="ex-chip">{t.wallTime} · {wallDuration(24, scale)}</span>
    </div>
    <label className="ex-field">
      <span>{t.restrictedList}</span>
      <select value={scope} onChange={(e) => change(e.target.value)}>
        <option value="open">{t.everyone}</option>
        <option value="only">{t.onlyMe}</option>
        <option value="custom">{t.custom}</option>
      </select>
    </label>
    {scope === 'custom' && <>
      {!contacts.length && <p>{t.noContacts}</p>}
      <div className="ex-checks" role="group" aria-label={t.contacts}>
        {contacts.map((p, index) => <label key={p.id} className="ex-check">
          <Switch checked={terms.whitelist.includes(p.id)}
            onChange={(e) => update({ ...terms, whitelist: e.target.checked
              ? [...terms.whitelist, p.id] : terms.whitelist.filter((id) => id !== p.id) })} />
          <span>{p.name}{contacts.some((other, i) => i !== index && p.name === other.name) ? ` · ${index + 1}` : ''}</span>
        </label>)}
      </div>
    </>}
  </fieldset>;
}

export function MarketTerms({ market, index, mode, pair }: Props) {
  const {exchangeText: t, date, tonnes, resourceName}=usePortText();
  const { port, local, review, nowMs, board, account } = useDesk();
  const seed = mode === 'amm' && !pair;
  const fixed = mode === 'fixed';
  const previous = pair?.mode === 'fixed' ? pair : null;
  const [x, setX] = useState<ResourceId>(previous?.give ?? 'ore');
  const [y, setY] = useState<ResourceId>(previous?.get ?? 'carbon');
  const [first, setFirst] = useState(String(AMM_MIN_RESERVE_T));
  const [second, setSecond] = useState(String(AMM_MIN_RESERVE_T));
  const [rate, setRate] = useState(String(previous?.rate ?? 1));
  const [terms, setTerms] = useState<ExchangeTerms>({
    dailyLimitT: pair?.dailyLimitT ?? 0, absoluteLimitT: pair?.absoluteLimitT ?? 0,
    whitelist: pair?.whitelist ?? [],
  });
  const [scope, setScope] = useState(!terms.whitelist.length ? 'open'
    : terms.whitelist.length === 1 && terms.whitelist[0] === account ? 'only' : 'custom');
  const [acceptsVisitors, setAcceptsVisitors] = useState(pair?.mode === 'amm' && pair.acceptsVisitors);
  const xT = Number(first), yT = Number(second);
  const location = { bodyId: port.id, marketId: market.id, slotIndex: index };
  const unlock = previous && Date.parse(previous.nextPriceAt) > humanTime(nowMs) ? previous.nextPriceAt : null;
  const repriced = previous && (x !== previous.give || y !== previous.get || Number(rate) !== previous.rate);
  const reason = scope === 'custom' && !terms.whitelist.length ? t.chooseContact
    : (fixed || seed) && x === y ? t.choosePair
    : fixed && (!Number.isFinite(Number(rate)) || Number(rate) <= 0) ? t.tooSmall
      : unlock && repriced ? `${t.newRateAt} · ${date(unlock)}`
        : seed && [xT, yT].some((v) => !validExchangeQuantity(v) || v < AMM_MIN_RESERVE_T)
          ? `${t.badMinimum} · ${tonnes(AMM_MIN_RESERVE_T)}`
          : seed && (xT > (local.stock[x] ?? 0) || yT > (local.stock[y] ?? 0)) ? t.lowStock
            : [terms.dailyLimitT, terms.absoluteLimitT].some((v) => v < 0 || !Number.isFinite(v) || v > EXCHANGE_MAX_T)
              ? t.tooSmall : '';
  const label = pair ? t.update : seed ? t.seed : t.post;
  const customers = !terms.whitelist.length ? t.everyone : terms.whitelist.map((id) =>
    id === account ? t.onlyMe : board.contacts.find((p) => p.id === id)?.name ?? t.visitor).join(', ');
  const submit = () => {
    const rows: ReviewRow[] = [[t.port, port.name], [t.slot, `${market.name} · ${index + 1}`]];
    if (fixed) rows.push([t.input, <Resource id={x} amount={1} />], [t.payout, <Resource id={y} amount={Number(rate)} />]);
    if (seed) rows.push([t.deposit, <Resource id={x} amount={xT} />], [t.matching, <Resource id={y} amount={yT} />]);
    if (pair?.mode === 'amm') rows.push([t.pool, <><Resource id={pair.x} /> · <Resource id={pair.y} /></>]);
    const daily = Math.min(terms.dailyLimitT ? terms.dailyLimitT * local.dailyMultiplier : Infinity, pair?.crewLimitT ?? Infinity);
    rows.push([t.dailyRoom, Number.isFinite(daily) ? tonnes(daily) : t.noLimit],
      [t.totalRoom, terms.absoluteLimitT ? tonnes(terms.absoluteLimitT) : t.noLimit], [t.restrictedList, customers]);
    if (pair?.mode === 'amm') rows.push([t.visitLp, acceptsVisitors ? t.public : t.private]);
    review({
      title: pair ? t.changeTerms : label, rows, confirm: label,
      ore: seed ? { worldId: port.id, tons: (x === 'ore' ? xT : 0) + (y === 'ore' ? yT : 0) } : undefined,
      note: seed ? t.depositHelp : fixed ? t.repricing : t.capHelp,
      execute: async () => {
        if (fixed) return api.setMarketSlot(port.id, market.id, {
          slotIndex: index, give: x, get: y, rate: Number(rate), ...terms,
        });
        if (seed) return api.seedAmmPool(port.id, market.id, {
          slotIndex: index, x, y, depositX: xT, depositY: yT, ...terms,
        });
        return post('terms', { ...location, action: 'terms', acceptsVisitors, terms });
      },
      done: seed ? 'seeded' : 'configured',
    });
  };
  return <Form onSubmit={submit} label={label} reason={reason}
    footnote={seed ? t.depositHelp : fixed ? t.repricing : undefined}>
    <span className="ex-kicker">{market.name} · {t.slot} {index + 1} · {port.name}</span>
    {(fixed || seed) && <div className="ex-fields">
      <ResourceSelect label={fixed ? t.input : t.firstReserve} value={x} onChange={setX} stock={local.stock} />
      <ResourceSelect label={fixed ? t.payout : t.secondReserve} value={y} onChange={setY} stock={local.stock} />
      {seed && <>
        <Quantity label={`${t.deposit} · ${resourceName(x)} (T)`} value={first} min={AMM_MIN_RESERVE_T}
          onChange={setFirst} fill={local.stock[x] ?? 0} />
        <Quantity label={`${t.deposit} · ${resourceName(y)} (T)`} value={second} min={AMM_MIN_RESERVE_T}
          onChange={setSecond} fill={local.stock[y] ?? 0} />
      </>}
    </div>}
    {fixed && <Quantity label={t.pricePer} value={rate} onChange={setRate} />}
    {fixed && <Flow from={<Resource id={x} amount={1} />} to={<Resource id={y} amount={Number(rate)} />}
      origin={t.input} destination={t.payout} />}
    {seed && <Details rows={[[t.spot, <Resource id={y} amount={yT / xT} />], [t.input, <Resource id={x} amount={1} />]]} />}
    {pair?.mode === 'amm' && <label className="ex-check">
      <Switch checked={acceptsVisitors} onChange={(e) => setAcceptsVisitors(e.target.checked)} />
      <span>{t.visitLp}</span>
    </label>}
    <Limits terms={terms} update={setTerms} scope={scope} setScope={setScope} />
    {previous && <div className="ex-actions">
      <button type="button" className="ex-action ex-critical" onClick={() => review({
        title: t.stop, rows: [[t.port, port.name], [t.slot, `${market.name} · ${index + 1}`],
          [t.input, <Resource id={previous.give} />], [t.payout, <Resource id={previous.get} />]],
        note: t.stopHelp, dangerous: true, confirm: t.stop,
        execute: () => post('terms', { ...location, action: 'close' }), done: 'stopped',
      })}>{t.stop}</button>
    </div>}
  </Form>;
}
