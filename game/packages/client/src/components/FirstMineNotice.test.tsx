/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-113 | docs/DESIGN_SYSTEM_APP.md §14.200 */
/** @verifies docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS, ORE_MINE_RECIPE, type BuildingKey, type OreCarrier,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { ReviewPanel, createOrder } from '../plans/DesignPress';
import { withStore } from '../testkit/fixtures';
import { CardHand } from './CardHand';
import { FirstMineNotice, firstMineText } from './FirstMineNotice';
import { LanguageScope } from '../i18n/session';

const need = BUILDINGS.mine.placementCost.ore!;
const world = (ore: number, buildings: { recipe: string | null; status: string }[] = []) => withStore({
  id: 'home', name: 'Kepler', tiles: 8, climate: 'temperate',
  stock: { ore: { amount: ore, ratePerDay: 0 }, silicon: { amount: 90, ratePerDay: 0 } },
  deposits: [], buildings: buildings.map((b) => ({ key: 'mine', level: 1, tileIndex: null, ...b })),
  tech: {
    available: Object.keys(BUILDINGS), maskAllowed: Object.keys(BUILDINGS),
    unlocked: ['mine', 'telescope'], maxLevel: {}, governingArchetypes: [],
  },
} as unknown as PlanetDetail);
const hauler: OreCarrier = {
  id: 'hauler', cargo: { ore: 3 }, dockedBodyId: null, hoverBodyId: null, mission: { destBodyId: 'home' },
};
const show = (props: Partial<Parameters<typeof FirstMineNotice>[0]> & { oreT: number }) =>
  renderToStaticMarkup(
    createElement(FirstMineNotice, { world: world(20), ships: [], ...props } as Parameters<typeof FirstMineNotice>[0]),
  );

describe('first mine notice', () => {
  it('gives the remaining ore, the live mine cost and what waits', () => {
    const html = show({ oreT: 15 });
    expect(html).toContain('Leaves 5 T of ore.');
    expect(html).toContain(`The first ore mine costs ${need} T and would have to wait.`);
    expect(html).toContain('role="note"');
    expect(html).not.toMatch(/role="(alert|dialog)"|<button/);
  });
  it('follows the language of the session', () => {
    const html = renderToStaticMarkup(createElement(LanguageScope, { lang: 'fr', children:
      createElement(FirstMineNotice, { world: world(20), ships: [], oreT: 15 }) }));
    expect(html).toContain('Laisse 5 T de minerai.');
  });
  it('can be named by the order button', () => {
    expect(show({ oreT: 15, id: 'order-note' })).toContain('id="order-note"');
  });
  it('renders nothing when the reserve holds, a mine exists or ore is on its way', () => {
    expect(show({ oreT: 20 - need })).toBe('');
    expect(show({ oreT: 0 })).toBe('');
    expect(show({ oreT: 15, world: world(20, [{ recipe: ORE_MINE_RECIPE, status: 'constructing' }]) })).toBe('');
    expect(show({ oreT: 15, ships: [hauler] })).toBe('');
  });
  it('still speaks for the ship that is taking the ore away', () => {
    const docked = { ...hauler, mission: null, dockedBodyId: 'home' };
    expect(show({ oreT: 15, ships: [docked] })).toBe('');
    expect(show({ oreT: 15, ships: [docked], loadingShipId: 'hauler' })).toContain('Loading leaves 5 T');
  });
  it('makes no claim before the world or the fleet has been read', () => {
    expect(show({ oreT: 15, world: undefined })).toBe('');
    expect(show({ oreT: 15, ships: undefined })).toBe('');
  });
});

describe('first mine wording', () => {
  const gap = { leavesT: 7.99, needsT: 8, research: false };
  it('rounds the remaining ore down so it never reads as enough', () => {
    expect(firstMineText(gap)).toContain('Leaves 7.9 T');
    expect(firstMineText(gap, { lang: 'fr' })).toContain('Laisse 7,9 T');
  });
  it('says that a mine under way would stop', () => {
    const rising = { leavesT: 2, needsT: 6.5, research: false, underWay: true as const };
    expect(firstMineText(rising)).toBe('Leaves 2 T of ore. The ore mine under way still has 6.5 T to take and would stop.');
    expect(firstMineText(rising, { lang: 'fr' })).toBe(
      'Laisse 2 T de minerai. La mine de minerai en chantier doit encore en prendre 6,5 T et s’arrêterait.');
  });
  it('names a distant world and the research in both languages', () => {
    const research = { ...gap, needsT: 23, research: true };
    expect(firstMineText(research, { place: 'Kepler' })).toBe(
      'Leaves 7.9 T of ore on Kepler. The first ore mine takes 23 T with its research and would have to wait.');
    expect(firstMineText(research, { lang: 'fr', place: 'Kepler', loading: true })).toBe(
      'Charger laisse 7,9 T de minerai sur Kepler. La première mine de minerai demande 23 T avec sa recherche et devrait attendre.');
  });
});

describe('order panels', () => {
  const hand = (ore: number, selected: BuildingKey | null = null, recipe: string | null = null) => {
    const html = renderToStaticMarkup(createElement(CardHand, {
      planet: world(ore), selectedCard: selected, selectedRecipe: recipe, lang: 'en',
      onAction: () => undefined, onResearch: () => undefined, onFleet: () => undefined,
    }));
    return (card: string) => html.split('<article').find((part) => part.includes(`data-plan="${card}"`)) ?? '';
  };
  it('keeps every order button of the hand enabled and tied to its notice', () => {
    const card = hand(BUILDINGS.telescope.placementCost.ore! + 1)('telescope');
    expect(card).toContain('aria-describedby=');
    expect(card).not.toContain('disabled');
  });
  // @verifies docs/BACKLOG.md#O1-74 | docs/DESIGN_SYSTEM_APP.md §14.128
  it('writes the tier of a building card with the French letter', () => {
    const html = renderToStaticMarkup(createElement(CardHand, {
      planet: world(BUILDINGS.telescope.placementCost.ore! + 1), selectedCard: null, selectedRecipe: null, lang: 'fr',
      onAction: () => undefined, onResearch: () => undefined, onFleet: () => undefined,
    }));
    expect(html).toContain(`N${BUILDINGS.telescope.tier} · `);
    expect(html).not.toMatch(/ls-card-tier">T\d/);
  });
  it('passes the plan review through unchanged when there is nothing to say', () => {
    const design = { key: 'plan_depot', label: 'Depot', image: '', hours: 1, materials: [{ key: 'ore', label: 'Ore', tons: 10 }] };
    const review = (ore: number) => renderToStaticMarkup(createElement(ReviewPanel, {
      locale: 'en', order: createOrder(design), designs: [design], sending: false,
      onConfirm: () => undefined, onReviewAgain: () => undefined, onCancel: () => undefined,
      outlook: (d) => createElement(FirstMineNotice, { world: world(ore), ships: [], oreT: d.materials[0]!.tons }),
    }));
    expect(review(12)).toContain('Leaves 2 T of ore.');
    expect(review(12)).toContain('Print one plan');
    expect(review(90)).not.toContain('first-mine-notice');
  });

  /** Every client file that sends an order able to debit ore from a world.
   * A new one has to be listed here together with its notice. */
  it('covers each panel that sends an ore order', () => {
    const panels = [
      'components/CardHand.tsx', 'components/TechTree.tsx', 'components/BuildingPanel.tsx',
      'components/panel/GearBlock.tsx', 'components/panel/HullBlock.tsx', 'components/panel/TransformationBlock.tsx', 'components/panel/MarketBlocks.tsx',
      'components/ProbeRack.tsx', 'components/CargoTransfer.tsx', 'plans/SpaceportPress.tsx',
      'scenes/PlanetView.tsx', 'scenes/GalaxyMap.tsx', 'recruit/RecruitDesk.tsx',
      'combat/Production.tsx', 'exchange/ExchangeDialog.tsx', 'programmes/Reviewed.tsx',
      'bourse/Approval.tsx', 'bourse/OptionReview.tsx', 'diplomacy/RescueTable.tsx',
    ];
    for (const file of panels)
      expect(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), file).toContain('<FirstMineNotice');
    for (const file of ['Port', 'MarketTerms', 'Liquidity', 'Proposals'])
      expect(readFileSync(new URL(`../exchange/${file}.tsx`, import.meta.url), 'utf8'), file).toMatch(/\bore: /);
  });
});
