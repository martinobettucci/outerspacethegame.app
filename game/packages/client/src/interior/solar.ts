/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { GENERATOR_CELLS, type PowerStop, type SkyPicture } from '@atg/shared';
import { AIRS, dayShare, solarParked } from '../scenes/three/sky/skyLook';
import type { RoomState } from './roomPlan';
import type { Fall, TelescopeFacts } from './telescope';

type SolarState = 'running' | 'upgrade' | 'demolishing' | 'repair' | 'ruined' | 'abandoned'
  | 'unpowered' | Exclude<PowerStop, null | 'no_wind'>;

export interface SolarFacts {
  state: SolarState;
  damaged: boolean;
  held: boolean;
  meter: boolean;
  works: boolean;
  pace: number;
  sky?: SkyPicture;
  parked: boolean;
  outside: TelescopeFacts['outside'];
}

/** Draw the strongest actual fall during a passage, at the strength seen
 * in the sky. Dry thunder has no rain. Electric storms do. */
function outside(sky?: SkyPicture): SolarFacts['outside'] {
  let fall: SolarFacts['outside']['fall'] = null;
  for (const { weather, strength } of sky?.parts ?? []) {
    const weight = strength * AIRS[weather].fall;
    if (weight <= (fall?.strength ?? 0)) continue;
    const kind: Fall = weather === 'snowfall' || weather === 'blizzard' ? 'snow'
      : weather === 'dust' || weather === 'sandstorm' || weather === 'spores' ? 'dust' : 'rain';
    fall = { kind, strength: weight };
  }
  return { daylight: sky ? dayShare(sky.sun.height) : 1, fall };
}

/** One owner reading for the panel and for the current. Daylight contributes
 * for the whole game day. The instantaneous sun controls only the attitude. */
export function solarFacts({ building: b, planet, solarSky: sky }: RoomState): SolarFacts {
  const meter = planet.power?.sites.find(site =>
    site.buildingId === b.id && site.key === 'solar_field' && site.level === b.level);
  const c = b.condition;
  const repair = planet.orders?.find(order => order.kind === 'repair' && order.subject?.hostId === b.id);
  const job = b.works ?? repair;
  const stop = meter?.reading.reasons.stop ?? meter?.stop;
  const state: SolarState =
    b.status === 'demolishing' ? 'demolishing'
    : b.status === 'constructing' || b.works?.kind === 'level' ? 'upgrade'
    : c?.repairDueAt != null || repair ? 'repair'
    : c?.abandoned ? 'abandoned'
    : c?.hp === 0 ? 'ruined'
    : b.status === 'unpowered' ? 'unpowered'
    : b.status !== 'active' || !meter || stop === 'no_wind' ? 'stopped'
    : stop ?? (b.runPct === 0 ? 'paused' : 'running');
  const pace = state === 'running' && meter ? meter.reading.now / GENERATOR_CELLS[meter.level - 1]! : 0;
  return {
    state, sky, outside: outside(sky), meter: !!meter, pace: Math.min(1, Math.max(0, pace)),
    parked: !sky || solarParked(sky),
    damaged: !!c && c.hp < c.maxHp,
    works: !!job || b.status === 'constructing' || b.status === 'demolishing',
    held: !!job && job.state !== 'running',
  };
}
