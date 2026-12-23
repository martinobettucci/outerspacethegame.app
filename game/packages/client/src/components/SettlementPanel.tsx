/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import {lazy as loadTemplate,Suspense} from 'react'
import {call} from '../api'
import {weightedHeads,breathesFromStock,OXYGEN_PER_1000_PER_DAY} from '@atg/shared'
const LandingBerths=loadTemplate(()=>import('../registry/LandingBerths').then(m=>({default:m.LandingBerths})))
import { LastDeparture } from './LastDeparture';
import { hasResidents } from '@atg/shared';
import { useAppState } from '../state';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useState, useEffect, useRef } from 'react';
import { Flag, Users, PackagePlus } from 'lucide-react';
import {
  apportionResidents,
  arrivalMargin,
  canColonizeBody,
  canSettleWithHull,
  COLONIZER_ITEM_KEY,
  COLONY_ESTABLISH_HOURS,
  COLONY_MIN_SETTLERS,
  containersUsedTotal,
  hullCarriesColonizer,
  minimumEmbarkation,
  SETTLER_TRIP_RISK_BASE,
  settlerManifestTotal,
  type SettlerManifest,
} from '@atg/shared';
import { api, type ApiError, type GalaxyBody, type PlanetDetail, type ShipView } from '../api';
import { t } from '../i18n/en';
import { Analog, Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { duty } from './CrewBoard';

type Draft = Record<keyof SettlerManifest, string>;
const groups = ['children', 'actives', 'seniors'] as const;
const captions = {
  children: t.planet.statsChildren,
  actives: t.planet.statsActives,
  seniors: t.planet.statsSeniors,
};
const display = (p: SettlerManifest): Draft => ({
  children: String(p.children),
  actives: String(p.actives),
  seniors: String(p.seniors),
});
const riskPercent = (r: number) => Number((r * 100).toFixed(2)) + '%';

export function settlementReadout(body: GalaxyBody) {
  const { ok, reason } = canColonizeBody(body);
  const label = ok
    ? t.galaxy.wildColonizable
    : reason === 'poison_unbuildable'
      ? t.galaxy.wildPoison
      : reason === 'annihilated'
        ? 'Scorched world — no settlement possible.'
        : reason === 'owned'
          ? body.owned
            ? body.awaitingFounders ? 'Unoccupied title · land your first residents' : 'Your colony · transfers at an active port'
            : 'Inhabited · no settlement possible'
          : 'No planetary surface';
  return { ok, label };
}

export function PassageRisk({ count, risk }: { count: number; risk: number }) {
  const margin = arrivalMargin(count, risk);
  return (
    <div className="voyage-risk" aria-label="Passenger survival" role="group">
      <span>Base trip risk</span>
      <strong>{riskPercent(SETTLER_TRIP_RISK_BASE)}</strong>
      <span>Trip risk with crew</span>
      <strong>{riskPercent(margin.risk)}</strong>
      <span>Pilot mitigation</span>
      <strong>{Number(((margin.risk - SETTLER_TRIP_RISK_BASE) * 100).toFixed(2))} pts</strong>
      <span>Conservative load</span>
      <strong>{margin.target}</strong>
      <span>Required at arrival</span>
      <strong>{COLONY_MIN_SETTLERS}</strong>
      {!!count && (
        <>
          <span>After next crossing</span>
          <strong data-low={!margin.safe}>{margin.low} or more</strong>
          {!margin.safe && (
            <small>
              Allow for {margin.pilotTarget} travellers with this crew. The colony could fall short.
            </small>
          )}
        </>
      )}
    </div>
  );
}

export function SettlementPanel({
  lang='en',
  ship,
  bodies,
  fleet,
  released,
  refresh,
  feedback,
}: {
  ship: ShipView;
  bodies: GalaxyBody[];
  fleet:ShipView[];
  lang?:'en'|'fr';
  released: (id: string) => void;
  refresh: () => Promise<void>;
  feedback: (message: string) => void;
}) {
  const [sailing, approve] = useState<{ world: string; crew: SettlerManifest } | null>(null);
  const { refreshMe,me } = useAppState();
  const [detail, setDetail] = useState<PlanetDetail | null>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const founding = useRef<HTMLButtonElement>(null);
  const port = ship.status === 'docked' && bodies.find((b) => b.owned && b.id === ship.dockedBodyId);
  const berth = port ? port.id : undefined;
  const under = ship.status === 'hovering' ? bodies.find((b) => b.id === ship.hoverBodyId) : undefined;
  const world = detail && detail.id === berth ? detail : undefined;
  const canFound = canSettleWithHull({ category: ship.hullCategory, size: ship.hullSize });
  const loaded = hullCarriesColonizer(ship.itemCargo);
  const freeSeatCount = Math.max(0, ship.settlersPax - ship.settlers);
  const available = world?.embarkable ?? world?.pyramid;
  const whole = available ? groups.reduce((n, k) => n + Math.floor(available[k]), 0) : 0;
  const max = Math.min(freeSeatCount, whole);
  const margin = minimumEmbarkation();
  const recommendation = canFound ? Math.min(max, Math.max(0, margin - ship.settlers)) : max;
  const suggested = (value: number) =>
    display(apportionResidents(available ?? { children: 0, actives: 0, seniors: 0 }, value));
  const shown = draft ?? suggested(recommendation);
  const values = {
    children: Number(shown.children),
    actives: Number(shown.actives),
    seniors: Number(shown.seniors),
  };
  const count = settlerManifestTotal(values);
  const valid =
    groups.every((k) => shown[k] !== '' && Number.isSafeInteger(values[k]) && values[k] >= 0) && count > 0;
  const portActive = !!world?.colony.port;
  const allowed = valid && portActive;
  const canLoad =
    allowed &&
    available &&
    !ship.mixedOrigin &&
    count <= freeSeatCount &&
    groups.every((k) => values[k] <= available[k]);
  const canLand = allowed && groups.every((k) => values[k] <= ship.settlerManifest[k]);
  const remaining = world && canLoad ? Math.floor(world.population - count + 1e-9) : null;
  const leaving = !!world && canLoad && !hasResidents(world.population - count);
  const unchanged =
    !!sailing &&
    leaving &&
    world?.id === sailing.world &&
    groups.every((k) => values[k] === sailing.crew[k]);
  const full = containersUsedTotal(ship.cargo, ship.itemCargo, ship.vehicleContainers) >= ship.containers;
  const ready = canFound && ship.crewCount >= duty(ship) && loaded && ship.settlers >= COLONY_MIN_SETTLERS;
  const wild = under && settlementReadout(under).ok;

  useEffect(() => {
    if (!berth) {
      setDetail(undefined);
      return;
    }
    let active = true;
    api
      .planet(berth)
      .then((view) => {
        if (active) setDetail(view);
      })
      .catch(() => {
        if (active) setDetail(null);
      });
    return () => {
      active = false;
    };
  }, [berth, ship]);

  useEffect(() => {
    setDraft(null);
    approve(null);
    setConfirm(false);
  }, [berth, ship.id, ship.hoverBodyId]);
  useEffect(() => {
    if (!ready || !wild) setConfirm(false);
  }, [ready, wild]);
  useEffect(() => {
    if (confirm) founding.current?.focus();
  }, [confirm]);

  async function command(order: () => Promise<unknown>, success: string, clear = false) {
    if (busy) return;
    setBusy(true);
    try {
      await order();
      if (clear) setDraft(null);
      setConfirm(false);
      feedback(success);
      await refresh();
    } catch (error) {
      const err = error as ApiError;
      feedback(err.message ?? err.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="passenger-office" aria-label={t.galaxy.settlersLabel}>
      <strong>
        <Users size={15} aria-hidden /> {t.galaxy.settlersLabel} — {ship.settlers}/{ship.settlersPax}
      </strong>
      <div
        role="group"
        aria-label={
          t.galaxy.settlersManifest +
          ': C ' +
          ship.settlerManifest.children +
          ', A ' +
          ship.settlerManifest.actives +
          ', S ' +
          ship.settlerManifest.seniors
        }
        className="passenger-list"
      >
        <span>{t.galaxy.settlersManifest}</span>
        {groups.map((key) => (
          <b key={key}>
            {captions[key][0]} {ship.settlerManifest[key]}
          </b>
        ))}
      </div>
      {(world?.awaitingFounders||under?.awaitingFounders)?(<small>{lang==='fr'?'Premiers habitants · Aucun module requis':'First residents · No colonizer required'}</small>):canFound ? (
        <div className="passenger-coupling">
          <Indicator on={loaded} />
          {loaded ? 'Colonizer aboard' : 'Colonizer required for wild worlds'}
        </div>
      ) : (
        <small>Passenger transport · wild settlement requires Civil M or L.</small>
      )}
      {ship.status === 'colonizing' && ship.establishesAt ? (
        <OperationTimer label={t.galaxy.colonizing} completesAt={ship.establishesAt} />
      ) : (
        <>
          {canFound && under && !wild && (
            <small data-alert={!under.owned}>{settlementReadout(under).label}</small>
          )}
          {canFound && !wild && !world?.awaitingFounders && (!world || portActive) && (
            <PassageRisk count={ship.settlers + (canLoad ? count : 0)} risk={ship.passengerRisk} />
          )}
          {port && (
            <>
              {world ? (
                world.awaitingFounders&&me?.localRegistry ? ship.settlers>0?(
                   <Suspense fallback={<small>Checking the landing party…</small>}>
                   {world.foundingStock&&world.foundingStock.orbitOxygen>0&&<small>Reserved for orbit · {(world.foundingStock.orbitOxygen*1000).toFixed(2)} kg of oxygen per day</small>}
                   <LandingBerths lang={lang} stock={world.foundingStock} world={world.name} minimum={COLONY_MIN_SETTLERS} main={ship.id}
                     ships={fleet.filter(s=>s.hullCategory==='civil'&&s.status==='docked'&&s.dockedBodyId===world.id&&!s.followShipId&&s.settlers>0)}
                     oxygenKg={breathesFromStock(world.climate)?Math.max(0,((world.foundingStock?.oxygen??0)-(world.foundingStock?.orbitOxygen??0))*1000):null}
                     dailyOxygenPerHeadKg={OXYGEN_PER_1000_PER_DAY} weighted={weightedHeads} busy={busy}
                     submit={hulls=>void command(async()=>{
                       await call('POST','/registry/landfall',{bodyId:world.id,hulls},me.player.id)
                       await refreshMe()
                       setDetail(undefined)
                     },(lang==='fr'?'Colonie fondée · ':'Colony founded · ')+world.name,true)}/>
                   </Suspense>
                ):<small>No passengers aboard. Land your founding party here.</small> : !portActive ? (
                  <small data-alert>Activate a spaceport to transfer passengers.</small>
                ) : (
                  <>
                    <div className="passenger-ages">
                      {groups.map((k) => (
                        <label key={k}>
                          {captions[k]}
                          <input
                            aria-label={t.galaxy.settlersLabel + ' — ' + captions[k]}
                            type="number"
                            step={1}
                            min={0}
                            value={shown[k]}
                            onChange={(e) => setDraft({ ...shown, [k]: e.target.value })}
                          />
                          <small>{Math.floor(available![k])} home</small>
                        </label>
                      ))}
                    </div>
                    <div className="passenger-range">
                      <span>Board · {valid ? count : 0}</span>
                      <b>{remaining === null ? freeSeatCount + ' seats' : remaining + ' stay home'}</b>
                    </div>
                    <Analog
                      kind="horizontal"
                      name="People to embark"
                      min={0}
                      max={Math.max(1, max)}
                      value={valid ? Math.min(max, count) : 0}
                      formatted={valid ? Math.min(max, count) + ' people' : '0 people'}
                      disabled={busy || !max || ship.mixedOrigin}
                      onValue={(n) => setDraft(suggested(n))}
                    />
                    <div className="passenger-order">
                      <button
                        type="button"
                        className="chart-key"
                        disabled={busy || !recommendation || ship.mixedOrigin}
                        onClick={() => setDraft(null)}
                      >
                        {canFound ? 'Plan ' + Math.min(margin, ship.settlers + max) : 'Fill seats'}
                      </button>
                      <button
                        type="button"
                        className="chart-key"
                        disabled={busy || !ship.settlers}
                        onClick={() => setDraft(display(ship.settlerManifest))}
                      >
                        All aboard
                      </button>
                      <button
                        type="button"
                        className="chart-key chart-key--hot"
                        disabled={busy || !canLoad}
                        onClick={() =>
                          leaving
                            ? approve({ world: world.id, crew: values })
                            : void command(
                                () => api.transferSettlers(ship.id, { ...values, direction: 'embark' }),
                                t.galaxy.settlersMoved,
                                true,
                              )
                        }
                      >
                        {leaving ? 'Review departure' : t.galaxy.embark}
                      </button>
                      {sailing && (
                        <LastDeparture
                          name={world.name}
                          crew={sailing.crew}
                          busy={busy}
                          valid={!!unchanged}
                          cancel={() => approve(null)}
                          confirm={() => {
                            if (!unchanged) return;
                            void command(
                              async () => {
                                await api.transferSettlers(ship.id, {
                                  ...sailing.crew,
                                  direction: 'embark',
                                  abandon: sailing.world,
                                });
                                released(sailing.world);
                                approve(null);
                                await refreshMe();
                              },
                              'Colony abandoned. Passengers aboard.',
                              true,
                            ).finally(() => approve(null));
                          }}
                        />
                      )}

                      <button
                        type="button"
                        className="chart-key"
                        disabled={busy || !canLand}
                        onClick={() =>
                          void command(
                            () => api.transferSettlers(ship.id, { ...values, direction: 'disembark' }),
                            t.galaxy.settlersMoved,
                            true,
                          )
                        }
                      >
                        {t.galaxy.disembark}
                      </button>
                    </div>
                    {ship.mixedOrigin && (
                      <small data-alert>
                        Land the first group before boarding people from another world.
                      </small>
                    )}
                    {remaining !== null && remaining < 100 && (
                      <small data-alert>
                        {leaving
                          ? 'Final departure. This releases the world and kills stationed governors.'
                          : 'Very few residents would stay. Review jobs and reserves before departure.'}
                      </small>
                    )}
                    {!canLoad && !canLand && valid && !ship.mixedOrigin && (
                      <small data-alert>Check the seats and each age group against the source.</small>
                    )}
                  </>
                )
              ) : (
                <small>{detail === null ? 'Berth data unavailable.' : 'Reading age groups…'}</small>
              )}
              {canFound && !loaded && !world?.awaitingFounders && (world?.colony.stored||portActive) && (
                <>
                  <button
                    type="button"
                    className="chart-key"
                    disabled={busy || full || !world?.colony.stored}
                    onClick={() =>
                      void command(
                        () => api.itemCargoMove(ship.id, COLONIZER_ITEM_KEY, 'load'),
                        t.galaxy.colonizerLoaded,
                      )
                    }
                  >
                    <PackagePlus size={15} aria-hidden />
                    {t.galaxy.loadColonizer}
                  </button>
                  {full ? (
                    <small data-alert>Free a container first.</small>
                  ) : (
                    world &&
                    !world.colony.stored && (
                      <small>
                        Research the colony program or fabricate a colonizer at your spaceport.
                      </small>
                    )
                  )}
                </>
              )}
            </>
          )}
          {wild && canFound && (
            <>
              <div className="passenger-range">
                Required at arrival{' '}
                <strong>
                  {ship.settlers} / {COLONY_MIN_SETTLERS}
                </strong>
              </div>
              {confirm && (
                <p data-alert>
                  Establish on {under.name} in {COLONY_ESTABLISH_HOURS} game hours? This consumes the ship
                  and one colonizer. Extra cargo passes to the settlement.
                </p>
              )}
              <button
                type="button"
                ref={founding}
                disabled={busy || !ready}
                className="chart-key chart-key--hot"
                onClick={() =>
                  confirm
                    ? void command(() => api.colonize(ship.id), t.galaxy.colonizeStarted)
                    : setConfirm(true)
                }
              >
                <Flag aria-hidden size={15} />
                {confirm ? 'Confirm establishment' : t.galaxy.colonize}
              </button>
              {!ready && (
                <small>
                  Bring a full crew, one colonizer and at least {COLONY_MIN_SETTLERS} settlers.
                </small>
              )}
              {confirm && (
                <button
                  type="button"
                  className="chart-key"
                  disabled={busy}
                  onClick={() => {
                    setConfirm(false);
                    founding.current?.focus();
                  }}
                >
                  Keep ship
                </button>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
