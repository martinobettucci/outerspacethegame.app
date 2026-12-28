/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import type { GalaxyBody } from '../api';
import { settlementLook, type SurfaceWorld } from '../scenes/settlement';
import type { GateState } from '../scenes/three/gate';
import { detailAt } from './aimMix';
import type { Emission } from './listeningDesk';

type Place = { x: number; y: number };
type Deck = { demand: number; engines: number; centre: Place };
type Town = Pick<SurfaceWorld, 'id' | 'population' | 'tiles' | 'colonizedAt' | 'buildings'> &
  { hibernation?: { mode: string } | null };

function near(id: string, clip: 'gate' | 'dome' | 'orbital', at: Place, power: number, zoom?: number): Emission[] {
  const weight = zoom === undefined ? 1 : detailAt(at.x, at.y, zoom);
  return weight > 0 && power > 0 ? [{ ...at, id, clip, power, motor: power, weight,
    selected: zoom === undefined, rate: .74 + .26 * power }] : [];
}

/** The coil never grants passage on a predicted date. Use the state of
 * the actual model, including its ignition in the inspection window. */
export function gateNoise(id: string, state: GateState, at: Place, zoom?: number, ignition = 1) {
  const load = state === 'active' ? .86 : state === 'charging' ? .4 : 0;
  return near(id + '.ring', 'gate', at, load * ignition, zoom);
}

export function chartDeck(body: Pick<GalaxyBody, 'id' | 'artificial' | 'annihilated' | 'owned' | 'ownerId'>,
  centre: Place, zoom: number) {
  return body.artificial && !body.annihilated && (body.owned || body.ownerId)
    ? near(body.id + '.deck', 'orbital', centre, .72, zoom) : [];
}

/** The deck uses exactly the two readings of the platform animation. */
export function settlementNoise(world: Town, dome: Place | null, deck: Deck | null, zoom: number) {
  const sources: Emission[] = [];
  if (world.hibernation?.mode === 'sealed') return sources;
  if (dome && settlementLook(world) === 'living')
    sources.push(...near(world.id + '.dome', 'dome', dome, .52, zoom));
  if (deck) sources.push(...near(world.id + '.deck', 'orbital', deck.centre, Math.max(deck.demand, deck.engines), zoom));
  return sources;
}
