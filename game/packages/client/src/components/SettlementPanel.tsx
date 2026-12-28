/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DESIGN_SYSTEM_APP.md §14.125 | docs/MANUAL_PLAN.md §10.107 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { FoundingGovernors } from './FoundingGovernors';
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
import { HappensBlock, SpendReview } from '../unlock/SpendReview';
import { LastSupplies, SupplyTable, pantryOf } from './FoundingSupplies';
import { berthLabels } from '../i18n/berthLabels';
import { tellChart, type ChartNotice } from '../scenes/chartNotice';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { formatPeople, peopleFieldName } from '../i18n/displayUnits';
import { fleetLabels } from '../i18n/fleetLabels';
import {lazy as loadTemplate,Suspense} from 'react'
import {call} from '../api'
import { addResidents, apportionPeoples, breathesFromStock, emptyResidents, headcount, OXYGEN_PER_1000_PER_DAY, percentSign, PEOPLES, peopleCounts, residentsOf, type OtherPeoples, type People } from '@atg/shared'
import { peopleLabels } from '../i18n/peopleLabels';
import { partyNeeds } from '../registry/partyNeeds';
import { ForgedSplit, livingAges } from './ForgedReading';
import { PEOPLE_ICONS, PeopleMix } from './ColonyPeoples';
const LandingBerths=loadTemplate(()=>import('../registry/LandingBerths').then(m=>({default:m.LandingBerths})))
import { LastDeparture } from './LastDeparture';
import { hasResidents } from '@atg/shared';
import { leftBehind } from './residents';
import { useAppState } from '../state';
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { useState, useEffect } from 'react';
import { Flag, Users, PackagePlus } from 'lucide-react';
import {
  apportionResidents,
  arrivalMargin,
  canColonizeBody,
  canSettleWithHull,
  COLONIZER_ITEM_KEY,
  COLONY_ESTABLISH_HOURS,
  COLONY_MIN_SETTLERS,
  PEOPLE_UNIT,
  containersUsedTotal,
  hullCarriesColonizer,
  minimumEmbarkation,
  SETTLER_TRIP_RISK_BASE,
  settlerManifestTotal,
  type SettlerManifest,
} from '@atg/shared';
import { api, type ApiError, type GalaxyBody, type PlanetDetail, type ShipView } from '../api';
import { textFor } from '../i18n/language';
import { Analog, Indicator } from './Hardware';
import { OperationTimer } from './OperationTimer';
import { QuayWait } from './QuayWait';
import { duty } from './CrewBoard';
import { routeValue } from '../i18n/issuedNames';

type Draft = Record<keyof SettlerManifest, string>;
const groups = ['children', 'actives', 'seniors'] as const;
const display = (p: SettlerManifest): Draft => ({
  children: String(p.children),
  actives: String(p.actives),
  seniors: String(p.seniors),
});
const riskPercent = (r: number, lang: 'en' | 'fr') => routeValue(Number((r * 100).toFixed(2)), lang) + percentSign(lang);

export function settlementReadout(body: GalaxyBody,lang:'en'|'fr'='en') {
  const t=textFor(lang);
  const words = fleetLabels[lang].settlement;
  const { ok, reason } = canColonizeBody(body);
  const label = ok
    ? t.galaxy.wildColonizable
    : reason === 'poison_unbuildable'
      ? t.galaxy.wildPoison
      : reason === 'annihilated'
        ? words.scorched
        : reason === 'owned'
          ? body.owned
            ? body.awaitingFounders ? words.awaitingFounders : words.ownColony
            : words.inhabited
          : words.noSurface;
  return { ok, label };
}

