/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-90 | docs/AUDIO_PLAN.md §17 | docs/ASSET_PIPELINE.md §10.20 | docs/MANUAL_PLAN.md §10.94 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @spec docs/BACKLOG.md#O1-78 | docs/AUDIO_PLAN.md §13 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { RoomHit } from '@atg/shared';
import { useEffect, useRef } from 'react';
import { siteVoices } from '../audio/locations';
import { useAudio } from '../audio/useAudio';
import { roomMicrophone, type RoomMicrophone, type Tone } from '../scenes/three/sideview/microphone';
import type { RoomPlan } from './roomPlan';
import type { SiteReading } from '../scenes/three/worksite/site';
import { isSite } from './site';

/** Every short sound that the inside of a mine makes. */
export const MINE_HITS = ['step', 'tread', 'lift', 'case', 'tip'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a refinery makes. */
export const REFINERY_HITS = ['step', 'tread', 'lift', 'case', 'dip', 'seal', 'coupling', 'release'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a smelter makes. */
export const SMELTER_HITS = ['step', 'lift', 'case', 'tip', 'release', 'bar', 'slab', 'strap', 'flap'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a crystal extractor makes. */
export const EXTRACTOR_HITS = ['step', 'tread', 'lift', 'case', 'crack', 'chips', 'pad'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a fuel cell plant makes. */
export const FUELCELL_HITS = ['step', 'tread', 'lift', 'case', 'press', 'coupling', 'plate', 'contact', 'bell', 'release', 'coil'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a workshop makes. */
export const WORKSHOP_HITS = ['step', 'lift', 'case', 'coupling', 'hook', 'clip', 'bin', 'hood'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a clinic makes. */
export const CLINIC_HITS = ['step', 'tread', 'lift', 'case'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a market makes. */
export const MARKET_HITS = ['step', 'tread', 'lift', 'case', 'scale', 'rest', 'release'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a lab makes. */
export const LAB_HITS = ['step', 'tread', 'lift', 'case', 'coupling', 'release', 'seal'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a telescope makes. */
export const TELESCOPE_HITS = ['step', 'tread', 'lift', 'case'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of an observation station makes. */
export const OBS_HITS = ['step', 'contact'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a research center makes. */
export const RESEARCH_HITS = ['step', 'lift', 'case'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a probe pad makes. */
export const PROBE_HITS = ['step', 'lift', 'case'] as const satisfies readonly RoomHit[];
/** Every short sound that a building site makes. */
export const SITE_HITS = ['step', 'lift', 'case', 'hook', 'rest', 'release'] as const satisfies readonly RoomHit[];
/** Every short sound that the inside of a shipyard makes. */
export const SHIPYARD_HITS = ['step', 'lift', 'case', 'hook', 'plate'] as const satisfies readonly RoomHit[];
export const FOUNDRY_HITS = ['step', 'tread'] as const satisfies readonly RoomHit[];
/** The building under its own work. With the nearness of the room it is about as loud as from the middle of the colony. */
export const LOW = 0.8;
/** A home follows its residents. The separator follows the served output alone. */
export function roomAudible(plan: RoomPlan) {
  if (plan.foundry) return plan.foundry.pace > 0;
  if (plan.solar) return plan.solar.pace > 0;
  return plan.homes || plan.mine?.look === 'generic' ? plan.active : plan.crew > 0;
}

/** Keep the same voice as on the colony, so it never plays twice. */
export function roomTone({ building, staffed, frozenAt, load, works, scale }: SiteReading, served: boolean, ms: number): Tone {
  const at = { x: 0, y: 0, selected: false };
  const { sources } = siteVoices(building, served && staffed && frozenAt === null, works ?? load, building.status !== 'active', at, at, ms, scale);
  // A farm has one voice for each of its foods: the strongest one stands for the whole hall.
  const { id, clip, power, rate } = sources.filter((s) => s.clip === 'farm').reduce((a, b) => (b.power > a.power ? b : a), sources[0]!);
  return { id, clip, power: power * LOW, rate };
}

/** The room is heard as long as this view is open. The stage tells what sounds. */
export function useRoomSound(site: SiteReading, served: boolean) {
  const { manager } = useAudio(), latest = useRef({ site, served }), live = useRef<RoomMicrophone | null>(null);
  latest.current = { site, served };
  useEffect(() => {
    const mic = roomMicrophone(
      { desk: manager.listener, strike: (hit, how) => manager.roomHit(hit, how), silence: () => manager.silenceRoom() },
      () => roomTone(latest.current.site, latest.current.served, Date.now()),
    );
    live.current = mic;
    const hidden = () => { if (document.hidden) mic.rest(); };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      mic.leave();
      live.current = null;
    };
  }, [manager, site.building.id]);
  const { load, works, staffed, building } = site;
  useEffect(() => {
    // People walk at home whether or not somebody serves there.
    if (building.key === 'solar_field' && !isSite(building)) return;
    if (served && (staffed || building.key === 'residential') && !site.frozenAt) {
      manager.prepareHits(isSite(building) ? [...SITE_HITS] : building.key === 'waterworks'
        ? ['step', 'tread', 'lift', 'case', 'dip', 'coupling', 'rest', 'release']
        : building.key === 'residential' ? ['step', 'tread', 'case']
        : building.key === 'mine' ? [...MINE_HITS]
        : building.key === 'refinery' ? [...REFINERY_HITS]
        : building.key === 'fuelcell_plant' ? [...FUELCELL_HITS]
        : building.key === 'smelter' ? [...SMELTER_HITS]
        : building.key === 'crystal_extractor' ? [...EXTRACTOR_HITS]
        : building.key === 'workshop' ? [...WORKSHOP_HITS]
        : building.key === 'clinic' ? [...CLINIC_HITS]
        : building.key === 'market' ? [...MARKET_HITS]
        : building.key === 'lab' ? [...LAB_HITS]
        : building.key === 'telescope' ? [...TELESCOPE_HITS]
        : building.key === 'obs_station' ? [...OBS_HITS]
        : building.key === 'research_center' ? [...RESEARCH_HITS]
        : building.key === 'probe_pad' ? [...PROBE_HITS]
        : building.key === 'weapon_foundry' ? [...FOUNDRY_HITS]
        : building.key === 'shipyard' ? [...SHIPYARD_HITS]
        : building.key === 'farm' ? ['step', 'tread', 'lift', 'case', 'pallet', 'dip', 'press', 'rest', 'release']
        : building.key === 'depot' ? ['step', 'tread', 'scale', 'hook', 'rest', 'release']
        : ['step', 'tread', 'lift', 'case', 'pallet', 'hook', 'rest', 'release']);
    }
  }, [manager, building.key, isSite(building), served, staffed, site.frozenAt]);
  useEffect(() => live.current?.refresh(), [load, works, staffed, served, building.status, building.condition?.revision]);
  return live;
}
