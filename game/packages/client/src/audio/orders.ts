/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §3/5/10.99 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/** @spec docs/BACKLOG.md#O1 | docs/AUDIO_PLAN.md §8–10 | docs/DESIGN_SYSTEM_APP.md §14.19–14.20 | docs/ASSET_PIPELINE.md §10.7–10.8 | docs/DAT.md §14.3–14.4 | docs/MANUAL_PLAN.md §10 | docs/OVERHAUL.md §O6.11–O6.12 */
import { isActorSound, type ActorSound } from '@atg/shared';
import type { CueEvent } from './cueDirector';
type Receipt = { mood?: CueEvent; id?: string; actor?: ActorSound };
/** Only the local machine and activity category reach the mixer, never
 * user-entered names, orders, stock, message text or trade details. */
const channel = 'atg-receipt';
export function receipt(path: string, body: unknown): Receipt | null {
  const fields = typeof body === 'object' && body ? (body as Record<string, unknown>) : {};
  const parts = path.split('/');
  const command = parts.at(-1);
  if (
    !command ||
    ['preview', 'read', 'seen', 'quote', 'estimate'].includes(command) ||
    ['auth', 'test'].includes(parts[1] ?? '')
  )
    return null;
  const id = (value: unknown) => (typeof value === 'string' && value.length <= 64 ? value : undefined);
  const actor = (value: unknown) => (isActorSound(value) ? value : undefined);
  if (path === '/combat/orders') {
    const action = fields.action;
    const subject =
      id(fields.unitId) ??
      id(fields.shipId) ??
      (Array.isArray(fields.shipIds) ? id(fields.shipIds[0]) : undefined);
    const mood =
      action === 'attack' || action === 'raid' || action === 'unit_fire' || action === 'board'
        ? 'battle'
        : action === 'unit_build'
          ? 'work'
          : undefined;
    return { id: subject, mood, actor: actor(fields.key) };
  }
  if (parts[1] === 'planets' && parts[3] === 'probes' && command === 'send') return { actor: 'probe' };
  const trade =
    parts[1] === 'exchange' ||
    [
      'innate-trade',
      'innate-offers',
      'manual-offers',
      'auto-trade',
      'market-slot',
      'amm',
      'amm-liquidity',
      'amm-route',
    ].includes(command);
  const works =
    (parts[1] === 'planets' && command === 'ships') ||
    [
      'probes',
      'items',
      'levelup',
      'repair',
      'build',
      'demolish',
      'build-ship',
      'fabricate',
      'units',
      'nox',
      'install',
      'uninstall',
      'retool',
      'colonize',
    ].includes(command);
  const site = parts[1] === 'planets' && parts[3] === 'buildings';
  const subject =
    id(site ? parts[4] : parts[1] === 'ships' ? parts[2] : fields.shipId) ?? id(fields.hostId);
  if (!trade && !works && !subject) return null;
  const hull =
    typeof fields.category === 'string' && typeof fields.size === 'string'
      ? actor(fields.category + '_' + fields.size)
      : undefined;
  return {
    id: subject,
    mood: trade ? 'trade' : works ? 'work' : undefined,
    actor: command === 'probes' ? 'probe' : (actor(fields.building) ?? hull),
    // Only the accepting machine is heard. A read or refused purchase is silent here.
  };
}
export function acknowledge(path: string, body: unknown) {
  const detail = receipt(path, body);
  if (detail && typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent<Receipt>(channel, { detail }));
}
export function listenOrders(hear: (order: Receipt) => void) {
  const accept = (ev: Event) => {
    const detail = (ev as CustomEvent<Receipt>).detail;
    if (detail) hear(detail);
  };
  window.addEventListener(channel, accept);
  return () => window.removeEventListener(channel, accept);
}
