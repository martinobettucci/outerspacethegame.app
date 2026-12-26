/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { PeopleMix } from './ColonyPeoples';
import { resourceName } from '../i18n/terms';
import { levelMark, slotName, term, titleTerm } from '../i18n/catalogue';
import { combatText } from '../combat/copy';
import { UnitArt } from '../combat/Instruments';
import { ProbeBench } from './ProbeRack';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { countResidents } from './carrierCensus';
import { useState } from 'react';
import { Anchor, Boxes, ChevronRight, Hammer, Orbit, Truck, Users } from 'lucide-react';
import {
  ALL_UNIT_KEYS,
  BUILD_FUEL_FRACTION,
  CRUSADER_UNIT_HOURS,
  crusaderVehicleCapacity,
  ESCORT_RANGE_PC,
  FUEL_ORDER_DEFAULT,
  PROBE,
  resolveCost,
  UNITS,
  unitBuildCost,
  type UnitKey,
  type EngineType,
  FOOD_RESOURCES,
  ALL_GEAR_KEYS,
  GEAR,
  CRUSADER,
  crusaderDocks,
  ENGINE_TYPES,
  HULLS,
  SHIP_BUILD_HOURS,
  shipBuildCost,
  type HullCategory,
  type HullSize,
} from '@atg/shared';
import { api, type ApiError, type ShipView } from '../api';
import { useText } from '../i18n/language';
import { hullPortrait } from '../scenes/three/VesselStage';
import { ItemIcon, ResourceCost, ResourceIcon } from './InventoryVisuals';
import { ProgressLine } from './Machining';
import { HelpMark } from '../codex/help';
import { cargoMass } from './freight';
import { EngineComparison } from './EngineComparison';
import { tankLabel, formatPeople } from '../i18n/displayUnits';
import { routeValue } from '../i18n/issuedNames';

const bays = crusaderDocks();
const parts = ALL_GEAR_KEYS.filter((k) => !GEAR[k]?.freightOnly);
const plans = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.design);
const places = crusaderVehicleCapacity();
const classes = ['cargo', 'civil', 'combat'] as const;
const sizes = ['s', 'm', 'l'] as const;
/** Birth load of a probe: the server refuses a build with less aboard. */
const probeLoad = PROBE.tankU * BUILD_FUEL_FRACTION;

type Props = {
  ship: ShipView;
  fleet: ShipView[];
  openHull: () => void;
  choose: (s: ShipView) => void;
  sendProbe: (id: string) => void;
  refitWorld?: string;
  feedback: (note: ChartNotice) => void;
  refresh: () => Promise<unknown>;
};

