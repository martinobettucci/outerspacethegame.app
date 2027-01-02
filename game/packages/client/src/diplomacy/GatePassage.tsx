/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DESIGN_SYSTEM_APP.md §14.124 | docs/MANUAL_PLAN.md §10.106 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { crewBlock } from '../watch/crewReserves';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { diplomacyLabels } from '../i18n/diplomacyLabels';
import { fuelLabels } from '../i18n/fuelLabels';
import { GateScope } from '../components/GateScope';
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4 | docs/FLIGHT.md §2 | docs/DESIGN_GUIDE.md §9.4 | docs/DESIGN_SYSTEM.md §6 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5. */
import { Fragment, useState } from 'react';
import { OneWayPass } from './OneWayPass';
import { resourceName } from '../i18n/terms';
import { localeFor } from '../i18n/catalogue';
import { Orbit, LockKeyhole, ArrowRight } from 'lucide-react';
import { gateTollMult, MIN_CREW, STARGATE_EXIT_SCATTER_MAX_PC, type FuelSignature, type HullSize, type ResourceId } from '@atg/shared';
import { api, type ApiError, type ShipView, type StargateView, type GalaxyBody } from '../api.js';
import { useText } from '../i18n/language';
import { FuelTender } from '../payment/FuelTender';
import { purseOf, useFuelTender } from '../payment/tender';
import './gate.css';

interface Props {
  ship: ShipView;
  fleet: ShipView[];
  gates: StargateView[];
  bodies: GalaxyBody[];
  onNotice: (message: ChartNotice) => void;
  onPassed: (from: string, to: string) => void;
}

const amounts = {
  en: new Intl.NumberFormat(localeFor('en'), { maximumFractionDigits: 4 }),
  fr: new Intl.NumberFormat(localeFor('fr'), { maximumFractionDigits: 4 }),
};

/** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 | docs/MANUAL_PLAN.md §5 */
/** A gate may point beyond the chart. The far side remains anonymous
 * until seen, and the admission preview never includes the permit list. */
export function GatePassage({ ship, fleet, gates, bodies, onNotice, onPassed }: Props) {
  const lang = usePanelLanguage(),
    fr = lang === 'fr';
  const legends = diplomacyLabels[lang],
    quantity = amounts[lang];
  const t = useText();
  const [pending, setPending] = useState<string | null>(null);
  const at = ship.dockedBodyId ?? ship.hoverBodyId;
  if (!at || !['docked', 'hovering'].includes(ship.status)) return null;
  const local = gates.filter((g) => g.lostBodyId !== at && (g.aBodyId === at || g.bBodyId === at));
  if (!local.length) return null;
  const originName = bodies.find((b) => b.id === at)?.name ?? '';
  const routes = local.filter((g) => g.status === 'active');
  const formation = fleet.filter((s) => s.followShipId === ship.id);
  const carrying = ship.settlers > 0 || formation.some((s) => s.settlers > 0);
  const escorted = formation.some((s) => s.status === 'hovering');
  const required = ['personal', 'probe'].includes(ship.hullCategory)
    ? 0
    : MIN_CREW[ship.hullSize as HullSize];
  async function cross(gate: StargateView, from: string, fuel?: FuelSignature) {
    if (pending) return false;
    setPending(gate.id);
    try {
      await api.traverse(ship.id, gate.id, fuel);
      onNotice(tellChart('line', 'traversed'));
      onPassed(from, from === gate.aBodyId ? gate.bBodyId : gate.aBodyId);
      return true;
    } catch (error) {
      onNotice(tellChart('refused', 'traverseRefused', error));
      return false;
    } finally {
      setPending(null);
    }
  }
  return (
    <section className="gate-passage" aria-label={legends.availableGates}>
      <div className="gate-passage__header">
        <Orbit size={16} aria-hidden /> {legends.gateRoutes}
        <span>
          {legends.exitWithin} {STARGATE_EXIT_SCATTER_MAX_PC} pc
        </span>
      </div>
      <GateScope at={at} name={(id) => bodies.find((b) => b.id === id)?.name} routes={local} />
      {routes.map((gate, index) => (
        <GateRoute key={gate.id} {...{ ship, gate, index, at, bodies, carrying, escorted, required, originName, pending }}
          cross={cross} />
      ))}
      {routes.some((g) => !g.stakeholder && g.tollResource && g.tollAmount > 0) && (
        <p>{legends.payingATollEndsStarter}</p>
      )}
    </section>
  );
}

