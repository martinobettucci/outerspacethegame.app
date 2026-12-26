/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { Analog } from '../components/Hardware';
import type { ReactNode } from 'react';
import { useLanguage } from '../i18n/session';
import { Facts, Material, NumberField, ResourceField, Risk, ShipField, Time, useMarket, validity, worldName } from './instruments';
import { BOURSE_DEFAULT_SHARE_PCT, BOURSE_LOAD_HOURS, BOURSE_MAX_SHARE_PCT, bourseContainers, COMBAT,
  FOOD_RESOURCES, type BoursePaidLine, type ResourceId } from '@atg/shared';
import { available, loadingShips, loadLimit, pair, parcelReward, rewards, shipLabel, units } from './market';
import type { Action, Fields } from './review';
import { routeValue } from '../i18n/issuedNames';

type Rows = [string, ReactNode][];

/** What the chosen cap lets the owner put beyond a conquest, and what it does
 * not: an open order returns to stock before the plunder draw (O3.7). */
function ShareReach({ item, pct }: { item: Extract<Action, { kind: 'share' }>; pct: number }) {
  const { f, t } = useMarket();
  const lang = useLanguage();
  const stockMt = item.depot.stock[item.resource] ?? 0;
  const { oxygen, silicon } = item.depot.keeps;
  const vital = item.resource === 'water' || FOOD_RESOURCES.includes(item.resource as ResourceId) ||
    (item.resource === 'oxygen' && oxygen) || (item.resource === 'silicon' && silicon);
  const reserve = oxygen && silicon ? t.shareVitalBoth : oxygen ? t.shareVitalOxygen
    : silicon ? t.shareVitalSilicon : t.shareVital;
  return <>
    <Facts rows={[[t.shareReach, f.quantity(Math.floor(stockMt * pct / 100))]]} />
    <p className="b4-risk">{t.shareRaid.replace('{plunder}', routeValue(COMBAT.plunderFraction * 100, lang))}</p>
    {vital && <small>{reserve}</small>}
  </>;
}

export function Edit({ item, fields, change }: {
  item: Action; fields: Fields; change: (next: Fields) => void;
}) {
  const { desk, f, t } = useMarket();
  const { amount, resource, shipId, worldId, pct } = fields;
  const ship = desk.ships.find(s => s.id === shipId);
  const depot = desk.depots.find(d => d.bodyId === worldId);
  const mT = units(amount, 3);
  const maximum = 'position' in item ? available(item.position) : item.kind === 'load' && ship ? loadLimit(item.trip, ship) : null;
  const noReward = item.kind === 'load' && mT && parcelReward(item.trip, mT) === 0;
  const invalid = !!amount && (!mT || (maximum !== null && mT > maximum));
  if (item.kind === 'share') {
    const cap = item.depot.sharePct[item.resource] ?? BOURSE_DEFAULT_SHARE_PCT;
    return <>
      <Facts rows={[[t.depot, worldName(desk, item.depot.bodyId, t)], [t.resource, <Material id={item.resource} />],
        [t.stock, f.quantity(item.depot.stock[item.resource] ?? 0)], [t.share, cap + ' %']]} />
      <label className="b4-field">
        <span>{t.share} · <strong>{pct} %</strong></span>
        <Analog kind="horizontal" name={t.share} min={0} max={BOURSE_MAX_SHARE_PCT}
          value={pct} step={1} formatted={pct + ' %'} onValue={value => change({ ...fields, pct: value })} />
        <span className="b4-bounds"><span>0 %</span><span>{BOURSE_MAX_SHARE_PCT} %</span></span>
      </label>
      <ShareReach item={item} pct={pct} />
      <small>{t.remote}</small>
      {cap === pct && <small>{t.shareSame}</small>}
    </>;
  }
  return <>
    {item.kind === 'load' && <Risk />}
    {'position' in item && <Facts rows={[
      [t.place, worldName(desk, item.position.bodyId, t, item.position.place)], [t.titles, <Material id={item.position.resource} mt={item.position.mT} />],
      [t.onSite, f.quantity(available(item.position))],
    ]} />}
    {'trip' in item && <RouteFacts item={item} />}
    {item.kind === 'offer' && <ResourceField label={t.reward} value={resource}
      change={resource => change({ ...fields, resource })} />}
    {(item.kind === 'offer' || item.kind === 'seal') && <label className="b4-field">
      <span>{item.kind === 'offer' ? t.depot : t.destination}</span>
      <select value={worldId} required onChange={e => change({ ...fields, worldId: e.target.value })}>
        <option value="">{t.chooseWorld}</option>
        {desk.depots.filter(d => item.kind !== 'seal' || item.position.bodyId !== d.bodyId).map(d => <option key={d.bodyId} value={d.bodyId}>{worldName(desk, d.bodyId, t)}</option>)}
      </select>
      {item.kind === 'offer' && depot && <small>{t.available} · {f.material(depot.free[resource] ?? 0, resource)}</small>}
    </label>}
    {(item.kind === 'accept' || item.kind === 'load') && <>
      <ShipField value={shipId} label={t.ship} change={shipId => change({ ...fields, shipId })}
        ships={item.kind === 'load' ? loadingShips(desk, item.trip) : desk.ships.filter(s => s.freeContainers > 0)} />
      {ship && <small>{shipLabel(ship, desk.ships)} · {ship.bodyId ? worldName(desk, ship.bodyId, t) : t.inFlight}
        {' · '}{t.freeBoxes} {ship.freeContainers}</small>}
    </>}
    {item.kind !== 'accept' && <NumberField label={t.quantity + ' (T)'} value={amount}
      change={amount => change({ ...fields, amount })} hint={maximum !== null ? t.max + ' · ' + f.quantity(maximum) : t.exact}
      error={noReward ? t.tinyReward : invalid ? (!mT ? t.quantityError + ' ' + t.exact : t.max + ' · ' + f.quantity(maximum!)) : ''} />}
  </>;
}

