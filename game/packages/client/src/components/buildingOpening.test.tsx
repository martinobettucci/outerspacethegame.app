/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
import { describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { DurationProvider } from '../hooks/durations';
import { readWorksite } from '../scenes/three/worksite/site';
import { mountScreen } from '../testkit/liveScreen';
import { BuildingPanel } from './BuildingPanel';

describe.each(['en', 'fr'] as const)('opening a building · %s', lang => {
  it.each([1, 3600])('puts stage, bars and live progress directly under the name at ×%i', async scale => {
    const idle = () => {};
    const screen = await mountScreen(() => {
      // Ten hours in the game. Both clocks open on the same instant of the works.
      const now = Date.now(), span = 10 * 3_600_000 / scale;
      const building = {
        id: 'a', key: 'waterworks', level: 1, recipe: null, tileIndex: 6, status: 'constructing',
        workforce: 0, workforceOptimal: 0, workforceU: null,
        startedAt: new Date(now - .439 * span).toISOString(),
        completesAt: new Date(now + .561 * span).toISOString(),
      } as PlanetBuilding;
      const world = { id: 'home', name: 'W', population: 100, popCap: 200, planetEfficiency: 1,
        climate: 'temperate', machining: [], buildings: [building] } as unknown as PlanetDetail;
      const reading = readWorksite(world, building, scale);
      return (
        <DurationProvider value={scale}>
          <BuildingPanel lang={lang} site={reading} building={reading.building} scale={scale}
            bodyId="home" refresh={async () => {}} ore={0} repairBlocked={false}
            gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
            storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
            workforceAssignable={100} workforceAssigned={0} maxLevelBySeed={3} onApply={idle}
            onLocate={idle} onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
            colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
            onFabricate={idle} onStudy={idle} onBuildShip={idle} />
        </DurationProvider>
      );
    }, undefined, lang);
    try {
      const [panel] = screen.all('.ls-building-panel');
      const [header, first] = panel!.children;
      expect(header!.localName).toBe('header');
      expect(first!.getAttribute('data-block')).toBe('works');
      expect(first!.open).toBe(true);
      expect(first!.querySelectorAll('[data-state=now]')).toHaveLength(1);
      expect(first!.textContent).toContain(lang === 'fr' ? 'Étape 2 sur 4 · Structure' : 'Stage 2 of 4 · Structure');
      const progress = () => first!.querySelector('.site-stage__share')?.textContent.replace(/\s/gu, ' ');
      expect(progress()).toBe(lang === 'fr' ? '43 %' : '43%');
      await screen.wait(1_000);
      const built = scale === 1 ? '43' : '53';
      expect(progress()).toBe(built + (lang === 'fr' ? ' %' : '%'));
      expect(screen.all('.site-stage')).toHaveLength(1);
      expect(screen.orders()).toEqual([]);
    } finally {
      await screen.close();
    }
  });
});
