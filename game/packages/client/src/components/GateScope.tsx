/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { useState } from 'react';
import { Orbit } from 'lucide-react';
import { Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { useGameClock } from '../hooks/useGameClock';
import { gateState, gateCaption, type GateReadout } from '../scenes/three/gate';
import { GateStage } from '../scenes/three/VesselStage';

type Route = GateReadout & { id: string; aBodyId: string; bBodyId: string; lostBodyId?: string | null };

export function GateScope({
  routes,
  at,
  name,
}: {
  routes: Route[];
  at: string;
  name: (id: string) => string | undefined;
}) {
  const [picked, pick] = useState<string>();
  const [expanded, toggle] = useState(false);
  const now = useGameClock();
  const gate = routes.find((item) => item.id === picked) ?? routes[0];
  if (!gate) return null;
  const mode = gateState(gate, now);
  const destination = (route: Route) =>
    name(route.aBodyId === at ? route.bBodyId : route.aBodyId) ?? 'Far side';
  return (
    <section className="gate-inspection" data-mode={mode} aria-label="Gate inspection">
      {routes.length > 1 && (
        <select
          aria-label="Gate to inspect"
          value={gate.id}
          onChange={(event) => pick(event.target.value)}
        >
          {routes.map((r, i) => (
            <option key={r.id} value={r.id}>
              {destination(r)} · {i + 1}
            </option>
          ))}
        </select>
      )}
      <div>
        <Indicator on={mode === 'active'} />
        <strong>{gate.lostBodyId && mode === 'active' ? 'One-way exit · far world lost' : gateCaption[mode]}</strong>
        <span>{destination(gate)}</span>
      </div>
      {gate.status === 'building' && gate.completesAt && (
        <OperationTimer compact completesAt={gate.completesAt} label="Gate assembly" tone="violet" />
      )}
      <button
        className="chart-key"
        type="button"
        aria-expanded={expanded}
        onClick={() => toggle(!expanded)}
      >
        <Orbit size={16} aria-hidden />
        {expanded ? 'Close gate view' : 'Inspect gate'}
      </button>
      {expanded && <GateStage mode={mode} />}
    </section>
  );
}
