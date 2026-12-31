/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §§14.237, 14.238 */
/** The yard of each building: one plan each, drawn from the three unfinished pictures of
 * `docs/design/interiors/<key>/`. The outline, the frame and the walls are not here: they come from the
 * outside model. */
import type { BuildingKey } from '@atg/shared';

/** What is made in a pit: square pads, round tank bases, a buried tank, a flame trench, a shaft and its
 * galleries, great steps, pipes, a cable trench, a cellar for machines, or the open water. */
export type PitKind = 'pads' | 'rounds' | 'tank' | 'flame' | 'shaft' | 'steps' | 'pipes' | 'cable' | 'cellar' | 'sea';
/** What waits under a roped cover, in the shape that it will have. */
export type CoverShape = 'block' | 'tank' | 'tall' | 'arm' | 'hull' | 'dish' | 'rack';
/** Place along the building from 0 to 1, shape, width, depth and height in metres. */
export type Cover = readonly [at: number, shape: CoverShape, wide: number, deep: number, high: number];
/** A thing of the place that no other yard has. */
export type Extra = 'crystals' | 'sea' | 'rails' | 'bulbs' | 'net' | 'steps' | 'masts' | 'pools' | 'ringParts' | 'panels' | 'blades' | 'terraces' | 'orePile' | 'barrel' | 'trees' | 'globe';
export interface SiteLook {
  /** Metres for one unit of the outside model. */
  unit: number;
  /** Where the building is cut, in units in front of its middle. */
  cut: number;
  /** The stretches of the yard from left to right (`sitePlan.ts`). A pit gives its width and its kind. */
  row: string;
  /** Middle of the building along the yard, from 0 to 1. */
  at: number;
  crane: 'left' | 'right';
  /** From where to where along the building, and how many floors. */
  scaffolds: readonly (readonly [from: number, to: number, levels: number])[];
  covers: readonly Cover[];
  /** Who comes first when the crew is short, by the letter of their stretch. F: on the scaffold. */
  crew: string;
  extra: readonly Extra[];
}

