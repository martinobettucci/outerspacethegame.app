/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DESIGN_SYSTEM.md §§6,9 | docs/DESIGN_SYSTEM_APP.md §14.165 | docs/MANUAL_PLAN.md §10.143 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/DESIGN_SYSTEM_APP.md §14.148 | docs/MANUAL_PLAN.md §10.126 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109, §14.49/14.106 | docs/DAT.md §14.93 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { StopSummary } from '../components/LineStops';
import { lineWords } from '../i18n/lineStops';
import {tankLabel,formatMetric} from '../i18n/displayUnits'
import { meetingWords } from '../i18n/meetings';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { fleetLabels } from '../i18n/fleetLabels';
import { useRef } from 'react';
import { useGameClock } from '../hooks/useGameClock';
import { DeckKey } from '../crusader/DeckKey';
import { commandShip } from '../crusader/manifest';
import { fleetIndex, isDrawing } from '../watch/fleetIndex';
import { placeWord, stateWord } from '../scenes/whereabouts';
import { MAX_QUERY_LENGTH } from '../watch/fleetSearch';
import { SupplyStrip } from '../watch/SupplyStrip';
import { WatchMode, type Mode } from '../watch/WatchMode';
import { FleetOrders } from '../watch/FleetOrders';
import { ActionInset } from '../watch/ActionInset';
import { serviceJob } from '../scenes/three/serviceTooling';
import '../watch/fleetWatch.css';
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
import { callSigns } from '../components/callSigns';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12/§13 | docs/GAME_BOOK.md §6/22 | docs/DESIGN_GUIDE.md §3.5/8.8/10.4 | docs/DESIGN_SYSTEM_APP.md §14.13/14.28–14.29 | docs/MANUAL_PLAN.md §10.7 | docs/OVERHAUL.md §O6.16 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Box, Fuel, Orbit, Users, Shield, Focus, RadioTower } from 'lucide-react';
import { PortWatch } from '../components/PortWatch';
import { QuayWait } from '../components/QuayWait';
import { readyCrew } from '../watch/crewReserves';
import { SignalState } from '../components/SignalState';
import { CrewBoard, duty } from '../components/CrewBoard';
import { tankNow } from '../components/courseTurn';
import { TripFuel } from '../components/TripFuel';
import { containersUsedTotal, survivalDrainMult, totalFuelUnits } from '@atg/shared';
import { ExpeditionDesk } from '../watch/ExpeditionDesk';
import { routeValue, localFleet } from '../i18n/issuedNames';
import { api, type ShipView } from '../api';
import { useAppState } from '../state';
import { hullPortrait, VesselStage } from '../scenes/three/VesselStage';
import { useAudio } from '../audio/useAudio';
import { useShipCast } from '../audio/useShipCast';
import { term, titleTerm } from '../i18n/catalogue';

const title = (ship: ShipView, labels:typeof fleetLabels.en) =>
  ship.hullCategory === 'personal'
    ? labels.sovereign
    : ship.hullCategory === 'probe'
      ? labels.probeClass+' ' + ship.probeLevel
      : ship.hullCategory + ' · ' + ship.hullSize?.toUpperCase();
function Meter({ value, limit }: { value: number; limit: number }) {
  if (limit <= 0) return null;
  return (
    <i className="fleet-meter">
      <b style={{ width: Math.max(0, Math.min(100, (value / Math.max(1, limit)) * 100)) + '%' }} />
    </i>
  );
}

