/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-60 | docs/GAME_BOOK.md §§9, 18 | docs/DESIGN_GUIDE.md §5 | docs/DESIGN_SYSTEM_APP.md §14.94 | docs/MANUAL_PLAN.md §10.76 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { ALL_RESOURCE_IDS, ALL_TECH_KEYS, purposeOf, TECH_NODES, type TechNodeKey } from '@atg/shared';
import type { PlanetDetail } from '../api';
import { withStore } from '../testkit/fixtures';
import { mountScreen } from '../testkit/liveScreen';
import { TechTree } from '../components/TechTree';
import { UnlockReview } from './UnlockReview';

const world = (over: object = {}, tech: object = {}) =>
  withStore({
    id: 'home', name: 'Aube', climate: 'temperate', tiles: 4, buildings: [], deposits: [], hibernation: null,
    civil: { projects: {}, cycle: null },
    colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
    stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 1000, ratePerDay: 0 }])),
    tech: { available: ALL_TECH_KEYS, maskAllowed: ALL_TECH_KEYS, unlocked: ['mine', 'depot'], maxLevel: {}, ...tech },
    ...over,
  } as unknown as PlanetDetail);

let screen: Awaited<ReturnType<typeof mountScreen>>;
afterEach(() => screen?.close());
let show: (next: PlanetDetail) => void;

async function open(props: { node?: TechNodeKey; first?: PlanetDetail; withPlan?: boolean; pay?: () => Promise<void> } = {}) {
  const pay = vi.fn(props.pay ?? (async () => {}));
  const close = vi.fn();
  function Bench() {
    const [now, set] = useState(props.first ?? world());
    show = set;
    return <UnlockReview world={now} node={props.node ?? 'workshop'} withPlan={props.withPlan} pay={pay} close={close} />;
  }
  screen = await mountScreen(<Bench />);
  return { pay, close };
}
const confirm = () => screen.all('.unlock-confirm')[0]!;
const words = (selector: string) => (screen.all(selector)[0]?.textContent ?? '').replace(/\s/gu, ' ');

