/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @spec docs/BACKLOG.md#O4-22 | docs/COMBAT.md §25 | docs/DAT.md §14.91 | docs/DESIGN_SYSTEM_APP.md §14.107 | docs/MANUAL_PLAN.md §10.91 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36 */
/** @spec docs/BACKLOG.md#O4-3 | docs/COMBAT.md §12 | docs/DAT.md §14.34 | docs/DESIGN_SYSTEM_APP.md §14.58 | docs/MANUAL_PLAN.md §10.35 */
import { useAudio } from '../../audio/useAudio';
import type { PlanView } from '../../scenes/three/orbit';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Crosshair, Minus, Plus, RotateCcw, RotateCw, ChevronUp, ChevronDown, Cloud, Orbit, PlaneLanding,
} from 'lucide-react';
import { surveyLabel } from '../fieldTown';
import type { BattleField } from '../battleField';
import { rangeName, type BattleRange } from '../battleRange';
import { fleetStage, type ScopeFrame, type Picket } from './fleetStage';
import './fleetScope.css';

export interface ScopeActor extends Picket {
  tag: string;
  title: string;
}
export const RANGE_ICONS = { orbit: Orbit, hover: Cloud, landing: PlaneLanding } as const satisfies Record<
  BattleRange,
  typeof Orbit
>;
interface Props {
  units: ScopeActor[];
  field?: BattleField;
  /** Name of the world under the fight, as the viewer knows it. */
  place?: string;
  state: ScopeFrame;
  select: (id: string) => void;
  fr: boolean;
}

export function FleetScope({ units, state, select, fr, field, place }: Props) {
  const { manager } = useAudio();
  const node = useRef<HTMLCanvasElement>(null);
  const marks = useRef(new Map<string, HTMLElement>());
  const view = useRef<ReturnType<typeof fleetStage> | null>(null);
  const choose = useRef(select);
  const [unavailable, fail] = useState(false);
  const rosterKey = useRef('');
  const key = units
    .map((u) => u.id + u.wing + (u.parade ? '*' : '') + JSON.stringify(u.figure ?? u.model))
    .join('/');
  const identity = field
    ? 'site/' + field.id + '/' + field.range
    : units.length && units.every((h) => h.parade)
      ? 'parade'
      : 'space';
  const position = useRef<{ identity: string; view: PlanView } | null>(null);
  const range = field && (field.range ?? 'hover');
  const RangeIcon = range && RANGE_ICONS[range];
  const sceneKey = field ? JSON.stringify(field) : identity;
  useEffect(() => {
    choose.current = select;
  }, [select]);
  useLayoutEffect(() => {
    if (!node.current) return;
    fail(false);
    try {
      const map = fleetStage(
        node.current,
        units,
        (id) => choose.current(id),
        (id, x, y, show) => {
          const tag = marks.current.get(id);
          if (!tag) return;
          tag.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
          tag.hidden = !show;
        },
        () => fail(true),
        field,
        position.current?.identity === identity ? position.current.view : undefined,
        manager.listener,
      );
      view.current = map;
      rosterKey.current = key;
      return () => {
        position.current = { identity, view: map.pose() };
        view.current = null;
        map.dispose();
      };
    } catch {
      fail(true);
    }
  }, [sceneKey, manager]);
  useLayoutEffect(() => {
    if (rosterKey.current !== key) {
      view.current?.roster(units);
      rosterKey.current = key;
    }
    view.current?.update(state);
  }, [state, key, sceneKey, units]);
  const controls = [
    ['q', fr ? 'Rotation à gauche' : 'Turn left', RotateCcw],
    ['e', fr ? 'Rotation à droite' : 'Turn right', RotateCw],
    ['PageUp', fr ? 'Incliner vers le haut' : 'Tilt up', ChevronUp],
    ['PageDown', fr ? 'Incliner vers le bas' : 'Tilt down', ChevronDown],
    ['-', fr ? 'Éloigner' : 'Zoom out', Minus],
    ['+', fr ? 'Rapprocher' : 'Zoom in', Plus],
    ['0', fr ? 'Recentrer' : 'Center', Crosshair],
  ] as const;
  return (
    <div className="fleet-optics" data-theater={range ?? 'space'}>
      <canvas
        ref={node}
        tabIndex={0}
        aria-label={
          range && range !== 'orbit'
            ? fr
              ? 'Champ de bataille au sol · ' + rangeName(range, fr) + '. Q et E pour tourner, flèches pour déplacer, 0 pour recentrer.'
              : 'Ground battlefield · ' + rangeName(range, fr) + '. Q and E to rotate, arrows to pan, 0 to reset.'
            : fr
              ? 'Théâtre orbital. Q et E pour tourner, flèches pour déplacer, 0 pour recentrer.'
              : 'Orbital field. Q and E to rotate, arrows to pan, 0 to reset.'
        }
        onKeyDown={(event) => {
          if (
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            view.current?.key(event.key, event.shiftKey)
          )
            event.preventDefault();
        }}
      />
      {!unavailable && (
        <div className="fleet-optics-tags" aria-hidden="true">
          {units.map((u) => (
            <span
              key={u.id}
              ref={(tag) => {
                if (tag) marks.current.set(u.id, tag);
                else marks.current.delete(u.id);
              }}
              className={
                (u.wing === 1 ? 'is-opposition' : 'is-friendly') +
                (u.id === state.focus ? ' is-current' : '') +
                (u.id === state.target ? ' is-aim' : '')
              }
            >
              <i />
              {u.tag}
            </span>
          ))}
        </div>
      )}
      {range && RangeIcon && (
        <span className="fleet-optics-range" role="status">
          <RangeIcon aria-hidden size={14} />
          <b>{rangeName(range, fr)}</b>
          {place && <span>· {place}</span>}
        </span>
      )}
      {field && range !== 'orbit' && (
        <span className="fleet-optics-plan" data-survey={field.terrain?.plan?.kind ?? 'masked'}>
          {surveyLabel(field.terrain, fr)}
        </span>
      )}
      {unavailable ? (
        <div className="fleet-optics-off">
          {fr
            ? 'Liaison visuelle indisponible. Les deux listes de formation restent actives.'
            : 'Video unavailable. Both formation lists remain live.'}
        </div>
      ) : (
        <div className="fleet-optics-keys" role="group" aria-label={fr ? 'Caméra' : 'Camera'}>
          {controls.map(([code, label, Icon]) => (
            <button
              type="button"
              key={code}
              aria-label={label}
              title={label + ' · ' + code}
              onClick={() => view.current?.key(code)}
            >
              <Icon aria-hidden size={15} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
