/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.164 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
import { limitSummary, recordedLimits } from '../payment/FuelFields';
import { fuelLimitLabels } from '../i18n/fuelLimitLabels';
import { StopList, StopSummary } from '../components/LineStops';
import { useTimeBasis } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { detailText } from '../i18n/problems';
import { firingOrder } from './PatrolEditor';
import { resourceName } from '../i18n/terms';
import { formatWatch } from '../i18n/displayUnits';
import type { FlightProgramme, FlightRecord, Shuttle } from '@atg/shared';
import { LogSlips, slipText } from './LogSlips';
import { measureCheck } from './measureCheck';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { projectPath } from './projectPath';
import { RouteEndurance } from './RouteEndurance';
import { safetyChecks, tollManifest } from '@atg/shared';
import type { ShipView, GalaxyBody } from '../api';
import {
  type Language,
  type WorldSnapshot,
  predictSupply,
  modeName,
  resourceNamer,
  routeTicket,
  spare,
} from './logbook';
import { Pilotage, type Via, type Anchorage } from './Pilotage';
import { ArrowDownToLine, ArrowUpFromLine, Clock4, CircleCheck, Undo2 } from 'lucide-react';
import { routeValue } from '../i18n/issuedNames';

function Forecast({
  lang,
  route,
  space,
  home,
  away,
  fr,
}: {
  lang: Language;
  route: Shuttle;
  space: number;
  home: WorldSnapshot;
  away?: WorldSnapshot;
  fr: boolean;
}) {
  const result = predictSupply(route, space, home, away);
  const why = result.impediment;
  return (
    <div className="fd-forecast">
      <div>
        <strong>{fr ? 'Rotations possibles' : 'Stock projection'}</strong>
        <b>
          {result.completedTrips} / {result.requestedTrips}
        </b>
      </div>
      <div className="fd-bars" aria-hidden>
        {Array.from({ length: result.requestedTrips }, (_, i) => (
          <i key={i} data-lit={i < result.completedTrips} />
        ))}
      </div>
      {why && (
        <p>
          {fr ? 'Limite' : 'First limit'} · {why.trip} ·{' '}
          {why.site === 'home' ? (fr ? 'départ' : 'home') : fr ? 'arrivée' : 'destination'} ·{' '}
          {resourceName(lang, why.resource)} ·{' '}
          {why.availableT === null
            ? fr
              ? 'relevé manquant'
              : 'unread'
            : routeValue(Number(why.availableT.toFixed(3)), lang) + ' / ' + routeValue(why.requestedT, lang) + ' T'}
        </p>
      )}
      <small>
        {fr
          ? 'À stocks et capacité constants. La production, les vols et les droits restent à vérifier.'
          : 'Current stock and space only. Production, flight reserves and landing clearance can change.'}
      </small>
    </div>
  );
}

