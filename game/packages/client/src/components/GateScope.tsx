/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { bridgeLabels } from '../i18n/bridgeLabels';
import { useState } from 'react';
import { Orbit } from 'lucide-react';
import { Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { useGameClock } from '../hooks/useGameClock';
import { gateState, gateLabel, type GateReadout } from '../scenes/three/gate';
import { GateStage } from '../scenes/three/VesselStage';

type Route = GateReadout & { id: string; aBodyId: string; bBodyId: string; lostBodyId?: string | null };

export function GateScope({
  routes,
  at,
  name,
  quiet = false,
}: {
  routes: Route[];
  at: string;
  name: (id: string) => string | undefined;
  /** The list under it already gives the state and the far end of each gate. */
  quiet?: boolean;
}) {
  const lang = usePanelLanguage();
  const legends = bridgeLabels[lang];
  const [picked, pick] = useState<string>();
  const [expanded, toggle] = useState(false);
  const now = useGameClock();
  const local = routes.filter((r) => r.lostBodyId !== at && (r.aBodyId === at || r.bBodyId === at));
  const gate = local.find((item) => item.id === picked) ?? local[0];
  if (!gate) return null;
  const mode = gateState(gate, now);
  const destination = (route: Route) =>
    name(route.aBodyId === at ? route.bBodyId : route.aBodyId) ??
    (lang === 'fr' ? 'Autre extrémité' : 'Far side');
  return (
    <section className="gate-inspection" data-mode={mode} data-one-way={!!gate.lostBodyId} aria-label={legends.gateInspection}>
      {local.length > 1 && (
        <select
          className="ls-select"
          aria-label={legends.gateToInspect}
          value={gate.id}
          onChange={(event) => pick(event.target.value)}
        >
          {local.map((r, i) => (
            <option key={r.id} value={r.id}>
              {destination(r)} · {i + 1}
            </option>
          ))}
        </select>
      )}
      {!quiet && <div>
        <Indicator on={mode === 'active'} />
        <strong>
          {gate.lostBodyId && mode === 'active' ? legends.oneWayExitFarWorld : gateLabel(mode, lang)}
        </strong>
        <span>{destination(gate)}</span>
      </div>}
      {gate.status === 'building' && gate.completesAt && (
        <OperationTimer
          compact
          completesAt={gate.completesAt}
          label={lang === 'fr' ? 'Assemblage de la porte' : 'Gate assembly'}
          tone="violet"
        />
      )}
      <button
        className={quiet ? 'ls-button' : 'chart-key'}
        type="button"
        aria-expanded={expanded}
        onClick={() => toggle(!expanded)}
      >
        <Orbit size={16} aria-hidden />
        {expanded ? legends.closeGateView : legends.inspectGate}
      </button>
      {expanded && <GateStage mode={mode} oneWay={!!gate.lostBodyId} />}
    </section>
  );
}
