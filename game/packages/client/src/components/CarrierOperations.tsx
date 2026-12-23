/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { countResidents } from './carrierCensus';
import { useState } from 'react';
import { Anchor, Boxes, ChevronRight, Hammer, Orbit, Users } from 'lucide-react';
import {
  FOOD_RESOURCES,
  RESOURCES,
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
import { t } from '../i18n/en';
import { hullPortrait } from '../scenes/three/VesselStage';
import { displayKey, ItemIcon, ResourceCost, ResourceIcon } from './InventoryVisuals';
import { ProgressLine } from './Machining';
import { cargoMass } from './freight';

const bays = crusaderDocks();
const parts = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.fabricator !== 'spaceport');
const classes = ['cargo', 'civil', 'combat'] as const;
const sizes = ['s', 'm', 'l'] as const;
const label = t.galaxy;

type Props = {
  ship: ShipView;
  fleet: ShipView[];
  openHull: () => void;
  choose: (s: ShipView) => void;
  refitWorld?: string;
  feedback: (note: string) => void;
  refresh: () => Promise<unknown>;
};

export function CarrierOperations({
  ship,
  fleet,
  openHull,
  choose,
  refitWorld,
  feedback,
  refresh,
}: Props) {
  const [item, setItem] = useState('cargo_netting');
  const [category, setCategory] = useState<HullCategory>('cargo');
  const [size, setSize] = useState<HullSize>('s');
  const [engine, setEngine] = useState(ship.engineType ?? 'cold');
  const [name, setName] = useState('');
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
  async function submit(job: 'item' | 'hull') {
    if (pending) return;
    setPending(true);
    try {
      if (job === 'item') await api.fabricateAboard(ship.id, item);
      else {
        await api.buildShipAboard(ship.id, { category, size, name: name.trim(), engine });
        setName('');
      }
      feedback(label.cruApplied);
      await refresh();
    } catch (error) {
      const err = error as ApiError;
      feedback(label.cruRefused + ' — ' + (err.message ?? err.error));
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
                {label.cruPop} · {pop.total}
              </b>{' '}
              / {CRUSADER.popCap}
            </div>
            <div className="carrier-cohorts">
              <span>{pop.children} young</span>
              <span>{pop.actives} adults</span>
              <span>{pop.seniors} seniors</span>
            </div>
          </>
        )}
        <div>
          <Boxes size={14} aria-hidden />
          {label.cruStock}{' '}
          <b>
            {cargoMass(total)} / {CRUSADER.stockCapT} T
          </b>
        </div>
        <div className="carrier-goods">
          {stock.map(([k, n]) => (
            <span key={k} title={displayKey(k)}>
              <ResourceIcon resource={k} size={20} />
              <span>
                {RESOURCES[k as keyof typeof RESOURCES]?.name ?? displayKey(k)}
                <br />
                {cargoMass(n)} T
              </span>
            </span>
          ))}
        </div>
        {!(c.stock.oxygen! > 0) && (
          <span className="carrier-danger">Oxygen exhausted. Deliver oxygen from a docked hold.</span>
        )}
        {!(c.stock.water! > 0) && <span className="carrier-danger">Out of water. Send a cargo ship.</span>}
        {!FOOD_RESOURCES.some((k) => (c.stock[k] ?? 0) > 0) && (
          <span className="carrier-danger">Food exhausted. Deliver any grade of food.</span>
        )}
        {inventory.length > 0 && <div>{label.cruItems}</div>}
        {inventory.map(([k, n]) => (
          <div key={k}>
            <ItemIcon itemKey={k} size={28} />
            <span>
              {k.replaceAll('_', ' ')} ×{n}
            </span>
          </div>
        ))}
      </div>
      <button type="button" className="chart-key" onClick={openHull}>
        <Boxes size={16} /> {refitWorld ? 'Hold & refit · ' + refitWorld : 'Open carrier hold'}
      </button>
      <strong>
        <Anchor size={15} aria-hidden /> Flying docks <small>{escorts.length} escorting</small>
      </strong>
      <div className="carrier-docks">
        {sizes.map((s) => {
          const used = c.docks[s];
          return (
            <div key={s} aria-label={'Size ' + s.toUpperCase() + ' docks'}>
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
          Undock a crewed ship at this orbit and choose Dock at Crusader in Berth. Open that ship’s hold to
          deliver freight.
        </small>
      )}
      {guests.map((g) => (
        <button type="button" key={g.id} className="chart-key carrier-guest" onClick={() => choose(g)}>
          <img width="44" height="31" alt="" src={hullPortrait(g)} />
          <span>
            {g.name} · {g.hullSize?.toUpperCase()} {g.status === 'docked' ? 'berthed' : 'escort'}
          </span>
          <ChevronRight size={14} />
        </button>
      ))}
      {guests.length > 0 && (
        <small>
          The colony feeds your crews each day. Shortages draw on each ship’s own provisions. Keep
          emergency rations aboard.
        </small>
      )}
      {escorts.length > 0 && (
        <small>
          Escorts burn fuel from these stores, then their own tanks. Berth them before crossing a gate.
        </small>
      )}
      {escorts.some((g) => !(c.stock['fuel_' + (g.engineType ?? 'cold')]! > 0)) && (
        <span className="carrier-danger">
          Escort fuel depleted here. Supply the hold or an escort may be left behind.
        </span>
      )}
      <strong>
        <Hammer size={15} /> Onboard workshops{' '}
        <small>
          {c.orders.length} {c.orders.length === 1 ? 'order' : 'orders'}
        </small>
      </strong>
      {c.orders.map((order) => (
        <ProgressLine
          key={order.id}
          order={order}
          label={order.kind === 'item' ? displayKey(order.name) : order.name}
          details
        />
      ))}
      <label className="service-target">
        {label.cruFabricate}
        <select aria-label={label.cruFabricate} value={item} onChange={(e) => setItem(e.target.value)}>
          {parts.map((k) => (
            <option value={k} key={k}>
              {displayKey(k)}
            </option>
          ))}
        </select>
      </label>
      <div className="carrier-bill">
        <ItemIcon itemKey={item} size={46} />
        <span>
          {def.fabricationHours} h · {def.slot}
          <ResourceCost cost={def.fabricationCost} size={20} />
        </span>
      </div>
      <button type="button" className="chart-key" disabled={pending} onClick={() => submit('item')}>
        {label.cruFabricateDo}
      </button>
      <strong>{label.cruBuild}</strong>
      <div className="carrier-tools">
        <label className="service-target">
          Hull
          <select
            aria-label={label.cruBuild + ' — category'}
            value={category}
            onChange={(e) => {
              const next = e.target.value as HullCategory;
              if (next === 'combat' && size === 'l') setSize('m');
              setCategory(next);
            }}
          >
            {classes.map((x) => (
              <option key={x} value={x}>
                {displayKey(x)}
              </option>
            ))}
          </select>
        </label>
        <label className="service-target">
          Size
          <select
            aria-label={label.cruBuild + ' — size'}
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
          Engine
          <select aria-label="Onboard engine" value={engine} onChange={(e) => setEngine(e.target.value)}>
            {ENGINE_TYPES.map((x) => (
              <option key={x} value={x}>
                {displayKey(x)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="carrier-bill">
        <img
          width="64"
          height="46"
          src={hullPortrait({ hullCategory: category, hullSize: size, probeLevel: 1 })}
          alt=""
        />
        <span>
          {SHIP_BUILD_HOURS[size]} h · {engine}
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
