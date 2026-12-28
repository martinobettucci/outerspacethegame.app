/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/COMBAT.md §15 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.97 | docs/MANUAL_PLAN.md §10.79 */
/** The one rule for the reach of every instrument. The server grants sight
 * with it and the chart draws it, so the ring is the range that counts. */
import { BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL } from './constants.js';
import { shipScanPc } from './passives.js';

/** Radius around a probe without a telescope. [TUNE-GAP] */
export const PROBE_SCAN_PC = 60;
/** Radius around any other ship without a signal mirror. [TUNE-GAP] */
export const SHIP_SCAN_PC = 20;
/** Probe level that carries a telescope of the first level. */
export const PROBE_TELESCOPE_LEVEL = 2;

/** Forecasts require ground optics. An intelligence bonus cannot raise this level. */
export const WEATHER_TELESCOPE_LEVEL = 2;
export type ChartWeatherAccess = 'open' | 'upgrade';

/** Sky of a world: its own horizon, plus its telescope at the rate of its crew. */
export const telescopeRangePc = (level: number, rate = 1) => BASE_SKY_PC + TELESCOPE_SCOPE_PC_PER_LEVEL * level * rate;

/** A hull keeps watch while its crew holds it here, or under way. */
export const RADAR_STATUSES = ['hovering', 'idle', 'docked', 'stranded', 'transit'] as const;

export interface RadarHull {
  hullCategory: string;
  probeLevel?: number | null;
  accessories?: readonly string[] | null;
}

/** Reach and grade of the instrument that a hull carries. */
export function hullRadar(hull: RadarHull): { radiusPc: number; telescopeLevel: 0 | 1 } {
  if (hull.hullCategory !== 'probe')
    return { radiusPc: shipScanPc(hull.accessories ?? [], SHIP_SCAN_PC), telescopeLevel: 0 };
  return (hull.probeLevel ?? 1) >= PROBE_TELESCOPE_LEVEL
    ? { radiusPc: telescopeRangePc(1), telescopeLevel: 1 }
    : { radiusPc: PROBE_SCAN_PC, telescopeLevel: 0 };
}

/** A hull stowed aboard its carrier leaves the watch to the carrier. */
export const radarRunning = (status: string, carrierId?: string | null) =>
  (RADAR_STATUSES as readonly string[]).includes(status) && !(carrierId && status === 'docked');

/** [TUNE] A rapid return of the same hull cannot flood the report book. */
export const RADAR_QUIET_MINUTES = 1;

export const RADAR_KINDS = ['world', 'ship', 'probe'] as const;
export type RadarKind = typeof RADAR_KINDS[number];
export interface RadarInstrument {
  kind: RadarKind;
  id: string;
  name: string;
  issuedName?: import('./ships.js').IssuedName;
  on: boolean;
  running: boolean;
  radiusPc: number;
}

export type RadarOrder = { on: boolean } & (
  | { kind: RadarKind; id: string }
  | { all: RadarKind }
);

export function radarGroupState(rows: readonly Pick<RadarInstrument, 'on'>[]) {
  if (!rows.length) return 'empty';
  if (!rows.some(r => r.on)) return 'off';
  return rows.every(r => r.on) ? 'on' : 'mixed';
}

/** A dated place. The recipient cannot use it to follow the visitor. */
export interface RadarReport {
  crossing: number;
  instrument: string;
  name: string;
  captain: string;
  count: number;
  x: number;
  y: number;
}
