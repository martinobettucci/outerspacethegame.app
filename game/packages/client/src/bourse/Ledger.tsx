/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { useState } from 'react';
import { ALL_RESOURCE_IDS, BOURSE_DEFAULT_SHARE_PCT, type BoursePosition } from '@atg/shared';
import { ArrowRight, Ban, Box, Settings2 } from 'lucide-react';
import { Blank, Material, Time, useMarket, useServerTime, worldName } from './instruments';
import { available, pair, tradable, unpledged } from './market';

export function Orders() {
  const { desk, f, t, review } = useMarket();
  return <section className="b4-ledger b4-well">
    <h3>{t.openOrders}<span>{desk.orders.length}</span></h3>
    {!desk.orders.length ? <Blank>{t.noOrders}</Blank> :
      <div className="b4-scroll" tabIndex={0} role="region" aria-label={t.openOrders}>
        <table aria-label={t.orders}>
          <thead><tr>{[t.place, t.limit, t.remaining, t.filled, t.depot, t.cover, t.bond, t.expires, t.ticket].map(label =>
            <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{desk.orders.map(order => {
            const { base, quote } = pair(order.give, order.get);
            const place = worldName(desk, order.bodyId, t, order.place);
            const depot = order.depot.kind === 'world' ? worldName(desk, order.depot.bodyId, t) : t.giveTitle;
            return <tr key={order.id}>
              <th scope="row"><bdi>{place}</bdi><small>{t[order.side]} · {f.resource(base)}</small>
                {order.maturityAt && <small>{t.maturity} <Time value={order.maturityAt} /></small>}
                <small title={order.id}>{t.reference} · {order.id.slice(0, 8)}</small></th>
              <td><strong>{f.price(order.price)}</strong><small>{f.ratio(base, quote)}</small></td>
              <td>{f.material(order.openMt, base)}</td><td>{f.material(order.filledMt, base)}</td>
              <td dir="auto">{depot}</td>
              <td>{f.material(order.lockedMt, order.give)}</td><td>{f.material(order.bondMt, order.give)}</td>
              <td><Time value={order.expiresAt} /></td>
              <td><button type="button" onClick={() => review({ kind: 'cancel', order })}
                aria-label={[t.cancelOrder, place, order.id].join(' · ')}>
                <Ban aria-hidden />{t.cancelOrder}
              </button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </section>;
}

export function Positions({ resell }: { resell: (position: BoursePosition) => void }) {
  const { desk, f, t, review } = useMarket();
  const now=useServerTime();
  return <section className="b4-ledger b4-well">
    <h3>{t.clearing}<span>{desk.positions.length}</span></h3>
    <p>{t.netting}</p>
    {!desk.positions.length ? <Blank>{t.noPositions}</Blank> :
      <div className="b4-scroll" tabIndex={0} role="region" aria-label={t.clearing}>
        <table aria-label={t.positions}>
          <thead><tr>{[t.place, t.net, t.onSite, t.arriving, t.depot, t.cover, t.bond, t.deadline, t.action].map(label =>
            <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{desk.positions.map(p => {
            const title = p.mT > 0;
            const stale=!!p.maturityAt && (!p.termDays || Date.parse(p.maturityAt)<=now);
            const onSite = available(p);
            const place = desk.places.find(row => row.bodyId === p.bodyId);
            const destination = desk.depots.some(d => d.bodyId !== p.bodyId);
            const free = unpledged(p);
            const name = worldName(desk, p.bodyId, t, p.place);
            const label = name + ' · ' + f.resource(p.resource);
            return <tr key={JSON.stringify([p.bodyId, p.resource, p.maturityAt, p.dueAt])}>
              <th scope="row"><bdi>{name}</bdi><Material id={p.resource} />{p.maturityAt&&<small>{t.atTerm} · {p.termDays} {t.day}</small>}</th>
              <td><strong data-side={title ? 'bid' : 'ask'}>{title ? '+' : ''}{f.quantity(p.mT)}</strong>
                <small>{title ? t.titles : t.amountDue}</small></td>
              <td>{f.quantity(title ? onSite : p.onSiteMt)}</td>
              <td>{title && !p.maturityAt && f.quantity(free - onSite)}</td>
              <td>{p.depotBodyId && worldName(desk, p.depotBodyId, t)}</td>
              <td>{f.quantity(p.lockedMt)}</td><td>{f.quantity(p.bondMt)}</td>
              <td>{p.maturityAt && <small>{t.maturity}</small>}<Time value={p.maturityAt ?? p.dueAt} /></td>
              <td>{title && <div className="b4-actions">
                {!stale && free > 0 && place && tradable(place) && <button type="button" onClick={() => resell(p)}
                  aria-label={t.resell + ' · ' + label}>{t.resell}<ArrowRight aria-hidden /></button>}
                {onSite ? <>
                  <button type="button" onClick={() => review({ kind: 'withdraw', position: p })}
                    aria-label={t.withdraw + ' · ' + label}>{t.withdraw}</button>
                  {destination ? <button type="button" onClick={() => review({ kind: 'seal', position: p })}
                    aria-label={t.seal + ' · ' + label}><Box aria-hidden />{t.seal}</button> :
                    <small>{t.noDestination}</small>}
                </> : <small>{stale?t.processing:p.maturityAt && free?t.awaitTerm:free ? t.noVault : t.pledged}</small>}
              </div>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </section>;
}

export function Depots() {
  const { desk, f, t, review } = useMarket();
  const [id, select] = useState(desk.depots[0]?.bodyId ?? '');
  const depot = desk.depots.find(d => d.bodyId === id);
  return <section className="b4-ledger b4-well">
    <h3>{t.resourceStock}
      {!!desk.depots.length && <select value={depot ? id : ''} onChange={e => select(e.target.value)} aria-label={t.depot}>
        {!depot && <option value="">{t.selectDepot}</option>}
        {desk.depots.map(d => <option key={d.bodyId} value={d.bodyId}>{worldName(desk, d.bodyId, t)}</option>)}
      </select>}
    </h3>
    {!depot ? <Blank>{desk.depots.length ? t.selectDepot : t.noDepots}</Blank> :
      <div className="b4-scroll" tabIndex={0} role="region" aria-label={t.depots}>
        <table aria-label={worldName(desk, depot.bodyId, t)}>
          <thead><tr>{[t.resource, t.stock, t.available, t.share, t.shareEdit].map(label =>
            <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{ALL_RESOURCE_IDS.map(resource => {
            const pct = depot.sharePct[resource] ?? BOURSE_DEFAULT_SHARE_PCT;
            return <tr key={resource}>
              <th scope="row"><Material id={resource} /></th>
              <td>{f.quantity(depot.stock[resource] ?? 0)}</td>
              <td>{f.quantity(depot.free[resource] ?? 0)}</td>
              <td><meter value={pct} min={0} max={100} aria-label={t.share + ' · ' + f.resource(resource)} /> {f.percent(pct)}</td>
              <td><button type="button" onClick={() => review({ kind: 'share', depot, resource })}
                aria-label={t.shareEdit + ' · ' + f.resource(resource)}>
                <Settings2 aria-hidden />{t.shareEdit}
              </button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
  </section>;
}
