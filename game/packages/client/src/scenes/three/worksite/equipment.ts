/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.183 | docs/MANUAL_PLAN.md §10.160 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.138, 14.157 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/AUDIO_PLAN.md §14 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
import type { Group } from 'three';
import type { SkyPicture } from '@atg/shared';
import type { Crop } from '../crops';
import type { DriveFrame } from '../architecture/buildingDrive';
import type { YardFit } from '../architecture/yardOrders';
import type { Mechanism } from './site';

export interface Actuator {
  group: Group;
  tick(seconds: number, activity: number, reduced: boolean, sky?: SkyPicture, frame?: DriveFrame): void;
  /** What a farm grows now. Its lines stop and start one by one. */
  serve?(crops: readonly Crop[]): void;
  dispose(): void;
}
type Factory = (seed: number, crops?: readonly Crop[], level?: number, climate?: string, recipe?: string | null, fit?: YardFit) => Actuator;

// Ship only the chosen mechanism to the inspection monitor.
export const equipment: Record<Mechanism, () => Promise<Factory>> = {
  traceSeparator: async () => (await import('../machinery/traceSeparator')).createTraceSeparator,
  pitHoist: async () => (await import('../machinery/extractionStation')).createPit,
  castHouse: async () => (await import('../machinery/hearthSection')).createHearth,
  crystalStills: async () => (await import('../machinery/stillSection')).createStills,
  gemBench: async () => (await import('../machinery/gemSection')).createGemBench,
  coreHall: async () => (await import('../machinery/coreSection')).createCores,
  repairBay: async () => (await import('../machinery/repairSection')).createRepairBay,
  glassOrchard: async () => (await import('../machinery/extractionStation')).createFarm,
  groundHandler: async () => (await import('../machinery/terminalSection')).createTerminal,
  sweepArray: async () => (await import('../machinery/receiverSection')).createReceiver,
  waterStation: async () => (await import('../machinery/waterStation')).createWaterStation,
  supplySilo: async () => (await import('../machinery/vaultSection')).createDepot,
  homeStation: async () => (await import('../machinery/roomSection')).createHomes,
  itemStation: async () => (await import('../machinery/pickAisle')).createWarehouse,
  sunTracker: async () => (await import('../machinery/skyMachines')).createTracker,
  windRotor: async () => (await import('../machinery/skyMachines')).createRotor,
  doseBench: async () => (await import('../machinery/doseBench')).createDoseBench,
  studyTable: async () => (await import('../machinery/studyTable')).createStudyTable,
  careBay: async () => (await import('../machinery/careBay')).createCareBay,
  priceHall: async () => (await import('../machinery/priceHall')).createPriceHall,
  limitOffice: async () => (await import('../machinery/limitOffice')).createLimitOffice,
  keelLine: async () => (await import('../machinery/keelLine')).createKeelLine,
  arcLine: async () => (await import('../machinery/arcLine')).createArcLine,
  gaugeLine: async () => (await import('../machinery/gaugeLine')).createGaugeLine,
  provingLine: async () => (await import('../machinery/provingLine')).createProvingLine,
  hailDesk: async () => (await import('../machinery/hailDesk')).createHailDesk,
  feeEngine: async () => (await import('../machinery/feeEngine')).createFeeEngine,
  charterTable: async () => (await import('../machinery/charterTable')).createCharterTable,
  airChamber: async () => (await import('../machinery/airChamber')).createAirChamber,
  habitatBerth: async () => (await import('../machinery/habitatBerth')).createHabitatBerth,
  probeDispatch: async () => (await import('../machinery/probeSection')).createProbeBench,
  ionWell: async () => (await import('../machinery/extractionStation')).createWell,
  landStation: async () => (await import('../machinery/jackHouse')).createJackHouse,
  aimTable: async () => (await import('../machinery/guidanceSection')).createGuidance,
};
