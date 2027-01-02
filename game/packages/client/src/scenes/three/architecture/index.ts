/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import type { BuildingKey } from '@atg/shared';
import type { Atelier } from '../atelier';
import { build as solarField } from './solarField';
import { build as windTurbine } from './windTurbine';
import { build as residential } from './residential';
import { build as smelter } from './smelter';
import { build as obsStation } from './obsStation';
import { build as farm } from './farm';
import { build as spaceport } from './spaceport';
import { build as clinic } from './clinic';
import { build as waterworks } from './waterworks';
import { build as refinery } from './refinery';
import { build as depot } from './depot';
import { build as shipyard } from './shipyard';
import { build as market } from './market';
import { build as diplomaticDistrict } from './diplomaticDistrict';
import { build as mine } from './mine';
import { build as crystalExtractor } from './crystalExtractor';
import { build as warehouse } from './warehouse';
import { build as probePad } from './probePad';
import { build as researchCenter } from './researchCenter';
import { build as lab } from './lab';
import { build as terraformer } from './terraformer';
import { build as militaryDistrict } from './militaryDistrict';
import { build as workshop } from './workshop';
import { build as fuelcellPlant } from './fuelcellPlant';
import { build as weaponFoundry } from './weaponFoundry';
import { build as factionHq } from './factionHq';
import { build as casino } from './casino';
import { build as telescope } from './telescope';
import { build as commerceDistrict } from './commerceDistrict';
import { build as stargateYard } from './stargateYard';
import { build as artificialPlanetYard } from './artificialPlanetYard';
import { build as artificialLand } from './artificialLand';

type Plan = (level: number, a: Atelier, option?: never) => void;
export const architecture = {
  solar_field: solarField,
  wind_turbine: windTurbine,
  residential,
  smelter,
  obs_station: obsStation,
  farm,
  spaceport,
  clinic,
  waterworks,
  refinery,
  depot,
  shipyard,
  market,
  diplomatic_district: diplomaticDistrict,
  mine,
  crystal_extractor: crystalExtractor,
  warehouse,
  probe_pad: probePad,
  research_center: researchCenter,
  lab,
  terraformer,
  military_district: militaryDistrict,
  workshop,
  fuelcell_plant: fuelcellPlant,
  weapon_foundry: weaponFoundry,
  faction_hq: factionHq,
  casino,
  telescope,
  commerce_district: commerceDistrict,
  stargate_yard: stargateYard,
  artificial_planet_yard: artificialPlanetYard,
  artificial_land: artificialLand,
} satisfies Record<BuildingKey, Plan>;