function RouteFacts({ item, children }: { item: Extract<Action, { trip: unknown }>; children?: ReactNode }) {
  const market = useMarket();
  const { desk, t, f } = market;
  const { trip } = item;
  const rows: Rows = [
    [t.origin, worldName(desk, trip.from.bodyId, t, trip.from.name)],
    [t.destination, worldName(desk, trip.to.bodyId, t, trip.to.name)],
    [t.freight, <Material id={trip.resource} mt={trip.mT} />],
    [t.containers, trip.containers], [t.deadline, <Time value={trip.dueAt} />],
  ];
  if (item.kind === 'accept') rows.push([t.loadWithin, validity(BOURSE_LOAD_HOURS, market)]);
  if (trip.reward) rows.push([t.reward, rewards(trip).map((line) => f.material(line.mT, line.resource)).join(' + ')]);
  return <><Facts rows={rows} />{children}</>;
}

export function CommandSummary({ item, fields, paid }: {
  item: Action; fields: Fields;
  /** What an offer takes from its depot, when fuel completes the good. */
  paid?: BoursePaidLine[];
}) {
  const { desk, f, t } = useMarket();
  const { amount, worldId, resource, pct } = fields;
  const mT = units(amount, 3);
  if (item.kind === 'place') return <>
    <Facts rows={[[t.place, worldName(desk, item.place.bodyId, t)]]} />
    {item.place.open && <p className="b4-risk">{t.closeWarning}</p>}
  </>;
  if (item.kind === 'share') return <>
    <Facts rows={[
      [t.depot, worldName(desk, item.depot.bodyId, t)], [t.resource, <Material id={item.resource} />],
      [t.share, (item.depot.sharePct[item.resource] ?? BOURSE_DEFAULT_SHARE_PCT) + ' % → ' + pct + ' %'],
    ]} />
    <ShareReach item={item} pct={pct} />
  </>;
  if (item.kind === 'cancel') {
    const o = item.order;
    const { base, quote } = pair(o.give, o.get);
    return <>
      <Facts rows={[
        [t.place, worldName(desk, o.bodyId, t, o.place)], [t.reference, o.id], [t[o.side], f.material(o.openMt, base)],
        [t.limit, f.price(o.price) + ' ' + f.ratio(base, quote)], [t.filled, f.quantity(o.filledMt)],
        [t.depot, o.depot.kind === 'world' ? worldName(desk, o.depot.bodyId, t) : t.giveTitle],
        [t.cover, f.material(o.lockedMt, o.give)], [t.bond, f.material(o.bondMt, o.give)],
      ]} />
      <p>{t.cancellation}</p>
    </>;
  }
  if ('position' in item) {
    const rows: Rows = [[t.place, worldName(desk, item.position.bodyId, t, item.position.place)], [t.quantity, f.material(mT!, item.position.resource)]];
    if (item.kind === 'seal') rows.push([t.destination, worldName(desk, worldId, t)]);
    return <>
      {item.kind === 'seal' && <Risk />}
      <Facts rows={rows} />
      <p>{item.kind === 'seal' ? t.sealHelp : t.withdrawHelp}</p>
    </>;
  }
  const rows: Rows = [];
  const ship = desk.ships.find(s => s.id === (fields.shipId || item.trip.shipId));
  if (ship) rows.push([t.ship, shipLabel(ship, desk.ships)]);
  if (item.kind === 'load' && mT) {
    rows.push([t.load, f.material(mT, item.trip.resource)], [t.usedBoxes, bourseContainers(mT)]);
    if (item.trip.reward && item.trip.mT > mT) {
      rows.push([t.parcelPay, rewards(item.trip).flatMap((line) => {
        const share = parcelReward(item.trip, mT, line)!;
        return share ? [f.material(share, line.resource)] : [];
      }).join(' + ')]);
    }
  }
  if (item.kind === 'offer') rows.push([t.reward, paid
    ? paid.map((line) => f.material(line.principalMt, line.resource)).join(' + ')
    : f.material(mT!, resource)], [t.depot, worldName(desk, worldId, t)]);
  return <>
    {item.kind !== 'deliver' && item.kind !== 'unoffer' && <Risk />}
    <RouteFacts item={item}>{rows.length > 0 && <Facts rows={rows} />}</RouteFacts>
    <p>{t[`${item.kind}Help`]}</p>
  </>;
}
