/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.198 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.161 | docs/MANUAL_PLAN.md §10.138 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/MANUAL_PLAN.md §10.127 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.150 | docs/MANUAL_PLAN.md §10.128 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/MANUAL_PLAN.md §10.121 */
/**
 * Every order of the colony screen that spends goods or cannot be undone.
 * The screen records what was asked; only the key of the review sends it.
 */
import { forecastOrder, forecastRetool, workshopLine } from '../unlock/worksForecast';
import { CrewDial, PaceHints, crewLimit, useCrewDraft } from '../components/ConstructionPace';
import { crewWords } from '../i18n/construction';
import { orderWords } from '../i18n/orderWorks';
import { characterName, postWords } from '../i18n/buildingPosts';
import { Coins, Clock } from 'lucide-react';
import {
  ARTIFICIAL_LAND, isArtificialPlot, landUpkeep,
  COLONIZER_ITEM_KEY, DEMOLISH_HOURS, disassemblyRefund,
  GEAR, governancePrivileges, HULLS, placedFigures, recipeEngine, refusals,
  resolveCost, SHIP_BUILD_HOURS, shipBuildCost, gateBuildHours, STARGATE_COST,
  STARGATE_SPLIT_COST, type BuildingKey, type CostBundle, type EngineType, type HullCategory, type HullSize,
  type ResourceId, type WorkLevel,
} from '@atg/shared';
import { api, type PlanetDetail } from '../api';
import { accountLabels, workMass } from '../i18n/accountLabels';
import { levelMark, recipeName, term } from '../i18n/catalogue';
import { tankLabel } from '../i18n/displayUnits';
import { useGameClock } from '../hooks/useGameClock';
import { retoolWords } from '../i18n/retool';
import { durationPair, remainingPair } from '../hooks/durations';
import { useLanguage } from '../i18n/session';
import { resourceName, type Language } from '../i18n/terms';
import { About, AboutSection, SchemaNote } from '../components/About';
import { landLabels } from '../i18n/landLabels';
import { foreignCap, printedKey } from '../plans/schemaHere';
import { mineWords, siteName } from '../i18n/genericMine';
import { GenericMineReview } from '../unlock/GenericMineReview';
import { levelFigure, LevelUpReview } from '../unlock/LevelUpReview';
import { spendCopy } from '../unlock/spendCopy';
import { AboutBlock, ConstructionReview, HappensBlock, ReviewBlock, SpendReview, TimeBlock } from '../unlock/SpendReview';
import { tonnes } from '../unlock/unlockCopy';

export interface HullOrder {
  yardId: string;
  category: HullCategory;
  size: HullSize;
  name: string;
  engine?: EngineType;
}

export type ColonyAsk =
  | { kind: 'generic'; buildingId: string }
  | { kind: 'levelUp'; buildingId: string }
  | { kind: 'build'; building: BuildingKey; tile: number | null; recipe: string | null }
  | { kind: 'retool'; buildingId: string; recipe: string; /** A line of a farm. */ line?: number }
  | { kind: 'demolish'; buildingId: string; holderId?: string }
  /** The work is named, so that a second order never gives up another one. */
  | { kind: 'abandon'; buildingId: string; workId: string }
  | { kind: 'fabricate'; hostId: string; itemKey: string }
  | { kind: 'disassemble'; itemKey: string }
  | { kind: 'hull'; input: HullOrder }
  | { kind: 'gate'; to: string; name: string }
  | { kind: 'gateAccept'; proposalId: string; from: string; hours: number }
  | { kind: 'offer'; offerId: string; buyer: string; pay: ResourceId; payT: number; get: ResourceId; getT: number }
  | { kind: 'seed'; hostId: string; input: { slotIndex: number; x: string; y: string; depositX: number; depositY: number } }
  | { kind: 'liquidity'; hostId: string; input: { action: 'add'; slotIndex: number; tonsX: number };
      pair: [ResourceId, ResourceId]; ratio: number };

/** What the screen does once the server has accepted an order. */
export interface ColonyAccepted {
  ask: ColonyAsk;
  /** A retool that the government did at once. */
  instant?: boolean;
  /** Goods the server put back in the store. */
  refunded?: Partial<Record<ResourceId, number>>;
}

