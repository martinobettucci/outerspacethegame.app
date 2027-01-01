/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { EMERGENCY_HOURS, powerSummary, siteQuote, SKY_DAY, type GeneratorLevel, type PowerStop, type SkyPicture, type WorkState } from '@atg/shared';
import type { PlanetBuilding } from '../../../api';
import { roomPlan, type RoomState } from '../../../interior/roomPlan';

interface Options {
  id?: string;
  hour?: number;
  weather?: SkyPicture['weather'];
  sunMinutes?: number;
  wind?: number;
  stop?: PowerStop;
  patch?: object;
  planet?: object;
}

/** Use the same ore quote and the same two places for works as the
 * owner's card. A repair is an order of the field. Only a change of
 * level or dismantling would occupy building.works. */
export function solarCondition(level: number, kind: 'damaged' | 'ruined' | 'repair' | 'abandoned') {
  const abandoned = kind === 'abandoned', hp = abandoned ? null : kind === 'ruined' ? 0 : 1;
  return { ...siteQuote(level, hp, abandoned), revision: 1, incidentAt: abandoned ? null : 1, abandoned,
    repairDueAt: kind === 'repair' ? 1 + EMERGENCY_HOURS * 3_600_000 : null };
}

export function solarRepair(level: number, state: WorkState = 'running', hostId = 'a'): Options {
  return { stop: 'stopped', patch: { condition: solarCondition(level, 'repair') },
    planet: { orders: [{ kind: 'repair', state, subject: { hostId, name: 'solar_field', store: 'world' } }] } };
}

/** A fixture of the two independent readings. A regular arc for testing every
 * angle, including an exact horizon. The live room only gets a direction. */
export function sampleSun(hour: number): SkyPicture['sun'] {
  const turn = (hour - 6) * Math.PI / 12;
  const up = hour === 6 || hour === 18 ? 0 : Math.sin(turn);
  const tilt = 62 * Math.PI / 180, y = up * Math.sin(tilt);
  return { x: Math.cos(turn), y, z: -up * Math.cos(tilt), height: y };
}

export function solarState(level: number, {
  id = 'a', hour = 12, weather = 'clear', sunMinutes = 720, wind = 0.4,
  stop = null, patch, planet,
}: Options = {}): RoomState {
  const building: PlanetBuilding = { id, key: 'solar_field', level, status: 'active', upgradeTo: null,
    tileIndex: 0, completesAt: null, recipe: null, workforceU: null, effBatchesPerDay: null, limiting: null,
    landing: null, dwellHours: null, reservedForSelf: null, visibility: null, marketSlots: null,
    workforce: 0, workforceOptimal: 0, runPct: stop === 'paused' ? 0 : 100, ...patch };
  const power = powerSummary({
    day: [{ fromMinute: 0, toMinute: SKY_DAY.minutes, sunMinutes, weather, windSpeed: wind }],
    sites: [{ buildingId: id, key: 'solar_field', level: level as GeneratorLevel, stop }], placementStop: null,
  });
  const sky: SkyPicture = {
    hour, weather, sun: sampleSun(hour), wind: { heading: 0.3, speed: wind },
    parts: weather === 'none' ? [] : [{ weather, strength: 1 }],
    ground: { wet: ['rain', 'acid_rain', 'thunderstorm'].includes(weather) ? 1 : 0,
      snow: weather === 'snowfall' || weather === 'blizzard' ? 0.85 : 0 },
  };
  return {
    building, craft: null, gear: null, vehicles: null, solarSky: sky,
    planet: { id: 'sun', buildings: [building], power,
      vehicles: { capacity: { s: 2, m: 2, l: 0 }, stored: { s: 0, m: 0, l: 0 } }, ...planet },
  };
}
export const sampleSolar = (level: number, options?: Options) => roomPlan(solarState(level, options));
