/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { buildSite, sitePlace } from './site';
import type { RoomKey, RoomPlan } from '../../../interior/roomPlan';
import type { Builder, Mood, Place } from './stage';
import { buildClinic, clinicPlace } from './clinic';
import { buildDepot, depotPlace } from './depot';
import { buildExtractor, extractorPlace } from './extractor';
import { buildFarm, farmPlace } from './farm';
import { buildFuelcell, plantPlace } from './fuelcell';
import { buildHomes, homesPlace } from './homes';
import { buildMarket, marketPlace } from './market';
import { buildLab, labPlace } from './lab';
import { buildMine, minePlace } from './mine';
import { buildObs, obsPlace } from './obs';
import { buildPort, portPlace } from './port';
import { buildProbe, probePlace } from './probe';
import { buildRefinery, refineryPlace } from './refinery';
import { buildResearch, researchPlace } from './research';
import { buildSmelter, smelterPlace } from './smelter';
import { buildStore, storePlace } from './store';
import { buildSolar } from './solar';
import { solarPlace } from './solarPlan';
import { buildTelescope, telescopePlace } from './telescope';
import { buildWater, waterPlace } from './water';
import { buildWorkshop, workshopPlace } from './workshop';
import { buildFoundry, foundryPlace } from './foundry';
import { buildYard, yardPlace } from './yard';

/** O1.59 adds one line here for each further building. */
export const rooms: Record<RoomKey, { place: (level: number, plan?: RoomPlan) => Place; build: Builder; mood: Mood }> = {
  depot: { place: depotPlace, build: buildDepot, mood: { key: 2.65, keyColor: 0xffe5bf, rim: 1.25, fill: 0.78, haze: 0.017, dust: 0.018, exposure: 1.0, low: 0x365364, high: 0x182b32 } },
  waterworks: { place: waterPlace, build: buildWater, mood: { key: 2.6, keyColor: 0xfff0d8, rim: 1.4, fill: 0.8, haze: 0.008, dust: 0.008, exposure: 1.0, low: 0x3a6472, high: 0x1a3038 } },
  residential: { place: homesPlace, build: buildHomes, mood: { key: 2.3, keyColor: 0xffecd2, rim: 1.1, fill: 0.95, haze: 0.008, dust: 0.01, exposure: 1.0, low: 0x5a5648, high: 0x3a4a56 } },
  farm: { place: farmPlace, build: buildFarm, mood: { key: 2.6, keyColor: 0xfff2dc, rim: 1.3, fill: 0.86, haze: 0.016, dust: 0.012, exposure: 1.0, low: 0x46604a, high: 0x24362c } },
  warehouse: { place: storePlace, build: buildStore, mood: { key: 2.7, keyColor: 0xffe2b8, rim: 1.0, fill: 0.8, haze: 0.022, dust: 0.02, exposure: 1.0, low: 0x3a5468, high: 0x1c2b38 } },
  spaceport: { place: portPlace, build: buildPort, mood: { key: 2.5, keyColor: 0xffdcae, rim: 1.5, fill: 0.7, haze: 0.012, dust: 0.022, exposure: 1.0, low: 0x3f5a70, high: 0x20303e } },
  crystal_extractor: { place: extractorPlace, build: buildExtractor, mood: { key: 2.4, keyColor: 0xf6ecdf, rim: 1.5, fill: 0.8, haze: 0.007, dust: 0.008, exposure: 1.0, low: 0x3c5468, high: 0x1c2a3a } },
  mine: { place: minePlace, build: buildMine, mood: { key: 2.5, keyColor: 0xffe0b4, rim: 1.35, fill: 0.85, haze: 0.011, dust: 0.02, exposure: 1.0, low: 0x4a4238, high: 0x2c3640 } },
  fuelcell_plant: { place: plantPlace, build: buildFuelcell, mood: { key: 2.5, keyColor: 0xfff0df, rim: 1.5, fill: 0.8, haze: 0.006, dust: 0.006, exposure: 1.0, low: 0x34505c, high: 0x1a2a3a } },
  refinery: { place: refineryPlace, build: buildRefinery, mood: { key: 2.45, keyColor: 0xffe8cc, rim: 1.45, fill: 0.88, haze: 0.007, dust: 0.002, exposure: 1.0, low: 0x4a4048, high: 0x262a38 } },
  smelter: { place: smelterPlace, build: buildSmelter, mood: { key: 2.35, keyColor: 0xffdcb4, rim: 1.4, fill: 0.76, haze: 0.018, dust: 0.022, exposure: 1.0, low: 0x5a4234, high: 0x2a2f38 } },
  workshop: { place: workshopPlace, build: buildWorkshop, mood: { key: 2.4, keyColor: 0xffeed8, rim: 1.4, fill: 0.84, haze: 0.012, dust: 0.01, exposure: 1.0, low: 0x46525c, high: 0x26303c } },
  clinic: { place: clinicPlace, build: buildClinic, mood: { key: 2.5, keyColor: 0xfff0dc, rim: 1.2, fill: 0.95, haze: 0.008, dust: 0.005, exposure: 1.02, low: 0x59605c, high: 0x2c363c } },
  market: { place: marketPlace, build: buildMarket, mood: { key: 2.55, keyColor: 0xffe8c6, rim: 1.25, fill: 0.9, haze: 0.01, dust: 0.008, exposure: 1.02, low: 0x5c5444, high: 0x26344a } },
  lab: { place: labPlace, build: buildLab, mood: { key: 2.45, keyColor: 0xf2f6ff, rim: 1.45, fill: 0.84, haze: 0.009, dust: 0.004, exposure: 1.0, low: 0x3f5260, high: 0x1e2b38 } },
  solar_field: { place: solarPlace, build: buildSolar, mood: { key: 2.7, keyColor: 0xffefd7, rim: 1.15, fill: .98, haze: .006, dust: .004, exposure: 1.03, low: 0x645546, high: 0x273b54 } },
  telescope: { place: telescopePlace, build: buildTelescope, mood: { key: 1.75, keyColor: 0xdfe8f4, rim: 1.5, fill: 0.72, haze: 0.01, dust: 0.008, exposure: 1.0, low: 0x2c3e50, high: 0x141d2a } },
  obs_station: { place: obsPlace, build: buildObs, mood: { key: 2.4, keyColor: 0xf4eee2, rim: 1.4, fill: 0.92, haze: 0.007, dust: 0.006, exposure: 1.0, low: 0x46545e, high: 0x26323e } },
  research_center: { place: researchPlace, build: buildResearch, mood: { key: 2.2, keyColor: 0xffeed6, rim: 1.5, fill: 0.88, haze: 0.009, dust: 0.007, exposure: 1.0, low: 0x4c4a48, high: 0x26303e } },
  probe_pad: { place: probePlace, build: buildProbe, mood: { key: 2.45, keyColor: 0xf6ead8, rim: 1.45, fill: 0.88, haze: 0.008, dust: 0.01, exposure: 1.0, low: 0x44525c, high: 0x243240 } },
  weapon_foundry: { place: foundryPlace, build: buildFoundry, mood: { key: 2.45, keyColor: 0xffe6c4, rim: 1.55, fill: 0.86, haze: 0.006, dust: 0.003, exposure: 1, low: 0x594744, high: 0x293345 } },
  shipyard: { place: yardPlace, build: buildYard, mood: { key: 2.3, keyColor: 0xffe6c4, rim: 1.5, fill: 0.8, haze: 0.008, dust: 0.008, exposure: 1.0, low: 0x46525c, high: 0x222e3c } },
};

