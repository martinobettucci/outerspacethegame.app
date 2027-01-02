/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { lineWords } from '../i18n/lineStops';
import { placeWord } from '../scenes/whereabouts';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { legProgress } from '@atg/shared';
import { useState } from 'react';
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Ship hulls”, “Free flight”, and “Hovering”; docs/GAME_BOOK.md §6/§7/§14/§21; docs/DESIGN_GUIDE.md §7–§9. */
import { Navigation, Orbit, Rocket } from 'lucide-react';
import type { GalaxyBody, ShipView } from '../api.js';
import { useGameClock } from '../hooks/useGameClock.ts';
import { OperationTimer } from './OperationTimer.tsx';
import '../styles/fleet-operations.css';
import { routeValue } from '../i18n/issuedNames';

function bodyAt(
  bodies: readonly GalaxyBody[],
  x: number,
  y: number,
): GalaxyBody | undefined {
  return bodies.find(
    (body) => Math.abs(body.x - x) < 0.001 && Math.abs(body.y - y) < 0.001,
  );
}

function coordinateLabel(x: number, y: number, lang: 'en' | 'fr'): string {
  return `${routeValue(x, lang, 1)}${lang === 'fr' ? ' · ' : ', '}${routeValue(y, lang, 1)} pc`;
}

function dueAt(ship: ShipView): string | null {
  if (ship.line?.held) return new Date(ship.line.held.until).toISOString();
  return ship.mission?.arrivesAt ?? ship.establishesAt;
}

export function FleetOperations({
  ships,
  bodies,
  selectedShipId,
  shownShipId,
  onSelect,
}: {
  ships: readonly ShipView[];
  bodies: readonly GalaxyBody[];
  selectedShipId?: string | null;
  /** The ship whose panel is on screen: it reads its own countdown there. */
  shownShipId?: string | null;
  onSelect: (ship: ShipView) => void;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const now = useGameClock();
  const [expanded,setExpanded]=useState(false);
  const active = ships
    .filter((ship) => dueAt(ship) !== null)
    .sort(
      (a, b) =>
        Date.parse(dueAt(a) ?? '') - Date.parse(dueAt(b) ?? ''),
    );

  if (active.length === 0) return null;

  return (
    <section className="fleet-operations" aria-label={legends.activeFleetOperations}>
      <button className="fleet-telemetry-key" type="button" aria-expanded={expanded}
        aria-label={expanded?legends.collapseFleetTelemetry:legends.expandFleetTelemetry}
        onClick={()=>setExpanded(on=>!on)}>
        <Navigation size={14} aria-hidden/><strong>{active.length}</strong><span>{legends.active}</span>
      </button>

      <div className="fleet-operations__list">
        {(expanded?active:active.slice(0,1)).map((ship) => {
          const mission = ship.mission;
          const held = ship.line?.held;
          const state = held ? lineWords[lang].hold : placeWord(ship, lang, ships);
          const destination = mission
            ? mission.destBodyId
              ? bodies.find((body) => body.id === mission.destBodyId)?.name ??
                coordinateLabel(mission.destX, mission.destY, lang)
              : coordinateLabel(mission.destX, mission.destY, lang)
            : bodies.find(
                (body) => body.id === ship.hoverBodyId || body.id === ship.dockedBodyId,
              )?.name ?? coordinateLabel(ship.x, ship.y, lang);
          const origin = mission
            ? bodyAt(bodies, mission.originX, mission.originY)?.name ??
              coordinateLabel(mission.originX, mission.originY, lang)
            : legends.orbitalHold;
          const start = mission ? Date.parse(mission.departedAt) : Number.NaN;
          const end = mission ? Date.parse(mission.flightEndsAt ?? mission.arrivesAt) : Number.NaN;
          const progress = Number.isFinite(start) && Number.isFinite(end)
            ? legProgress(start, end, now, mission?.payment?.bends)
            : null;
          const deadline = dueAt(ship)!;
          const waits = !!held && held.until <= now;
          const timed = !waits && ship.id !== shownShipId;

          return (
            <button
              key={ship.id}
              type="button"
              className="fleet-operation"
              data-selected={selectedShipId === ship.id || undefined}
              data-timeless={!waits && !timed || undefined}
              onClick={() => onSelect(ship)}
              aria-label={`${legends.track} ${ship.name}, ${state}, destination ${destination}`}
            >
              <span className="fleet-operation__icon" aria-hidden="true">
                {ship.hullCategory === 'probe' ? (
                  <Orbit size={14} />
                ) : (
                  <Rocket size={14} />
                )}
              </span>
              <span className="fleet-operation__route">
                <strong>{ship.name}</strong>
                <span>
                  {held ? state + ' · ' + held.world.name : <>{origin} <i aria-hidden="true">→</i> {destination}</>}
                </span>
                {progress !== null && (
                  <span
                    className="fleet-operation__progress"
                    role="progressbar"
                    aria-label={`${ship.name} ${legends.flightProgress}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress * 100)}
                  >
                    <i style={{ transform: `scaleX(${progress})` }} />
                  </span>
                )}
              </span>
              {waits && <strong>{lineWords[lang].orders}</strong>}
              {timed && <OperationTimer
                completesAt={deadline}
                label={held ? lineWords[lang].until : mission ? legends.arrivalMark : legends.colonyLink}
                tone={mission ? 'violet' : 'warning'}
                compact
              />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
