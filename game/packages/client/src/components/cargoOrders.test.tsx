/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ALL_BUILDING_KEYS, GEAR, HULLS, PLAN_DESIGNS, term, type BuildingKey, type ItemTicket,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, ShipView } from '../api';
import { CarrierBerth } from './CarrierBerth';
import { CODEX_SECTIONS } from '../codex/sections';
import { searchTopics } from '../codex/topics';
import SpaceportPress from '../plans/SpaceportPress';
import { BuildingPanel } from './BuildingPanel';
import { LanguageScope } from '../i18n/session';
import { readWorksite } from '../scenes/three/worksite/site';
import { fittingAdvice, removalAdvice, replacementNotice } from './fittingAdvice';

function panel(key: BuildingKey, level = 3, status: PlanetBuilding['status'] = 'active',
  fabricating: ItemTicket[] = [], lang: 'en' | 'fr' = 'en', privateFree = 50, probes?: PlanetDetail['probes']) {
  const building: PlanetBuilding = {
    key, id: key, level, status, tileIndex: 0, workforce: 0, runPct: 0, recipe: null, completesAt: null,
    effBatchesPerDay: null, workforceOptimal: 0, workforceU: null, limiting: null, landing: null,
    dwellHours: null, reservedForSelf: null, visibility: null, marketSlots: null,
  };
  const planet = {
    climate: 'temperate', tech: { unlocked: [...PLAN_DESIGNS], maskAllowed: [...PLAN_DESIGNS], maxLevel: {} },
  } as PlanetDetail;
  const idle = () => {};
  return renderToStaticMarkup(
    <LanguageScope lang={lang}><BuildingPanel lang={lang} bodyId="home" refresh={async () => {}} site={readWorksite(planet, building, 1)} building={building} scale={1} ore={0} repairBlocked={false}
      gearInventory={{ items: [], capacity: 50, privateFree, fabricating }}
      storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
      workforceAssignable={0} workforceAssigned={0} maxLevelBySeed={3} onApply={idle}
      onLocate={idle} onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle} probes={probes}
      colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }} onFabricate={idle}
      printDesk={key === 'spaceport' &&
        <SpaceportPress planet={planet} lang={lang} printing={false} order={async () => {}} />}
    /></LanguageScope>,
  );
}

// @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
it('gives the quota of the pad’s level and of the next one, from the shared table', () => {
  const read = (level: number, lang: 'en' | 'fr' = 'en') => /data-probe-levels="true">([^<]*)</u.exec(
    panel('probe_pad', level, 'active', [], lang, 50, { built: 0, capacity: 5, maxLevel: level as 1 | 2 | 3, nextAt: null }))?.[1];
  expect(read(1)).toBe('Level 1: 5 starts a game day, full staff. Level 2: 10.');
  expect(read(2)).toBe('Level 2: 10 starts a game day, full staff. Level 3: 15.');
  expect(read(3)).toBe('Level 3: 15 starts a game day, full staff.');
  expect(read(2, 'fr')).toBe('Niveau 2 : 10 départs par jour de jeu, équipe complète. Niveau 3 : 15.');
});

