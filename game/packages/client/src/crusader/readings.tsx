/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 | docs/DESIGN_SYSTEM.md §§1.5, 6–9 | docs/DESIGN_SYSTEM_APP.md §14.195 | docs/MANUAL_PLAN.md §10.173 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import type { ReactNode } from 'react';
import { ArrowUpRight, Crosshair } from 'lucide-react';
import { CRUSADER, GEAR, junkWearMost, totalFuelUnits } from '@atg/shared';
import { combatText } from '../combat/copy';
import type { ShipView } from '../api';
import { GearAbout, About } from '../components/About';
import { tankNow } from '../components/courseTurn';
import { ItemIcon } from '../components/InventoryVisuals';
import { ProgressLine } from '../components/Machining';
import { OperationTimer } from '../components/OperationTimer';
import { orderName } from '../components/ResourceLedger';
import { useGameClock } from '../hooks/useGameClock';
import { levelMark, term, titleTerm } from '../i18n/catalogue';
import { formatPeople, tankLabel } from '../i18n/displayUnits';
import { routeValue } from '../i18n/issuedNames';
import { deckLabels } from '../i18n/deckLabels';
import { peopleLabels } from '../i18n/peopleLabels';
import { useLanguage } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { aircraft } from '../watch/expeditionReadings';
import { placeWord } from '../scenes/whereabouts';
import { shields, type Entry } from './layout';
import { drawn, equipment, type Deck } from './manifest';

export function title(lang: Language, d: Deck, p: Entry) {
  const t = deckLabels[lang], i = p.i, mark = ' · ' + (i + 1);
  switch (p.kind) {
    case 'worker': return t.walk + mark + ' · ' + peopleLabels[lang].names[d.crew[i]!];
    case 'gun': return t.turret + mark;
    case 'warehouse': return t.warehouse + mark;
    case 'port': return t.ports + mark;
    case 'shield': return t.shield + ' · ' + t[shields[i]!];
    case 'lock': {
      const row = d.locks[i]!;
      return t.lock + ' ' + row.size.toUpperCase() + row.number + ' · ' + (row.guest?.name ?? (row.used ? t.occupied : t.vacant));
    }
    case 'vehicle': {
      const row = d.vehicleRows[i]!;
      return combatText(lang).format.variant(row.key, row.level) + (p.box ? mark : ' × ' + row.count);
    }
    case 'part': return titleTerm(lang, d.fit[i]!);
    case 'item': return titleTerm(lang, d.items[i]![0]) + ' × ' + d.items[i]![1];
    case 'ticket': return orderName(lang, d.ship.crusader.orders[i]!);
    case 'escort': return d.escorts[i]!.name;
    case 'loose': return d.probes[i]!.name + ' · ' + levelMark(lang, d.probes[i]!.probeLevel);
    case 'carried': return d.carried[i]!.name + ' · ' + levelMark(lang, d.carried[i]!.level);
    default: return t.areas[p.area];
  }
}

function Line({ name, children, bad }: { name: string; children: ReactNode; bad?: boolean }) {
  return <div className="upper-line" data-warning={bad || undefined}><span>{name}</span><b>{children}</b></div>;
}

export function condition(s: ShipView, lang: Language) {
  return routeValue(Math.ceil(s.hull.hp), lang) + ' / ' + routeValue(s.hull.maxHp, lang);
}

function Visitor({ craft, carrier, choose }: {
  craft: ShipView; carrier: ShipView; choose: (ship: ShipView) => void;
}) {
  const lang = useLanguage(), t = deckLabels[lang];
  return <>
    <Line name={aircraft(craft, lang)}>{placeWord(craft, lang, [carrier])}</Line>
    <Line name={t.hull}>{condition(craft, lang)}</Line>
    <Line name={t.tank}>{routeValue(totalFuelUnits(craft.fuel), lang, 2)} u</Line>
    {equipment(craft).length > 0 && <p>{equipment(craft).map((key) => term(lang, key)).join(' · ')}</p>}
    <button type="button" className="chart-key upper-command" onClick={() => choose(craft)}>
      {t.command}<ArrowUpRight size={16} aria-hidden />
    </button>
  </>;
}

function Drive({ ship }: { ship: ShipView }) {
  const lang = useLanguage(), t = deckLabels[lang], now = useGameClock();
  const tank = tankNow(ship, now);
  return <>
    {ship.engineType && <Line name={t.engine}>{tankLabel(lang, ship.engineType)}</Line>}
    <Line name={t.tank}>{routeValue(totalFuelUnits(tank), lang, 2)} / {routeValue(ship.tankU, lang)} u</Line>
    <Line name={t.draw}>{routeValue(ship.fuelRatePerDay, lang, 2)} u</Line>
    <Line name={t.priority}>{ship.fuelOrder.map((key) => tankLabel(lang, key)).join(' · ')}</Line>
    {ship.transfer?.endsAt && <OperationTimer label={t.transfer} completesAt={ship.transfer.endsAt} />}
    {ship.anchoredProbeId && <p>{t.anchor}</p>}
  </>;
}