describe('UnlockReview', () => {
  it.each(['prefabrication_1', 'prefabrication_2', 'prefabrication_3'] as const)(
    'explains %s as a cumulative study without a second order', async node => {
      const first = world({}, { unlocked: [...TECH_NODES[node].prerequisites] });
      const { pay } = await open({ first, node });
      const gain = Number(node.at(-1)) * 5;
      expect(words('[data-part=about]')).toContain(gain + '% in total');
      expect(words('[data-part=grant]')).toContain('takes effect at once on Aube');
      expect(screen.all('[data-part=build], [data-part=site]')).toHaveLength(0);
      expect(words('.unlock-review')).not.toMatch(/colonizer|spaceport|plot/i);
      await screen.speak('fr');
      expect(words('[data-part=about]')).toContain(gain + ' % au total');
      expect(words('.unlock-confirm')).toContain('Préfabrication');
      await screen.press(confirm());
      expect(pay).toHaveBeenCalledTimes(1);
    });
  it('shows all three savings in the technology chart', async () => {
    screen = await mountScreen(<TechTree planet={world()} onClose={() => {}} onUnlock={() => {}} />);
    for (const [rank, gain] of [['I', 5], ['II', 10], ['III', 15]] as const) {
      await screen.press(screen.find('button', new RegExp('^Prefabrication ' + rank + '\\b', 'i')));
      expect(words('.tech-dossier__description')).toContain(gain + '% in total');
    }
  });
  it('says what the thing is for and what it changes before its price (§14.139)', async () => {
    await open();
    const [about, price] = screen.all('[data-part="about"], [data-part="price"]');
    expect(about!.getAttribute('data-part')).toBe('about');
    expect(price!.getAttribute('data-part')).toBe('price');
    expect(about!.textContent).toContain(purposeOf('building', 'workshop', 'en'));
    expect(about!.textContent).toContain('Hull repaired a day');
    expect(about!.textContent).toContain('Colonizers are made at the spaceport.');
  });

  it('states the price on the button and pays nothing before it is pressed', async () => {
    const { pay, close } = await open();
    expect(words('.unlock-confirm')).toBe('Unlock Workshop · 30 T Ore, 10 T Silicon');
    expect(words('.unlock-review')).toContain('Only Aube learns to build Workshop, for good. Nothing is built yet.');
    expect(words('.unlock-review')).toContain('4 of 4 plots free.');
    await screen.press(screen.all('.unlock-cancel')[0]!);
    await screen.press(screen.all('.unlock-close')[0]!);
    expect(close).toHaveBeenCalledTimes(2);
    expect(pay).not.toHaveBeenCalled();
    await screen.speak('fr');
    expect(words('.unlock-confirm')).toBe('Débloquer Atelier · 30 T Minerai, 10 T Silicium');
    expect(words('.unlock-review')).toContain('4 emplacements libres sur 4.');
    expect(words('.unlock-review')).toContain('Seule la planète Aube apprend à construire');
  });

  it('pays once for two presses, and cannot be closed while the order is out', async () => {
    let settle = () => {};
    const { pay, close } = await open({ pay: () => new Promise<void>((done) => (settle = done)) });
    await screen.press(confirm());
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(words('.unlock-confirm')).toBe('Unlocking…');
    // The accepted order shows in the next reading before the answer arrives.
    await act(async () => show(world({}, { unlocked: ['mine', 'depot', 'workshop'] })));
    expect(words('.unlock-answer')).toBe('');
    await act(async () => settle());
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('keeps the window open on a refusal and words it in the active language', async () => {
    const { pay, close } = await open({
      pay: () => Promise.reject({ status: 409, error: 'insufficient_resources', message: '' }),
    });
    await screen.press(confirm());
    expect(words('.unlock-answer')).toBe('Insufficient resources. Check available stock.');
    await screen.speak('fr');
    expect(words('.unlock-answer')).toBe('Ressources insuffisantes. Vérifiez le stock disponible.');
    expect(close).not.toHaveBeenCalled();
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(2);
  });

  it('drops an unconfirmed answer once the world shows the unlock', async () => {
    const { pay } = await open({ pay: () => Promise.reject({ status: 0, error: 'unavailable', message: '' }) });
    await screen.press(confirm());
    expect(words('.unlock-answer')).toContain('Order unconfirmed.');
    await act(async () => show(world({}, { unlocked: ['mine', 'depot', 'workshop'] })));
    expect(words('.unlock-answer')).toBe('Already unlocked on this world. There is nothing to pay.');
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it('follows the stock, the price and the knowledge of the world while it is open', async () => {
    const { pay } = await open();
    await act(async () => show(world({}, { researchCostFactor: 0.5 })));
    expect(words('.unlock-confirm')).toBe('Unlock Workshop · 15 T Ore, 5 T Silicon');
    expect(words('.unlock-answer')).toContain('The price changed');
    await act(async () => show(world({ stock: { ore: { amount: 2 } } })));
    expect(words('.unlock-answer')).toBe('This world cannot pay for the unlock yet.');
    expect(words('.unlock-warning')).toContain('Building will have to wait, even after the unlock.');
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    await screen.press(confirm());
    await act(async () => show(world({}, { unlocked: ['workshop', 'mine'] })));
    expect(words('.unlock-answer')).toContain('Already unlocked on this world.');
    await screen.press(confirm());
    expect(pay).not.toHaveBeenCalled();
  });

  it('warns without blocking when no plot is free', async () => {
    const { pay } = await open({ first: world({ tiles: 0 }) });
    expect(words('.unlock-warning')).toContain('You can unlock it now, but not build it yet.');
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it('says that the plan is used up', async () => {
    const { pay } = await open({ withPlan: true, first: world({}, { plans: { workshop: 1 } }) });
    expect(words('.unlock-confirm')).toBe('Unlock Workshop · one plan');
    expect(words('.unlock-review')).toContain('The plan is used up. It does not come back.');
    expect(words('.unlock-plan')).toContain('none left here after this');
    await screen.press(confirm());
    expect(pay).toHaveBeenCalledTimes(1);
  });

  it('names the units and programmes it unlocks', async () => {
    await open({ node: 'colony_program' });
    expect(TECH_NODES.colony_program.kind).toBe('program');
    expect(words('.unlock-review')).toContain('one free colonizer on Aube');
    expect(words('.unlock-warning')).toContain('It needs an active spaceport.');
  });

  it('gives the focus back to the technology that was paid', async () => {
    function Chart() {
      const [now, set] = useState(world());
      return (
        <TechTree planet={now} onClose={() => {}}
          onUnlock={async () => set(world({}, { unlocked: ['mine', 'depot', 'workshop'] }))} />
      );
    }
    screen = await mountScreen(<Chart />);
    await screen.press(screen.find('button', /^Workshop,? tier/i));
    await screen.press(screen.all('.tech-dossier__unlock')[0]!);
    await screen.press(confirm());
    expect(screen.all('.unlock-review')).toHaveLength(0);
    expect(screen.all('.tech-dossier__unlock')[0]!.disabled).toBe(true);
    // The close key comes first in the window: a second Enter there would leave the chart.
    expect(screen.focused().getAttribute('aria-label')).toMatch(/^Workshop/);
  });
});
