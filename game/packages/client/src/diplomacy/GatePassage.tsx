/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { GateScope } from '../components/GateScope';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4 | docs/FLIGHT.md §2 | docs/DESIGN_GUIDE.md §9.4 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5. */
import { useState } from 'react';
import { Orbit, LockKeyhole, ArrowRight } from 'lucide-react';
import { gateTollMult, MIN_CREW, STARGATE_EXIT_SCATTER_MAX_PC, type HullSize } from '@atg/shared';
import { api, type ApiError, type ShipView, type StargateView, type GalaxyBody } from '../api.js';
import { useText } from '../i18n/language';
import './gate.css';

interface Props {
  ship: ShipView;
  fleet: ShipView[];
  gates: StargateView[];
  bodies: GalaxyBody[];
  onNotice: (message: string) => void;
  onPassed: (from: string, to: string) => void;
}

const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

/** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 | docs/MANUAL_PLAN.md §5 */
/** A gate may point beyond the chart. The far side remains anonymous
 * until seen, and the admission preview never includes the permit list. */
export function GatePassage({ ship, fleet, gates, bodies, onNotice, onPassed }: Props) {
  const legends = diplomacyLabels[usePanelLanguage()];
  const t = useText();
  const [pending, setPending] = useState<string | null>(null);
  const at = ship.dockedBodyId ?? ship.hoverBodyId;
  if (!at || !['docked', 'hovering'].includes(ship.status)) return null;
  const local = gates.filter((g) => g.aBodyId === at || g.bBodyId === at);
  if (!local.length) return null;
  const routes = local.filter((g) => g.status === 'active');
  const formation = fleet.filter((s) => s.followShipId === ship.id);
  const carrying = ship.settlers > 0 || formation.some((s) => s.settlers > 0);
  const escorted = formation.some((s) => s.status === 'hovering');
  const required = ['personal', 'probe'].includes(ship.hullCategory)
    ? 0
    : MIN_CREW[ship.hullSize as HullSize];
  async function cross(gate: StargateView, from: string) {
    if (pending) return;
    setPending(gate.id);
    try {
      await api.traverse(ship.id, gate.id);
      onNotice(t.galaxy.traversed);
      onPassed(from, from === gate.aBodyId ? gate.bBodyId : gate.aBodyId);
    } catch (error) {
      const problem = error as ApiError;
      onNotice(`${t.galaxy.traverseRefused} — ${problem.message ?? problem.error ?? t.errors.generic}`);
    } finally {
      setPending(null);
    }
  }
  return (
    <section className="gate-passage" aria-label={legends.availableGates}>
      <div className="gate-passage__header">
        <Orbit size={16} aria-hidden /> {legends.gateRoutes}
        <span>{legends.exitWithin} {STARGATE_EXIT_SCATTER_MAX_PC} pc</span>
      </div>
      <GateScope at={at} name={(id) => bodies.find((b) => b.id === id)?.name} routes={local} />
      {routes.map((gate, index) => {
        const farId = gate.aBodyId === at ? gate.bBodyId : gate.aBodyId;
        const far = bodies.find((b) => b.id === farId);
        const lost = gate.lostBodyId === farId;
        const destination = lost
          ? `Open space near ${far?.name ?? 'a lost world'}`
          : (far?.name ?? `the far side · ${index + 1}`);
        const due =
          !gate.stakeholder && gate.tollResource ? gate.tollAmount * gateTollMult(ship.accessories) : 0;
        const short = gate.tollResource ? due - (ship.cargo[gate.tollResource] ?? 0) : 0;
        const resource = gate.tollResource?.replaceAll('_', ' ');
        const reason = carrying
          ? 'Settlers need a planetary destination'
          : escorted
            ? 'Berth escorts or cross separately'
            : gate.admitted === false
              ? gate.restricted
                ? 'Private route · no permit'
                : 'Access closed at this endpoint'
              : ship.hullCategory === 'personal' && (lost || (far && !far.owned && !far.ally))
                ? 'Personal craft need an allied destination'
                : required > ship.crewCount
                  ? `Crew aboard ${ship.crewCount}/${required}`
                  : short > 1e-9
                    ? `Load ${quantity.format(short)} T more ${resource}`
                    : null;
        return (
          <button
            key={gate.id}
            type="button"
            disabled={!!pending || !!reason}
            aria-label={`${t.galaxy.traverse} → ${destination} · ${
              reason ?? (due > 0 ? `${quantity.format(due)} T ${resource} ${legends.toll}` : legends.noToll)
            }${lost ? ` ${legends.farWorldLostNoGate}` : ''}`}
            onClick={() => void cross(gate, at)}
          >
            {gate.restricted ? <LockKeyhole size={15} aria-hidden /> : <Orbit size={15} aria-hidden />}
            <span>
              <strong>{pending === gate.id ? legends.crossing : destination}</strong>
              <small>
                {reason ??
                  (due > 0
                    ? `${quantity.format(due)} T ${resource} ${legends.toll}`
                    : gate.stakeholder
                      ? legends.ownerPassageNoToll
                      : legends.noToll)}
              </small>
              {lost && <small className="gate-passage__lost">{legends.farWorldLostNoGateBack}</small>}
            </span>
            {!reason && <ArrowRight size={17} aria-hidden />}
          </button>
        );
      })}
      {routes.some((g) => !g.stakeholder && g.tollResource && g.tollAmount > 0) && (
        <p>{legends.payingATollEndsStarter}</p>
      )}
    </section>
  );
}
