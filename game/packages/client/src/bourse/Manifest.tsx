/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { ArrowRight, Box, PackageCheck, Ship, Truck } from 'lucide-react';
import type { BourseTrip } from '@atg/shared';
import { Blank, Facts, Material, Risk, Time, useMarket, worldName } from './instruments';
import { loadingShips, rewards, shipLabel } from './market';

function Dispatch({ trip, offer }: { trip: BourseTrip; offer: boolean }) {
  const { desk, review, t } = useMarket();
  const ship = desk.ships.find(s => s.id === trip.shipId);
  const local = loadingShips(desk, trip);
  if (offer) return !desk.ships.length ? <small>{t.noShip}</small> :
    !desk.ships.some(s => s.freeContainers > 0) ? <small>{t.noRoom}</small> :
    <button type="button" onClick={() => review({ kind: 'accept', trip })}>
      <Ship aria-hidden />{t.accept}
    </button>;
  if (trip.status === 'aboard') {
    if (!ship && !trip.mine) return <small>{t.contracted}</small>;
    if (!trip.atDestination || (ship && ship.bodyId !== trip.to.bodyId)) return <small>{t.arrive}</small>;
    return <button type="button" onClick={() => review({ kind: 'deliver', trip })}>
      <PackageCheck aria-hidden />{t.deliver}
    </button>;
  }
  const canLoad = trip.mine && trip.status === 'ready' || trip.status === 'accepted' && !!ship;
  return <>
    {canLoad && (local.length ?
      <button type="button" onClick={() => review({ kind: 'load', trip })}><Box aria-hidden />{t.load}</button>
      : <small>{desk.ships.some(s => s.bodyId === trip.from.bodyId &&
          (!trip.shipId || s.id === trip.shipId)) ? t.noRoom : t.noLocalShip}</small>)}
    {trip.mine && trip.status === 'ready' && (desk.depots.length ?
      <button type="button" onClick={() => review({ kind: 'offer', trip })}><Truck aria-hidden />{t.offer}</button>
      : <small>{t.noDepot}</small>)}
    {trip.mine && (trip.status === 'offered' || trip.status === 'accepted') &&
      <button type="button" onClick={() => review({ kind: 'unoffer', trip })}>{t.unoffer}</button>}
  </>;
}

export function Manifest({ offers = false }: { offers?: boolean }) {
  const { t, f, desk } = useMarket();
  const trips = offers ? desk.carrierOffers.filter(trip => !trip.mine && trip.status === 'offered') : desk.trips;
  return <section className="b4-ledger b4-well">
    <h3>{offers ? t.offers : t.freight}<span>{trips.length}</span></h3>
    {offers && <p>{t.carrierHelp}</p>}
    {!!trips.length && <Risk />}
    {!trips.length ? <Blank>{offers ? t.noOffers : t.noTrips}</Blank> :
      <ol className="b4-scroll b4-manifest" tabIndex={0} aria-label={offers ? t.offers : t.trips}>
        {trips.map(trip => {
          const ship = desk.ships.find(s => s.id === trip.shipId);
          const from = worldName(desk, trip.from.bodyId, t, trip.from.name);
          const to = worldName(desk, trip.to.bodyId, t, trip.to.name);
          return <li key={trip.id}>
            <article aria-label={[from, t.to, to, f.material(trip.mT, trip.resource)].join(' ')}>
              <header>
                <span>{offers ? t.offers : trip.mine ? t.yourCargo : t.pilotCargo}</span>
                <strong>{t[trip.status]}</strong>
              </header>
              <h4>
                <bdi>{from}</bdi>
                <ArrowRight size={18} aria-hidden /><span className="b4-sr">{t.to}</span>
                <bdi>{to}</bdi>
              </h4>
              <Facts rows={[
                [trip.status === 'aboard' ? t.enRoute : t.loadOrigin, <Material id={trip.resource} mt={trip.mT} />],
                [t.containers, f.number(trip.containers)],
                [t.deadline, <Time value={trip.dueAt} />],
                [t.reward, trip.reward ? <>{rewards(trip).map((line) =>
                  <Material key={line.resource} id={line.resource} mt={line.mT} />)}</> : t.noReward],
                ...(!offers && trip.shipId ? [[t.pilot, ship ? shipLabel(ship, desk.ships) : t.contracted] as [string, string]] : []),
              ]} />
              <div className="b4-actions"><Dispatch trip={trip} offer={offers} /></div>
            </article>
          </li>;
        })}
      </ol>}
  </section>;
}
