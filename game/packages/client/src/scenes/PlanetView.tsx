/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 | docs/DESIGN_SYSTEM_APP.md §14.105 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DESIGN_SYSTEM_APP.md §14.116 | docs/MANUAL_PLAN.md §10.97 */
/** @spec docs/BACKLOG.md#O1-58 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/MANUAL_PLAN.md §10.81 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O4-20 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @spec docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §18 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/DAT.md §14.79 | docs/MANUAL_PLAN.md §10.76 */
/** @spec docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §3/§5/§10.75 | docs/DESIGN_SYSTEM_APP.md §14.93 | docs/DAT.md §14.78 */
/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §17 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_SYSTEM_APP.md §14.104 | docs/MANUAL_PLAN.md §10.87 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM.md §§6–8 | docs/DESIGN_SYSTEM_APP.md §§5, 14.40, 14.81 | docs/MANUAL_PLAN.md §§5–6 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O6-42 | docs/OVERHAUL.md §O6.42 | docs/DESIGN_SYSTEM_APP.md §14.84 | docs/MANUAL_PLAN.md §10.65 */
/** @spec docs/BACKLOG.md#O1-47 | docs/DESIGN_SYSTEM_APP.md §§14.51, 14.81 | docs/DAT.md §14.61 | docs/MANUAL_PLAN.md §10.62 */
/** @spec docs/BACKLOG.md#O4-14 | docs/COMBAT.md §25 | docs/ANIMATION.md §12 | docs/DESIGN_SYSTEM_APP.md §14.74 | docs/MANUAL_PLAN.md §10.53 | docs/DAT.md §14.54 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { formatPeople, formatWatch } from '../i18n/displayUnits';
import { nextBerthUpgrade } from '@atg/shared';
import { berthLabels } from '../i18n/berthLabels';
import '../components/foundingSupplies.css';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { colonyLabels } from '../i18n/colonyLabels';
import { SpecialityLines } from '../components/SpecialityLines';
import { specialityLines } from '../i18n/specialityLabels';
import {WinterSurface,HoldWatch} from '../custody/WinterSurface'
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-5b | docs/OPTIONAL_SERVICES.md §5.4 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.39 | docs/MANUAL_PLAN.md §10.18 */
/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { YardDesk } from '../engineering/OrbitalInstruments';
import { OrbitalNavigator } from '../engineering/OrbitalNavigator';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { isProgramme, type Programme, type TechNodeKey } from '@atg/shared';
import { ResearchDelivery } from '../engineering/ResearchDelivery';
import { UnlockReview } from '../unlock/UnlockReview';
import { Atmosphere } from '../engineering/Atmosphere';
import '../styles/engineering.css';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17–14.18 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4 | docs/DESIGN_SYSTEM_APP.md §14.16 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/OVERHAUL.md §O1.1–O1.2/§O6.9 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/GAME_BOOK.md §17/26 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.2 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { DamageAlarm, useSiteSound } from '../components/DamageAlarm';
import { ColonyGrant } from '../components/ColonyGrant';
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §4–8 | docs/DESIGN_SYSTEM_APP.md §13/14.4 | docs/ASSET_PIPELINE.md §10.4 | docs/DAT.md §14.2 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P0.3 “Icon-first command deck”, §P2 “Isometric planet view”/“Building catalog”/“Industry” and §P2.pop; docs/GAME_BOOK.md §9/§10/§17/§18/§26; docs/DESIGN_GUIDE.md §3/§5/§6; docs/ASSET_PIPELINE.md §1–§3; docs/DESIGN_SYSTEM_APP.md §5/§5.1. */
import { enablesMachining, ProgressLine, ProductionRow } from '../components/Machining';
import {ShiftReadings} from '../school/shipLog.ts';
import {usePendingOrder,useRecord} from '../school/schoolBridge.tsx';
import { lazy,Suspense,useCallback, useEffect, useMemo, useRef, useState } from 'react';
const SpaceportPress=lazy(()=>import('../plans/SpaceportPress'))
import { ColonyBoard } from './ColonyBoard';
import type { Desk } from '../components/SettlementCard';
import { colonyCraft, type ColonyCraft } from './colonyCraft';
import { localFleet } from '../i18n/issuedNames';
import { ColonyTreaties } from '../diplomacy/EntryPoints';
import {
  Orbit,
  ArrowLeft,
  Users,
  Mountain,
  BarChart3,
  Satellite,
  Store,
  FlaskConical,
  Network,
  Clock3,
  Landmark,
} from 'lucide-react';
import type { BuildingKey } from '@atg/shared';
import { type StargateView, api, type ApiError, type PlanetDetail, type ShipView } from '../api.js';
import {resourceName} from '../i18n/terms';
import {siteCodes} from './workBeacons';
import {describeNotice,type SiteNotice} from './siteNotice';
import { term, localeFor, levelMark } from '../i18n/catalogue';
import { textFor } from '../i18n/language';
import { GovernanceMask } from '../components/GovernanceMask';
import { useAppState } from '../state.tsx';
import { useAudio } from '../audio/useAudio.tsx';
import { ALL_RESOURCE_IDS, BUILDINGS, INNATE_TRADABLE, TECH_NODES, discountedUnlockCost } from '@atg/shared';
import { CardHand, type CardAction } from '../components/CardHand.tsx';
import { FirstMineNotice } from '../components/FirstMineNotice';
import { EfficiencyCurve } from '../components/EfficiencyCurve.tsx';
import { StorageCurve } from '../components/StorageCurve';
import { RecipePicker } from '../components/RecipePicker.tsx';
import {readWorksite} from './three/worksite/site';
import { BuildingPanel, routeResources } from '../components/BuildingPanel.tsx';
import { useInterior } from '../interior/useInterior';
import { hasInterior } from '../interior/roomPlan';
import { InteriorView } from '../interior/InteriorView';
import { GracePlaque, PlacementHint } from '../components/SurfaceNotes';
import { WorksList } from '../components/WorksList';
import { PlanetStats } from '../components/PlanetStats.tsx';
import { TechTree } from '../components/TechTree.tsx';
import { OperationTimer } from '../components/OperationTimer.tsx';
import { HelpMark } from '../codex/help';
import { ResourceInline, ResourceIcon, ResourceStockDeck } from '../components/InventoryVisuals.tsx';
import '../styles/scenes.css';

/** Which hulls the port can take next. It stays silent when this world's
 * tree stops here or when the port is already being raised. */
export function NextBerths({ planet, open }: {
  planet: Pick<PlanetDetail, 'buildings' | 'tech'>; open: (id: string) => void;
}) {
  const words = berthLabels[usePanelLanguage()];
  const ports = planet.buildings.filter((b) => b.key === 'spaceport');
  const port = ports.filter((b) => b.status === 'active').sort((a, b) => b.level - a.level)[0];
  const next = port && ports.every((b) => b.status === 'active')
    ? nextBerthUpgrade(port.level, planet.tech.maxLevel.spaceport ?? 3) : null;
  if (!port || !next) return null;
  return (
    <section className="next-berths" aria-label={words.nextBerths}>
      <strong>{words.nextBerths}</strong>
      <p>{words.nextUpgrade(next.level, next.size.toUpperCase())}</p>
      <button type="button" className="ls-button" onClick={() => open(port.id)}>{words.openPort}</button>
    </section>
  );
}

