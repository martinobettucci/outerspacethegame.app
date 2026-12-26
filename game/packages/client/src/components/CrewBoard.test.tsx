/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §3.2 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §3.2 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { hull } from '../testkit/fixtures';
import { CrewBoard } from './CrewBoard';

vi.mock('../state.tsx', () => ({
  useAppState: () => ({ me: { planets: [] }, setView: () => {} }),
}));
vi.mock('../audio/useAudio.tsx', () => ({ useAudio: () => ({ manager: { hail: () => {} } }) }));

let screen: LiveScreen;
afterEach(() => screen?.close());

const pilot = (people: string, drawn: number) => ({ id: people + 'pilot', people, gender: 'she', face: 1,
  role: 'pilot', rarity: 'rare', statRolls: { settler_risk_reduction: drawn },
  boundHostType: 'ship', boundHostId: 'ark', accountBoundUntil: null });

async function estimate(npcs: ReturnType<typeof pilot>[], standby: boolean) {
  const ark = hull({ id: 'ark', hullCategory: 'civil', hullSize: 'm', status: 'docked', dockedBodyId: 'home' });
  screen = await mountScreen(
    <CrewBoard ship={{ ...ark, survival: { ...ark.survival, standby } }} fleet={[]} refresh={() => {}} />,
    () => ({ body: { npcs } }),
  );
  await screen.press(screen.all('.crew-trigger')[0]!);
  return screen.all('.crew-estimate b')[0]!.textContent;
}

describe('the settler risk of the crew manifest', () => {
  it('takes off a sixth of each pilot draw', async () => {
    // 5 % − (12 % + 6 %) ÷ 6
    expect(await estimate([pilot('human', 0.12), pilot('vess', 0.06)], false)).toBe('2%');
  });

  it('counts nothing for a forged pilot on standby', async () => {
    // 5 % − 6 % ÷ 6
    expect(await estimate([pilot('forged', 0.12), pilot('human', 0.06)], true)).toBe('4%');
  });
});
