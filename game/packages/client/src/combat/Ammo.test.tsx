/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
/** @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/DESIGN_SYSTEM_APP.md §14.152 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CombatBoard, GroundAmmo, UnitKey } from '@atg/shared';
import { mountScreen } from '../testkit/liveScreen';
import { EngagementWatch } from './fleet/EngagementWatch';
import { AmmoLine, AmmoReadout, AmmoTag, shotBill } from './Ammo';

let screen: Awaited<ReturnType<typeof mountScreen>> | null = null;
afterEach(async () => {
  await screen?.close();
  screen = null;
});
const read = async (node: React.ReactElement) => {
  await screen?.close();
  screen = await mountScreen(<div className="probe">{node}</div>);
  return screen.all('.probe')[0]!.textContent!.replace(/\s/gu, ' ');
};
const panel = (ammo: GroundAmmo, kind: UnitKey = 'turret_light', level = 1) =>
  read(<AmmoReadout kind={kind} level={level} ammo={ammo} />);

describe('The ammunition of one unit (O4.25)', () => {
  it('says the power now, the next shot, the material that raises it and the shots left', async () => {
    const shown = await panel({ power: 0.75, shots: 12, atPower: 5,
      missing: { resource: 'steel_l', power: 1, tons: 0.04 } });
    expect(shown).toContain('Fire at 75%');
    expect(shown).toContain('Next shot: 0.4 T ore, 0.1 T carbon');
    expect(shown).toContain('Add 0.04 T of light steel for full fire.');
    expect(shown).toContain('12 shots left, 5 of them at 75%');
  });

  it('names both materials when ore is all that the store holds', async () => {
    const shown = await panel({ power: 0.5, shots: 3, atPower: 3,
      missing: { resource: 'carbon', power: 0.75, tons: 0.1 } });
    expect(shown).toContain('Next shot: 0.4 T ore');
    expect(shown).toContain('Add 0.1 T of carbon for 75% fire. Light steel gives full fire.');
    expect(shown).toContain('3 shots left');
    expect(shown).not.toContain('of them');
  });

  it('says that a unit without ore does not fire, and how much ore it asks', async () => {
    const shown = await panel({ power: 0, shots: 0, atPower: 0,
      missing: { resource: 'ore', power: 0.5, tons: 0.25 } });
    expect(shown).toContain('No ore: this unit does not fire');
    expect(shown).toContain('Add 0.25 T of ore to fire.');
    expect(shown).not.toContain('Next shot');
    expect(screen!.all('.probe [data-risk]').length).toBeGreaterThan(0);
  });

  it('tells an allied guest the share and the material, never a figure of the store', async () => {
    const shown = await panel({ power: 0.75, missing: { resource: 'steel_l', power: 1 } });
    expect(shown).toContain('Light steel is missing for full fire.');
    expect(shown).not.toMatch(/shots left|Add /u);
    expect(await panel({ power: 0, missing: { resource: 'ore', power: 0.5 } }))
      .toContain('Ore is missing to fire.');
  });

  it('reads in one line above a battle, and prints a bill in the order of the goods', async () => {
    const shown = await read(<AmmoLine kind="turret_light"
      ammo={{ power: 1, shots: 8, atPower: 8, missing: null }} />);
    expect(shown).toBe('Full fire · 8 shots left');
    expect(shotBill('fr', { steel_l: 0.1, ore: 0.4 }).replace(/\s/gu, ' ')).toBe('0,4 T minerai, 0,1 T acier léger');
  });

  it('keeps a list short: nothing at full fire, the share or the lack below', async () => {
    expect(await read(<AmmoTag ammo={{ power: 1, missing: null }} />)).toBe('');
    expect(await read(<AmmoTag ammo={{ power: 0.5, missing: null }} />)).toBe('Fire at 50%');
    expect(await read(<AmmoTag ammo={{ power: 0, missing: null }} />)).toBe('No ore');
    expect(await read(<AmmoTag ammo={undefined} />)).toBe('');
  });
});

vi.mock('../state', () => ({ useAppState: () => ({ setView() {} }) }));
// Keep the real watch and both banks. The silent stage still receives
// the same listener as the battle view.
const audio = vi.hoisted(() => ({ manager: { listener: {} } }));
const stage = vi.hoisted(() => vi.fn((..._args: unknown[]) => ({
  pose() {}, update() {}, roster() {}, dispose() {},
})));
vi.mock('../audio/useAudio', () => ({ useAudio: () => audio }));
vi.mock('./fleet/fleetStage', () => ({ fleetStage: stage }));

describe.each(['en', 'fr'] as const)('the opening watch · %s', (lang) => {
  it.each([1, 3600])('reads the selected gun before the map and only its disclosed figures at ×%i', async timeScale => {
    const nowMs = Date.now();
    const board: CombatBoard = {
      nowMs, timeScale, shieldUntil: 0, shieldVoided: false, primary: null,
      receivedToday: 0, militaryAuthority: false, ships: [], contacts: [], worlds: [],
      targets: [], operations: [], harvesting: [],
      battles: [{
        id: 'fire', mode: 'screen', side: 'attack', round: 1, nextAt: nowMs + 60000,
        world: { id: 'bank', name: 'Velix', altitude: 'hover' }, ready: 'a',
        ships: [], contacts: [], targets: [], ground: [
          { id: 'a', key: 'turret_light', level: 1, hp: 100, ready: true,
            ammo: { power: 1, shots: 8, atPower: 8, missing: null } },
          { id: 'b', key: 'turret_light', level: 1, hp: 100, ready: false },
        ],
      }],
    };
    stage.mockClear();
    screen = await mountScreen(<EngagementWatch board={board} controls={{ busy: false, send() {}, confirm() {} }} />,
      undefined, lang);
    expect(stage.mock.calls[0]?.at(-1)).toBe(audio.manager.listener);
    const line = '[data-testid="ammunition-line"]';
    const order = screen.all(line + ', .fw-field, .fw-log');
    expect(order.map(node => node.getAttribute('data-testid') ?? node.className))
      .toEqual(['ammunition-line', 'fw-field', 'fw-log']);
    expect(order[0]!.textContent).toBe(lang === 'fr' ? 'Plein feu · 8 tirs possibles' : 'Full fire · 8 shots left');
    await screen.press(screen.all('.fw-bank.own .fw-hull')[1]!);
    expect(screen.all(line)).toHaveLength(0);
    await screen.press(screen.all('.fw-bank.own .fw-hull')[0]!);
    expect(screen.all(line)).toHaveLength(1);
    expect(screen.orders()).toEqual([]);
  });
});