export function PassageRisk({ count, risk }: { count: number; risk: number }) {
  const language = usePanelLanguage();
  const legends = fleetLabels[language];
  const margin = arrivalMargin(count, risk);
  return (
    <div className="voyage-risk" aria-label={legends.passengerSurvival} role="group">
      <span>{legends.baseTripRisk}</span>
      <strong>{riskPercent(SETTLER_TRIP_RISK_BASE, language)}</strong>
      <span>{legends.tripRiskWithCrew}</span>
      <strong>{riskPercent(margin.risk, language)}</strong>
      <span>{legends.pilotMitigation}</span>
      <strong>{routeValue(Number(((margin.risk - SETTLER_TRIP_RISK_BASE) * 100).toFixed(2)), language)} pts</strong>
      <span>{legends.conservativeLoad}</span>
      <strong>{formatPeople(language, margin.target)}</strong>
      <span>{legends.requiredAtArrival}</span>
      <strong>{formatPeople(language, COLONY_MIN_SETTLERS)}</strong>
      {!!count && (
        <>
          <span>{legends.afterNextCrossing}</span>
          <strong data-low={!margin.safe}>{formatPeople(language, margin.low)} {legends.orMore}</strong>
          {!margin.safe && (
            <small>
              {legends.allowFor} {formatPeople(language, margin.pilotTarget)} {legends.travellersWithThisCrewThe}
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
  feedback: (message: ChartNotice) => void;
}) {
  const language = usePanelLanguage(lang);
  const legends = fleetLabels[language];
  const t = textFor(lang);
  const words = berthLabels[lang];
  const captions = {
    children: t.planet.statsChildren,
    actives: t.planet.statsActives,
    seniors: t.planet.statsSeniors,
  };
  const [sailing, approve] = useState<{ world: string; crew: SettlerManifest; peoples?: OtherPeoples; forged: SettlerManifest } | null>(null);
  const { refreshMe,me } = useAppState();
  const [detail, setDetail] = useState<PlanetDetail | null>();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const port = ship.status === 'docked' && bodies.find((b) => b.owned && b.id === ship.dockedBodyId);
  const berth = port ? port.id : undefined;
  const under = ship.status === 'hovering' ? bodies.find((b) => b.id === ship.hoverBodyId) : undefined;
  const world = detail && detail.id === berth ? detail : undefined;
  const canFound = canSettleWithHull({ category: ship.hullCategory, size: ship.hullSize });
  const loaded = hullCarriesColonizer(ship.itemCargo);
  const freeSeatCount = Math.max(0, ship.settlersPax - ship.settlers);
  const folk = peopleLabels[language];
  // Without a choice each people boards in its share of the world.
  const [who, setWho] = useState<People | null>(null);
  const living = world && PEOPLES.filter((people) => headcount(world.peoples.counts[people]) > 0 || headcount(ship.settlerPeoples[people]) > 0);
  const forged = ship.settlerPeoples.forged;
  const aboard = livingAges(ship.settlerManifest, forged);
  const hasForged = headcount(forged) > 0;
  const chassisOnly = who === 'forged' || (!who && living?.length === 1 && living[0] === 'forged');
  const fields = chassisOnly ? { ...captions, actives: folk.chassis.service, seniors: folk.chassis.worn }
    : !who && living?.includes('forged')
      ? { ...captions, actives: folk.chassis.mixedService, seniors: folk.chassis.mixedWorn } : captions;
  const available = who && world ? world.peoples.boardable[who] : world?.embarkable ?? world?.pyramid;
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
  const canLand = allowed && groups.every((k) => values[k] <= (who ? ship.settlerPeoples[who] : ship.settlerManifest)[k]);
  const peoples: OtherPeoples | undefined = who === null ? undefined : who === 'human' ? {} : { [who]: values };
  /** The future colonists: those aboard, then those of this order. */
  const boarding = !world || !canLoad ? emptyResidents()
    : peoples ? residentsOf(values, peoples) : apportionPeoples(world.peoples.counts, values);
  const party = addResidents(ship.settlerPeoples, boarding);
  const remaining = world && canLoad ? leftBehind(world.population, count) : null;
  const leaving = !!world && canLoad && !hasResidents(world.population - count);
  const unchanged =
    !!sailing &&
    leaving &&
    world?.id === sailing.world &&
    groups.every((k) => values[k] === sailing.crew[k]);
  const full = containersUsedTotal(ship.cargo, ship.itemCargo, ship.vehicleContainers) >= ship.containers;
  const ready = canFound && ship.crewCount >= duty(ship) && loaded && ship.settlers >= COLONY_MIN_SETTLERS && !!ship.foundingSupplies;
  const wild = under && settlementReadout(under,lang).ok;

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
    setWho(null);
    setConfirm(false);
  }, [berth, ship.id, ship.hoverBodyId]);
  useEffect(() => {
    if (!ready || !wild) setConfirm(false);
  }, [ready, wild]);

  async function command(order: () => Promise<unknown>, success: ChartNotice, clear = false) {
    if (busy) return;
    setBusy(true);
    try {
      await order();
      if (clear) setDraft(null);
      setConfirm(false);
      feedback(success);
      await refresh();
    } catch (error) {
      feedback(tellChart('failed', error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="passenger-office" aria-label={t.galaxy.settlersLabel}>
      <strong>
        <Users size={15} aria-hidden /> {t.galaxy.settlersLabel} — {formatPeople(language, ship.settlers)}/{formatPeople(language, ship.settlersPax)}
      </strong>
      <div
        role="group"
        aria-label={t.galaxy.settlersManifest + (hasForged ? ' · ' + folk.chassis.ages : '') +
          ': C ' + formatPeople(language, aboard.children) +
          ', A ' + formatPeople(language, aboard.actives) +
          ', S ' + formatPeople(language, aboard.seniors)}
        className="passenger-list"
      >
        <span>{hasForged ? folk.chassis.ages : t.galaxy.settlersManifest}</span>
        {groups.map((key) => (
          <b key={key}>
            {captions[key][0]} {formatPeople(language, aboard[key])}
          </b>
        ))}
      </div>
      {ship.settlers > 0 && <PeopleMix forged={forged} counts={peopleCounts(ship.settlerPeoples)} label={folk.travellers} />}
      {(world?.awaitingFounders||under?.awaitingFounders)?(<small>{lang==='fr'?'Premiers habitants · Aucun module requis':legends.firstResidentsNoColonizerRequired}</small>):canFound ? (
        <div className="passenger-coupling">
          <Indicator on={loaded} />
          {loaded ? legends.colonizerAboard : legends.colonizerRequiredForWildWorlds}
        </div>
      ) : (
        <small>{legends.passengerTransportWildSettlementRequires}</small>
      )}
      {canFound && ship.foundingSupplies ? (
        <div className="passenger-coupling" data-testid="supplies-aboard">
          <Indicator on />
          <span>{words.supplies} · {words.suppliesAboard}</span>
        </div>
      ) : canFound && loaded && world && !world.awaitingFounders ? (
        <section className="founding-review" aria-label={words.supplies}>
          <strong>{words.supplies}</strong>
          <SupplyTable stock={pantryOf(world.stock)} expeditions={[party]} />
          <p>{words.suppliesPlan}</p>
        </section>
      ) : canFound && wild && (
        <small data-alert>{words.suppliesElsewhere}</small>
      )}
      {ship.status === 'colonizing' && ship.establishesAt ? (
        <OperationTimer label={t.galaxy.colonizing} completesAt={ship.establishesAt} />
      ) : (
        <>
          {canFound && under && !wild && (
            <small data-alert={!under.owned}>{settlementReadout(under,lang).label}</small>
          )}
          {canFound && !wild && !world?.awaitingFounders && (!world || portActive) && (
            <PassageRisk count={ship.settlers + (canLoad ? count : 0)} risk={ship.passengerRisk} />
          )}
          {port && (
            <>
              {world ? (
                world.awaitingFounders&&me?.localRegistry ? ship.settlers>0?(
                   <Suspense fallback={<small>{legends.checkingTheLandingParty}</small>}>
                   {world.foundingStock&&world.foundingStock.orbitOxygen>0&&<small>{legends.reservedForOrbit} {routeValue(world.foundingStock.orbitOxygen*1000, language, 2)} {legends.kgOfOxygenPerDay}</small>}
                   <LandingBerths lang={lang} stock={world.foundingStock} world={world.name} minimum={COLONY_MIN_SETTLERS} main={ship.id}
                     ships={fleet.filter(s=>s.hullCategory==='civil'&&s.status==='docked'&&s.dockedBodyId===world.id&&!s.followShipId&&s.settlers>0)}
                     oxygenKg={breathesFromStock(world.climate)?Math.max(0,((world.foundingStock?.oxygen??0)-(world.foundingStock?.orbitOxygen??0))*1000):null}
                     dailyOxygenPerHeadKg={OXYGEN_PER_1000_PER_DAY} weighted={(_, aboard) => (partyNeeds(aboard.map((s) => s.settlerPeoples!)).oxygenT * 1000) / OXYGEN_PER_1000_PER_DAY}
                     daily={(aboard) => partyNeeds(aboard.map((s) => s.settlerPeoples!))} busy={busy}
                     submit={hulls=>void command(async()=>{
                       await call('POST','/registry/landfall',{bodyId:world.id,hulls},me.player.id)
                       await refreshMe()
                       setDetail(undefined)
                     },tellChart('founded', world.name),true)}/>
                   </Suspense>
                ):<small>{legends.noPassengersAboardLandYour}</small> : !portActive ? (
                  <small data-alert>{legends.activateASpaceportToTransfer}</small>
                ) : (
                  <>
                    {living && living.length > 1 && (
                      <fieldset className="passenger-peoples">
                        <legend>{folk.travellers}</legend>
                        {[null, ...living].map((people) => {
                          const Icon = people ? PEOPLE_ICONS[people] : Users;
                          return (
                            <label key={people ?? 'all'} className="chart-key">
                              <input type="radio" name={`who-${ship.id}`} checked={who === people} disabled={busy}
                                onChange={() => { setWho(people); setDraft(null); }} />
                              <Icon size={14} aria-hidden /> {people ? folk.only(folk.names[people]) : folk.everyone}
                            </label>
                          );
                        })}
                      </fieldset>
                    )}
                    {chassisOnly && available && <div>
                      <span>{folk.chassis.atPort}</span>
                      <ForgedSplit lang={language} counts={available} />
                    </div>}
                    <div className="passenger-ages" data-chassis={chassisOnly || undefined}>
                      {groups.filter(k => !chassisOnly || k !== 'children').map((k) => (
                        <label key={k}>
                          {fields[k]}
                          <span className="people-field">
                            <input
                              aria-label={peopleFieldName(language, t.galaxy.settlersLabel + ' — ' + fields[k])}
                              type="number"
                              step={1}
                              min={0}
                              value={shown[k]}
                              onChange={(e) => setDraft({ ...shown, [k]: e.target.value })}
                            />
                            <i className="people-unit" aria-hidden="true">{PEOPLE_UNIT}</i>
                          </span>
                          <small>{formatPeople(language, Math.floor(available![k]))} {legends.home}</small>
                        </label>
                      ))}
                    </div>
                    <div className="passenger-range">
                      <span>{legends.board} {formatPeople(language, valid ? count : 0)}</span>
                      <b>{remaining === null ? formatPeople(language, freeSeatCount) + ` ${legends.seats}` : formatPeople(language, remaining) + ` ${legends.stayHome}`}</b>
                    </div>
                    <Analog
                      kind="horizontal"
                      name={peopleFieldName(language, legends.peopleToEmbark)}
                      min={0}
                      max={Math.max(1, max)}
                      value={valid ? Math.min(max, count) : 0}
                      formatted={formatPeople(language, valid ? Math.min(max, count) : 0) + (language === 'fr' ? ' personnes' : ' people')}
                      disabled={busy || !max || ship.mixedOrigin}
                      onValue={(n) => setDraft(suggested(n))}
                    />
                    <QuayWait at={ship.quayOpensAt} />
                    <div className="passenger-order">
                      <button
                        type="button"
                        className="chart-key"
                        disabled={busy || !recommendation || ship.mixedOrigin}
                        onClick={() => setDraft(null)}
                      >
                        {canFound ? `${legends.plan} ` + formatPeople(language, Math.min(margin, ship.settlers + max)) : legends.fillSeats}
                      </button>
                      <button
                        type="button"
                        className="chart-key"
                        disabled={busy || !ship.settlers}
                        onClick={() => setDraft(display(ship.settlerManifest))}
                      >
                        {legends.allAboard}
                      </button>
                      <button
                        type="button"
                        className="chart-key chart-key--hot"
                        disabled={busy || !canLoad}
                        onClick={() =>
                          leaving
                            ? approve({ world: world.id, crew: values, peoples, forged: boarding.forged })
                            : void command(
                                () => api.transferSettlers(ship.id, { ...values, peoples, direction: 'embark' }),
                                tellChart('line', 'settlersMoved'),
                                true,
                              )
                        }
                      >
                        {leaving ? legends.reviewDeparture : t.galaxy.embark}
                      </button>
                      {sailing && (
                        <LastDeparture
                          name={world.name}
                          crew={sailing.crew} forged={sailing.forged}
                          busy={busy}
                          valid={!!unchanged}
                          supplies={!ship.foundingSupplies && (
                            <LastSupplies stock={pantryOf(world.stock)} category={ship.hullCategory} size={ship.hullSize}
                              items={ship.itemCargo} settlers={ship.settlers + settlerManifestTotal(sailing.crew)} group={party} />
                          )}
                          cancel={() => approve(null)}
                          confirm={() => {
                            if (!unchanged) return;
                            void command(
                              async () => {
                                await api.transferSettlers(ship.id, {
                                  ...sailing.crew,
                                  peoples: sailing.peoples,
                                  direction: 'embark',
                                  abandon: sailing.world,
                                });
                                released(sailing.world);
                                approve(null);
                                await refreshMe();
                              },
                              tellChart('abandoned'),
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
                            () => api.transferSettlers(ship.id, { ...values, peoples, direction: 'disembark' }),
                            tellChart('line', 'settlersMoved'),
                            true,
                          )
                        }
                      >
                        {t.galaxy.disembark}
                      </button>
                    </div>
                    {ship.mixedOrigin && (
                      <small data-alert>
                        {legends.landTheFirstGroupBefore}
                      </small>
                    )}
                    {remaining !== null && remaining < 100 && (
                      <small data-alert>
                        {leaving
                          ? legends.finalDepartureThisReleasesThe
                          : legends.veryFewResidentsWouldStay}
                      </small>
                    )}
                    {!canLoad && !canLand && valid && !ship.mixedOrigin && (
                      <small data-alert>{legends.checkTheSeatsAndEach}</small>
                    )}
                  </>
                )
              ) : (
                <small>{detail === null ? legends.berthDataUnavailable : legends.readingAgeGroups}</small>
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
                        tellChart('line', 'colonizerLoaded'),
                      )
                    }
                  >
                    <PackagePlus size={15} aria-hidden />
                    {t.galaxy.loadColonizer}
                  </button>
                  {full ? (
                    <small data-alert>{legends.freeAContainerFirst}</small>
                  ) : (
                    world &&
                    !world.colony.stored && (
                      <small>
                        {legends.researchTheColonyProgramOr}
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
                {legends.requiredAtArrival}{' '}
                <strong>
                  {formatPeople(language, ship.settlers)} / {formatPeople(language, COLONY_MIN_SETTLERS)}
                </strong>
              </div>
              <button
                type="button"
                disabled={busy || !ready}
                className="chart-key chart-key--hot"
                aria-haspopup="dialog"
                onClick={() => setConfirm(true)}
              >
                <Flag aria-hidden size={15} />
                {t.galaxy.colonize}
              </button>
              {!ready && (
                <small>
                  {legends.bringAFullCrewOne} {formatPeople(language, COLONY_MIN_SETTLERS)} {legends.settlers}
                </small>
              )}
              {confirm && (
                <SpendReview title={`${legends.establishOn} ${under.name}`} action={legends.confirmEstablishment}
                  cancelLabel={legends.keepShip} icon={<Flag size={22} aria-hidden />}
                  before={<HappensBlock lines={[
                    `${legends.establishOn} ${under.name} ${legends.in} ${COLONY_ESTABLISH_HOURS} ${legends.gameHoursThisConsumesThe}`,
                  ]} />}
                  pay={async () => {
                    await api.colonize(ship.id);
                    feedback(tellChart('line', 'colonizeStarted'));
                    await refresh();
                  }}
                  close={() => setConfirm(false)}
                >
                  {under.size && <FoundingGovernors world={under.name} size={under.size} ships={[ship]} />}
                </SpendReview>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