type Follow = (id: string) => void;
const workshops = { item: 'article', unit: 'vehicles', ship: 'hulls' } as const;

function Work({ deck, entry, follow }: { deck: Deck; entry: Entry; follow: Follow }) {
  const lang = useLanguage(), t = deckLabels[lang];
  const orders = deck.ship.crusader.orders;
  const ticket = entry.kind === 'ticket';
  const order = ticket ? orders[entry.i] : orders.find((o) => workshops[o.kind] === entry.area);
  const factory = !ticket && entry.kind !== 'orders' && CRUSADER.infra.factoriesL3 &&
    <Line name={t.factory}>{levelMark(lang, 3)}</Line>;
  if (!order) return <>{factory}<p>{entry.area === 'orders' ? t.noOrder : t.quiet}</p></>;
  const workshop = workshops[order.kind];
  return <>
    {factory}
    {order.kind === 'ship' && order.category && order.size &&
      <Line name={t.hull}>{aircraft({ hullCategory: order.category, hullSize: order.size }, lang)}</Line>}
    {ticket && order.position != null && <Line name={t.position}>{order.position}</Line>}
    {!ticket && <>
      {order.status !== 'running' && <p>{t.quiet}</p>}
      <ProgressLine order={order} label={orderName(lang, order)} details />
    </>}
    <button type="button" className={'chart-key ' + (ticket ? 'upper-workshop' : 'upper-ticket')}
      onClick={() => follow(ticket ? workshop : 'ticket-' + order.id)}>
      {ticket ? t.areas[workshop] : t.ticket}<ArrowUpRight size={16} aria-hidden />
    </button>
  </>;
}