export const siteLooks: Record<BuildingKey | 'well', SiteLook> = {
  waterworks: { unit: 26, cut: 0.22, row: 'H G P7:rounds T U D S W C', at: 0.52, crane: 'right', scaffolds: [[0.1, 0.42, 3], [0.62, 0.86, 2]], covers: [[0.2, 'tank', 2.6, 2.6, 2.4], [0.5, 'block', 2.4, 1.8, 1.7], [0.8, 'tank', 2.2, 2.2, 2.9]], crew: 'PUFTDWCSH', extra: ['pools'] },
  spaceport: { unit: 30, cut: 0.16, row: 'D P8:flame S T G C W H U', at: 0.5, crane: 'left', scaffolds: [[0.06, 0.3, 4], [0.7, 0.95, 3]], covers: [[0.5, 'hull', 6, 2.6, 2.2], [0.16, 'block', 2.2, 1.8, 1.8]], crew: 'DPFTCWSUH', extra: ['masts'] },
  warehouse: { unit: 28, cut: 0.22, row: 'G H C D T P6:pads W U S', at: 0.5, crane: 'right', scaffolds: [[0.02, 0.36, 3], [0.55, 0.9, 3]], covers: [[0.2, 'rack', 3.4, 1.5, 3.2], [0.45, 'rack', 3.4, 1.5, 3.2], [0.75, 'tank', 2, 2, 3]], crew: 'CDFPWTUSH', extra: ['rails'] },
  residential: { unit: 26, cut: 0.08, row: 'S T D G P5.6:pads H C W U', at: 0.5, crane: 'left', scaffolds: [[0.3, 0.62, 5], [0.7, 0.92, 2]], covers: [[0.2, 'block', 1.6, 1.4, 1.2], [0.8, 'block', 2, 1.4, 1.5]], crew: 'TFDPCWUSH', extra: ['trees'] },
  farm: { unit: 28, cut: 0.22, row: 'P8:steps U G T C D W S H', at: 0.52, crane: 'right', scaffolds: [[0.08, 0.4, 2], [0.48, 0.8, 2]], covers: [[0.15, 'tank', 1.8, 1.8, 2.2], [0.35, 'tank', 1.8, 1.8, 2.2], [0.7, 'block', 2.6, 1.5, 1.4]], crew: 'PUFCDTWSH', extra: ['terraces', 'rails'] },
  mine: { unit: 26, cut: 0.3, row: 'T W P8:shaft D G U H C S', at: 0.46, crane: 'right', scaffolds: [[0.34, 0.6, 4]], covers: [[0.16, 'block', 2.6, 2, 2], [0.78, 'tall', 2, 2, 2.8]], crew: 'PDUFWCTSH', extra: ['orePile', 'rails'] },
  well: { unit: 26, cut: 0.3, row: 'U P6.4:pipes H T D S G W C', at: 0.5, crane: 'left', scaffolds: [[0.4, 0.66, 4]], covers: [[0.2, 'tank', 2, 2, 2.6], [0.8, 'tank', 2, 2, 2.6]], crew: 'UPDFTWCSH', extra: ['pools'] },
  smelter: { unit: 26, cut: 0.12, row: 'H D W P7:cellar T G U C S', at: 0.52, crane: 'left', scaffolds: [[0.34, 0.68, 4], [0.74, 0.96, 2]], covers: [[0.14, 'tall', 2, 2, 3], [0.5, 'block', 4, 2, 1.2], [0.86, 'block', 1.8, 1.6, 2]], crew: 'PWDFUTCSH', extra: ['orePile'] },
  refinery: { unit: 27, cut: 0.22, row: 'T H S D P7:rounds U W G C', at: 0.5, crane: 'left', scaffolds: [[0.28, 0.5, 5], [0.62, 0.84, 3]], covers: [[0.12, 'block', 2, 1.6, 1.7], [0.42, 'hull', 3.6, 1.6, 1.8], [0.72, 'tank', 2.2, 2.2, 2.2]], crew: 'UPFDWTCSH', extra: ['net'] },
  crystal_extractor: { unit: 26, cut: 0.3, row: 'G T P7:cellar S C U D H W', at: 0.5, crane: 'right', scaffolds: [[0.08, 0.32, 3], [0.68, 0.9, 3]], covers: [[0.3, 'arm', 1.6, 1.6, 2.8], [0.62, 'arm', 1.6, 1.6, 2.8], [0.9, 'tank', 1.8, 1.8, 2]], crew: 'PFTUCDWSH', extra: ['crystals'] },
  fuelcell_plant: { unit: 26, cut: 0.14, row: 'W G D T P6.4:pads U H S C', at: 0.48, crane: 'right', scaffolds: [[0.12, 0.44, 4], [0.76, 0.96, 3]], covers: [[0.2, 'block', 1.7, 1.5, 1.9], [0.42, 'block', 1.7, 1.5, 1.9], [0.64, 'block', 1.7, 1.5, 1.9]], crew: 'WPFDUTCSH', extra: ['bulbs', 'net'] },
  depot: { unit: 27, cut: 0.1, row: 'C G P7:cable W H T S U D', at: 0.5, crane: 'right', scaffolds: [[0.3, 0.7, 3]], covers: [[0.22, 'hull', 5, 2.2, 2.4], [0.72, 'block', 2.2, 1.8, 1.7]], crew: 'CDFPWTUSH', extra: ['rails', 'panels'] },
  workshop: { unit: 27, cut: 0.12, row: 'D T P6.6:pads C W G H U S', at: 0.52, crane: 'left', scaffolds: [[0.04, 0.3, 3], [0.6, 0.88, 3]], covers: [[0.42, 'hull', 4.6, 2.2, 2.3], [0.16, 'arm', 1.6, 1.6, 2.6], [0.82, 'arm', 1.6, 1.6, 2.6]], crew: 'WPCFDTUSH', extra: ['barrel', 'rails'] },
  market: { unit: 26, cut: 0.08, row: 'S H P7:rounds T W C G D U', at: 0.5, crane: 'left', scaffolds: [[0.04, 0.34, 2], [0.38, 0.62, 5]], covers: [[0.18, 'block', 2.6, 1.2, 1.2], [0.5, 'dish', 2.2, 2.2, 2.2], [0.82, 'block', 2.6, 1.2, 1.2]], crew: 'TPFCWDUSH', extra: ['globe', 'bulbs'] },
  clinic: { unit: 26, cut: 0.1, row: 'T G S P6.4:rounds H W U D C', at: 0.52, crane: 'right', scaffolds: [[0.1, 0.4, 3], [0.46, 0.7, 4]], covers: [[0.2, 'block', 2.1, 1.1, 1.1], [0.44, 'block', 2.1, 1.1, 1.1], [0.78, 'hull', 4.2, 2, 2.1]], crew: 'TPFUWDCSH', extra: ['trees', 'bulbs'] },
  lab: { unit: 26, cut: 0.36, row: 'U S C P7.4:rounds G D T H W', at: 0.5, crane: 'left', scaffolds: [[0.36, 0.62, 5], [0.02, 0.22, 2]], covers: [[0.14, 'tank', 1.6, 1.6, 2.1], [0.5, 'tall', 1.7, 1.7, 2.6], [0.86, 'tank', 1.6, 1.6, 2.1]], crew: 'PUFTCDWSH', extra: ['net', 'bulbs'] },
  research_center: { unit: 26, cut: 0.18, row: 'G W T P7:steps C S H U D', at: 0.48, crane: 'right', scaffolds: [[0.02, 0.26, 4], [0.74, 0.98, 2]], covers: [[0.5, 'dish', 3, 3, 1.4], [0.2, 'block', 1.6, 1.2, 1.6], [0.8, 'block', 1.6, 1.2, 1.6]], crew: 'TWFPCUDSH', extra: ['bulbs'] },
  obs_station: { unit: 27, cut: 0.3, row: 'D H T G P6.4:cellar S U C W', at: 0.52, crane: 'left', scaffolds: [[0.06, 0.32, 3], [0.66, 0.92, 3]], covers: [[0.3, 'block', 2, 1.3, 1.4], [0.5, 'dish', 2.4, 2.4, 1.8], [0.7, 'block', 2, 1.3, 1.4]], crew: 'DFPTUWCSH', extra: ['masts'] },
  telescope: { unit: 15, cut: 0.26, row: 'S P6.6:rounds D G W H T U C', at: 0.5, crane: 'right', scaffolds: [[0.12, 0.44, 3]], covers: [[0.2, 'tank', 1.5, 1.5, 1.8], [0.8, 'block', 1.8, 1.2, 1.4]], crew: 'PSDFWTUCH', extra: ['panels', 'bulbs'] },
  probe_pad: { unit: 28, cut: 0.12, row: 'H U P8.4:flame W S D C T G', at: 0.5, crane: 'right', scaffolds: [[0.14, 0.36, 5], [0.7, 0.88, 3]], covers: [[0.5, 'tall', 2, 2, 3.4], [0.84, 'tank', 2, 2, 2]], crew: 'PUFWDTCSH', extra: ['rails', 'masts'] },
  shipyard: { unit: 30, cut: 0.26, row: 'W D G P6:cable U C T H S', at: 0.5, crane: 'right', scaffolds: [[0.2, 0.54, 3], [0.62, 0.84, 4]], covers: [[0.36, 'hull', 7, 2.6, 2.6], [0.84, 'block', 2, 1.6, 1.7]], crew: 'WFDCPUTSH', extra: ['rails', 'panels'] },
  military_district: { unit: 27, cut: 0.14, row: 'P7:cellar H T D C G S W U', at: 0.5, crane: 'left', scaffolds: [[0.06, 0.4, 4], [0.6, 0.9, 2]], covers: [[0.7, 'block', 3, 2, 1.8], [0.9, 'arm', 1.8, 1.8, 2.2], [0.24, 'block', 1.8, 1.5, 1.5]], crew: 'DPFWCTUSH', extra: ['masts', 'net'] },
  weapon_foundry: { unit: 27, cut: 0.14, row: 'U W G P7.4:cellar D S C T H', at: 0.52, crane: 'left', scaffolds: [[0.3, 0.6, 3], [0.68, 0.9, 4]], covers: [[0.36, 'hull', 6, 1.5, 1.5], [0.8, 'tall', 1.8, 1.8, 3.2], [0.12, 'block', 2, 1.6, 1.7]], crew: 'WUPFDCTSH', extra: ['barrel', 'orePile'] },
  commerce_district: { unit: 26, cut: 0.3, row: 'C T H D P6:steps G W S U', at: 0.5, crane: 'left', scaffolds: [[0.5, 0.76, 5], [0.04, 0.36, 2]], covers: [[0.2, 'dish', 2, 2, 2], [0.62, 'block', 2.4, 1.6, 1.5]], crew: 'TFCDPWUSH', extra: ['steps', 'rails', 'globe'] },
  diplomatic_district: { unit: 26, cut: 0.1, row: 'T P7.4:steps S G H C U W D', at: 0.48, crane: 'right', scaffolds: [[0.26, 0.48, 4], [0.54, 0.76, 4]], covers: [[0.5, 'dish', 2.8, 2.8, 1.6], [0.12, 'block', 1.8, 1.4, 1.4]], crew: 'TPFCWUDSH', extra: ['steps', 'trees'] },
  casino: { unit: 26, cut: 0.36, row: 'G S W T P7.4:cellar C D U H', at: 0.5, crane: 'right', scaffolds: [[0.04, 0.28, 3], [0.36, 0.6, 5]], covers: [[0.46, 'dish', 2.8, 2.8, 1.3], [0.2, 'block', 1.3, 1.1, 1.9], [0.78, 'block', 1.3, 1.1, 1.9]], crew: 'PTFWCDUSH', extra: ['steps', 'bulbs'] },
  faction_hq: { unit: 27, cut: 0.1, row: 'H T P8:steps U D W G S C', at: 0.52, crane: 'left', scaffolds: [[0.06, 0.34, 5], [0.66, 0.94, 5]], covers: [[0.5, 'tall', 2, 2, 3], [0.24, 'block', 2, 1.4, 1.5]], crew: 'TPFDUWCSH', extra: ['pools', 'steps'] },
  stargate_yard: { unit: 28, cut: 0.14, row: 'D C G P8:cellar T U S W H', at: 0.5, crane: 'left', scaffolds: [[0.68, 0.94, 5], [0.08, 0.26, 2]], covers: [[0.2, 'block', 2.6, 2, 2], [0.5, 'tank', 2.2, 2.2, 2.4], [0.8, 'block', 2.6, 2, 2]], crew: 'DFPWCUTSH', extra: ['ringParts', 'net'] },
  terraformer: { unit: 28, cut: 0.18, row: 'U D T P7.4:tank S W C G H', at: 0.48, crane: 'right', scaffolds: [[0.24, 0.46, 4], [0.62, 0.84, 3]], covers: [[0.5, 'dish', 2.8, 2.8, 2.8], [0.14, 'tank', 2, 2, 2.6], [0.88, 'tank', 2, 2, 2.6]], crew: 'UPFDTWCSH', extra: ['pools', 'ringParts'] },
  artificial_planet_yard: { unit: 28, cut: 0.22, row: 'W H C P7:rounds G T D S U', at: 0.5, crane: 'left', scaffolds: [[0.3, 0.56, 4], [0.78, 0.96, 2]], covers: [[0.5, 'dish', 3.2, 3.2, 3], [0.14, 'block', 2, 1.6, 1.8]], crew: 'WCFPDTUSH', extra: ['ringParts', 'masts'] },
  solar_field: { unit: 26, cut: 0.14, row: 'G C P7.4:cable S T H D W U', at: 0.52, crane: 'right', scaffolds: [[0.38, 0.62, 2]], covers: [[0.16, 'block', 1.4, 1.1, 1.9], [0.34, 'block', 1.4, 1.1, 1.9], [0.82, 'tank', 1.8, 1.8, 2]], crew: 'CPFDWTUSH', extra: ['panels'] },
  wind_turbine: { unit: 26, cut: 0.22, row: 'D S G P6.4:rounds U T W C H', at: 0.5, crane: 'left', scaffolds: [[0.38, 0.6, 5]], covers: [[0.16, 'block', 1.6, 1.2, 1.7], [0.5, 'hull', 4.4, 1.7, 1.8], [0.84, 'block', 1.6, 1.2, 1.7]], crew: 'DPFWUTCSH', extra: ['blades'] },
  artificial_land: { unit: 28, cut: 0.36, row: 'T G P9:sea U W P8:sea C S H', at: 0.5, crane: 'right', scaffolds: [[0.2, 0.5, 1]], covers: [[0.3, 'block', 2.6, 1.8, 1.8], [0.7, 'tank', 2, 2, 2.2]], crew: 'PUWFCTSH', extra: ['sea', 'steps'] },
};