export function PlanetView({ planetId,lang='en' }: { planetId: string;lang?:'en'|'fr' }) {
  const legends = colonyLabels[usePanelLanguage(lang)];
  const t = textFor(lang);
  const report=useRecord();
  const { view, setView, me, refreshMe } = useAppState();
  const [pilot, setPilot] = useState<{ yard?: string; world: string } | null>(null);
  const [loadHull, openYard] = useState<{ yard: string; world: string } | null>(null);
  useEffect(() => {
    setPilot(null);
    openYard(null);
  }, [planetId]);
  const [gateRevision, refreshGates] = useState(0);
  const { manager: audio } = useAudio();
  const [planet, setPlanet] = useState<PlanetDetail | null>(null);
  useSiteSound(planet, me?.timeScale ?? 1);
  const [closeUp, locate] = useState<{ id: string } | null>(null);

  useEffect(() => {
    audio.setSpace(planet?.climate ?? null);
  }, [audio, planet?.climate]);
  useEffect(
    () => () => {
      audio.setSpace(null);
    },
    [audio],
  );
  const [myPlanets, setMyPlanets] = useState<{ id: string; name: string }[]>([]);
  const [gates, setGates] = useState<StargateView[]>([]);
  const [gateBodyNames, setGateBodyNames] = useState<Record<string, string>>({});
  const [foreignPlanets, setForeignPlanets] = useState<
    { id: string; name: string; ownerName: string | null }[]
  >([]);
  const [gateProposals, setGateProposals] = useState<
    {
      id: string;
      fromBodyName: string;
      toBodyId: string;
      proposerName: string;
    }[]
  >([]);
  const [error, setError] = useState<'forbidden' | 'generic' | null>(null);
  const [selectedCard, setSelectedCard] = useState<{
    building: BuildingKey;
    recipe: string | null;
  } | null>(null);
  const [recipePickerFor, setRecipePickerFor] = useState<BuildingKey | null>(null);
  // Retool (DG §5.1) : sélecteur de recette réutilisé pour une industrie POSÉE.
  const [retoolFor, setRetoolFor] = useState<{
    buildingId: string;
    key: BuildingKey;
  } | null>(null);
  const [selectedBuildingId, chooseSite] = useState<string | null>(null);
  const room = useInterior(selectedBuildingId);
  function setSelectedBuildingId(id: string | null) {
    const site = planet?.buildings.find((b) => b.id === id);
    if (site) audio.respond(site.key, 'select', audio.listener.identify(site.id).pan);
    chooseSite(id);
  }
  const [notice, setNotice] = useState<SiteNotice | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [project, setProject] = useState<Programme | null>(null);
  const [techOpen, setTechOpen] = useState(false);
  /** Unlock under review. Only the confirmed review sends the order. */
  const [unlocking, setUnlocking] = useState<TechNodeKey | null>(null);
  const [hospSell, setHospSell] = useState('water');
  const [hospWant, setHospWant] = useState('ore');
  const [hospPrice, setHospPrice] = useState('2');
  const [hospFloor, setHospFloor] = useState('10');
  const [hospOffers, setHospOffers] = useState<Awaited<ReturnType<typeof api.innateOffers>>['offers']>([]);
  const refreshHospitality = useCallback(() => {
    api
      .innateOffers(planetId)
      .then((r) => setHospOffers(r.offers))
      .catch(() => setHospOffers([]));
  }, [planetId]);
  useEffect(() => {
    let cancelled = false;
    const loadGates = () => {
      void api
        .me()
        .then((r) => !cancelled && setMyPlanets(r.planets))
        .catch(() => undefined);
      void api
        .galaxy()
        .then((r) => {
          if (cancelled) return;
          setGates(r.stargates.filter((g) => g.aBodyId === planetId || g.bBodyId === planetId));
          setGateBodyNames(Object.fromEntries(r.bodies.map((b) => [b.id, b.name])));
          setForeignPlanets(
            r.bodies
              .filter((b) => b.bodyType === 'planet' && b.ownerId && !b.owned)
              .map((b) => ({ id: b.id, name: b.name, ownerName: b.ownerName })),
          );
        })
        .catch(() => undefined);
      void api
        .stargateProposals()
        .then((r) => {
          if (cancelled) return;
          setGateProposals(r.incoming.filter((prop) => prop.toBodyId === planetId));
        })
        .catch(() => undefined);
    };
    loadGates();
    const timer = setInterval(loadGates, 8_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [planetId, gateRevision]);

  useEffect(() => refreshHospitality(), [refreshHospitality]);
  // Gouvernance (GB §11) : candidats = PNJ non liés de grade gouverneur.
  const [govCandidates, setGovCandidates] = useState<
    { id: string; role: string; rarity: string; people: string; statRolls: Record<string, number> }[]
  >([]);
  const refreshGovCandidates = useCallback(() => {
    api
      .npcs()
      .then((r) => {
        report({type:'pilot',aboard:r.npcs.some(n=>n.role==='pilot'&&n.boundHostType==='ship'&&!!n.boundHostId)});
        setGovCandidates(
          r.npcs.filter((n) => !n.boundHostType && ['rare', 'epic', 'legendary'].includes(n.rarity)),
        );
      })
      .catch(() => setGovCandidates([]));
  }, [report]);
  useEffect(() => refreshGovCandidates(), [refreshGovCandidates]);
  const [govPick, setGovPick] = useState('');
  const [govPreview, setGovPreview] = useState<Awaited<ReturnType<typeof api.previewGovernance>> | null>(
    null,
  );
  const [govConfirm, setGovConfirm] = useState('');

  // Canal manuel (GB §9) : boîte de réception du vendeur.
  const [manualInbox, setManualInbox] = useState<
    Awaited<ReturnType<typeof api.planetManualOffers>>['offers']
  >([]);
  const refreshManualInbox = useCallback(() => {
    api
      .planetManualOffers(planetId)
      .then((r) => setManualInbox(r.offers))
      .catch(() => setManualInbox([]));
  }, [planetId]);
  useEffect(() => refreshManualInbox(), [refreshManualInbox]);
  const [shipBuilds, setShipBuilds] = useState<Awaited<ReturnType<typeof api.shipBuilds>>['builds']>([]);
  const refreshShipBuilds = useCallback(() => {
    api
      .shipBuilds(planetId)
      .then((r) => setShipBuilds(r.builds))
      .catch(() => undefined);
  }, [planetId]);
  useEffect(() => {
    refreshShipBuilds();
    const interval = setInterval(refreshShipBuilds, 4_000);
    return () => clearInterval(interval);
  }, [refreshShipBuilds]);
  // W6 : inventaire d'items du monde (fabrications comprises).
  const [gearInventory, setGearInventory] = useState<Awaited<ReturnType<typeof api.planetItems>> | null>(
    null,
  );
  const refreshGear = useCallback(() => {
    api
      .planetItems(planetId)
      .then((r) => setGearInventory(r))
      .catch(() => setGearInventory(null));
  }, [planetId]);
  useEffect(() => {
    refreshGear();
    const interval = setInterval(refreshGear, 4_000);
    return () => clearInterval(interval);
  }, [refreshGear]);
  const selectedCardRef = useRef<{ building: BuildingKey; recipe: string | null } | null>(null);
  selectedCardRef.current = selectedCard;
  const ordering = useRef(false);

  usePendingOrder(selectedCard?'placement':null);
  const [shifts]=useState(()=>new ShiftReadings());
  /** @spec docs/BACKLOG.md#O1-54 | docs/DAT.md §14.68 */
  const readWorld = useCallback(async () => {
    const read = shifts.begin();
    try {
      const current = await api.planet(planetId);
      const confirmed = shifts.take(read,current);
      if (!confirmed) return;
      setPlanet(current);
      setError(null);
      report({type:"surface",world:current});
      confirmed.forEach(report);
    } catch (err) {
      if (!shifts.settle(read)) return;
      const e = err as ApiError;
      setError(e.error === 'forbidden' ? 'forbidden' : 'generic');
    }
  }, [planetId,report,shifts]);
  // After an order or a deadline, answers that left earlier describe the past.
  const refresh = useCallback(() => {
    shifts.supersede();
    return readWorld();
  }, [readWorld,shifts]);

  /** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.77 */
  const [fleet, setFleet] = useState<ShipView[] | null>(null);
  useEffect(() => {
    let current = true,
      last = 0;
    const read = () => {
      const turn = ++last;
      // A missed reading keeps the last known craft in place.
      api
        .fleet()
        .then((r) => {
          if (current && turn === last) setFleet(r.ships);
        })
        .catch(() => undefined);
    };
    read();
    const interval = setInterval(read, 5_000);
    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [planetId]);
  const berths = useRef<{ world: string; plan: ColonyCraft['plan'] } | null>(null);
  const craft = useMemo(() => {
    if (!planet || !fleet) return null;
    const before = berths.current?.world === planet.id ? berths.current.plan : undefined;
    const reading = colonyCraft(planet, localFleet(fleet, lang), before);
    berths.current = { world: planet.id, plan: reading.plan };
    return reading;
  }, [planet, fleet, lang]);

  const unlock = async (node: TechNodeKey) => {
    await api.unlock(planetId, node);
    setNotice('unlockSuccess');
    await refresh();
  };

  useEffect(() => {
    void readWorld();
    const interval = setInterval(() => void readWorld(), 4_000);
    return () => {
      clearInterval(interval);
      shifts.supersede();
    };
  }, [readWorld,shifts]);
  const held=planet?.hibernation?.mode==='sealed'
  const atmosphericDeadline = held?undefined:planet?.civil?.cycle?.dueAt;
  useEffect(() => {
    if (!atmosphericDeadline) return;
    const ms = Date.parse(atmosphericDeadline) - Date.now();
    if (!Number.isFinite(ms)) return;
    const fallbacks = [340, 1170].map((after) =>
      setTimeout(() => void refresh(), Math.max(0, ms) + after),
    );
    return () => {
      for (const task of fallbacks) clearTimeout(task);
    };
  }, [atmosphericDeadline, refresh]);
  const arrival = held?undefined:planet?.orbital?.course?.dueAt;
  const ready = held?undefined:planet?.orbital?.hull.readyAt;
  useEffect(() => {
    const active = [arrival, ready].filter((d): d is string => !!d && Number.isFinite(Date.parse(d)));
    if (!active.length) return;
    const tasks = active.flatMap((d) =>
      [220, 1030].map((after) =>
        setTimeout(() => void refresh(), Math.max(0, Date.parse(d) - Date.now()) + after),
      ),
    );
    const wake = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      tasks.forEach(clearTimeout);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [arrival, ready, refresh]);
  const nextRepair = held?Infinity:
    planet?.buildings.reduce(
      (next, b) => Math.min(next, b.condition?.repairDueAt ?? Infinity),
      Infinity,
    ) ?? Infinity;
  useEffect(() => {
    if (!Number.isFinite(nextRepair)) return;
    const edge = setTimeout(() => void refresh(), Math.max(180, nextRepair - Date.now() + 180));
    return () => clearTimeout(edge);
  }, [nextRepair, refresh]);

  const placeAt = useCallback(
    async (tileIndex: number) => {
      const card = selectedCardRef.current;
      if (!card || ordering.current) return;
      ordering.current = true;
      try {
        await api.build(planetId, card.building, tileIndex, card.recipe);
        setNotice('buildSuccess');
        setSelectedCard(null);
        await refresh();
      } catch (err) {
        const e = err as ApiError;
        setNotice({error:e});
      } finally {
        ordering.current = false;
      }
    },
    [planetId, refresh],
  );

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 6100);
    return () => clearTimeout(timeout);
  }, [notice]);

  const guide=view.kind==='planet'&&view.planetId===planetId?view.guide:undefined;
  useEffect(()=>{
    if(!guide||!planet||error)return;
    const site=planet.buildings.find(b=>b.key===guide)
      ??(guide==='crew'?planet.buildings.find(b=>b.status==='active'&&b.workforceOptimal>0):undefined);
    chooseSite(site?.id??null);
    setSelectedCard(null);
    const plan=guide==='crew'?'mine':guide;
    // The free orbital platform builds on the first press. Guidance
    // must focus its card without sending that command.
    const dest=site?'.ls-building-panel button':guide==='curve'?'.planet-inspector .ls-efficiency':
      guide==='home'?'#ls-game-stage':'[data-plan="'+plan+'"]';
    requestAnimationFrame(()=>{
      if(!document.getElementById('ls-game-stage'))return;
      const element=document.querySelector<HTMLElement>(dest);
      if(element){
        element.focus({preventScroll:true});
        element.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
      }else if(!site&&guide!=='curve'&&guide!=='home')setTechOpen(true);
    });
    setView({kind:'planet',planetId});
  },[guide,planet,error,planetId,setView]);
  if (error) {
    return (
      <div role="alert" className="scene-state scene-state--error">
        {t.errors[error]}
      </div>
    );
  }
  if (!planet) {
    return <div className="scene-state">{t.status.loading}</div>;
  }

  if(held)return <WinterSurface world={planet} lang={lang} craft={craft}/>;
  /** The settlement dome leads to the windows that already serve its people. */
  const openAffairs = (desk: Desk) => {
    if (desk === 'statistics') {
      setStatsOpen(true);
      return;
    }
    setSelectedCard(null);
    setSelectedBuildingId(null);
    requestAnimationFrame(() => {
      const place = document.querySelector<HTMLElement>(`.planet-inspector [data-desk=${desk}]`);
      place?.focus({ preventScroll: true });
      place?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  };
  const usedTiles = planet.buildings.filter((b) => b.tileIndex !== null).length;
  const sites=siteCodes(planet.buildings);
  const activeBuildingWorks = planet.buildings.filter((building) => building.completesAt !== null);
  const machining = new Map(
    (planet.machining ?? []).filter((o) => o.targetId).map((o) => [o.targetId, o]),
  );
  const partial = enablesMachining(planet);
  const production = [
    ...shipBuilds.map((ticket) => ({
      ticket,
      label: ticket.name + ' · ' + ticket.category + ' ' + ticket.size.toUpperCase(),
    })),
    ...(gearInventory?.fabricating ?? []).map((ticket) => ({
      ticket,
      label: term(lang,ticket.itemKey),
    })),
  ];
  const alerts = planet.buildings.filter((b) => !!b.condition?.repairOre);
  const activeWorkCount = activeBuildingWorks.length + production.length;

  const inside = room.open ? planet.buildings.find((b) => b.id === selectedBuildingId && hasInterior(b)) : undefined;
  return (
    <div className="planet-scene" data-climate={planet.climate}>
      <div className="planet-stage" data-inside={inside && (room.folded ? 'folded' : 'open')}>
        <ColonyBoard
          covered={!!inside}
          defend={unitId=>setView({kind:"combat",tab:"garrison",bodyId:planet.id,unitId})}
          craft={craft}
          affairs={openAffairs}
          command={(ship) => setView({ kind: 'galaxy', shipId: ship.id })}
          closeUp={closeUp}
          scale={me?.timeScale ?? 1}
          planet={planet}
          card={selectedCard?.building ?? null}
          selected={selectedBuildingId}
          inspect={(id) => {
            setSelectedCard(null);
            setSelectedBuildingId(id);
          }}
          place={(i) => void placeAt(i)}
          cancel={() => setSelectedCard(null)}
        />

        {/* Bandeau d'en-tête planète */}
        <header className="planet-plaque">
          <button
            type="button"
            onClick={() => setView({ kind: 'galaxy' })}
            title={t.planet.backToGalaxy}
            aria-label={t.planet.backToGalaxy}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              color: 'var(--primary-300)',
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            <ArrowLeft size={16} aria-hidden />{' '}
            <span className="back-caption">{t.planet.backToGalaxy}</span>
          </button>
          <h2 title={planet.name} style={{ fontSize: 16 }}>
            {planet.name}
          </h2>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            {planet.size.toUpperCase()} · {planet.civil?.artificial ? legends.sealed : term(lang,planet.climate)} ·{' '}
            {planet.quality} · {planet.tiles - usedTiles}{' '}
            {planet.tiles - usedTiles === 1 ? legends.freeTile : t.planet.tilesFree}
          </span>
          {planet.civil?.artificial && planet.orbital && (
            <button
              type="button"
              className="orbit-trigger"
              onClick={() => setPilot({ world: planet.id })}
              data-active={!!planet.orbital.course}
            >
              {planet.orbital.course ? legends.trackCourse : legends.setCourse}
            </button>
          )}
          {planet.graceUntil && <GracePlaque until={planet.graceUntil} />}
          <button
            type="button"
            onClick={() => setStatsOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--bg-overlay)',
              border: '1px solid var(--stroke-subtle)',
              borderRadius: 'var(--radius-button)',
              color: 'var(--text-primary)',
              padding: '4px 10px',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <BarChart3 size={13} aria-hidden /> {t.planet.statsPage}
          </button>
          <button
            type="button"
            className="planet-tech-trigger"
            onClick={() => setTechOpen(true)}
            aria-haspopup="dialog"
          >
            <Network size={14} aria-hidden /> {legends.technologyDna}
            <span>
              {planet.tech.unlocked.length}/{planet.tech.available.length}
            </span>
          </button>
        </header>

        {planet.hibernation?.mode==='packing'&&<HoldWatch world={planet} lang={lang}/>}
        {(activeWorkCount > 0 || alerts.length > 0) && (
          <section
            className="planet-active-works"
            aria-label={alerts.length ? legends.surfaceWatch : legends.activeWorks}
          >
            <header>
              <span>
                <Clock3 size={13} aria-hidden /> {alerts.length ? legends.surfaceWatch : legends.activeWorks}
              </span>
              <strong>
                {alerts.length
                  ? alerts.length + (alerts.length === 1 ? ` ${legends.alert}` : ` ${legends.alerts}`)
                  : activeWorkCount}
              </strong>
            </header>
            <WorksList>
              {alerts.map((b) => (
                <DamageAlarm
                  key={'incident-' + b.id}
                  code={sites.get(b.id)}
                  b={b}
                  scale={me?.timeScale ?? 1}
                  onLocate={() => {
                    setSelectedCard(null);
                    setSelectedBuildingId(b.id);
                    locate({ id: b.id });
                  }}
                />
              ))}
              {activeBuildingWorks.map((building) => (
                <button
                  key={building.id}
                  type="button"
                  onClick={()=>{setSelectedCard(null);setSelectedBuildingId(building.id);locate({id:building.id})}}
                  aria-label={`${legends.inspect} ${term(lang,building.key)} ${term(lang,building.status)}${activeBuildingWorks.some(other=>other.id!==building.id&&other.key===building.key&&other.status===building.status)?' · '+sites.get(building.id):''}`}
                  aria-description={(lang==='fr'?'Emplacement ':'Site ')+sites.get(building.id)}
                  data-work-site={sites.get(building.id)}
                >
                  {building.recipe && routeResources(building.recipe).length > 0 && (
                    <span
                      className="planet-active-works__resources"
                      aria-label={`${legends.resourcesHandled} ${routeResources(building.recipe).join(', ')}`}
                    >
                      {routeResources(building.recipe).map((resource) => (
                        <ResourceIcon key={resource} resource={resource} size={18} />
                      ))}
                    </span>
                  )}
                  {machining.has(building.id) ? (
                    <ProgressLine
                      order={machining.get(building.id)!}
                      label={sites.get(building.id)+' · '+term(lang,building.key) + ' · ' + levelMark(lang, building.level)}
                    />
                  ) : (
                    <OperationTimer
                      completesAt={building.completesAt!}
                      label={`${sites.get(building.id)} · ${term(lang,building.key)} · ${levelMark(lang, building.level)}`}
                      tone={building.status === 'demolishing' ? 'danger' : 'warning'}
                      compact
                    />
                  )}
                </button>
              ))}
              {production.map(({ ticket, label }) => (
                <button
                  key={ticket.id}
                  type="button"
                  disabled={!ticket.hostId}
                  onClick={() => setSelectedBuildingId(ticket.hostId)}
                >
                  <ProductionRow ticket={ticket} label={label} />
                </button>
              ))}
            </WorksList>
          </section>
        )}

        {planet.isStarter &&
          usedTiles < planet.tiles &&
          !selectedCard &&
          !notice &&
          !planet.buildings.some((b) => b.key === 'mine') && (
            <p role="note" data-testid="first-steps-hint" className="planet-placement-hint">
              {t.planet.firstStepsHint}
            </p>
          )}
        {selectedCard && !notice && (
          <PlacementHint building={selectedCard.building} onCancel={() => setSelectedCard(null)} />
        )}
        {notice && (
          <p role="status" className="planet-notice">
            {describeNotice(lang,notice)}
          </p>
        )}

        {selectedBuildingId &&
          (() => {
            const b = planet.buildings.find((x) => x.id === selectedBuildingId);
            if (!b) return null;
            return (
              <BuildingPanel lang={lang} bodyId={planet.id} refresh={refresh} site={readWorksite(planet,b,me?.timeScale??1)}
                // Remonte le panneau à CHAQUE bâtiment sélectionné : sans
                // cette clé, l'instance est réutilisée et les états locaux
                // (workforce, run %, slot marché, confirmation) initialisés
                // par useState(building.*) restaient figés sur le bâtiment
                // PRÉCÉDENT au changement de sélection. Le backend est bien
                // par bâtiment ; c'était l'UI qui ne suivait pas.
                key={b.id}
                building={b}
                storage={planet}
                world={planet}
                civilTools={
                  b.key === 'artificial_planet_yard' ? (
                    <YardDesk
                      world={planet}
                      site={b.id}
                      open={() => setPilot({ yard: b.id, world: planet.id })}
                      deliver={() => openYard({ yard: b.id, world: planet.id })}
                    />
                  ) : b.key === 'terraformer' ? (
                    <Atmosphere
                      world={planet}
                      site={b}
                      scale={me?.timeScale ?? 1}
                      refresh={refresh}
                      locate={() => locate({ id: b.id })}
                    />
                  ) : undefined
                }
                launchWorld={b.key === 'shipyard' ? planet : undefined}
                climate={planet.climate}
                partial={partial}
                machining={machining.get(b.id)}
                probes={planet.probes}
                colony={planet.colony}
                printDesk={b.key==='spaceport'&&<Suspense fallback={<p role="status">…</p>}>
                  <SpaceportPress planet={planet} lang={lang}
                    printing={!!gearInventory?.fabricating.some(ticket=>ticket.hostId===b.id&&ticket.itemKey.startsWith('plan_'))}
                    order={async key=>{
                      await api.fabricateItem(planetId,key,b.id)
                      setNotice('gearStarted')
                      refreshGear()
                      await refresh()
                    }}/>
                </Suspense>}
                openDefense={() => setView({ kind: 'combat', bodyId: planet.id, tab: 'garrison' })}
                openChart={() => setView({ kind: 'galaxy', bodyId: planet.id })}
                docks={planet.docks}
                vehicles={planet.vehicles}
                stargateContext={{
                  bodyId: planetId,
                  myPlanets,
                  ownerId: me?.player.id,
                  gates,
                  bodyName: (id) => gateBodyNames[id] ?? myPlanets.find((pl) => pl.id === id)?.name ?? '…',
                  onBuild: (destId) =>
                    void api
                      .buildStargate(planetId, destId)
                      .then(() => {
                        setNotice('stargateBuilt');
                        refreshGates((i) => i + 1);
                        void refresh();
                      })
                      .catch((err: ApiError) =>
                        setNotice({error:err,lead:'stargateBuildRefused'}),
                      ),
                  foreignPlanets,
                  onPropose: (destId) =>
                    void api
                      .proposeStargate(planetId, destId)
                      .then(() => {
                        setNotice('stargateProposed');
                        refreshGates((i) => i + 1);
                        void refresh();
                      })
                      .catch((err: ApiError) =>
                        setNotice({error:err,lead:'stargateProposeRefused'}),
                      ),
                  onSetToll: (gateId, resource, amount) =>
                    void api
                      .setStargateToll(gateId, resource, amount)
                      .then(() => {
                        setNotice('stargateTollApplied');
                        refreshGates((i) => i + 1);
                        void refresh();
                      })
                      .catch((err: ApiError) => setNotice({error:err})),
                }}
                triadNudge={planet.triadNudge}
                workforceAssignable={planet.workforceAssignable}
                workforceAssigned={planet.buildings.reduce((n, site) => n + site.workforce, 0)}
                maxLevelBySeed={planet.tech.maxLevel[b.key] ?? 3}
                onClose={() => setSelectedBuildingId(null)}
                interior={hasInterior(b) ? room.panel : undefined}
                onApply={async (settings) => {
                  try {
                    await api.setBuildingSettings(planetId, b.id, settings);
                    setNotice('settingsSaved');
                    if(settings.workforce!==undefined)shifts.accept(b.id,b.workforce,settings.workforce);
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                onSaveMarketSlot={async (input) => {
                  try {
                    await api.setMarketSlot(planetId, b.id, input);
                    setNotice('marketSlotSaved');
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                onSeedAmm={async (input) => {
                  try {
                    await api.seedAmmPool(planetId, b.id, input);
                    setNotice('ammSeeded');
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                onAmmLiquidity={async (input) => {
                  try {
                    await api.ammLiquidity(planetId, b.id, input);
                    setNotice('ammLiquidityApplied');
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                shipBuilds={shipBuilds.filter((ticket) => !ticket.hostId || ticket.hostId === b.id)}
                gearInventory={gearInventory}
                onFabricate={async (itemKey) => {
                  try {
                    await api.fabricateItem(planetId, itemKey, b.id);
                    setNotice('gearStarted');
                    refreshGear();
                    await refresh();
                  } catch (err) {
                    setNotice(
                      {error:err,lead:'gearRefused'},
                    );
                  }
                }}
                onDisassemble={async (itemKey) => {
                  try {
                    await api.disassembleItem(planetId, itemKey);
                    setNotice(
                      {disassembled:itemKey},
                    );
                    refreshGear();
                    await refresh();
                  } catch (err) {
                    setNotice({error:err,lead:'dismantle'});
                  }
                }}
                onBuildShip={async (input) => {
                  try {
                    await api.buildShip(planetId, input);
                    setNotice('yardStarted');
                    refreshShipBuilds();
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                onRetool={() => setRetoolFor({ buildingId: b.id, key: b.key })}
                onRetoolRecipe={async (recipe) => {
                  // W2 : rééquipage moteur du chantier naval (patron
                  // industrie, recipe engine_<type>).
                  try {
                    const r = await api.retoolBuilding(planetId, b.id, recipe);
                    setNotice(r.instant ? 'retoolInstant' : 'yardRetoolStarted');
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                scale={me?.timeScale ?? 1}
                ore={planet.stock.ore?.amount ?? 0}
                repairBlocked={!!planet.repairBlocked}
                onLocate={() => locate({ id: b.id })}
                onRepair={async (revision, ore) => {
                  try {
                    const order = await api.repairSite(planetId, b.id, revision, ore);
                    setNotice({paidOre:order.paidOre});
                  } catch (err) {
                    const error = err as ApiError;
                    setNotice(
                      error.error === 'insufficient_resources'
                        ? 'needOre'
                        : {error},
                    );
                  }
                  await refresh();
                }}
                onLevelUp={async () => {
                  try {
                    await api.levelUp(planetId, b.id);
                    setNotice('levelUpStarted');
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
                onDemolish={async () => {
                  try {
                    await api.demolish(planetId, b.id);
                    setNotice('demolishStarted');
                    setSelectedBuildingId(null);
                    await refresh();
                  } catch (err) {
                    setNotice({error:err});
                  }
                }}
              />
            );
          })()}

        {inside && (
          <InteriorView key={'inside-' + inside.id} building={inside} planet={planet} craft={craft} gear={gearInventory} room={room}
            command={(ship) => setView({ kind: 'galaxy', shipId: ship.id })} />
        )}

        {/* Panneau stats (droite) */}
        <aside
          className="planet-inspector"
          hidden={planet.buildings.some((b) => b.id === selectedBuildingId)}
        >
          <div data-desk="population" tabIndex={-1} role="group" aria-label={t.planet.population} style={{ display: 'grid', gap: 6 }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <Users size={14} color="var(--primary-300)" aria-hidden />
              {t.planet.population} :{' '}
              <strong style={{ fontFamily: 'var(--font-mono)' }}>
                {formatPeople(lang, planet.population)} /{' '}
                {formatPeople(lang, planet.popCap)}
              </strong>
            </span>
            <EfficiencyCurve record={planet} label={t.planet.efficiency} />
          </div>

          <div data-desk="supplies" tabIndex={-1} role="group" aria-label={t.planet.stock} style={{ display: 'grid', gap: 6 }}>
            <StorageCurve storage={planet} lang={lang} />
            <span className="ls-panel-kicker">{t.planet.stock} {legends.completeCatalogue}</span>
            <ResourceStockDeck stock={planet.stock} />
          </div>

          {planet.civil?.artificial ? (
            <div className="orbit-grant">
              <strong>{legends.sealedDecks}</strong>{legends.importMaterialsByGateOr}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 4 }}>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <Mountain size={14} color="var(--primary-300)" aria-hidden />
                {t.planet.deposits}
              </span>
              <table style={{ fontSize: 12, borderSpacing: 0 }}>
                <tbody>
                  {planet.deposits.map((d) => (
                    <tr key={d.resource}>
                      <td style={{ color: 'var(--text-secondary)', paddingRight: 10 }}>
                        <ResourceInline resource={d.resource} size={22} />
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>
                        {Math.round(d.remainingT).toLocaleString(localeFor(lang))} T
                      </td>
                      <td
                        style={{
                          fontFamily: 'var(--font-mono)',
                          textAlign: 'right',
                          paddingLeft: 8,
                          fontSize: 10,
                          color: d.dryAt ? 'var(--warning-500)' : 'var(--text-disabled)',
                        }}
                      >
                        {d.dryAt
                          ? `${t.planet.dryOn} ${formatWatch(lang, Date.parse(d.dryAt), false)}`
                          : d.ratePerDay < 0
                            ? `${d.ratePerDay}${t.planet.perDay}`
                            : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Keep the infrastructure register usable even when the pier is off-screen. */}
          <ColonyTreaties bodyId={planet.id} />
          <section aria-label={t.planet.infrastructure} style={{ display: 'grid', gap: 4 }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <Satellite size={14} color="var(--primary-300)" aria-hidden />
              {t.planet.infrastructure}
            </span>
            {planet.buildings.filter((b) => b.tileIndex === null).length === 0 ? (
              <span style={{ fontSize: 11, color: 'var(--text-disabled)' }}>
                {t.planet.infrastructureNone}
              </span>
            ) : (
              planet.buildings
                .filter((b) => b.tileIndex === null)
                .map((b) => (
                  <div key={b.id} style={{ display: 'grid', gap: 4 }}>
                    <span
                      style={{
                      fontSize: 12,
                      fontFamily: 'var(--font-mono)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <button type="button" onClick={() => setSelectedBuildingId(b.id)}>
                      {term(lang,b.key)} {levelMark(lang, b.level)}
                    </button>
                    <span
                      style={{
                        color: b.status === 'active' ? 'var(--success-500)' : 'var(--warning-500)',
                      }}
                    >
                      {term(lang,b.status)}
                    </span>
                    {b.status === 'active' && b.level < 3 && (
                      <button
                        type="button"
                        aria-label={`${t.planet.levelUp} ${term(lang,b.key)}`}
                        aria-describedby={b.id + '-first-mine'}
                        onClick={async () => {
                          try {
                            await api.levelUp(planetId, b.id);
                            setNotice('levelUpStarted');
                            await refresh();
                          } catch (err) {
                            setNotice({error:err});
                          }
                        }}
                        style={{
                          background: 'var(--violet-700)',
                          color: 'var(--accent-200)',
                          border: 'none',
                          borderRadius: 'var(--radius-chip)',
                          padding: '1px 8px',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}
                      >
                        {t.planet.levelUp} → {levelMark(lang, b.level + 1)}
                      </button>
                    )}
                    </span>
                    {b.status === 'active' && b.level < 3 && (
                      <FirstMineNotice
                        id={b.id + '-first-mine'}
                        world={planet}
                        instalments={partial}
                        oreT={BUILDINGS[b.key].levelUpCost[(b.level - 1) as 0 | 1]?.ore ?? 0}
                      />
                    )}
                  </div>
                ))
            )}
          </section>

          <NextBerths planet={planet} open={setSelectedBuildingId} />

          {/* One grant per body. The server supplies stock and cost separately. */}
          <section aria-label={t.planet.programs} style={{ display: 'grid', gap: 4 }}>
            <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <FlaskConical size={14} color="var(--primary-300)" aria-hidden />
              {t.planet.programs}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {t.planet.programColonyDesc}
            </span>
            <ColonyGrant quote={planet.colony} />
            {planet.tech.unlocked.includes('colony_program') ? (
              <span style={{ fontSize: 12, color: 'var(--success-500)' }}>
                {t.planet.programColony} — {t.planet.programUnlocked}
              </span>
            ) : (
              <>
              <FirstMineNotice
                id="programme-first-mine"
                world={planet}
                node="colony_program"
                oreT={discountedUnlockCost(TECH_NODES.colony_program.unlockCost, planet.tech.researchCostFactor).ore ?? 0}
              />
              <button
                type="button"
                aria-describedby="programme-first-mine"
                onClick={() => setUnlocking('colony_program')}
                style={{
                  justifySelf: 'start',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--violet-500)',
                  color: 'var(--text-primary)',
                  border: 'none',
                  borderRadius: 'var(--radius-button)',
                  padding: '5px 10px',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {t.planet.unlockFirst} {t.planet.programColony}
              </button>
              </>
            )}
          </section>

          {/* Gouvernance (GB §11) : exigence par taille, G, installation
              PERMANENTE avec préview canon-obligatoire + confirmation typée. */}
          <section data-desk="government" tabIndex={-1} aria-label={t.planet.governanceTitle} style={{ display: 'grid', gap: 6, fontSize: 12 }}>
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <Landmark size={14} color="var(--accent-400)" aria-hidden />
              {t.planet.governanceTitle}
              <HelpMark topic="governors" />
              <span
                data-testid="governance-g"
                style={{
                  marginLeft: 'auto',
                  // On a narrow panel the reading drops to its own line, whole.
                  whiteSpace: 'nowrap',
                  fontFamily: 'var(--font-mono)',
                  color: planet.governance.fullyGoverned ? 'var(--success-500)' : 'var(--danger-500)',
                }}
              >
                {planet.governance.governors.length}/{planet.governance.required}{' '}
                {t.planet.governanceSeats} · G ×{String(planet.governance.g).replace('.',lang === 'fr' ? ',' : '.')}
              </span>
            </span>
            {planet.governance.personalShipParked && (
              <span style={{ color: 'var(--accent-200)', fontSize: 11 }}>
                {planet.governance.governors.length < planet.governance.required
                  ? t.planet.governanceShipActing : t.planet.governanceShipParked}
              </span>
            )}
            {!planet.governance.fullyGoverned && (
              <span style={{ color: 'var(--danger-500)', fontSize: 11 }}>
                {t.planet.governanceUnderstaffed}
              </span>
            )}
            {planet.governance.governors.map((g) => (
              <span key={g.id} data-testid="governor" style={{ display: 'grid', gap: 4 }}>
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {term(lang,g.role)} · {term(lang,g.rarity)} · {term(lang,g.people)} → {term(lang,g.archetype)}
                </span>
                <SpecialityLines person={{ ...g, boundHostType: 'planet' }} />
              </span>
            ))}
            {planet.governance.governors.length < planet.governance.max && (
              <div style={{ display: 'grid', gap: 6 }}>
                {govCandidates.length === 0 ? (
                  <span style={{ color: 'var(--text-disabled)', fontSize: 11 }}>
                    {t.planet.governanceNoCandidates}
                  </span>
                ) : (
                  <>
                    <label style={{ display: 'grid', gap: 2 }}>
                      <span>{t.planet.governanceInstallLabel}</span>
                      <select
                        aria-label={t.planet.governanceInstallLabel}
                        value={govPick}
                        onChange={(e) => {
                          setGovPick(e.target.value);
                          setGovPreview(null);
                          setGovConfirm('');
                        }}
                        style={{
                          // The longest name never widens the panel.
                          width: 0,
                          minWidth: '100%',
                          textOverflow: 'ellipsis',
                          background: 'var(--bg-overlay)',
                          border: '1px solid var(--stroke-subtle)',
                          borderRadius: 'var(--radius-button)',
                          color: 'var(--text-primary)',
                          padding: '4px 8px',
                        }}
                      >
                        <option value="">—</option>
                        {govCandidates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {[term(lang,c.role), term(lang,c.rarity), term(lang,c.people),
                              // Two people of one type and rarity differ by this figure only.
                              ...specialityLines(lang, { ...c, boundHostType: 'planet' }).map((l) => l.effect),
                            ].join(' · ')}
                          </option>
                        ))}
                      </select>
                    </label>
                    {govCandidates.filter((c) => c.id === govPick).map((c) => (
                      <SpecialityLines key={c.id} person={{ ...c, boundHostType: 'planet' }} />
                    ))}
                    <button
                      type="button"
                      disabled={!govPick}
                      onClick={() =>
                        api
                          .previewGovernance(planetId, [govPick])
                          .then((r) => setGovPreview(r))
                          .catch((err) => setNotice({error:err}))
                      }
                      style={{
                        background: 'var(--bg-overlay)',
                        color: govPick ? 'var(--text-primary)' : 'var(--text-disabled)',
                        border: '1px solid var(--stroke-subtle)',
                        borderRadius: 'var(--radius-button)',
                        padding: '5px 10px',
                        cursor: govPick ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {t.planet.governancePreview}
                    </button>
                    {govPreview && (
                      <div
                        data-testid="governance-preview"
                        style={{
                          display: 'grid',
                          gap: 4,
                          background: 'var(--bg-overlay)',
                          borderRadius: 'var(--radius-button)',
                          padding: 8,
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                        }}
                      >
                        <span>
                          → {govPreview.archetypes.map(key => term(lang,key)).join(' + ')} · G ×{String(govPreview.g).replace('.',lang === 'fr' ? ',' : '.')}
                        </span>
                        <GovernanceMask allowed={govPreview.maskAllowed.length} lost={govPreview.maskLost} />
                        <label style={{ display: 'grid', gap: 2 }}>
                          <span style={{ color: 'var(--warning-500, #E8A33D)' }}>
                            {t.planet.governanceConfirmHint}
                          </span>
                          <input
                            aria-label={t.planet.governanceConfirmHint}
                            value={govConfirm}
                            onChange={(e) => setGovConfirm(e.target.value)}
                            placeholder={planet.name}
                            style={{
                              background: 'var(--bg-raised)',
                              border: '1px solid var(--stroke-subtle)',
                              borderRadius: 'var(--radius-button)',
                              color: 'var(--text-primary)',
                              padding: '4px 8px',
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={govConfirm !== planet.name}
                          onClick={() =>
                            api
                              .installGovernor(planetId, govPick)
                              .then(() => {
                                setNotice('governanceInstalled');
                                setGovPick('');
                                setGovPreview(null);
                                setGovConfirm('');
                                refreshGovCandidates();
                                void refresh();
                              })
                              .catch((err) => setNotice({error:err}))
                          }
                          style={{
                            background:
                              govConfirm === planet.name ? 'var(--danger-700)' : 'var(--bg-overlay)',
                            color:
                              govConfirm === planet.name ? 'var(--text-primary)' : 'var(--text-disabled)',
                            border: 'none',
                            borderRadius: 'var(--radius-button)',
                            padding: '6px 10px',
                            cursor: govConfirm === planet.name ? 'pointer' : 'not-allowed',
                          }}
                        >
                          {t.planet.governanceInstall}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* Canal manuel (GB §9) : offres d'achat reçues sur ce monde —
              le serveur ne liste que les ouvertes, propriétaire seulement. */}
          {gateProposals.length > 0 && (
            <section
              aria-label={t.planet.stargateProposalsTitle}
              style={{ display: 'grid', gap: 6, fontSize: 12 }}
            >
              <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <Orbit size={14} color="var(--accent-400)" aria-hidden />
                {t.planet.stargateProposalsTitle}
              </span>
              {gateProposals.map((prop) => (
                <div
                  key={prop.id}
                  style={{
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    background: 'var(--bg-overlay)',
                    borderRadius: 'var(--radius-card-sm, 10px)',
                    padding: '6px 10px',
                  }}
                >
                  <span>
                    {prop.proposerName} {t.planet.stargateProposalLine}{' '}
                    <strong>{prop.fromBodyName}</strong>
                  </span>
                  <button
                    type="button"
                    className="ls-button"
                    onClick={() =>
                      void api
                        .respondStargateProposal(prop.id, true)
                        .then(() => {
                          setNotice('stargateAccepted');
                          refreshGates((i) => i + 1);
                          setGateProposals((current) => current.filter((x) => x.id !== prop.id));
                        })
                        .catch((err: ApiError) =>
                          setNotice({error:err,lead:'stargateRespondRefused'}),
                        )
                    }
                  >
                    {t.planet.stargateAccept}
                  </button>
                  <button
                    type="button"
                    className="ls-button"
                    onClick={() =>
                      void api
                        .respondStargateProposal(prop.id, false)
                        .then(() => {
                          setNotice('stargateDeclined');
                          refreshGates((i) => i + 1);
                          setGateProposals((current) => current.filter((x) => x.id !== prop.id));
                        })
                        .catch((err: ApiError) => setNotice({error:err}))
                    }
                  >
                    {t.planet.stargateDecline}
                  </button>
                </div>
              ))}
            </section>
          )}
          {manualInbox.length > 0 && (
            <section
              aria-label={t.planet.manualOffersTitle}
              style={{ display: 'grid', gap: 6, fontSize: 12 }}
            >
              <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <Store size={14} color="var(--accent-400)" aria-hidden />
                {t.planet.manualOffersTitle}
                <HelpMark topic="proposals" />
              </span>
              {manualInbox.map((o) => (
                <div
                  key={o.id}
                  style={{
                    display: 'grid',
                    gap: 4,
                    background: 'var(--bg-overlay)',
                    borderRadius: 'var(--radius-button)',
                    padding: 8,
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono)' }}>
                    {o.buyerName ?? '?'} · {o.getTons} T {term(lang, o.getResource)} ← {o.giveTons} T{' '}
                    {term(lang, o.giveResource)}
                  </span>
                  <FirstMineNotice
                    id={o.id + '-first-mine'}
                    world={planet}
                    oreT={o.getResource === 'ore' ? o.getTons : 0}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      aria-describedby={o.id + '-first-mine'}
                      aria-label={`${t.planet.manualOfferAccept} ${term(lang, o.getResource)}`}
                      onClick={() =>
                        api
                          .respondManualOffer(o.id, 'accept')
                          .then(() => {
                            setNotice('manualOfferAccepted');
                            refreshManualInbox();
                            void refresh();
                          })
                          .catch((err) => setNotice({error:err}))
                      }
                      style={{
                        background: 'var(--success-500)',
                        color: '#0D0D0D',
                        border: 'none',
                        borderRadius: 'var(--radius-button)',
                        padding: '4px 10px',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {t.planet.manualOfferAccept}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t.planet.manualOfferDecline} ${term(lang, o.getResource)}`}
                      onClick={() =>
                        api
                          .respondManualOffer(o.id, 'decline')
                          .then(() => {
                            setNotice('manualOfferDeclined');
                            refreshManualInbox();
                          })
                          .catch((err) => setNotice({error:err}))
                      }
                      style={{
                        background: 'transparent',
                        color: 'var(--danger-300, #F24141)',
                        border: '1px solid var(--stroke-subtle)',
                        borderRadius: 'var(--radius-button)',
                        padding: '4px 10px',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {t.planet.manualOfferDecline}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Hospitalité (GB §9) : visible seulement sous gouvernance TOUTE
              mercantile — l'UI est une aide, le serveur re-vérifie. */}
          {planet.tech.governingArchetypes.length > 0 &&
            planet.tech.governingArchetypes.every((a) => a === 'mercantile') && (
              <section aria-label={t.planet.hospitality} style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                  <Store size={14} color="var(--accent-400)" aria-hidden />
                  {t.planet.hospitality}
                  <HelpMark topic="hospitality" />
                </span>
                <span style={{ color: 'var(--text-disabled)', fontSize: 11 }}>
                  {t.planet.hospitalityHint}
                </span>
                {hospOffers.length === 0 ? (
                  <span style={{ color: 'var(--text-disabled)' }}>{t.planet.hospitalityNone}</span>
                ) : (
                  hospOffers.map((o) => (
                    <span key={o.offerIndex} style={{ fontFamily: 'var(--font-mono)' }}>
                      {term(lang, o.sell)} @ {o.price} {term(lang, o.want)}/T
                      {' · '}{legends.floor} {o.keepFloorT} T · {o.availableT} T {t.galaxy.hospitalityAvailable}
                    </span>
                  ))
                )}
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span>{t.planet.hospitalitySells}</span>
                  <select
                    aria-label={t.planet.hospitalitySells}
                    value={hospSell}
                    onChange={(e) => setHospSell(e.target.value)}
                    style={{
                      background: 'var(--bg-overlay)',
                      border: '1px solid var(--stroke-subtle)',
                      borderRadius: 'var(--radius-button)',
                      color: 'var(--text-primary)',
                      padding: '4px 6px',
                    }}
                  >
                    {INNATE_TRADABLE.map((r) => (
                      <option key={r} value={r}>
                        {resourceName(lang, r)}
                      </option>
                    ))}
                  </select>
                  <span>{t.planet.hospitalityFor}</span>
                  <select
                    aria-label={t.planet.hospitalityFor}
                    value={hospWant}
                    onChange={(e) => setHospWant(e.target.value)}
                    style={{
                      background: 'var(--bg-overlay)',
                      border: '1px solid var(--stroke-subtle)',
                      borderRadius: 'var(--radius-button)',
                      color: 'var(--text-primary)',
                      padding: '4px 6px',
                    }}
                  >
                    {ALL_RESOURCE_IDS.map((r) => (
                      <option key={r} value={r}>
                        {resourceName(lang, r)}
                      </option>
                    ))}
                  </select>
                </div>
                <label style={{ display: 'grid', gap: 3 }}>
                  <span>{t.planet.hospitalityPrice}</span>
                  <input
                    type="number"
                    min={0.01}
                    step={0.01}
                    value={hospPrice}
                    onChange={(e) => setHospPrice(e.target.value)}
                    style={{
                      background: 'var(--bg-overlay)',
                      border: '1px solid var(--stroke-subtle)',
                      borderRadius: 'var(--radius-button)',
                      color: 'var(--text-primary)',
                      padding: '4px 8px',
                    }}
                  />
                </label>
                <label style={{ display: 'grid', gap: 3 }}>
                  <span>{t.planet.hospitalityFloor}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={hospFloor}
                    onChange={(e) => setHospFloor(e.target.value)}
                    style={{
                      background: 'var(--bg-overlay)',
                      border: '1px solid var(--stroke-subtle)',
                      borderRadius: 'var(--radius-button)',
                      color: 'var(--text-primary)',
                      padding: '4px 8px',
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.setInnateOffers(planetId, [
                        {
                          sell: hospSell,
                          want: hospWant,
                          price: Number(hospPrice),
                          keepFloorT: Number(hospFloor),
                        },
                      ]);
                      setNotice('hospitalityPublished');
                      refreshHospitality();
                    } catch (err) {
                      setNotice({error:err});
                    }
                  }}
                  style={{
                    background: 'var(--accent-400)',
                    color: '#0D0D0D',
                    border: 'none',
                    borderRadius: 'var(--radius-button)',
                    padding: '6px 12px',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {t.planet.hospitalityPublish}
                </button>
              </section>
            )}
        </aside>
      </div>

      <CardHand
        lang={lang}
        onResearch={()=>setTechOpen(true)}
        onFleet={()=>setView({kind:'galaxy',fleet:true})}
        planet={planet}
        selectedCard={selectedCard?.building ?? null}
        selectedRecipe={selectedCard?.recipe}
        onAction={async (action: CardAction) => {
          setNotice(null);
          setSelectedBuildingId(null);
          if (action.kind === 'unlock') {
            if (isProgramme(action.node)) {
              setProject(action.node);
              return;
            }
            setUnlocking(action.node);
          } else if (selectedCard?.building === action.building) {
            setSelectedCard(null);
          } else if (BUILDINGS[action.building].batchesPerDayByLevel) {
            // Une industrie mint exactement une chose : recette d'abord.
            setRecipePickerFor(action.building);
          } else if (!BUILDINGS[action.building].usesTile) {
            // Infrastructure sans tuile : construction immédiate, pas de
            // sélection de tuile (le serveur refuse un tileIndex ici).
            try {
              await api.build(planetId, action.building, null, null);
              setNotice('buildSuccess');
              await refresh();
            } catch (err) {
              setNotice({error:err});
            }
          } else {
            setSelectedCard({ building: action.building, recipe: null });
          }
        }}
      />
      {loadHull?.world === planet.id && planet.orbital && (
        <ResearchDelivery
          world={planet}
          hullSite={loadHull.yard}
          key={planet.id + loadHull.yard}
          node="artificial_planet_yard"
          close={() => openYard(null)}
          complete={async (building) => {
            setNotice(
              building
                ? 'assembly'
                : 'delivery',
            );
            refreshGear();
            await refresh();
          }}
        />
      )}
      {pilot?.world === planet.id && planet.orbital && (
        <OrbitalNavigator
          key={planet.id}
          world={planet}
          scale={me?.timeScale ?? 1}
          yard={pilot.yard}
          close={() => setPilot(null)}
          complete={async (id) => {
            if (id) {
              setPilot(null);
              await refreshMe();
              setView({ kind: 'planet', planetId: id });
              return;
            }
            setNotice('course');
            await refresh();
          }}
        />
      )}
      {statsOpen && <PlanetStats planet={planet} lang={lang} onClose={() => setStatsOpen(false)} />}
      {techOpen && (
        <TechTree
          planet={planet}
          lang={lang}
          readPlan={async node=>{
            await api.usePlan(planetId,node)
            setNotice('unlockSuccess')
            refreshGear()
            await refresh()
          }}
          onClose={() => setTechOpen(false)}
          onUnlock={async (node) => {
            if (isProgramme(node)) {
              setProject(node);
              return;
            }
            await unlock(node);
          }}
        />
      )}
      {unlocking && (
        <UnlockReview
          world={planet}
          node={unlocking}
          pay={() => unlock(unlocking)}
          close={() => setUnlocking(null)}
        />
      )}
      {project && (
        <ResearchDelivery
          world={planet}
          node={project}
          key={planet.id + project}
          close={() => setProject(null)}
          complete={async (unlocked) => {
            setNotice(
              unlocked ? 'unlockSuccess' : 'research',
            );
            await refresh();
          }}
        />
      )}
      {recipePickerFor && (
        <RecipePicker
          planet={planet}
          building={recipePickerFor}
          onPick={(recipe) => {
            setSelectedCard({ building: recipePickerFor, recipe });
            setRecipePickerFor(null);
          }}
          onCancel={() => setRecipePickerFor(null)}
        />
      )}
      {retoolFor && (
        <RecipePicker
          planet={planet}
          building={retoolFor.key}
          retool
          onPick={async (recipe) => {
            const target = retoolFor;
            setRetoolFor(null);
            try {
              const r = await api.retoolBuilding(planetId, target.buildingId, recipe);
              setNotice(r.instant ? 'retoolInstant' : 'retoolStarted');
              await refresh();
            } catch (err) {
              setNotice({error:err});
            }
          }}
          onCancel={() => setRetoolFor(null)}
        />
      )}
    </div>
  );
}