export function CarrierOperations({
  ship,
  fleet,
  openHull,
  choose,
  sendProbe,
  refitWorld,
  feedback,
  refresh,
}: Props) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const label = useText().galaxy;
  const [item, setItem] = useState('cargo_netting');
  const [category, setCategory] = useState<HullCategory>('cargo');
  const [size, setSize] = useState<HullSize>('s');
  const [engine, setEngine] = useState(ship.engineType ?? 'cold');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<UnitKey>('turret_light');
  const [grade, setGrade] = useState(1);
  const [pending, setPending] = useState(false);
  const c = ship.crusader;
  if (!c) return null;
  const pop = c.pop && countResidents(c.pop);
  const stock = Object.entries(c.stock).filter(([, n]) => n > 1e-9);
  const total = stock.reduce((n, [, t]) => n + t, 0);
  const inventory = Object.entries(c.items).filter(([, n]) => n > 0);
  const guests = fleet.filter((s) => s.followShipId === ship.id);
  const escorts = guests.filter((s) => s.status === 'hovering');
  const def = GEAR[item]!;
  const hull = HULLS[`${category}_${size}`];
  const level = Math.min(grade, UNITS[unit].levels);
  const vehicle = combatText(lang);
  const roomFor = c.vehiclePlaces[UNITS[unit].size] < places[UNITS[unit].size];
  const moving = !!ship.followShipId || !['idle', 'hovering'].includes(ship.status);
  const fuelAboard = FUEL_ORDER_DEFAULT.reduce((sum, type) => sum + (c.stock['fuel_' + type] ?? 0), 0);
  async function submit(job: 'item' | 'hull' | 'unit') {
    if (pending) return;
    setPending(true);
    try {
      if (job === 'item') await api.fabricateAboard(ship.id, item);
      else if (job === 'unit') await api.buildUnitAboard(ship.id, unit, level);
      else {
        await api.buildShipAboard(ship.id, { category, size, name: name.trim(), engine });
        setName('');
      }
      feedback(tellChart('line', 'cruApplied'));
      await refresh();
    } catch (error) {
      feedback(tellChart('refused', 'cruRefused', error));
    } finally {
      setPending(false);
    }
  }
  return (
    <section aria-label={label.cruTitle} className="mobile-port">
      <strong>
        <Orbit size={17} aria-hidden /> {label.cruTitle}
      </strong>
      <div className="carrier-ledger">
        {pop && (
          <>
            <div>
              <Users size={14} aria-hidden />
              <b>
                {label.cruPop} · {formatPeople(lang, pop.total)}
              </b>{' '}
              / {formatPeople(lang, CRUSADER.popCap)}
            </div>
            <div className="carrier-cohorts">
              <span>{formatPeople(lang, pop.children)} {legends.young}</span>
              <span>{formatPeople(lang, pop.actives)} {legends.adults}</span>
              <span>{formatPeople(lang, pop.seniors)} seniors</span>
            </div>
            {c.peoples && <PeopleMix counts={c.peoples} />}
          </>
        )}
        <div>
          <Boxes size={14} aria-hidden />
          {label.cruStock}{' '}
          <b>
            {cargoMass(total, lang)} / {routeValue(CRUSADER.stockCapT, lang)} T
          </b>
        </div>
        <div className="carrier-goods">
          {stock.map(([k, n]) => (
            <span key={k} title={resourceName(lang, k)}>
              <ResourceIcon resource={k} size={20} />
              <span>
                {resourceName(lang, k)}
                <br />
                {cargoMass(n, lang)} T
              </span>
            </span>
          ))}
        </div>
        {!(c.stock.oxygen! > 0) && (
          <span className="carrier-danger">{legends.oxygenExhaustedDeliverOxygenFrom}</span>
        )}
        {!(c.stock.water! > 0) && <span className="carrier-danger">{legends.outOfWaterSendA}</span>}
        {!FOOD_RESOURCES.some((k) => (c.stock[k] ?? 0) > 0) && (
          <span className="carrier-danger">{legends.foodExhaustedDeliverAnyGrade}</span>
        )}
        {inventory.length > 0 && <div>{label.cruItems}</div>}
        {inventory.map(([k, n]) => (
          <div key={k}>
            <ItemIcon itemKey={k} size={28} />
            <span>
              {term(lang, k)} ×{n}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="chart-key" onClick={openHull}>
        <Boxes size={16} /> {refitWorld ? `${legends.holdRefit} ` + refitWorld : legends.openCarrierHold}
      </button>
      <strong>
        <Anchor size={15} aria-hidden /> {legends.flyingDocks} <small>{escorts.length} {legends.escorting}</small>
      </strong>
      <div className="carrier-docks">
        {sizes.map((s) => {
          const used = c.docks[s];
          return (
            <div key={s} aria-label={`${legends.size} ` + s.toUpperCase() + ` ${legends.docks}`}>
              <span>
                {s.toUpperCase()} · {used}/{bays[s]}
              </span>
              <div>
                {Array.from({ length: bays[s] }, (_, i) => (
                  <i key={i} data-used={i < used} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {guests.length === 0 && (
        <small>
          {legends.undockACrewedShipAt}
        </small>
      )}
      {guests.map((g) => (
        <button type="button" key={g.id} className="chart-key carrier-guest" onClick={() => choose(g)}>
          <img width="44" height="31" alt="" src={hullPortrait(g)} />
          <span>
            {g.name} · {g.hullSize?.toUpperCase()} {g.status === 'docked' ? legends.berthed : legends.escort}
          </span>
          <ChevronRight size={14} />
        </button>
      ))}
      {guests.length > 0 && (
        <small>
          {legends.theColonyFeedsYourCrews}
        </small>
      )}
      {escorts.length > 0 && (
        <small>
          {legends.escortsBurnFuelFromThese}
        </small>
      )}
      {escorts.some((g) => !(c.stock['fuel_' + (g.engineType ?? 'cold')]! > 0)) && (
        <span className="carrier-danger">
          {legends.escortFuelDepletedHereSupply}
        </span>
      )}
      <strong>
        <Hammer size={15} /> {legends.onboardWorkshops}{' '}
        <small>
          {c.orders.length} {c.orders.length === 1 ? legends.order : legends.orders}
        </small>
        <HelpMark topic="workshops" />
      </strong>
      {c.orders.map((order) => (
        <ProgressLine
          key={order.id}
          order={order}
          label={order.kind === 'item' ? titleTerm(lang, order.name)
            : order.kind === 'unit' ? vehicle.format.variant(order.name as UnitKey, order.level ?? 1) : order.name}
          details
        />
      ))}
      <label className="service-target">
        {label.cruFabricate}
        <select aria-label={label.cruFabricate} value={item} onChange={(e) => setItem(e.target.value)}>
          {([[legends.articles, parts], [legends.printedPlans, plans]] as const).map(([group, keys]) => (
            <optgroup key={group} label={group}>
              {keys.map((k) => (
                <option value={k} key={k}>
                  {term(lang, k)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="carrier-bill">
        <ItemIcon itemKey={item} size={46} />
        <span>
          {def.fabricationHours} h · {slotName(lang, def.slot)}
          <ResourceCost cost={resolveCost(def.fabricationCost, CRUSADER.climate)} size={20} />
        </span>
      </div>
      <button type="button" className="chart-key" disabled={pending} onClick={() => submit('item')}>
        {label.cruFabricateDo}
      </button>
      <strong>
        <Truck size={15} aria-hidden /> {legends.groundVehicles}
        <HelpMark topic="hangar" />
      </strong>
      <div className="carrier-docks" role="group" aria-label={legends.vehiclePlaces}>
        {sizes.map((s) => (
          <span key={s} data-full={c.vehiclePlaces[s] >= places[s] || undefined}>
            {s.toUpperCase()} · {c.vehiclePlaces[s]}/{places[s]}
          </span>
        ))}
      </div>
      {c.vehicles.map((v) => (
        <div className="carrier-bill" key={v.key + v.level}>
          <UnitArt kind={v.key} level={v.level} size={40} />
          <span>
            {vehicle.format.variant(v.key, v.level)} ×{v.count}
          </span>
        </div>
      ))}
      {c.vehicles.length > 0 && <small>{legends.vehiclesLeaveByDock}</small>}
      <div className="carrier-tools carrier-tools--pair">
        <label className="service-target">
          {legends.groundVehicle}
          <select aria-label={legends.groundVehicle} value={unit} onChange={(e) => setUnit(e.target.value as UnitKey)}>
            {ALL_UNIT_KEYS.map((k) => (
              <option key={k} value={k}>
                {vehicle.unitNames[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="service-target">
          {legends.vehicleLevel}
          <select aria-label={legends.vehicleLevel} value={level} onChange={(e) => setGrade(Number(e.target.value))}>
            {Array.from({ length: UNITS[unit].levels }, (_, i) => (
              <option key={i} value={i + 1}>
                {levelMark(lang, i + 1)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="carrier-bill">
        <UnitArt kind={unit} level={level} size={56} />
        <span>
          {CRUSADER_UNIT_HOURS} h · {legends.size} {UNITS[unit].size.toUpperCase()}
          <ResourceCost cost={unitBuildCost(unit, level)} size={20} />
        </span>
      </div>
      <button type="button" className="chart-key" disabled={pending || !roomFor} onClick={() => submit('unit')}>
        {legends.buildVehicle}
      </button>
      {!roomFor && <small>{legends.noPlaceOfThisSize}</small>}
      <ProbeBench
        quota={c.probes}
        stock={(resource) => c.stock[resource] ?? 0}
        waiting={fleet.filter((s) => s.hullCategory === 'probe' && s.status === 'idle'
          && Math.hypot(s.x - ship.x, s.y - ship.y) <= ESCORT_RANGE_PC)}
        place={legends.besideTheShip}
        help="hangar"
        build={async (probe) => {
          const built = await api.buildProbeAboard(ship.id, probe);
          feedback(tellChart('line', 'cruProbeBuilt'));
          return built.probeId;
        }}
        stop={moving ? legends.stopToBuildProbes : fuelAboard < probeLoad - 1e-9 ? legends.noProbeFuel : undefined}
        notice={() => <small>{legends.probeFuel(probeLoad)}</small>}
        send={sendProbe}
        refresh={refresh}
        feedback={feedback}
      />
      <strong>{label.cruBuild}</strong>
      <div className="carrier-tools">
        <label className="service-target">
          {legends.hull}
          <select
            aria-label={label.cruBuild + ` ${legends.category}`}
            value={category}
            onChange={(e) => {
              const next = e.target.value as HullCategory;
              if (next === 'combat' && size === 'l') setSize('m');
              setCategory(next);
            }}
          >
            {classes.map((x) => (
              <option key={x} value={x}>
                {term(lang, x)}
              </option>
            ))}
          </select>
        </label>
        <label className="service-target">
          {legends.size}
          <select
            aria-label={label.cruBuild + ` ${legends.sizeTitle}`}
            value={size}
            onChange={(e) => setSize(e.target.value as HullSize)}
          >
            {sizes
              .filter((x) => category !== 'combat' || x !== 'l')
              .map((x) => (
                <option key={x} value={x}>
                  {x.toUpperCase()}
                </option>
              ))}
          </select>
        </label>
        <label className="service-target">
          {legends.engine}
          <select aria-label={legends.onboardEngine} value={engine} onChange={(e) => setEngine(e.target.value)}>
            {ENGINE_TYPES.map((x) => (
              <option key={x} value={x}>
                {tankLabel(lang, x)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <EngineComparison category={category} size={size} engine={engine as EngineType} choosing />
      <div className="carrier-bill">
        <img
          width="64"
          height="46"
          src={hullPortrait({ hullCategory: category, hullSize: size, probeLevel: 1 })}
          alt=""
        />
        <span>
          {SHIP_BUILD_HOURS[size]} h · {tankLabel(lang, engine)}
          <ResourceCost cost={shipBuildCost(hull, 3)} size={20} />
        </span>
      </div>
      <input
        type="text"
        aria-label={label.cruBuildName}
        placeholder={label.cruBuildName}
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        type="button"
        className="chart-key"
        disabled={pending || name.trim().length < 2}
        onClick={() => submit('hull')}
      >
        {label.cruBuildDo}
      </button>
    </section>
  );
}
