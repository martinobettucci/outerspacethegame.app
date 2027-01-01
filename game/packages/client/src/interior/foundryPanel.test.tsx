/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
import { siteQuote } from '@atg/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkReading } from '../api';
import { BuildingPanel } from '../components/BuildingPanel';
import { BuildingPost } from '../components/BuildingPost';
import { readWorksite } from '../scenes/three/worksite/site';
import { building, unlocked, world } from '../stockUses/world.fixture';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { patterns } from './foundry';
import { interiorLabels } from '../i18n/interiorLabels';
import { InteriorView } from './InteriorView';
import { roomPlan } from './roomPlan';
import * as picture from './scene';
import { objectName, roomLine } from './signs';
import { showDesk } from './useInterior';
import * as sound from './useRoomSound';

let screen: LiveScreen;
afterEach(async () => { await screen?.close(); vi.restoreAllMocks(); });

/** Exercise the actual folds, recipes, duty field and works account. A
 * visit is still safe with a locked study or without a free place. */
describe.each(['en', 'fr'] as const)('the controls mounted in the foundry panel in %s', lang => {
  function reading(studied = true) {
    const site = building('weapon_foundry', { workforce: 42, workforceOptimal: 60,
      condition: { ...siteQuote(1, 1, false), revision: 1, incidentAt: 1, abandoned: false, repairDueAt: null } });
    const order: WorkReading = {
      id: 'barrel', kind: 'item', state: 'suspended', doneMs: 12000, totalMs: 24000,
      subject: { store: 'world', name: 'weapon_l2', hostId: site.id }, asOf: new Date().toISOString(),
      price: { steel_l: 60, fuel_cells: 15 }, taken: { steel_l: 30, fuel_cells: 7.5 },
      prepaid: false, waitingFor: [], perDay: {}, stop: null, endsAt: null, returns: {},
    };
    const tech = studied ? unlocked(site.key, 'gear_salvo_router') : unlocked(site.key);
    const planet = world({ buildings: [site], planet: { orders: [order], peoples: {
      counts: { human: { actives: 420 }, forged: { actives: 100 }, vess: { actives: 80 } },
      forged: { awake: 100, standby: 0 },
    } }, tech });
    return { site, planet };
  }

  async function visit(studied = true, free = 5) {
    const { site, planet } = reading(studied);
    const send = vi.fn(), refresh = async () => {};
    screen = await mountScreen(<BuildingPanel lang={lang} bodyId={planet.id} refresh={refresh} world={planet}
      site={readWorksite(planet, site, 1)} building={site} scale={1} ore={1e6} repairBlocked={false}
      gearInventory={{ items: [], capacity: 5, privateFree: free, fabricating: [] }}
      storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
      workforceAssignable={100} workforceAssigned={42} maxLevelBySeed={3} onApply={send} onLocate={send}
      onRepair={send} onLevelUp={send} onDemolish={send} onClose={send} onFabricate={send} onStudy={send}
      post={<BuildingPost building={site} world={planet} hand={[]} refresh={refresh} />}
      openDefense={send} />, undefined, lang);
    const panel = screen.all('.ls-building-panel')[0] as unknown as HTMLElement;
    const reach = (desk: Parameters<typeof showDesk>[1], block: string, item?: string) => {
      const details = panel.querySelector<HTMLDetailsElement>('[data-block=' + block + ']')!;
      details.open = false;
      expect(showDesk(panel, desk, item)).toBe(true);
      expect(details.open).toBe(true);
      expect(screen.focused().closest('[data-block]')).toBe(details);
      expect(send).not.toHaveBeenCalled();
      expect(screen.orders()).toEqual([]);
      return screen.focused();
    };
    return { reach, panel };
  }

  it('offers the same named controls and stocks in the backup list, with one live status', async () => {
    const { site, planet } = reading(), gear = { items: [], capacity: 5, privateFree: 5, fabricating: [] };
    const plan = roomPlan({ building: site, planet, gear, craft: null, vehicles: null });
    const leave = vi.fn(), order = vi.fn(), visit = vi.fn();
    const room = { open: true, folded: false, fold: visit, leave, quit: visit, order,
      panel: { inside: true, enter: visit, leave, request: null, forget: visit } };
    const fail = new Error('No graphics');
    vi.spyOn(sound, 'useRoomSound').mockReturnValue({ current: null });
    vi.spyOn(picture, 'loadScene').mockRejectedValue(fail);
    const report = vi.spyOn(console, 'warn').mockImplementation(() => {});
    screen = await mountScreen(<InteriorView building={site} planet={planet} gear={gear} craft={null}
      room={room} site={readWorksite(planet, site, 1)} command={visit} people={visit} sales={visit}
      chart={visit} defend={visit} study={visit} />, undefined, lang);
    const t = interiorLabels[lang];
    expect(report).toHaveBeenCalledWith(expect.any(String), fail);
    expect(screen.focused().getAttribute('aria-label')).toBe(t.leave);
    expect(screen.all('.room-list ul')[0]?.getAttribute('aria-label')).toBe(t.objects);
    const list = screen.all('.room-list li button');
    expect(list.map(key => key.textContent)).toEqual(plan.objects.map(o => objectName(o, lang)));
    expect(plan.objects.filter(o => o.kind === 'bulk')).toHaveLength(4);
    expect(screen.all('.room-plate [role=status]').map(p => p.textContent)).toEqual([
      (lang === 'en' ? 'L1' : 'N1') + ' · ' + roomLine(plan, lang),
    ]);
    for (const [i, o] of plan.objects.entries()) {
      if (o.action?.open !== 'desk') continue;
      await screen.press(list[i]!);
      expect(order).toHaveBeenLastCalledWith(o.action.desk, o.action.item, o.action.vehicle);
    }
    expect(visit).not.toHaveBeenCalled();
    expect(screen.orders()).toEqual([]);
  });

  it('unfolds the relevant block, with focus on the number, order, post or selected article', async () => {
    const { reach, panel } = await visit();
    expect(reach('shift', 'shift').matches('[data-room-desk=shift] input[type=number]')).toBe(true);
    expect(reach('works', 'works').closest('[data-order=item]')).not.toBeNull();
    expect(reach('post', 'post').matches('summary')).toBe(true);
    expect(reach('garrison', 'garrison').matches('button')).toBe(true);
    reach('integrity', 'integrity');
    expect(panel.querySelector('[data-block=change] button[data-room-desk=level]:not(:disabled)')).not.toBeNull();
    for (const { key } of patterns) {
      const held = reach('bench', 'gear', key);
      expect(held.hasAttribute('data-use-key')).toBe(true);
      expect(held.closest('[data-use-target]')?.getAttribute('data-use-target')).toBe('make:' + key);
    }
  });

  it('reaches the study when the router is still to be learnt', async () => {
    const { reach } = await visit(false);
    expect(reach('bench', 'gear', 'salvo_router').hasAttribute('data-study')).toBe(true);
  });

  it('leaves the order disabled when the store is full', async () => {
    const { reach, panel } = await visit(true, 0);
    reach('bench', 'gear', 'weapon_l2');
    expect(panel.querySelector('[data-use-target="make:weapon_l2"] [data-use-key]:disabled')).not.toBeNull();
  });
});
