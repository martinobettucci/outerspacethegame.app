/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { bourseRules, type BourseReceipt } from '@atg/shared';
import { Refusal } from './api';
import { Facts, Risk, Signal, Time, useMarket, validity, worldName, type Review } from './instruments';
import { pair } from './market';
import { protectionNote } from './refusals';

export type Draft = Extract<Review, { kind: 'order' }>;

export function Receipt({ item, value, signed, orderId }: {
  item: Draft; value: BourseReceipt; signed: boolean; orderId?: string | null;
}) {
  const market = useMarket();
  const { desk, f, t, lang } = market;
  const { ticket, place } = item;
  const { give, get, hours, depot, price, mT } = ticket;
  const name = worldName(desk, place.bodyId, t, place.name);
  const { base, quote, side } = pair(give, get);
  const unit = f.ratio(base, quote);
  if (!value.ok || value.refusal) return <Signal lang={lang} resource={give}
    error={new Refusal(value.refusal || 'refused', '', value.missingMt)} />;
  const total = value.fills.reduce((sum, fill) => sum + fill.mT, 0);
  const gross = side === 'buy' ? total : value.fills.reduce((sum, fill) =>
    sum + bourseRules.bourseQuoteMt(fill.mT, fill.price), 0);
  const cancelled = mT - value.restingMt - total;
  // Fuel that completes the cover stands beside the good, each with its bond.
  const locked = (part: 'principalMt' | 'bondMt', good: number) => value.paid
    ? value.paid.map((line) => f.material(line[part], line.resource)).join(' + ')
    : f.material(good, give);
  return <>
    {!signed && <Risk />}
    <div className="b4-receipt">
      <Facts rows={[
        [t.place, name],
        [t[side], f.material(mT, base)],
        [t.give, f.resource(give)],
        [t.get, f.resource(get)],
        [t.limit, f.price(price) + ' ' + unit],
        [t.duration, validity(hours, market)],
      ]} />
      <Facts rows={[
        [t.depot, depot.kind === 'world' ? worldName(desk, depot.bodyId, t) : t.giveTitle + ' · ' + name],
        [signed ? t.firstLock : t.cover, locked('principalMt', value.lockMt)],
        [signed ? t.firstBond : t.bond, locked('bondMt', value.bondMt)],
        [t.fee, f.material(value.feeMt, get)],
        ...(total ? [[t.netReceipt, f.material(gross - value.feeMt, get)] as [string, string]] : []),
        ...(value.maturityAt ? [[t.maturity, <Time value={value.maturityAt} />] as [string, JSX.Element]] : []),
        [value.maturityAt ? t.shipment : t.deadline, <Time value={value.dueAt} />],
        [t.protection, protectionNote(value.protection, lang)],
      ]} />
    </div>
    {value.maturityAt && <small>{!signed && ticket.expectedMaturityAt===null?t.opensWithOrder:t.endsEarly}</small>}
    {!place.own && <small>{t.minFee}</small>}
    <div className="b4-totals">
      <span>{signed ? t.filled : t.expected} <b>{f.quantity(total)}</b></span>
      <span>{t.resting} <b>{f.quantity(value.restingMt)}</b></span>
      {cancelled > 0 && <span>{t.released} <b>{f.quantity(cancelled)}</b></span>}
    </div>
    {value.fills.length > 0 && <ol className="b4-fills">
      {value.fills.map((fill, index) => <li key={index}>{f.material(fill.mT, base)} {t.at} {f.price(fill.price)} {unit}</li>)}
    </ol>}
    {signed && orderId && <p>{t.reference} · {orderId}</p>}
    {signed && !total && !value.restingMt && <p role="status">{t.noChange}</p>}
    {!signed && <p>{t.estimate} {value.bondMt > 0 && t.expiryWarning}</p>}
  </>;
}