/** One gate and, when the hold is short of its toll, the payment in fuel. */
function GateRoute({ ship, gate, index, at, bodies, carrying, escorted, required, originName, pending, cross }: {
  ship: ShipView; gate: StargateView; index: number; at: string; bodies: GalaxyBody[];
  carrying: boolean; escorted: boolean; required: number; originName: string; pending: string | null;
  cross: (gate: StargateView, from: string, fuel?: FuelSignature) => Promise<boolean>;
}) {
  const lang = usePanelLanguage(),
    fr = lang === 'fr';
  const legends = diplomacyLabels[lang],
    quantity = amounts[lang];
  const t = useText();
  const farId = gate.aBodyId === at ? gate.bBodyId : gate.aBodyId;
  const far = bodies.find((b) => b.id === farId);
  const lost = gate.lostBodyId === farId;
  const destination = lost
    ? fr
      ? 'Espace libre près ' + (far?.name ? 'de ' + far.name : 'd’un monde perdu')
      : 'Open space near ' + (far?.name ?? 'a lost world')
    : (far?.name ?? (fr ? 'Autre extrémité · ' : 'the far side · ') + (index + 1));
  const due =
    !gate.stakeholder && gate.tollResource ? gate.tollAmount * gateTollMult(ship.accessories) : 0;
  // The world of the entrance collects the toll, so its rates apply.
  const tender = useFuelTender({ bodyId: at, resource: (gate.tollResource ?? 'ore') as ResourceId, dueT: due,
    service: true, delivery: { gateId: gate.id }, purse: purseOf(ship) });
  const short = tender.shortT;
  const resource = gate.tollResource ? resourceName(lang, gate.tollResource) : '';
  const bar = carrying
    ? fr
      ? 'Les colons ont besoin d’une planète de destination'
      : 'Settlers need a planetary destination'
    : escorted
      ? fr
        ? 'Amarrez les escortes ou traversez séparément'
        : 'Berth escorts or cross separately'
      : gate.admitted === false
        ? gate.restricted
          ? fr
            ? 'Route privée · autorisation requise'
            : 'Private route · no permit'
          : fr
            ? 'Accès fermé à cette extrémité'
            : 'Access closed at this endpoint'
        : ship.hullCategory === 'personal' && (lost || (far && !far.owned && !far.ally))
          ? fr
            ? 'Le vaisseau personnel exige une destination alliée'
            : 'Personal craft need an allied destination'
          : required > ship.crewCount
            ? (fr ? 'Équipage à bord ' : 'Crew aboard ') + ship.crewCount + '/' + required
            : crewBlock(lang, ship, required)
              ? crewBlock(lang, ship, required)
            : null;
  const reason = bar ?? (short > 0 && !tender.signature
    ? `${fr
      ? 'À charger · ' + quantity.format(short) + ' T · ' + resource
      : `Load ${quantity.format(short)} T more ${resource}`}${tender.quotes ? ', ' + fuelLabels[lang].orFuel : ''}`
    : null);
  const inFuel = !reason && tender.signature
    ? legends.tollInFuel(quantity.format(tender.signature.maxT), resourceName(lang, tender.signature.resource)) : '';
  return (
    <Fragment key={gate.id}>
      <button
        type="button"
        disabled={!!pending || !!reason}
        aria-label={`${t.galaxy.traverse} → ${destination} · ${
          reason ??
          (due > 0 ? `${quantity.format(due)} T ${resource} ${legends.toll}` : legends.noToll)
        }${inFuel && ` · ${inFuel}`}${lost ? ` ${legends.farWorldLostNoGate}` : ''}`}
        onClick={() => void cross(gate, at, tender.signature).then((crossed) => { if (!crossed) tender.reload(); })}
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
          {inFuel && <small>{inFuel}</small>}
          {lost && <small className="gate-passage__lost">{legends.farWorldLostNoGateBack}</small>}
        </span>
        {!reason && <ArrowRight size={17} aria-hidden />}
      </button>
      {!bar && <FuelTender tender={tender} />}
      {lost && (
        <details className="gate-scatter">
          <summary>
            {fr ? 'Examiner la dispersion' : 'Inspect scatter'} · {destination}
          </summary>
          <OneWayPass
            lang={lang}
            originName={originName}
            knownRemnant={far?.name}
            maxScatterPc={STARGATE_EXIT_SCATTER_MAX_PC}
          />
        </details>
      )}
    </Fragment>
  );
}