/** A yard in the open, by the light of its world. */
const siteMood: Mood = { key: 2.3, keyColor: 0xfff0d8, rim: 1.35, fill: 0.86, haze: 0.009, dust: 0.012, exposure: 1.0, low: 0x5a5348, high: 0x2a3644 };
export interface Kind { place: Place; build: Builder; mood: Mood }
/** The room that a plan asks for: a building site, or the finished room of its key. */
export function roomOf(plan: RoomPlan): Kind {
  if (plan.site) return { place: sitePlace(plan.key, plan.level, plan.site), build: buildSite, mood: siteMood };
  const { place, build, mood } = rooms[plan.key as RoomKey];
  return { place: place(plan.level, plan), build, mood };
}

/** What a full room may weigh, at its highest level. `rooms.test.ts` weighs each room of the list.
 * DESIGN_SYSTEM_APP §14.115 and ASSET_PIPELINE §10.15 give the same figures. */
export const budget = {
  /** Files under `interiors/`, asked for by the rooms alone, and their bytes. */
  own: 12, ownBytes: 3_000_000,
  /** Longest side of one of them, in pixels, and of a sky. */
  side: 1024, sky: 1536,
  /** The same with the plates of the whole game, which the colony has mostly brought already. */
  pictures: 36, bytes: 21_000_000,
  /** Shapes of the whole room, in bytes, in drawn parts and in triangles with their copies. */
  shapes: 250_000_000, parts: 300, triangles: 2_200_000,
};
