/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { SpendReview } from '../unlock/SpendReview';
import { AboutSection, ListAbout } from './About';
import { spendCopy } from '../unlock/spendCopy';
import { resourceName } from '../i18n/terms';
import { levelMark } from '../i18n/catalogue';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { placeName } from '../scenes/whereabouts';
import {tankLabel,formatMetric} from '../i18n/displayUnits'
import { fleetLabels } from '../i18n/fleetLabels';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, Radar, Satellite } from 'lucide-react';
import { probeBuildCost, totalFuelUnits, type ProbeLevel, type ProbeQuota } from '@atg/shared';
import { api, type ApiError, type PlanetDetail, type ShipView } from '../api';
import { hullPortrait } from '../scenes/three/VesselStage';
import { OperationTimer } from './OperationTimer';
import { FirstMineNotice } from './FirstMineNotice';
import { useText } from '../i18n/language';
import { HelpMark, type HelpTopic } from '../codex/help';
import { routeValue } from '../i18n/issuedNames';

type Updates = { refresh: () => Promise<unknown>; feedback: (message: ChartNotice) => void };
export function FuelSelector({ ship, refresh, feedback }: Updates & { ship: ShipView }) {
  const lang=usePanelLanguage()
  const legends = fleetLabels[lang];
  const t = useText();
  const [order, setOrder] = useState(ship.fuelOrder);
  const [saving, setSaving] = useState(false);
  const stored = ship.fuelOrder.join(',');
  useEffect(() => {
    setOrder(stored.split(','));
  }, [stored, ship.id]);
  function swap(i: number, j: number) {
    const changed = order.slice();
    [changed[i], changed[j]] = [order[j]!, order[i]!];
    setOrder(changed);
  }
  async function apply() {
    setSaving(true);
    try {
      await api.probeFuelOrder(ship.id, order);
      await refresh();
      feedback(tellChart('fuelOrder'));
    } catch (error) {
      feedback(tellChart('failed', error));
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="reserve-order" aria-label={legends.probeFuelOrder}>
      <strong>{legends.drawOrder}</strong>
      {order.map((type, i) => (
        <div key={type} className="fuel-bank" data-lit={type === ship.fuelType}>
          <span>
            {i + 1} {tankLabel(lang,type)}
          </span>
          <output>{formatMetric(lang,ship.fuel[type]??0,'',2)} u</output>
          <button
            type="button"
            aria-label={`${legends.use} ` + tankLabel(lang,type) + ` ${legends.earlier}`}
            disabled={!i || saving}
            onClick={() => swap(i, i - 1)}
          >
            <ArrowUp size={15} />
          </button>
          <button
            type="button"
            aria-label={`${legends.use} ` + tankLabel(lang,type) + ` ${legends.later}`}
            disabled={i === order.length - 1 || saving}
            onClick={() => swap(i, i + 1)}
          >
            <ArrowDown size={15} />
          </button>
        </div>
      ))}
      <button
        className="chart-key"
        type="button"
        disabled={saving || stored === order.join(',') || !!ship.transfer}
        onClick={apply}
      >
        <Check size={16} /> {legends.saveFuelOrder}
      </button>
      {ship.transfer && <small>{legends.disconnectTheFuelLineTo}</small>}
    </section>
  );
}

export function ProbeRack({
  bodyId,
  ships,
  send,
  refresh,
  feedback,
  initialLevel,
}: Updates & {
  bodyId: string;
  initialLevel?: ProbeLevel;
  ships: ShipView[];
  send: (id: string) => void;
}) {
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const [planet, setPlanet] = useState<PlanetDetail>();
  const [reload, setReload] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    const read = () =>
      api
        .planet(bodyId)
        .then((d) => {
          if (!live) return;
          setPlanet(d);
          setError(false);
        })
        .catch(() => {
          if (live) setError(true);
        });
    void read();
    const timer = setInterval(read, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [bodyId, reload]);
  const quota = planet?.probes;
  return (
    <ProbeBench
      quota={quota}
      stock={(resource) => planet?.stock[resource]?.amount ?? 0}
      waiting={ships.filter((s) => s.hullCategory === 'probe' && s.status === 'hovering' && s.hoverBodyId === bodyId)}
      place={placeName('orbit', lang)}
      build={async (level) => {
        const built = await api.buildProbe(bodyId, level);
        feedback(tellChart('line', 'probeBuilt'));
        return built.probeId;
      }}
      settled={() => setReload((n) => n + 1)}
      send={send}
      refresh={refresh}
      feedback={feedback}
      unready={error ? (
        <button type="button" className="chart-key" onClick={() => setReload((n) => n + 1)}>
          {legends.retrySurveySignal}
        </button>
      ) : !quota ? (
        <p>{legends.checkingPad}</p>
      ) : !quota.maxLevel ? (
        <p>{legends.activateAProbePadOn}</p>
      ) : undefined}
      initialLevel={initialLevel}
      notice={(level) => planet && (
        <FirstMineNotice
          id="probe-first-mine"
          world={planet}
          ships={ships}
          oreT={probeBuildCost(level, quota?.materialDiscount).ore ?? 0}
        />
      )}
    />
  );
}

type BenchProps = Updates & {
  /** The mark asked for from a stock. */
  initialLevel?: ProbeLevel;
  quota: ProbeQuota | undefined;
  stock: (resource: string) => number;
  /** Own probes that wait here for an order. */
  waiting: ShipView[];
  /** Where they wait, after their number. */
  place: string;
  /** Sends the order and tells the captain. Returns the new probe. */
  build: (level: ProbeLevel) => Promise<string>;
  settled?: () => void;
  send: (id: string) => void;
  /** Replaces the bench while it cannot take an order. */
  unready?: ReactNode;
  /** Written under a payable bill. */
  notice?: (level: ProbeLevel) => ReactNode;
  help?: HelpTopic;
  /** The site refuses for a reason of its own. */
  stop?: string;
};

/** The bench of a world or of a Crusader: daily places, bill, probes at
 * rest and the launch key. The host supplies the facts of its own stores. */
export function ProbeBench({
  quota, stock, waiting, place, build: order, settled, send, unready, notice, stop, help = 'probes', refresh, feedback, initialLevel,
}: BenchProps) {
  const stopId = useId();
  const lang = usePanelLanguage();
  const legends = fleetLabels[lang];
  const t = useText();
  const [choice, setLevel] = useState<ProbeLevel | undefined>(initialLevel);
  const [busy, setBusy] = useState(false);
  const [reviewing, setReviewing] = useState<ProbeLevel | null>(null);
  const maxLevel = quota?.maxLevel ?? 0;
  const level = choice && choice <= maxLevel ? choice : maxLevel || undefined;
  const [picked, pick] = useState<string>();
  const available = waiting.filter((s) => !s.transfer && !s.anchoredProbeId && !s.followShipId);
  const ready = available.find((s) => s.id === picked) ?? (!picked ? available[0] : undefined);
  const bill = Object.entries(probeBuildCost(level ?? 1, quota?.materialDiscount));
  const priceOk = bill.every(([resource, amount]) => stock(resource) >= amount);
  const slot = !!quota && quota.built < quota.capacity;
  // A refusal reaches the review, which stays open and names it.
  async function build(grade: ProbeLevel) {
    setBusy(true);
    try {
      pick(await order(grade));
      await refresh();
    } finally {
      setBusy(false);
      settled?.();
    }
  }
  const gradeNote = (grade: ProbeLevel) =>
    grade === 1 ? legends.scout : grade === 2 ? legends.orbitalTelescope : legends.telescopeFuelLine;
  const words = spendCopy[lang].order;
  return (
    <section aria-label={legends.surveyOperations} className="probe-rack" data-use-target="probe">
      <header>
        <Radar size={17} aria-hidden /> {legends.surveyRack}
        {quota && quota.capacity > 0 && (
          <b>
            {Math.max(0, quota.capacity - quota.built)} / {quota.capacity} {legends.slots}
          </b>
        )}
        <HelpMark topic={help} />
      </header>
      <ListAbout kind="hull" itemKey="probe" />
      {unready ?? (quota && (
        <>
          <div className="probe-grade" role="group" aria-label={legends.buildLevel}>
            {([1, 2, 3] as const).map((mark) => (
              <button
                key={mark}
                type="button"
                disabled={busy || quota.maxLevel < mark}
                onClick={() => setLevel(mark)}
                aria-pressed={mark === level}
                aria-label={`${legends.probeLevel} ` + mark}
              >
                <img
                  width="58"
                  height="41"
                  alt=""
                  src={hullPortrait({ hullCategory: 'probe', hullSize: null, probeLevel: mark })}
                />
                <span>{levelMark(lang, mark)}</span>
              </button>
            ))}
          </div>
          <small>{gradeNote(level ?? 3)}</small>
          <div className="probe-cost">
            {bill.map(([resource, amount]) => (
              <span key={resource} data-low={stock(resource) < amount}>
                {routeValue(amount, lang)} T {resourceName(lang, resource)}
              </span>
            ))}
          </div>
          {!!quota.nextAt && <OperationTimer label={lang === 'fr' ? 'Prochaine place sur la plateforme' : 'Next pad slot'} completesAt={quota.nextAt} />}
          {slot && priceOk && !!level && notice?.(level)}
          <button
            className="chart-key"
            type="button"
            data-use-key
            aria-describedby={stop ? stopId : help === 'probes' ? 'probe-first-mine' : undefined}
            disabled={busy || !slot || !priceOk || !level || !!stop}
            onClick={() => setReviewing(level ?? null)}
          >
            <Satellite size={16} /> {t.galaxy.buildProbe}
          </button>
          {stop && <small id={stopId}>{stop}</small>}
          {reviewing && (
            <SpendReview title={words.probe(levelMark(lang, reviewing))} action={words.probeKey}
              cost={probeBuildCost(reviewing, quota?.materialDiscount)} held={stock} pay={() => build(reviewing)}
              close={() => setReviewing(null)} before={<AboutSection kind="hull" itemKey="probe"><p>{gradeNote(reviewing)}</p></AboutSection>} />
          )}
          {!priceOk && <small>{legends.restockTheHighlightedMaterialsFirst}</small>}
        </>
      ))}
      {waiting.length > 0 && (
        <p>
          {waiting.length} {place} · {available.length ? available.length + ` ${legends.readyInline}` : legends.allLinesBusy}
        </p>
      )}
      {available.length > 0 && (
        <label className="service-target">
          {legends.readyProbe}
          <select aria-label={legends.readyProbe} value={ready?.id ?? ''} onChange={(e) => pick(e.target.value)}>
            {!ready && <option value="">{legends.selectAReadyProbe}</option>}
            {available.map((s) => (
              <option key={s.id} value={s.id}>
                {s.probeLevel && levelMark(lang, s.probeLevel)} ·{' '}
                {s.probeLevel === 1 ? legends.scout : s.probeLevel === 2 ? legends.telescope : legends.tanker} ·{' '}
                {s.id.slice(0, 6)} · {routeValue(totalFuelUnits(s.fuel), lang, 2)} u
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className="chart-key"
        disabled={!ready || busy}
        onClick={() => ready && send(ready.id)}
      >
        <Radar size={16} /> {t.galaxy.launchProbe}
      </button>
    </section>
  );
}