export function FleetScreen({ lang = 'en' }: { lang?: 'en' | 'fr' } = {}) {
  const legends = fleetLabels[usePanelLanguage(lang)];
  const { me, setView, view } = useAppState();
  const { manager } = useAudio();
  function inspect(s: ShipView) {
    setPicked(s.id);
    if (s.hullCategory === 'personal') manager.playEffect('sovereign');
    else if (s.hullCategory === 'probe') manager.playEffect('survey');
    else if (s.hullSize)
      manager.playSelection(`${s.hullCategory}_${s.hullSize}` as import('@atg/shared').SelectableKey, s.voice);
  }
  const [rawRoster, setRoster] = useState<ShipView[] | null>(null);
  const roster = useMemo(() => rawRoster && localFleet(rawRoster, lang), [rawRoster, lang]);
  useShipCast(rawRoster);
  const [picked, setPicked] = useState<string | undefined>(
    view.kind === 'galaxy' ? view.shipId : undefined,
  );
  const [error, setError] = useState(false);
  const now = useGameClock();
  const fr = lang === 'fr';
  const [mode, setMode] = useState<Mode>('all');
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const fetchShips = async () => {
      try {
        const { ships } = await api.fleet();
        if (active) {
          setRoster(ships);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      }
    };
    void fetchShips();
    const timer = setInterval(fetchShips, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [attempt]);
  const codes = useMemo(() => callSigns((roster ?? []).map((s) => s.id)), [roster]);
  const manifest = (s: ShipView) => title(s,legends) + ' · ' + codes.get(s.id);
  const directory = useMemo(
    () =>
      fleetIndex(
        (roster ?? []).map((ship) => ({
          ship,
          code: codes.get(ship.id)!,
          hull: title(ship,legends),
          minimum: duty(ship),
          port:
            ship.berthName ??
            me?.planets.find((p) => p.id === (ship.dockedBodyId ?? ship.hoverBodyId))?.name ??
            (fr ? 'Espace profond' : 'Deep space'),
        })),
        query,
        mode,
        now,
        lang,
      ),
    [roster, codes, me, query, mode, now, lang, fr],
  );
  const { hits, counts, detail } = directory;
  const current =
    hits.find((s) => s.id === picked) ??
    (!query.trim() && mode === 'all' ? hits.find((s) => s.hullCategory !== 'personal') : undefined) ??
    hits[0];
  const job = current ? serviceJob(current) : undefined;
  const leg = current?.mission;
  const reset = () => {
    setQuery('');
    setMode('all');
    search.current?.focus();
  };
  const walk = (e: React.KeyboardEvent, fromSearch = false) => {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      reset();
      return;
    }
    const index = hits.findIndex((s) => s.id === current?.id);
    let next = index;
    if (e.key === 'ArrowDown') next = (index + 1) % hits.length;
    else if (e.key === 'ArrowUp') next = (index + hits.length - 1) % hits.length;
    else if (!fromSearch && e.key === 'Home') next = 0;
    else if (!fromSearch && e.key === 'End') next = hits.length - 1;
    else if (!fromSearch || e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    const chosen = hits[next];
    if (!chosen) return;
    inspect(chosen);
    const button = list.current?.querySelectorAll<HTMLButtonElement>('.fleet-choice')[next];
    button?.scrollIntoView({ block: 'nearest' });
    if (!fromSearch || e.key === 'Enter') button?.focus();
  };
  const crew = current ? duty(current) : 0;
  const tank = current ? tankNow(current, now) : {};
  const fuel = totalFuelUnits(tank);
  const usage = current
    ? containersUsedTotal(current.cargo, current.itemCargo, current.vehicleContainers)
    : 0;
  const fit = current
    ? [...current.accessories, ...Object.entries(current.upgrades).map(([k, v]) => k + '_l' + v)]
    : [];
  if(view.kind==='galaxy'&&view.formations)return <ExpeditionDesk lang={lang} ships={roster??[]} ready={!!roster}
    retry={()=>setAttempt(n=>n+1)} error={error} initial={view.shipId} battle={view.reinforce} sighting={view.vengeance}/>
  return (
    <div className="atg-fleet">
      <aside className="atg-roster" aria-label={legends.fleetRoster}>
        <header>
          <span className="atg-kicker">{fr ? 'Commandement orbital' : legends.orbitalCommand}</span>
          <h1>
            {fr ? 'Flotte' : legends.fleet} <small>{roster?.length ?? '–'}</small>
          </h1>
          <button type="button" className="atg-fleet-link wing-open"
             onClick={()=>setView({kind:'galaxy',fleet:true,formations:true,shipId:current?.id})}>{fr?'Flottes et expéditions':'Fleets and expeditions'}</button>
        </header>
        <div className="fleet-watch-search">
          <input
            ref={search}
            type="search"
            aria-label={fr ? 'Filtrer la flotte' : legends.filterFleet}
            placeholder={fr ? 'Nom, code, port…' : legends.nameCodePort}
            maxLength={MAX_QUERY_LENGTH}
            aria-describedby="fleet-watch-guide"
            onKeyDown={(e) => walk(e, true)}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" aria-label={fr ? 'Effacer les filtres' : legends.clearFilters} onClick={reset}>
            ×
          </button>
        </div>
        <small id="fleet-watch-guide">
          {fr ? '↑ ↓ Choisir · Entrée Voir · Échap Effacer' : legends.selectEnterViewEscClear}
        </small>
        <WatchMode lang={lang} value={mode} counts={counts} onChange={setMode} />
        <div className="atg-fleet-list" ref={list} onKeyDown={(e) => walk(e)}>
          {error && roster && (
            <div className="fleet-silence" role="alert">
              <span>{legends.telemetryInterrupted}</span>
              <button type="button" onClick={() => setAttempt((a) => a + 1)}>{legends.retry}</button>
            </div>
          )}
          {roster && !hits.length && (
            <p role="status">{fr ? 'Aucun résultat pour ce filtre.' : legends.noShipsMatchThisSearch}</p>
          )}
          {hits.map((s) => (
            <button
              type="button"
              className="fleet-choice"
              key={s.id}
              title={[s.name, detail.get(s.id)?.hint].filter(Boolean).join(' · ')}
              aria-pressed={s.id === current?.id}
              onClick={() => inspect(s)}
            >
              <img alt="" src={hullPortrait(s)} />
              <span>
                <strong>{s.name}</strong>
                <small>{manifest(s)}</small>
                <span className="watch-location">{detail.get(s.id)?.port}</span>
                <em data-warning={detail.get(s.id)?.urgent}>
                  {detail.get(s.id)?.urgent ? '⚠ ' : ''}
                  {s.meetingAway ? meetingWords[lang].away : s.line?.held ? lineWords[lang].hold
                    : s.custody ? stateWord(s.custody, lang) : placeWord(s, lang, roster ?? [])}
                </em>
              </span>
            </button>
          ))}
        </div>
        <button type="button" className="atg-fleet-link" onClick={() => setView({ kind: 'galaxy' })}>
          <Orbit size={17} /> {fr ? 'Carte galactique' : legends.galaxyChart}
        </button>
      </aside>
      {current && (
        <section className="atg-vessel" aria-label={legends.fleetTelemetry}>
          <header className="atg-fleet-heading">
            <div>
              <span className="atg-kicker">
                {manifest(current)} / {current.line?.held ? lineWords[lang].hold : placeWord(current, lang, roster ?? [])}
              </span>
              <h2>{current.name}</h2>
            </div>
            <div className="atg-signal-position">
              <RadioTower size={18} />
              {detail.get(current.id)?.port}
              <br />
              <small>
                {routeValue(current.x, lang, 1)} · {routeValue(current.y, lang, 1)} pc
              </small>
              {current.visitCheckAt && <PortWatch at={current.visitCheckAt} lang={lang} />}
              <QuayWait at={current.quayOpensAt} />
            </div>
          </header>
          <div className="bridge-eyepiece">
            <VesselStage ship={current} leader={roster?.find((h) => h.id === current.followShipId)} />
          </div>
          <div className="atg-fleet-details">
            {current.meetingAway && <p role="status">{meetingWords[lang].absence}</p>}
            {roster && !error && commandShip(current.id, roster) && <DeckKey
              returning={view.kind === 'galaxy' && view.deck === 'back' && current.id === view.shipId}
              open={() => setView({ kind: 'galaxy', shipId: current.id, deck: 'fleet' })} />}
            {current.line && <StopSummary line={current.line} lang={lang} now={now}/>}
            {job && <ActionInset lang={lang} now={now} {...job} job={job.job} />}
            <div className="atg-flight-readout">
              <div>
                <span>
                  <Shield /> {legends.integrity}
                </span>
                <strong>
                  {current.hull.maxHp > 0 ? (
                    <>
                      {Math.ceil(current.hull.hp)} <small>/ {routeValue(current.hull.maxHp, lang)} {legends.hpPlateDetail}</small>
                    </>
                  ) : current.hullCategory === 'personal' ? (
                    legends.protected
                  ) : (
                    legends.noPlating
                  )}
                </strong>
                <Meter value={current.hull.hp} limit={current.hull.maxHp} />
              </div>
              <div>
                <span>
                  <Fuel /> {legends.fuel}
                </span>
                <strong>
                  {current.tankU > 0 ? (
                    <>
                      {formatMetric(lang,fuel,'',1)} <small>/ {routeValue(current.tankU, lang)} u</small>
                    </>
                  ) : (
                    legends.notRequired
                  )}
                </strong>
                <Meter value={fuel} limit={current.tankU} />
              </div>
              <div>
                <span>
                  <Box /> {legends.hold}
                </span>
                <strong>
                  {current.containers > 0 ? (
                    <>
                      {usage} <small>/ {current.containers} {legends.boxes}</small>
                    </>
                  ) : (
                    legends.noHold
                  )}
                </strong>
                <Meter value={usage} limit={current.containers} />
              </div>
              <div data-warning={crew > readyCrew(current)}>
                <span>
                  <Users /> {legends.crewTitle}
                </span>
                <strong>
                  {!crew ? (
                    current.hullCategory === 'probe' ? (
                      legends.automated
                    ) : (
                      legends.sovereign
                    )
                  ) : (
                    <>
                      {current.crewCount} <small>/ {crew} {legends.aboard}</small>
                    </>
                  )}
                </strong>
                <Meter value={crew ? current.crewCount : 1} limit={crew || 1} />
              </div>
            </div>
            <div className="fleet-watch-line">
              {current.hullCategory === 'probe' ? (
                <span>
                  {fr ? 'Ordre de puisage' : legends.drawOrder} ·{' '}
                  {current.fuelOrder
                    .map((grade) => tankLabel(lang,grade) + ' ' + formatMetric(lang,tank[grade]??0,'',2) + ' u')
                    .join(' → ')}
                </span>
              ) : (
                !!crew && (
                  <div className="watch-supplies" key={current.id}>
                    <span>
                      {isDrawing(current.survival)
                        ? fr
                          ? 'Prélèvement à bord'
                          : legends.drawingFromStores
                        : fr
                          ? 'Réserves au repos'
                          : legends.noOnboardDraw}
                    </span>
                    <SupplyStrip lang={lang} stores={current.survival} crew={current.crewPeople}
                      saving={survivalDrainMult(current.accessories)} />
                  </div>
                )
              )}
              {leg && <TripFuel ship={current} now={now} lang={lang} />}
              {leg && (
                <FleetOrders
                  lang={lang}
                  nowMs={now}
                  speed={me?.timeScale ?? 1}
                  focus={{
                    title: fr ? 'Trajet en cours' : 'Current leg',
                    destination: me?.planets.find((p) => p.id === leg.destBodyId)?.name,
                    departMs: Date.parse(leg.departedAt),
                    arrivalMs: Date.parse(leg.arrivesAt),
                    flightEndMs: leg.flightEndsAt ? Date.parse(leg.flightEndsAt) : undefined,
                    bends: leg.payment?.bends,
                    rangePc: Math.hypot(leg.destX - leg.originX, leg.destY - leg.originY),
                  }}
                />
              )}
            </div>
            <footer className="atg-fleet-actions">
              <div>
                <span className="atg-kicker">{fit.length ? legends.installedEquipment : legends.drive}</span>
                <p>
                  {fit.length
                    ? fit.map(key=>term(lang,key)).join(' · ')
                    : current.engineType
                      ? term(lang, current.engineType + '_engine')
                      : current.hullCategory === 'probe' && current.probeLevel === 1
                        ? legends.solarSail
                        : legends.integratedDrive}
                </p>
              </div>
              {current.custody ? (
                <button
                  type="button"
                  className="ls-button ls-button--accent"
                  onClick={() =>
                    setView({
                      kind: 'registry',
                      custody: true,
                      drawer: 'ship',
                      world: current.dockedBodyId ?? undefined,
                      subject: current.id,
                    })
                  }
                >
                  {titleTerm(lang, current.custody)} {legends.inspectSeal} <ArrowRight size={17} />
                </button>
              ) : (
                <>
                  <CrewBoard
                    key={current.id}
                    counted={false}
                    ship={current}
                    fleet={roster ?? []}
                    refresh={() => setAttempt((a) => a + 1)}
                  />
                  <button
                    type="button"
                    className="ls-button ls-button--accent"
                    onClick={() => setView({ kind: 'galaxy', shipId: current.id })}
                  >
                    <Focus size={17} /> {current.line?.held ? lineWords[lang].orders : legends.commandShip} <ArrowRight size={17} />
                  </button>
                </>
              )}
            </footer>
          </div>
        </section>
      )}
      {!roster && (
        <SignalState
          kind={error ? 'failed' : 'wait'}
          area
          actions={error && (
            <button type="button" onClick={() => setAttempt((a) => a + 1)}>{legends.retry}</button>
          )}
        >
          {error ? legends.telemetryInterrupted : legends.locatingShips}
        </SignalState>
      )}
      {!current && roster && (query || mode !== 'all' ? (
        <SignalState
          kind="empty"
          area
          actions={<button type="button" onClick={reset}>{legends.showWholeFleet}</button>}
        >
          {legends.noShipsMatchThisSearch}
        </SignalState>
      ) : (
        <SignalState kind="empty" area>{legends.launchYourFirstCraftFrom}</SignalState>
      ))}
    </div>
  );
}