/** Each good that went in, what comes back and what the store holds then. */
function RefundTable({ paid, paidTitle, back, held, lang, format = workMass }: {
  format?: (value: number, lang: Language, side?: 'stock') => string;
  paid: Partial<Record<ResourceId, number>>;
  paidTitle?: string;
  back: Partial<Record<ResourceId, number>>;
  held: (resource: ResourceId) => number;
  lang: Language;
}) {
  const words = copy[lang];
  return (
    <table className="level-table">
      <thead>
        <tr>
          <th scope="col">{words.good}</th>
          <th scope="col">{paidTitle ?? words.paid}</th>
          <th scope="col">{words.returned}</th>
          <th scope="col">{words.after}</th>
        </tr>
      </thead>
      <tbody>
        {(Object.keys(paid) as ResourceId[]).map((good) => (
          <tr key={good}>
            <th scope="row">{resourceName(lang, good)}</th>
            <td>{format(paid[good]!, lang)}</td>
            <td>{format(back[good] ?? 0, lang)}</td>
            <td>{format(held(good) + (back[good] ?? 0), lang, 'stock')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Sends the order of an asked action. Refusals reach the window. */
async function send(planetId: string, ask: ColonyAsk, workers: number): Promise<ColonyAccepted> {
  switch (ask.kind) {
    case 'generic': await api.restructureMine(planetId, ask.buildingId, workers); break;
    case 'levelUp': await api.levelUp(planetId, ask.buildingId, workers); break;
    case 'build': await api.build(planetId, ask.building, ask.tile, ask.recipe, workers); break;
    case 'retool': return { ask,
      instant: (await api.retoolBuilding(planetId, ask.buildingId, ask.recipe, ask.line, workers)).instant };
    case 'demolish': return { ask, refunded: (await api.demolish(planetId, ask.buildingId, ask.holderId)).refunded };
    case 'abandon': return { ask, refunded: (await api.abandonWork(planetId, ask.workId)).returned };
    case 'fabricate': await api.fabricateItem(planetId, ask.itemKey, ask.hostId); break;
    case 'disassemble': return { ask, refunded: (await api.disassembleItem(planetId, ask.itemKey)).refunded };
    case 'hull': await api.buildShip(planetId, ask.input); break;
    case 'gate': await api.buildStargate(planetId, ask.to); break;
    case 'gateAccept': await api.respondStargateProposal(ask.proposalId, true); break;
    case 'offer': await api.respondManualOffer(ask.offerId, 'accept'); break;
    case 'seed': await api.seedAmmPool(planetId, ask.hostId, ask.input); break;
    case 'liquidity': await api.ammLiquidity(planetId, ask.hostId, ask.input); break;
  }
  return { ask };
}

const copy = {
  en: {
    build: (name: string) => 'Build ' + name,
    buildHere: 'Build',
    makes: (recipe: string) => 'It will make: ' + recipe + '.',
    demolish: (name: string) => 'Demolish ' + name,
    comesBack: 'What comes back',
    good: 'Good',
    paid: 'Paid',
    cost: 'Cost',
    returned: 'Comes back',
    after: 'In store after',
    stopsNow: 'The building stops at once. It cannot be brought back.',
    plotAfter: 'Its plot is free after 6 hours.',
    goneAfter: 'It is taken down after 6 hours.',
    atOnce: 'The goods come back to the store at once.',
    notUnlock: 'The unlock of its technology is not part of it.',
    nothing: 'Nothing comes back.',
    nobodyPaid: 'Nobody paid for this building: it was found in place or came with the colony kit.',
    lostTitle: 'Lost with the building',
    worksLost: 'Work under way in it, with what was already paid for that work.',
    closes: 'Its stored places and open trades are closed.',
    plan: (name: string) => 'Printed plan: ' + name,
    fullTeam: 'With a full team. A short team takes longer.',
    disassemble: (name: string) => 'Disassemble ' + name,
    disassembleKey: 'Disassemble',
    lost: 'One copy is destroyed. It cannot be brought back.',
    hullAbout: (kind: string, size: string, engine: string) => `${kind} ${size} with a ${engine} engine. The engine is fixed once built.`,
    gate: (name: string) => 'Stargate to ' + name,
    gateKey: 'Open the gate',
    gateAbout: 'A permanent passage between the two worlds. It cannot be taken down.',
    gateShared: 'Both worlds pay their half. A permanent passage that cannot be taken down.',
    gateFrom: (name: string) => 'Stargate with ' + name,
    offer: (name: string) => 'Offer from ' + name,
    offerKey: 'Accept',
    offerAbout: (got: string) => 'You receive ' + got + '.',
    seed: 'New trade pool',
    seedKey: 'Put in the pool',
    add: 'Add to the pool',
    addKey: 'Add to the pool',
    poolAbout: 'These goods leave the store. You can take your share back later, at the price of that moment.',
  },
  fr: {
    build: (name: string) => 'Construire\u00a0: ' + name,
    buildHere: 'Construire',
    makes: (recipe: string) => 'Production choisie\u00a0: ' + recipe + '.',
    demolish: (name: string) => 'Démolir\u00a0: ' + name,
    comesBack: 'Ce qui revient',
    good: 'Matière',
    paid: 'Payé',
    cost: 'Coût',
    returned: 'Rendu',
    after: 'Stock après',
    stopsNow: 'Le bâtiment s’arrête immédiatement. Il ne se récupère pas.',
    plotAfter: 'Sa parcelle est libre au bout de 6 heures.',
    goneAfter: 'Il est démonté au bout de 6 heures.',
    atOnce: 'Les matières reviennent immédiatement au stock.',
    notUnlock: 'Le déblocage de sa technologie n’en fait pas partie.',
    nothing: 'Rien ne revient.',
    nobodyPaid: 'Personne n’a payé ce bâtiment\u00a0: il était déjà là ou venait du kit de colonie.',
    lostTitle: 'Perdu avec le bâtiment',
    worksLost: 'Les travaux en cours dedans, avec ce qui était déjà payé pour eux.',
    closes: 'Ses places de garde et ses échanges ouverts sont fermés.',
    plan: (name: string) => 'Plan imprimé\u00a0: ' + name,
    fullTeam: 'Avec une équipe complète. Une équipe réduite met plus longtemps.',
    disassemble: (name: string) => 'Démonter\u00a0: ' + name,
    disassembleKey: 'Démonter',
    lost: 'Un exemplaire est détruit. Il ne se récupère pas.',
    hullAbout: (kind: string, size: string, engine: string) => `${kind} ${size}, moteur ${engine}. Le moteur est fixé à la construction.`,
    gate: (name: string) => 'Porte stellaire vers ' + name,
    gateKey: 'Ouvrir la porte',
    gateAbout: 'Un passage permanent entre les deux mondes. Il ne se démonte pas.',
    gateShared: 'Chaque monde paie sa moitié. Un passage permanent qui ne se démonte pas.',
    gateFrom: (name: string) => 'Porte stellaire avec ' + name,
    offer: (name: string) => 'Offre de ' + name,
    offerKey: 'Accepter',
    offerAbout: (got: string) => 'Vous recevez ' + got + '.',
    seed: 'Nouvelle réserve d’échange',
    seedKey: 'Déposer dans la réserve',
    add: 'Ajouter à la réserve',
    addKey: 'Ajouter à la réserve',
    poolAbout: 'Ces marchandises quittent le stock. Votre part se retire plus tard, au prix du moment.',
  },
} as const;

const list = (bundle: Partial<Record<ResourceId, number>>, lang: Language) =>
  Object.entries(bundle).map(([id, t]) => tonnes(t!, lang) + ' ' + resourceName(lang, id as ResourceId)).join(', ');

/** Only this review needs the live clock. Keep it open across a new reading. */
function RetoolReview({ planet, building, asked, scale, close, pay }: {
  planet: PlanetDetail;
  building: PlanetDetail['buildings'][number];
  asked: Extract<ColonyAsk, { kind: 'retool' }>;
  scale: number;
  close: () => void;
  pay: (workers: number) => Promise<void>;
}) {
  const lang = useLanguage();
  const clock = useGameClock();
  const words = retoolWords[lang];
  const engine = recipeEngine(asked.recipe);
  const next = planet.nextInstantRetoolMs;
  const now = planet.receivedAtMs == null ? clock
    : planet.serverNowMs + Math.max(0, clock - planet.receivedAtMs);
  const instant = next != null && next <= now;
  const level = building.level as WorkLevel;
  const [workers, setDraft] = useCrewDraft(0, crewLimit(planet, level));
  const source = !planet.governance?.personalShipParked ? words.governors
    : planet.governance.governors.length ? words.both : words.ship;
  const line = asked.line === undefined ? undefined : building.lines?.[asked.line];
  const others = building.lines?.some((other) => other !== line && other.on && !other.readyAt);
  const label = (recipe: string | null) => {
    // A yard without tooling makes the engine of its own star.
    const type = recipeEngine(recipe) ?? (engine && !recipe ? planet.natalEngine : undefined);
    return type ? tankLabel(lang, type) : recipe ? recipeName(lang, recipe) : '—';
  };
  const effects = [words.from(label(line ? line.recipe : building.recipe), label(asked.recipe))];
  if (!instant) effects.push(!line ? words.retoolStops : others ? words.lineStops : words.lineStopsAlone, orderWords[lang].noCost);
  return (
    <SpendReview where={planet.name} close={close} pay={() => pay(instant ? 0 : workers)}
      title={words.retool(term(lang, building.key) + ' ' + levelMark(lang, building.level))}
      action={words.retoolTo(engine ? tankLabel(lang, engine) : recipeName(lang, asked.recipe))}
      before={<HappensBlock lines={effects} />}
    >
      {instant ? (
        <ReviewBlock title={spendCopy[lang].duration} icon={<Clock size={15} aria-hidden />} wide>
          <p role="status">{words.now}</p>
          <p>{words.privilege(source)}</p>
        </ReviewBlock>
      ) : <>
        <ReviewBlock title={spendCopy[lang].time} icon={<Clock size={15} aria-hidden />} wide>
          <CrewDial world={planet} lang={lang} level={level} scale={scale} workers={workers}
            pace={forecastRetool(planet, level, workers)} onChange={setDraft} />
          <p className="unlock-final">{crewWords[lang].savings}</p>
          {next != null && <p>{words.next(remainingPair(next - now, scale, lang))}</p>}
        </ReviewBlock>
        <PaceHints world={planet} building="retool" lang={lang} level={level} workers={workers}
          terms={planet.tech.construction} />
      </>}
    </SpendReview>
  );
}

export function PlanetSpends({ planet, asked, scale, close, accepted }: {
  planet: PlanetDetail;
  asked: ColonyAsk;
  scale: number;
  close: () => void;
  accepted: (result: ColonyAccepted) => Promise<void> | void;
}) {
  const lang = useLanguage();
  const words = copy[lang], land = landLabels[lang];
  const order = spendCopy[lang].order;
  const pay = async (workers = 0) => accepted(await send(planet.id, asked, workers));
  const held = (resource: ResourceId) => planet.stock[resource]?.amount ?? 0;
  const building = 'buildingId' in asked ? planet.buildings.find((b) => b.id === asked.buildingId) : undefined;
  const industrial = governancePrivileges(planet.tech.governingArchetypes).industrialDuration;
  const about = (text: string) => <AboutBlock text={text} />;
  const happens = (lines: string[], title?: string) => <HappensBlock lines={lines} title={title} />;
  const time = (hours: number, note?: string) => <TimeBlock hours={hours} scale={scale} note={note} />;
  const common = { where: planet.name, pay, close };
  const spend = (cost: CostBundle, hours: number, line?: string) =>
    ({ works: forecastOrder(planet.worksStore, resolveCost(cost, planet.climate), hours, line) });

  switch (asked.kind) {
    case 'generic':
      return building ? <GenericMineReview world={planet} site={building} scale={scale} pay={pay} close={close} /> : null;
    case 'levelUp':
      return <LevelUpReview world={planet} buildingId={asked.buildingId} scale={scale}
        pay={pay} close={close} />;
    case 'build': {
      const name = term(lang, asked.building), cap = foreignCap(planet, asked.building);
      return (
        <ConstructionReview {...common} world={planet} building={asked.building} level={1} scale={scale}
          title={words.build(name)} action={words.buildHere}
          before={<AboutSection kind="building" itemKey={asked.building}>
            {asked.recipe && <p>{words.makes(recipeName(lang, asked.recipe))}</p>}
            {isArtificialPlot(asked.tile, planet.tiles) && <p>{land.onPlot(asked.tile! - planet.tiles + 1)}</p>}
            {cap !== undefined && <p>{land.foreignLimit(levelMark(lang, cap))}</p>}
            <table className="level-table">
              <thead>
                <tr>
                  <th scope="col">{spendCopy[lang].level.figure}</th>
                  <th scope="col">{spendCopy[lang].level.next(levelMark(lang, 1))}</th>
                </tr>
              </thead>
              <tbody>
                {placedFigures(asked.building, {
                  population: planet.population, recipe: asked.recipe, tiles: planet.tiles,
                  otherDistrictLevels: planet.buildings
                    .filter((b) => b.key === 'military_district' && b.status === 'active')
                    .reduce((sum, b) => sum + b.level, 0),
                }).map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{spendCopy[lang].rows[row.id]}</th>
                    <td>{levelFigure(row.value, row.id, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AboutSection>}
        />
      );
    }
    case 'retool':
      return building ? <RetoolReview planet={planet} building={building} asked={asked}
        scale={scale} close={close} pay={pay} /> : null;
    case 'demolish': {
      if (!building) return null;
      const account = building.demolition ?? { paid: {}, returns: {} };
      const name = siteName(lang, building);
      const nothing = Object.keys(account.paid).length === 0;
      const refund = (
        <ReviewBlock title={words.comesBack} icon={<Coins size={15} aria-hidden />} wide part="refund">
          {nothing
            ? <p><b>{words.nothing}</b> {words.nobodyPaid}</p>
            : <RefundTable paid={account.paid} back={account.returns} held={held} lang={lang} />}
          {!nothing && <p>{words.atOnce} {words.notUnlock}</p>}
        </ReviewBlock>
      );
      if (building.key === ARTIFICIAL_LAND) {
        // One level at a time: the last plot goes, the others keep working.
        const { level } = building, title = land.dismantle(name, levelMark(lang, level));
        const inUse = planet.buildings.some((b) => b.tileIndex === planet.tiles + level - 1);
        return (
          <SpendReview {...common} title={title} action={title}
            refusal={building.works ? refusals.notices.landUnderWorks[lang] : inUse ? refusals.notices.landPlotInUse[lang] : null}
            before={happens([land.lastPlot(level), level > 1 ? land.othersStay(levelMark(lang, level - 1)) : land.allGone,
              land.upkeepAfter(tonnes(landUpkeep(level - 1), lang))])}
          >
            {refund}
            {time(DEMOLISH_HOURS)}
          </SpendReview>
        );
      }
      return (
        <SpendReview {...common} title={words.demolish(name)} action={words.demolish(name)}
          refusal={asked.holderId !== building.holder?.id ? postWords[lang].changed : null}
          before={happens([
            ...(asked.holderId ? [postWords[lang].lose(characterName(asked.holderId))] : []),
            words.stopsNow, building.tileIndex === null ? words.goneAfter : words.plotAfter,
          ])}
        >
          {refund}
          {happens([
            words.worksLost,
            ...(building.key === 'warehouse' || building.key === 'market' ? [words.closes] : []),
          ], words.lostTitle)}
          {time(DEMOLISH_HOURS)}
        </SpendReview>
      );
    }
    case 'abandon': {
      const works = building?.works;
      if (!building || works?.id !== asked.workId) return null;
      const account = accountLabels[lang].giveUp;
      const name = siteName(lang, building) + ' ' + levelMark(lang, building.upgradeTo ?? building.level);
      const nothing = Object.keys(works.returns).length === 0;
      const freed = durationPair(DEMOLISH_HOURS * 3_600_000, scale, lang);
      return (
        <SpendReview {...common} title={account.title(name)} action={accountLabels[lang].abandon} cancelLabel={account.keep}
          before={happens([works.kind === 'generic' ? mineWords[lang].cancelWork
            : works.kind === 'level' ? account.level(levelMark(lang, building.level))
            : building.tileIndex === null ? account.pier(freed) : account.plot(freed)])}
        >
          <ReviewBlock title={words.comesBack} icon={<Coins size={15} aria-hidden />} wide part="refund">
            {nothing ? <p><b>{account.nothing}</b></p>
              : <RefundTable paid={works.taken} paidTitle={account.taken} back={works.returns} held={held} lang={lang} />}
            {!nothing && <p>{works.prepaid ? account.paidBefore : account.rule}</p>}
          </ReviewBlock>
        </SpendReview>
      );
    }
    case 'fabricate': {
      const def = GEAR[asked.itemKey];
      if (!def) return null;
      const name = def.design ? words.plan(term(lang, def.design)) : term(lang, asked.itemKey);
      const host = planet.buildings.find((b) => b.id === asked.hostId);
      const cost = asked.itemKey === COLONIZER_ITEM_KEY && planet.colony ? planet.colony.cost
        : def.design ? resolveCost(def.fabricationCost, planet.climate) : def.fabricationCost;
      const hours = def.fabricator === 'weapon_foundry'
        ? host?.service?.lineHours
        : def.fabricationHours * industrial / (host?.service?.articleRate ?? host?.service?.rate ?? 1);
      const stopped = def.fabricator === 'weapon_foundry' && !hours && (host?.runPct === 0 ? refusals.notices.raiseFoundryProductionRate
        : refusals.notices.militaristGovernmentRequiredWeaponProduction);
      return (
        <SpendReview {...common} {...spend(cost, hours ?? def.fabricationHours,
          def.fabricator === 'weapon_foundry' ? host?.id : workshopLine(planet))} title={order.make(name)} action={order.makeKey}
          refusal={stopped ? stopped[lang] : null}
          before={<AboutSection kind="gear" itemKey={asked.itemKey}>
            {def.design && <About kind="building" itemKey={def.design} />}
            {def.design && <SchemaNote itemKey={printedKey(planet, def.design)} printed />}
          </AboutSection>}
        >
          {hours !== undefined && time(hours, host?.service ? undefined : words.fullTeam)}
        </SpendReview>
      );
    }
    case 'disassemble': {
      const def = GEAR[asked.itemKey];
      if (!def) return null;
      const name = term(lang, asked.itemKey);
      return (
        <SpendReview {...common} title={words.disassemble(name)} action={words.disassemble(name)}
          before={happens([words.lost])}
        >
          <ReviewBlock title={words.comesBack} icon={<Coins size={15} aria-hidden />} wide part="refund">
            <RefundTable format={tonnes} paid={def.fabricationCost as Partial<Record<ResourceId, number>>} paidTitle={words.cost}
              back={disassemblyRefund(def)} held={held} lang={lang} />
            <p>{words.atOnce}</p>
          </ReviewBlock>
        </SpendReview>
      );
    }
    case 'hull': {
      const { input } = asked;
      const yard = planet.buildings.find((b) => b.id === input.yardId);
      if (!yard) return null;
      const hull = HULLS[`${input.category}_${input.size}`];
      const hours = SHIP_BUILD_HOURS[input.size] * industrial / (yard.service?.effective ?? 1);
      const name = input.name.trim() || term(lang, input.category) + ' ' + input.size.toUpperCase();
      return (
        <SpendReview {...common} {...spend(shipBuildCost(hull, yard.level as 1 | 2 | 3), hours, workshopLine(planet))}
          title={order.hull(name)} action={order.hullKey}
          before={<AboutSection kind="hull" itemKey={`${input.category}_${input.size}`}>
            {input.engine && <p>{words.hullAbout(term(lang, input.category), input.size.toUpperCase(), tankLabel(lang, input.engine))}</p>}
          </AboutSection>}
        >
          {time(hours)}
        </SpendReview>
      );
    }
    case 'gate': {
      const hours = gateBuildHours(industrial,
        planet.buildings.find(b => b.key === 'stargate_yard' && b.status === 'active')?.service?.effective ?? 1);
      return (
        <SpendReview {...common} {...spend(STARGATE_COST, hours)}
          title={words.gate(asked.name)} action={words.gateKey} before={about(words.gateAbout)}
        >
          {time(hours)}
        </SpendReview>
      );
    }
    case 'gateAccept':
      return (
        <SpendReview {...common} {...spend(STARGATE_SPLIT_COST, asked.hours)}
          title={words.gateFrom(asked.from)} action={words.gateKey} before={about(words.gateShared + ' ' + orderWords[lang].gate)}
        >
          {time(asked.hours)}
        </SpendReview>
      );
    case 'offer':
      return (
        <SpendReview {...common} cost={{ [asked.pay]: asked.payT }} held={held}
          title={words.offer(asked.buyer)} action={words.offerKey}
          before={about(words.offerAbout(list({ [asked.get]: asked.getT }, lang)))}
        />
      );
    case 'seed': {
      const { x, y, depositX, depositY } = asked.input;
      return (
        <SpendReview {...common} cost={{ [x]: depositX, [y]: depositY }} held={held}
          title={words.seed} action={words.seedKey} before={about(words.poolAbout)}
        />
      );
    }
    case 'liquidity': {
      const [x, y] = asked.pair;
      const t = asked.input.tonsX;
      return (
        <SpendReview {...common} cost={{ [x]: t, [y]: Math.round(t * asked.ratio * 100) / 100 }} held={held}
          title={words.add} action={words.addKey} before={about(words.poolAbout)}
        />
      );
    }
  }
}