export function Reading({ deck: d, entry: p, choose, defence, follow }: {
  deck: Deck; entry: Entry; choose: (ship: ShipView) => void; defence: () => void; follow: Follow;
}) {
  const lang = useLanguage(), t = deckLabels[lang];
  const { ship, battle } = d, { station, engagement } = battle ?? {};
  const { i, kind } = p;
  const { copy, format } = combatText(lang);
  const count = (name: string, shown: number, total: number | string) =>
    <Line name={name + ' · ' + t.drawn}>{shown} / {total}</Line>;
  const xy = (x: number, y: number) => routeValue(x, lang, 2) + ' · ' + routeValue(y, lang, 2) + ' pc';
  const fit = d.fit[i];
  const lock = kind === 'lock' ? d.locks[i] : undefined;
  const vehicle = kind === 'vehicle' ? d.vehicleRows[i] : undefined;
  const probe = kind === 'carried' ? d.carried[i] : undefined;
  const guest = lock?.guest ?? (kind === 'escort' ? d.escorts[i] : kind === 'loose' ? d.probes[i] : undefined);
  const gear = kind === 'item' ? d.items[i]![0] : kind === 'part' ? fit : undefined;
  const noPicture = (!p.box && (kind === 'item' || kind === 'vehicle' || kind === 'part' || kind === 'escort' || kind === 'carried' || kind === 'loose'))
    || (lock?.guest && !lock.draw);
  const changing = shields.find((key) => key === ship.morphingShield);
  const work = p.kind === 'ticket' || (p.kind === 'orders' && !ship.crusader.orders.length)
    || p.kind === 'article' || p.kind === 'vehicles' || p.kind === 'hulls';
  return <div className="upper-values">
    {noPicture && <p>{t.notDrawn}</p>}
    {p.area === 'bridge' && <>
      <Line name={aircraft(ship, lang)}>{placeWord(ship, lang)}</Line>
      <Line name={t.here}>{xy(ship.x, ship.y)}</Line>
      {ship.formation && <Line name={t.formation}>{ship.formation.name} · {ship.formation.size}</Line>}
      {ship.mission && <OperationTimer label={t.destination + ' · ' + xy(ship.mission.destX, ship.mission.destY)}
        completesAt={ship.mission.arrivesAt} />}
      <Line name={t.crew}>{ship.crewCount}</Line>
      <Line name={t.aboard}>{d.residents ? formatPeople(lang, d.residents.total) : '—'}</Line>
      <Line name={t.beacon}>{ship.transponderOn ? t.on : t.off}</Line>
      {!!d.skies.length && <Line name={t.nearby}>{d.skies.map((b) => b.name).join(' · ')}</Line>}
    </>}
    {p.area === 'quarters' && <>
      <Line name={t.areas.quarters}>{levelMark(lang, CRUSADER.infra.residential)}</Line>
      <Line name={t.jobs}>{formatPeople(lang, CRUSADER.fixedJobs)}</Line>
      {d.workers === null ? <p>{t.noShift}</p> : <>
        {count(t.shift, d.crew.length, formatPeople(lang, d.workers))}
        <p>{t.shiftHint}</p>
      </>}
    </>}
    {p.area === 'stores' && <>
      {kind === 'warehouse' && <>
        <Line name={t.warehouse}>{levelMark(lang, CRUSADER.infra.warehouses[i]!)}</Line>
        {count(t.types, Math.min(drawn.itemKinds, d.items.length), d.items.length)}
        {!!d.items.length && <p>{t.shelf}</p>}
      </>}
      {!d.items.length && <p>{t.noStock}</p>}
    </>}
    {gear && GEAR[gear] && <>
      <div className="upper-part"><ItemIcon itemKey={gear} size={48} /><b>{title(lang, d, p)}</b></div>
      <GearAbout itemKey={gear} />
    </>}
    {p.area === 'docks' && <>
      {kind === 'port' && <Line name={t.ports}>{levelMark(lang, CRUSADER.infra.spaceports[i]!)}</Line>}
      {count(t.guest, d.locks.filter((row) => row.draw).length, Object.values(ship.crusader.docks).reduce((a, b) => a + b, 0))}
    </>}
    {p.area === 'escorts' && <>
      {count(t.areas.escorts, Math.min(drawn.escorts, d.escorts.length), d.escorts.length)}
      {!d.escorts.length && <p>{t.noEscort}</p>}
    </>}
    {guest && <Visitor craft={guest} carrier={ship} choose={choose} />}
    {work && <Work deck={d} entry={p} follow={follow} />}
    {p.area === 'vehicles' && <>
      {count(t.areas.vehicles, d.examples.length, d.vehicles.reduce((sum, v) => sum + v.count, 0))}
      {vehicle && <>
        <Line name={combatText(lang).format.variant(vehicle.key, vehicle.level)}>× {vehicle.count}</Line>
        <About kind="unit" itemKey={vehicle.key} level={vehicle.level} />
      </>}
    </>}
    {p.area === 'probes' && <>
      <Line name={t.pad}>{levelMark(lang, CRUSADER.infra.probePads[0])}</Line>
      {count(t.carried, Math.min(drawn.carried, d.carried.length), d.carried.length)}
      {count(t.waiting, Math.min(drawn.probes, d.probes.length), d.probes.length)}
      {probe && <>
        <Line name={t.hull}>{routeValue(probe.hp, lang, 1)}</Line>
        <Line name={t.tank}>{routeValue(probe.fuelUnits, lang, 2)} u</Line>
      </>}
    </>}
    {p.area === 'fittings' && <>
      {count(t.fitted, Math.min(drawn.fit, d.fit.length), d.fit.length)}
      {!d.fit.length && <p>{t.noFit}</p>}
      {ship.installingItem && ship.installCompletesAt &&
        <OperationTimer label={term(lang, ship.installingItem)} completesAt={ship.installCompletesAt} />}
    </>}
    {p.area === 'drive' && <>
      <Drive ship={ship} />
      {d.driveHit && <p data-warning>{t.driveHit}</p>}
    </>}
    {p.area === 'armor' && <>
      <Line name={t.hull} bad={d.damage > 0}>{condition(ship, lang)}</Line>
      <Line name={t.wear}>{routeValue(ship.hull.wearPerDay, lang, 2)}</Line>
      {ship.hull.kineticPerDay != null && <Line name={t.kinetic}>{routeValue(Math.min(ship.hull.kineticPerDay, junkWearMost(ship.accessories)), lang, 2)}</Line>}
      {shields.map((key) => <Line key={key} name={t[key]}>{ship.shields[key] ? t.yes : t.no}</Line>)}
      {changing && ship.morphCompletesAt &&
        <OperationTimer label={t.changing + ' · ' + t[changing]} completesAt={ship.morphCompletesAt} />}
    </>}
    {p.area === 'battery' && <>
      {station ? <>
        <Line name={t.battery} bad={station.guns}>{d.ready ? t.ready : t.held}</Line>
        <Line name={t.sensors} bad={station.sensors}>{station.sensors ? t.fault : t.ready}</Line>
        {station.guns && <p data-warning>{t.gunsHit}</p>}
        {station.sensors && <p data-warning>{t.sensorsHit}</p>}
        {station.fired != null && <Line name={t.fired}>{station.fired}</Line>}
      </> : <p>{t.noStation}</p>}
      {engagement ? <>
        <Line name={t.engagement}>{engagement.target}</Line>
        <Line name={t.round}>{engagement.round}</Line>
      </> : battle ? <p>{t.noBattle}</p> : null}
      {battle && <>
        <p>{t.rating}</p>
        <Line name={copy.air}>{format.numeric(battle.stats.air)}</Line>
        <Line name={copy.groundFire}>{format.numeric(battle.stats.ground)}</Line>
        <Line name={copy.range}>{routeValue(battle.stats.rangePc, lang, 2)} pc</Line>
      </>}
      <button type="button" className="chart-key upper-defence" onClick={defence}>
        <Crosshair size={16} aria-hidden />{t.defence}
      </button>
    </>}
  </div>;
}
