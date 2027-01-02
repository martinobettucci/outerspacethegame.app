/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** What the colony gives to a building panel, and the orders that the panel sends back. */
import type { ReactNode } from 'react';
import type { HullCategory, HullSize, HullTicket, ItemTicket, StorageReading, TechNodeKey } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, PlanetDocks } from '../../api';
import type { PanelInterior } from '../../interior/useInterior';
import type { SiteReading } from '../../scenes/three/worksite/site';
import type { SiteCommand } from '../ConstructionPace';
import type { FarmOrders } from '../FarmLines';
import type { LaunchWorld } from '../YardReadout';

export interface PanelProps {
  lang?:'en'|'fr';
  site:SiteReading;
  post?: ReactNode;
  bodyId: string;
  refresh: () => Promise<unknown>;
  building: PlanetBuilding;
  storage: StorageReading;
  /** The world whose stock pays the orders of this panel. */
  world?: PlanetDetail;
  climate?:PlanetDetail['climate'];
  civilTools?:ReactNode;
  launchWorld?:LaunchWorld;
  colony?: PlanetDetail['colony'];
  printDesk?: ReactNode;
  /** The hull a stock led here for. */
  hullAsked?: { category: HullCategory; size: HullSize };
  /** The good of the stock window that sent the captain to this panel. */
  goodAsked?: string;
  /** A particular buying post, or a particular piece in store. */
  slotAsked?: number;
  storedAsked?: string;
  onStoredClose?: () => void;
  probes?: PlanetDetail['probes'];
  openDefense?: ()=>void;
  openChart?: ()=>void;
  /** Résumé planète des docks (spaceports actifs) — null si aucun. */
  docks?: PlanetDocks | null;
  /** Balances de véhicules de la planète (GB §9) — entrepôt + tampon. */
  vehicles?: PlanetDetail['vehicles'] | null;
  /** Contexte stargate_yard (chunk AK) : mondes possédés + gates du monde. */
  stargateContext?: {
    bodyId: string;
    myPlanets: { id: string; name: string }[];
    foreignPlanets: { id: string; name: string; ownerName: string | null }[];
    onPropose: (destId: string) => void;
    ownerId?:string;
    gates: {
      ownerId?:string;
      id: string;
      aBodyId: string;
      bBodyId: string;
      status: string;
      startedAt?:string|null;
      completesAt?:string|null;
      admitted?:boolean;
      lostBodyId?:string|null;
      tollResource: string | null;
      tollAmount: number;
    }[];
    bodyName: (id: string) => string;
    onBuild: (destId: string) => void;
    onSetToll: (gateId: string, resource: string | null, amount: number) => void;
  };
  /** Nudge triade (DG §11.2) — aucun pair FOOD dans la portée télescope. */
  triadNudge?: boolean | null;
  workforceAssignable: number;
  workforceAssigned: number;
  maxLevelBySeed: number;
  /** Selects another building of this world. */
  openSite?: (id: string) => void;
  onApply: (settings: {
    workforce?: number;
    runPct?: number;
    landing?: 'self' | 'friends' | 'neighbours' | 'everyone';
    dwellHours?: number;
    reservedForSelf?: number;
    visibility?: 'public' | 'private';
  }) => void;
  onSaveMarketSlot?: (input: {
    slotIndex: number;
    give: string;
    get: string;
    rate: number;
    dailyLimitT: number;
    absoluteLimitT?: number;
    whitelist?: string[];
  }) => void;
  onSeedAmm?: (input: {
    slotIndex: number;
    x: string;
    y: string;
    depositX: number;
    depositY: number;
  }) => void;
  onAmmLiquidity?: (
    input:
      | { action: 'add'; slotIndex: number; tonsX: number }
      | { action: 'remove'; slotIndex: number; pct: number },
  ) => void;
  onBuildShip?: (input: {
    category: 'combat' | 'cargo' | 'civil';
    size: 's' | 'm' | 'l';
    name: string;
    yardId:string;
    /** W2 : moteur de CE chantier (outillage courant). */
    engine?: 'cold' | 'hot' | 'gas';
  }) => void;
  /** W2 : rééquipage direct du chantier naval (recipe `engine_<type>`). */
  onRetoolRecipe?: (recipe: string) => void;
  /** Order at this exact host, including on worlds with several of its kind. */
  onFabricate?: (itemKey: string) => void;
  /** Opens the unlock review of an accessory this world has not studied yet. */
  onStudy?: (node: TechNodeKey) => void;
  /** W9a : désassemblage depuis le command deck du warehouse. */
  onDisassemble?: (itemKey: string) => Promise<void> | void;
  gearInventory?: {
    items: { itemKey: string; count: number }[];
    capacity: number;
    privateFree: number;
    fabricating: ItemTicket[];
  } | null;
  shipBuilds?:HullTicket[];
  /** Ouvre le sélecteur de recette en mode retool (industries actives). */
  onRetool?: () => void;
  /** The orders of a farm, line by line. */
  farmOrders?: FarmOrders;
  scale:number; ore:number; repairBlocked:boolean;
  onLocate:()=>void;
  onRepair:(revision:number,ore:number)=>Promise<void>;
  onLevelUp: () => void;
  onGenericMine?: () => void;
  onDemolish: () => void;
  onAbandon?: (workId: string) => void;
  onWork?: SiteCommand;
  workBusy?: boolean;
  onClose: () => void;
  /** The inside of this building, when it has one. */
  interior?: PanelInterior;
}
