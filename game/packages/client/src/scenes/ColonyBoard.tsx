/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { useAudio } from '../audio/useAudio';
import { localIndustry } from '../audio/locations';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { BuildingKey } from '@atg/shared';
import type { PlanetDetail, PlanetBuilding } from '../api';
import { useGameClock } from '../hooks/useGameClock';
import { ParcelStatus, readSite, SightPlate } from '../components/SiteSight';
import { BearingControls } from '../components/BearingControls';
import { Analog } from '../components/Hardware';
import { ProgressLine } from '../components/Machining';
import { OperationTimer } from '../components/OperationTimer';
import { createSurface, surfaceLimits, type Projected } from './three/surfaceRuntime';
import type { PlanView } from './three/orbit';

type BoardProps = {
  closeUp: { id: string } | null;
  scale: number;
  planet: PlanetDetail;
  card: BuildingKey | null;
  selected: string | null;
  inspect: (id: string) => void;
  place: (index: number) => void;
  cancel: () => void;
};
const human = (key: string) => key.replace(/_/g, ' ');
export function ColonyBoard(props: BoardProps) {
  const mount = useRef<HTMLDivElement>(null);
  const parcelRadar = useRef<HTMLElement>(null);
  const surface = useRef<ReturnType<typeof createSurface> | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const { planet, card, selected } = props;
  const [pose, setPose] = useState<PlanView>({ x: 0, z: 0, zoom: 1, yaw: 45, tilt: 30 });
  const [positions, setPositions] = useState<Projected[]>([]);
  const { manager } = useAudio();
  const [target, setTarget] = useState(-1);
  const [error, setError] = useState(false);
  const [cycle, restart] = useState(0);
  useEffect(() => {
    if (!mount.current) return;
    const host = mount.current;
    const lost = (e: Event) => {
      e.preventDefault();
      setError(true);
    };
    const restore = () => restart((i) => i + 1);
    host.addEventListener('webglcontextlost', lost, true);
    host.addEventListener('webglcontextrestored', restore, true);
    const next = requestAnimationFrame(() => {
      const { planet: initial, card, selected } = latest.current;
      try {
        const live = createSurface(host, initial, {
          speed: () => latest.current.scale,
          aim: setTarget,
          pick: (index) => {
            const { planet, card, inspect, place } = latest.current;
            const occupied =
              index >= planet.tiles
                ? planet.buildings.filter((b) => b.tileIndex === null)[index - planet.tiles]
                : planet.buildings.find((b) => b.tileIndex === index);
            if (occupied) inspect(occupied.id);
            else if (card && index >= 0 && index < planet.tiles) place(index);
          },
          view: (pins, p) => {
            setPositions(pins);
            setPose(p);
          },
        });
        surface.current = live;
        live.reconcile(initial, !!card, selected);
        setError(false);
      } catch (e) {
        console.warn('Unable to initialise the surface renderer', e);
        setError(true);
      }
    });
    return () => {
      host.removeEventListener('webglcontextlost', lost, true);
      host.removeEventListener('webglcontextrestored', restore, true);
      cancelAnimationFrame(next);
      surface.current?.dispose();
      surface.current = null;
    };
  }, [planet.id, planet.tiles, planet.climate, cycle]);
  useEffect(() => {
    surface.current?.reconcile(planet, !!card, selected);
  }, [planet, card, selected]);
  useEffect(() => {
    if (!props.closeUp) return;
    if (error) {
      // The physical control still expands the site when the live
      // camera is unavailable. Leave focus on the initiating button.
      parcelRadar.current?.scrollTo({ top: 0, behavior: 'instant' });
    } else surface.current?.inspect(props.closeUp.id);
  }, [props.closeUp, error]);
  useEffect(() => {
    const layer = mount.current;
    if (!layer) return;
    const { sources, working } = localIndustry(
      planet,
      positions,
      layer.clientWidth,
      layer.clientHeight,
      selected,
      Date.now(),
      props.scale,
    );
    manager.listener.field(layer, sources, pose.zoom * 1.38);
    manager.action.visible(layer, working ? 'work' : null);
  }, [manager, planet, pose, positions, selected, props.scale]);
  useEffect(() => {
    const layer = mount.current;
    return () => {
      if (layer) {
        manager.listener.clear(layer);
        manager.action.visible(layer, null);
      }
    };
  }, [manager]);
  useEffect(() => {
    if (!card) return;
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[aria-modal=true]')) {
        e.preventDefault();
        latest.current.cancel();
      }
    }
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [card]);
  const buildings = new Map(
    planet.buildings.filter((b) => b.tileIndex !== null).map((b) => [b.tileIndex!, b]),
  );
  planet.buildings
    .filter((b) => b.tileIndex === null)
    .forEach((b, i) => buildings.set(planet.tiles + i, b));
  const tip =
    target >= planet.tiles
      ? planet.buildings.filter((b) => b.tileIndex === null)[target - planet.tiles]
      : buildings.get(target);
  const now = useGameClock();
  const stopped =
    planet.hibernation?.mode === 'sealed'
      ? (planet.hibernation.sealedMs ?? planet.hibernation.dueMs)
      : null;
  const reading = (b: PlanetBuilding | undefined) =>
    b ? readSite(b.condition, b.status, now, props.scale, stopped) : null;
  const incident = reading(tip);
  const closeUp =
    error && selected && selected === props.closeUp?.id
      ? planet.buildings.find((b) => b.id === selected)
      : undefined;
  const closeReading = reading(closeUp);
  const targetName =
    target < planet.tiles
      ? 'Site ' + String(target + 1).padStart(2, '0')
      : 'Pier ' + (target - planet.tiles + 1);
  const zoom = (level: number) => surface.current?.zoom(level);
  return (
    <>
      <div ref={mount} className="planet-canvas" data-testid="planet-canvas" />
      <div className="planet-tile-keyboard-layer" role="group" aria-label="Planet surface tiles">
        {positions.map(({ x, y, top }, index) => {
          const b = buildings.get(index);
          if (!b && (!card || index >= planet.tiles)) return null;
          const label =
            b && index >= planet.tiles
              ? 'Service pier ' + (index - planet.tiles + 1) + ' — ' + human(b.key) + ' L' + b.level
              : b
                ? `Tile ${index + 1} — ${human(b.key)} L${b.level}`
                : `Tile ${index + 1} — build ${human(card!)}`;
          const repair = b?.condition?.repairDueAt;
          const sight = reading(b);
          const state = sight ? [sight.label, sight.status, sight.armour].join(' · ') : '';
          const order = b && planet.machining?.find((o) => o.targetId === b.id);
          return (
            <span key={index}>
              <button
                type="button"
                className="planet-tile-keyboard-target"
                data-occupied={!!b}
                style={{ left: x, top: y }}
                aria-label={state ? label + ' · ' + state : label}
                title={state ? label + ' · ' + state : label}
                onFocus={() => surface.current?.focus(index)}
                onBlur={() => surface.current?.aim(-1)}
                onClick={() => (b ? props.inspect(b.id) : props.place(index))}
              >
                <span aria-hidden="true">
                  {index >= planet.tiles ? 'P' + (index - planet.tiles + 1) : index + 1}
                </span>
              </button>
              {b && repair && (
                <div
                  className="planet-world-operation"
                  aria-hidden="true"
                  style={{ left: x, top: Math.max(82, top) }}
                >
                  <OperationTimer
                    label={human(b.key) + ' · repairs'}
                    completesAt={new Date(repair).toISOString()}
                    tone="violet"
                    compact
                  />
                </div>
              )}
              {b?.completesAt && (
                <div
                  className="planet-world-operation"
                  aria-hidden="true"
                  style={{ left: x, top: Math.max(82, top) }}
                >
                  {order ? (
                    <ProgressLine order={order} />
                  ) : (
                    <OperationTimer
                      completesAt={b.completesAt}
                      label={human(b.key) + ' · ' + b.status}
                      tone={b.status === 'demolishing' ? 'danger' : 'warning'}
                      compact
                    />
                  )}
                </div>
              )}
            </span>
          );
        })}
      </div>

      {error && (
        <section className="surface-fallback" ref={parcelRadar} aria-label="Surface radar">
          <p role="alert">Surface video offline. Parcel commands remain available.</p>
          {closeUp && closeReading && (
            <div className="surface-magnifier" role="group" aria-label="Parcel inspection">
              <img
                src={
                  '/generated/models/building-' + closeUp.key + '-' + Math.min(3, closeUp.level) + '.webp'
                }
                alt=""
              />
              <SightPlate
                name={human(closeUp.key)}
                level={closeUp.level}
                sight={closeReading}
                site={
                  closeUp.tileIndex === null
                    ? 'Pier ' +
                      (planet.buildings
                        .filter((b) => b.tileIndex === null)
                        .findIndex((b) => b.id === closeUp.id) +
                        1)
                    : 'Site ' + (closeUp.tileIndex + 1)
                }
              />
            </div>
          )}
          {planet.buildings
            .filter((b) => b.tileIndex === null)
            .map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => props.inspect(b.id)}
                aria-pressed={selected === b.id}
              >
                <img
                  alt=""
                  src={'/generated/models/building-' + b.key + '-' + Math.min(3, b.level) + '.webp'}
                />
                <span>
                  Pier · {human(b.key)}
                  <ParcelStatus sight={reading(b)} />
                </span>
              </button>
            ))}
          {Array.from({ length: planet.tiles }, (_, i) => {
            const b = buildings.get(i);
            const depicted = b?.key ?? card;
            return (
              <button
                key={i}
                type="button"
                disabled={!b && !card}
                aria-pressed={!!b && selected === b.id}
                onClick={() => (b ? props.inspect(b.id) : props.place(i))}
              >
                {depicted ? (
                  <img
                    alt=""
                    src={
                      '/generated/models/building-' + depicted + '-' + Math.min(3, b?.level ?? 1) + '.webp'
                    }
                  />
                ) : (
                  <i aria-hidden />
                )}
                <span>
                  Tile {i + 1} · {b ? human(b.key) : card ? 'Build ' + human(card) : 'Free'}
                  <ParcelStatus sight={reading(b)} />
                </span>
              </button>
            );
          })}
        </section>
      )}
      <div className="surface-console">
        {error ? (
          <>
            <span className="surface-code">Auxiliary receiver</span>
            <span className="auxiliary-reading">
              {planet.tiles} land parcels
              <br />
              {planet.buildings.length} facilities
            </span>
            <button className="chart-key" type="button" onClick={() => restart((i) => i + 1)}>
              Restore surface video
            </button>
          </>
        ) : (
          <>
            <span className="surface-code">Surface optics</span>
            <div className="surface-zoom" role="group" aria-label="Surface magnification">
              <button type="button" aria-label="Zoom out" onClick={() => zoom(pose.zoom / 1.25)}>
                <Minus size={16} aria-hidden />
              </button>
              <Analog
                name="Surface zoom"
                kind="rotary"
                min={surfaceLimits.minZoom}
                max={surfaceLimits.maxZoom}
                value={pose.zoom}
                onValue={zoom}
                step={0.01}
                formatted={pose.zoom.toFixed(2) + '×'}
              />
              <button type="button" aria-label="Zoom in" onClick={() => zoom(pose.zoom * 1.25)}>
                <Plus size={16} aria-hidden />
              </button>
            </div>
            <BearingControls name="Surface" turn={(key) => surface.current?.key(key)} />
            <div className="surface-bearing" title="Drag to pan · Right drag to orbit · Home to reset">
              <span>
                MAG <strong>{pose.zoom.toFixed(2)}×</strong>
              </span>
              <span>
                AZ <b>{Math.round(pose.yaw) % 360}°</b> EL <b>{Math.round(pose.tilt)}°</b>
              </span>
            </div>
          </>
        )}
      </div>
      {!error && target >= 0 && tip && incident && (
        <SightPlate sight={incident} site={targetName} name={human(tip.key)} level={tip.level} />
      )}
      {!error && target >= 0 && !incident && (
        <div className="surface-plot">
          <b>{targetName}</b>
          {tip
            ? human(tip.key) + ' · L' + tip.level + ' · ' + tip.status
            : card
              ? 'Place ' + human(card)
              : 'Unoccupied'}
        </div>
      )}
    </>
  );
}