describe('Local fabrication orders', () => {
  const byName = new Map(Object.keys(GEAR).map((key) => [term('en', key), key]));
  it('renders every article once on its host, with plans in the port press', () => {
    const found: string[] = [];
    for (const host of ALL_BUILDING_KEYS) {
      const html = panel(host);
      const buttons = [...html.matchAll(/<button[^>]*aria-label="Fabricate ([^"]+)"[^>]*>/g)];
      for (const [markup] of buttons) expect(markup).not.toMatch(/disabled|hidden/);
      const keys = buttons.map(([, label]) => byName.get(label!) ?? label!);
      const plans = [...html.matchAll(/<option[^>]*value="(plan_[^"]+)"[^>]*>/g)].map(([, key]) => key!);
      if (host === 'spaceport') {
        expect(html).toMatch(/<select[^>]*class="ls-select design-press__select"[^>]*>/);
        expect(html).not.toMatch(/<select[^>]*class="ls-select design-press__select"[^>]*disabled/);
        expect(html).toMatch(/<button[^>]*>Review print<\/button>/);
      }
      // One line for each design. The world adds its level to what it prints.
      const expected = Object.values(GEAR).filter((d) => d.fabricator === host && (d.designLevel ?? 1) === 1);
      expect.soft(keys.sort(), host).toEqual(expected.filter((d) => !d.design).map((d) => d.key).sort());
      expect.soft(plans.sort(), host).toEqual(expected.filter((d) => d.design).map((d) => d.key).sort());
      found.push(...keys, ...plans);
    }
    expect(found.sort()).toEqual(Object.keys(GEAR).filter((k) => (GEAR[k]!.designLevel ?? 1) === 1).sort());
  });

  it('never announces an unbuilt recipe as an item in storage', () => {
    const empty = panel('shipyard');
    expect(empty).toContain('0/50');
    expect(empty).not.toMatch(/aria-label="Cargo L1, stored"/i);
    expect(empty).not.toMatch(/aria-label="Cargo L2, stored"/i);
  });

  it('shows only this host’s pending orders even for identical buildings', () => {
    const ticket = { id: 'one', hostId: 'warehouse', itemKey: 'cargo_netting', order: null,
      completesAt: '2026-03-01T10:00:00Z' };
    const another = { ...ticket, id: 'two', hostId: 'other-warehouse', itemKey: 'mooring_winch' };
    const local = panel('warehouse', 1, 'active', [ticket, another]);
    expect(local).toContain('Fabricating here');
    expect(local.match(/data-state="fabricating"/g)?.length).toBeGreaterThan(0);
    expect(local).toMatch(/cargo netting, fabricating/i);
    expect(local).not.toMatch(/mooring winch, fabricating/i);
    expect(panel('warehouse', 1, 'active', [another])).not.toContain('Fabricating here');
  });

  it('explains the level limit locally and hides orders on an inactive host', () => {
    const html = panel('warehouse', 1);
    expect(html).toMatch(/<button(?![^>]*disabled)[^>]*aria-label="Fabricate cargo netting"/);
    expect(html).toMatch(/<button(?=[^>]*disabled)[^>]*aria-label="Fabricate cargo netting enhanced"/);
    expect(html).toContain('Requires warehouse L3');
    expect(panel('warehouse', 3, 'constructing')).not.toContain('Fabricate cargo netting');
    for (const grade of [1, 2]) {
      const yard = panel('shipyard', 1);
      expect(yard).toContain('Fabricate cargo L' + grade);
      expect(yard).toContain('×' + (grade + 1));
    }
  });
});

