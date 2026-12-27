/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/DAT.md §14.146 | docs/DESIGN_SYSTEM_APP.md §14.151 */
import { createHmac } from 'node:crypto';
import {
  isGenerator, powerDay, powerSky, powerStop, worldSky, type Climate, type Generation,
  type GeneratorLevel, type GeneratorSite, type PowerForecast, type SkySource,
} from '@atg/shared';
import type { Config } from '../config.js';

type SkyClock = Pick<Config, 'UNIVERSE_SEED' | 'TIME_SCALE'>;
type SkyBody = { id: string; seed: string; climate: Climate; artificial: boolean };
type Building = { id: string; key: string; level: GeneratorLevel; status: string; run_pct: number;
  combat_hp?: number | null; abandoned_at?: Date | null; repair_due_at?: Date | null };

/** The universe seed stays fixed. Rotating the luck pepper must never move a sunrise. */
export function skySeed(universeSeed: string, bodySeed: string): string {
  return createHmac('sha256', universeSeed).update('world-sky\0').update(bodySeed).digest('hex');
}

export function skySource(body: SkyBody, clock: SkyClock): SkySource {
  return { id: body.id, climate: body.climate, artificial: body.artificial, seed: skySeed(clock.UNIVERSE_SEED, body.seed) };
}

/** A change of wind under the same cloud cover is a new rate too. Keep
 * the deadline outside ShiftInput, which also serves crew previews. */
export function generationAt(
  body: SkyBody, buildings: readonly Building[], halt: 'sealed' | 'stopped' | null, atMs: number, clock: SkyClock,
): { generation?: Generation; nextSkyMs: number | null } {
  const sites: GeneratorSite[] = [];
  for (const b of buildings) {
    if (!isGenerator(b.key)) continue;
    const off = b.status !== 'active' || b.combat_hp === 0 || b.abandoned_at != null || b.repair_due_at != null;
    const stop = halt ?? (off ? 'stopped' : b.run_pct === 0 ? 'paused' : null);
    sites.push({ buildingId: b.id, key: b.key, level: b.level, stop });
  }
  if (!sites.length) return { nextSkyMs: null };
  const sky = worldSky(skySource(body, clock), atMs, clock.TIME_SCALE);
  return {
    generation: { sky: powerSky(sky), sites },
    nextSkyMs: sites.some(s => s.stop === null) ? sky.spellEndsAt : null,
  };
}

/** One owner-only reading for the hand, site and forecast. Hold today's
 * orders and storage state fixed while the sky changes. */
export function privatePower(body: SkyBody, snap: {
  sealedMs?: number;
  rateInput: { generation?: Generation; planetMultiplier: number };
  rates: { storageU: number };
}, atMs: number, clock: SkyClock): PowerForecast {
  const inhabited = snap.rateInput.planetMultiplier > 0;
  const held = snap.sealedMs == null ? null : 'sealed';
  const sites = snap.rateInput.generation?.sites ?? [];
  return {
    day: powerDay(skySource(body, clock), atMs, clock.TIME_SCALE),
    placementStop: powerStop(held, inhabited, snap.rates.storageU),
    sites: sites.map(s => ({ ...s, stop: powerStop(held ?? s.stop, inhabited, snap.rates.storageU) })),
  };
}