export function Reviewed({
  plan: p,
  ship,
  fleet,
  bodies,
  record,
  lang,
  home,
  away,
  stock,
  receiver,
  via,
  warning,
  sign,
  back,
  busy,
}: {
  plan: FlightProgramme;
  ship: ShipView;
  fleet: ShipView[];
  bodies: GalaxyBody[];
  record?: FlightRecord;
  lang: Language;
  home?: Anchorage;
  away?: Anchorage;
  stock?: WorldSnapshot;
  receiver?: WorldSnapshot;
  via?: Via;
  warning?: string | null;
  sign: () => void;
  back: () => void;
  busy: boolean;
}) {
  const fr = lang === 'fr';
  const scale = useTimeBasis(), now = useGameClock();
  const budget =
    !record || (record.blocked && record.progress.index === 0)
      ? projectPath(p, ship, bodies, fleet, lang, stock)
      : null;
  const steps = routeTicket(p, bodies, fleet, lang);
  const ledger = p.kind === 'trade' && p.gate ? tollManifest(p, record?.progress, ship.cargo) : undefined;
  const title =
    (fr ? 'Tous les ' : 'Every ') +
    p.period +
    (fr ? ' j de jeu' : p.period === 1 ? ' game day' : ' game days');
  return (
    <section className="fd-check" aria-labelledby="fd-check-title">
      <header>
        <span>
          {record
            ? fr
              ? 'Programme signé'
              : 'Signed flight programme'
            : fr
              ? 'Relecture sans frais'
              : 'Review · no payment'}
        </span>
        <h3 id="fd-check-title">{modeName(p.kind, lang)}</h3>
        <strong>
          <Clock4 size={15} />
          {title}
        </strong>
      </header>
      {record && (
        <div className="fd-receipt" role="status">
          <strong>
            {record.blocked
              ? fr
                ? 'Ordre suspendu'
                : 'Order suspended'
              : fr
                ? 'Dernière opération'
                : 'Last receipt'}
          </strong>
          {record.blocked && <p>{detailText(record.blockedDetail, lang) ?? record.blocked}</p>}
          {record.lastAction && (
            <p>
              {slipText(record.lastAction, lang)} ·{' '}
              {record.lastAt !== null ? formatWatch(lang, record.lastAt, true, false) : ''}
            </p>
          )}
          <span>
            {record.completed}{' '}
            {record.completed === 1
              ? fr
                ? 'rotation terminée'
                : 'completed circuit'
              : fr
                ? 'rotations terminées'
                : 'completed circuits'}
          </span>
          {record.progress.cells !== undefined && (
            <span>
              {routeValue(Number(record.progress.cells.toFixed(6)), lang)} T · {fr ? 'solde en piles' : 'remaining cells'}
            </span>
          )}
          {record.progress.bought !== undefined && record.progress.bought > 0 && (
            <span>
              {routeValue(Number(record.progress.bought.toFixed(6)), lang)} T · {fr ? 'achetées' : 'purchased'}
            </span>
          )}
        </div>
      )}
      {record && <LogSlips record={record} lang={lang} steps={steps} />}
      {'out' in p && (
        <div className="fd-freight">
          <div>
            <ArrowUpFromLine size={14} />
            <b>
              {routeValue(p.out.tons, lang)} T · {resourceName(lang, p.out.resource)}
            </b>
            <small>
              {fr ? 'Réserve' : 'Keep'} ≥ {p.out.floor} T
            </small>
          </div>
          <div>
            <ArrowDownToLine size={14} />
            <b>
              {p.back
                ? routeValue(p.back.tons, lang) + ' T · ' + resourceName(lang, p.back.resource)
                : fr
                  ? 'Retour à vide'
                  : 'Empty return'}
            </b>
            {p.kind === 'shuttle' && p.back && (
              <small>
                {fr ? 'Réserve' : 'Keep'} ≥ {p.back.floor} T
              </small>
            )}
          </div>
        </div>
      )}
      {p.kind === 'shuttle' && stock && !record && (
        <Forecast lang={lang} route={p} space={spare(ship)} home={stock} away={receiver} fr={fr} />
      )}
      {p.kind === 'trade' && (
        <>
          <p>
            {fr ? 'Vendre à partir de ' : 'Sell at least at '}
            {p.out.minimum} · {fr ? 'racheter à ' : 'buy at most at '}
            {p.back.maximum} {fr ? 'piles/T' : 'cells/T'}.{' '}
            {fuelLimitLabels[lang].trade}
          </p>
          {p.fuelLimits && <p>{recordedLimits(lang, p.fuelLimits, true)}</p>}
          <p>{limitSummary(lang, ship.fuelLimits, p.fuelLimits)} {fuelLimitLabels[lang].tighter}</p>
          {record && !p.fuelLimits && <p>{fuelLimitLabels[lang].legacy}</p>}
          {p.gate && home && away && via && ledger && (
            <Pilotage
              home={home}
              away={away}
              via={via}
              lang={lang}
              hold={p.gate.resource ? { [p.gate.resource]: ledger.spare } : {}}
              remaining={ledger.remaining}
              protectedT={ledger.protectedT}
              cap={p.gate.tollCap}
              resourceName={resourceNamer(lang)}
            />
          )}
        </>
      )}
      {p.kind === 'support' && (
        <p>
          {resourceName(lang, p.resource)} · {fr ? 'au plus' : 'up to'} {p.limit} u · {fr ? 'réserve' : 'retain'}{' '}
          {p.floor} u
        </p>
      )}
      {p.kind === 'escort' && (
        <p>
          {fr ? 'Interception indépendante et payante.' : 'Independent, paid intercept.'}{' '}
          {p.retaliate
            ? fr
              ? 'Riposte autorisée.'
              : 'Return fire authorised.'
            : fr
              ? 'Tir suspendu.'
              : 'Hold response.'}
        </p>
      )}
      {p.kind === 'patrol' && (
        <p>
          {firingOrder(p.engage, lang)}
        </p>
      )}
      {record && ship.line && <StopSummary line={ship.line} lang={lang} now={now}/>}
      {(!record || budget) && <StopList lang={lang} scale={scale} warning stops={[]} />}
      {budget?.legs.map((leg, index) => leg.stops?.length ? (
        <div key={index}>
          <strong>{index + 1} · {leg.name}</strong>
          <StopList lang={lang} scale={scale} stops={leg.stops} reserve={leg.reserve} crew={budget.crewDays != null}/>
        </div>
      ) : null)}
      {budget && <RouteEndurance {...budget} lang={lang} />}
      {budget && p.kind === 'trade' && (
        <small>{fr ? 'Retour estimé à pleine charge.' : 'Return calculated at full load.'}</small>
      )}
      {p.checks.length > 0 && (
        <ul className="fd-conditions">
          {p.checks.map((c, i) => (
            <li key={i}>
              {safetyChecks.describeCheck(c, lang, resourceNamer(lang))}
              {!record && (
                <small data-check={measureCheck(c, ship, lang, stock, receiver).status}>
                  {' '}
                  · {measureCheck(c, ship, lang, stock, receiver).text}
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      {warning && !record && (
        <p role="alert" className="fd-alarm">
          {warning}
        </p>
      )}
      {!record && 'out' in p && (
        <FirstMineNotice
          worldId={p.home.id}
          ships={fleet}
          loadingShipId={ship.id}
          oreT={p.out.resource === 'ore' ? p.out.tons : 0}
        />
      )}
      {!record && p.kind === 'shuttle' && (
        <FirstMineNotice
          worldId={p.away.id}
          ships={fleet}
          loadingShipId={ship.id}
          oreT={p.back?.resource === 'ore' ? p.back.tons : 0}
        />
      )}
      {!record && (
        <div className="fd-commit">
          <button type="button" disabled={busy} onClick={back}>
            <Undo2 size={15} />
            {fr ? 'Modifier' : 'Edit'}
          </button>
          <button type="button" disabled={busy || !!warning} className="fd-brass" onClick={sign}>
            <CircleCheck size={16} />
            {fr ? 'Signer le programme' : 'Sign programme'}
          </button>
        </div>
      )}
      <ol className="fd-ticket">
        {steps.map((s, i) => (
          <li key={i} aria-current={record?.progress.index === i ? 'step' : undefined}>
            <span>{String(i + 1).padStart(2, '0')}</span>
            <strong>{s.name}</strong>
            {s.description && <small>{s.description}</small>}
          </li>
        ))}
      </ol>
      <p>
        {fr
          ? 'L’arrêt conserve les opérations payées et la politique de tir. Un trajet engagé continue.'
          : 'Stop keeps settled transactions and the firing policy. A paid flight will continue.'}
      </p>
    </section>
  );
}