describe('A full private room', () => {
  it('counts the private places only when they differ from the free places of the store', () => {
    expect(panel('shipyard')).not.toContain('Private places free');
    expect(panel('shipyard', 3, 'active', [], 'en', 20)).toMatch(/Private places free <b>20</);
  });
  it('keeps every order of the host visible but out of reach', () => {
    const html = panel('shipyard', 3, 'active', [], 'en', 0);
    const orders = [...html.matchAll(/<button[^>]*aria-label="Fabricate [^"]+"[^>]*>/g)];
    expect(orders.length).toBeGreaterThan(0);
    for (const [markup] of orders) expect(markup).toMatch(/disabled/);
  });
});

describe('Fitting desk', () => {
  const ship = { hullCategory: 'cargo', hullSize: 'm', accessories: [], upgrades: {} } as unknown as ShipView;
  it('offers mountable port fittings, including enhanced ones, and keeps freight out', () => {
    for (const def of Object.values(GEAR).filter((d) => d.fabricator === 'spaceport')) {
      if (def.freightOnly) expect(fittingAdvice(ship, def), def.key).toBeTruthy();
      else expect(fittingAdvice(ship, def), def.key).toBeNull();
    }
  });
  it('warns about the consumed grade before installing from a carrier', () => {
    const guest = { ...ship, followShipId: 'host', status: 'docked', settlers: 0, upgrades: { cargo: 1 } } as ShipView;
    const host = { id: 'host', status: 'idle',
      crusader: { docks: { s: 0, m: 1, l: 0 }, items: { cargo_l2: 1 } } } as unknown as ShipView;
    const html = renderToStaticMarkup(
      <CarrierBerth ship={guest} fleet={[guest, host]} bodies={[]} scale={1} openHull={() => {}}
        refresh={async () => {}} feedback={() => {}} />,
    );
    expect(html).toContain('consumes the mounted cargo L1');
  });
  it('distinguishes hull category from an empty cargo slot', () => {
    expect(fittingAdvice(ship, GEAR.cargo_l1)).toBeNull();
    for (const hull of Object.values(HULLS).filter((h) => h.category !== 'cargo' && h.slots.cargo > 0)) {
      expect(fittingAdvice({ ...ship, hullCategory: hull.category, hullSize: hull.size }, GEAR.cargo_l2))
        .toMatch(/cargo hull/i);
    }
    expect(fittingAdvice({ ...ship, upgrades: { cargo: 1 } }, GEAR.cargo_l2)).toBeNull();
    expect(fittingAdvice({ ...ship, upgrades: { cargo: 2 } }, GEAR.cargo_l1)).toMatch(/equal or higher/i);
  });
  it('explains which manifest must be unloaded and only offers removable fittings', () => {
    const loaded = { ...ship, cargo: { ore: 3.2, water: 0.1 }, itemCargo: ['claim_rig'], vehicleContainers: 1,
      upgrades: { cargo: 1, engine: 2 }, conversions: {} };
    expect(removalAdvice(loaded, GEAR.engine_l2!)).toBeNull();
    expect(removalAdvice(loaded, GEAR.cargo_l1!)).toEqual({
      containers: 6, reason: 'Unload cargo first. The manifest uses 7 containers and the remaining hold fits 6.',
    });
    expect(removalAdvice({ ...loaded, vehicleContainers: 0 }, GEAR.cargo_l1!)).toEqual({ containers: 6, reason: null });
    expect(removalAdvice({ ...loaded, accessories: ['cargo_netting'] }, GEAR.cargo_netting!))
      .toEqual({ containers: 12, reason: null });
  });
  it('finds the relevant Codex chapters using visible controls and fitting names', () => {
    for (const [query, chapter] of [
      ['gear fabrication', 'buildings'], ['fabricate', 'buildings'], ['hold extension', 'cargo'],
      ['cargo netting', 'cargo'], ['docking clamps', 'gear'], ['kedge winch', 'gear'],
    ] as const) {
      expect.soft(searchTopics(CODEX_SECTIONS, query, 'en')[0]?.id, query).toBe(chapter);
    }
  });

  it('teaches the order path, grade trade-off and live box counts on the same screen', () => {
    function manual(id: string) {
      const { Body } = CODEX_SECTIONS.find((s) => s.id === id)!;
      return renderToStaticMarkup(<Body planetId={null} />);
    }
    expect(manual('gear')).toContain('Fabricate');
    expect(manual('gear')).toMatch(/consumes|consumed/);
    const cargo = manual('cargo');
    for (const counts of ['3 → 6 → 9', '6 → 12 → 18', '24 → 48 → 72']) expect(cargo).toContain(counts);
    expect(cargo).toMatch(/netting/i);
    expect(cargo).toMatch(/unload/i);
  });
  it('says the same thing in French, from the order to the refit', () => {
    const yard = panel('shipyard', 3, 'active', [], 'fr');
    expect(yard).toContain('aria-label="Fabriquer extension de soute N1"');
    expect(yard).toContain('Soute d’origine ×3 avant le filet');
    expect(yard).not.toMatch(/Fabricate|Cargo hulls only|h base/);
    expect(panel('warehouse', 1, 'active', [], 'fr')).toContain('Exige entrepôt N3');
    const loaded = { ...ship, cargo: { ore: 3.2, water: 0.1 }, itemCargo: ['claim_rig'], vehicleContainers: 1,
      upgrades: { cargo: 1 }, conversions: {} } as unknown as ShipView;
    expect(removalAdvice(loaded, GEAR.cargo_l1!, 'fr')?.reason)
      .toBe('Déchargez d’abord la soute. La cargaison occupe 7 conteneurs et la soute restante en accepte 6.');
    expect(replacementNotice(loaded, GEAR.cargo_l2, 'fr')).toBe('Ce montage consomme l’équipement en place · soute N1.');
    expect(fittingAdvice({ ...ship, hullCategory: 'civil', hullSize: 'l' }, GEAR.cargo_l1, 'fr')).toMatch(/coque cargo/);
    const chapter = (id: string) => {
      const { Body } = CODEX_SECTIONS.find((s) => s.id === id)!;
      return renderToStaticMarkup(<LanguageScope lang="fr"><Body planetId={null} /></LanguageScope>);
    };
    expect(chapter('buildings') + chapter('gear')).toContain('Fabriquer');
    for (const counts of ['3 → 6 → 9', '6 → 12 → 18', '24 → 48 → 72']) expect(chapter('cargo')).toContain(counts);
    expect(searchTopics(CODEX_SECTIONS, 'extension de soute', 'fr')[0]?.id).toBe('cargo');
  });
});
