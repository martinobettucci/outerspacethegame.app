/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/DESIGN_SYSTEM_APP.md §14.159 | docs/MANUAL_PLAN.md §10.136 */
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ALL_BUILDING_KEYS, BUILDING_POSTS, GENERIC_MINE, emptyResidents, runsAlone, type BuildingKey, type Language, type ShiftInput } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { addressOf, characterName, postEffect, postRoles, postWords } from '../i18n/buildingPosts';
import { mountScreen } from '../testkit/liveScreen';
import { pressCheck } from '../testkit/pressCheck';
import { LanguageScope } from '../i18n/session';
import { BuildingPost, PostFigure, type PostPerson } from './BuildingPost';

const pilot: PostPerson = {
  id: '2ace76f1-0c1a-4f82-ac42-f5565878ab01', people: 'human', gender: 'she', face: 2, role: 'pilot',
  statRolls: { settler_risk_reduction: 0.18 }, rarity: 'rare',
};
const site = (key: BuildingKey, more: object = {}) =>
  ({ id: 'site', level: 1, status: 'active', key, ...more }) as PlanetBuilding;
const engineer: PostPerson = { ...pilot, role: 'engineer', statRolls: { industry_bonus: 0.3 } };
const shift: ShiftInput = {
  world: {
    planetMultiplier: 1, population: 2000, stocks: { food_1: 1, water: 1 }, deposits: { ore: 500 },
    residents: { ...emptyResidents(), human: { children: 0, actives: 2000, seniors: 0 } },
  },
  posts: [], services: [], repairs: [], storageBaseT: 500, depotBonusT: 200, actives: 2000, assigned: 35, attending: 0,
};
const world = { id: 'w', name: 'Sirius', buildings: [], climate: 'temperate', shift } as unknown as PlanetDetail;
const show = (lang: Language, building: PlanetBuilding, hand: PostPerson[] = []) => renderToStaticMarkup(
  <LanguageScope lang={lang}><BuildingPost building={building} world={world} hand={hand} refresh={async () => {}} /></LanguageScope>);

it('gives a roster short, stable names a player can type, without exposing identifiers', () => {
  const people = Array.from({ length: 512 }, (_, index) =>
    '2ace76f1-0c1a-4f82-ac42-' + index.toString(16).padStart(12, '0'));
  const names = people.map(characterName);
  expect(names).toEqual(people.map(characterName));
  expect(names.every((name) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(name) && name.length <= 16)).toBe(true);
  expect(new Set(names).size).toBeGreaterThan(500);
  for (const lang of ['fr', 'en'] as const) {
    expect(addressOf(lang, { key: 'spaceport', world: 'internal-id', name: null, tileIndex: null }))
      .not.toContain('internal-id');
  }
});

describe.each(['fr', 'en'] as const)('the building post · %s', (lang) => {
  it('offers no appointment to the separator and shows any permanent holder without a production bonus', () => {
    const mine = site('mine', { level: 3, recipe: GENERIC_MINE.recipe, workforce: 0 });
    expect(show(lang, mine, [engineer])).toBe('');
    const held = show(lang, { ...mine, holder: { ...engineer, supplied: true, bonus: 0 } });
    expect(held).toContain(characterName(engineer.id));
    expect(held).not.toContain('post-result');
    expect(held).not.toContain('30%');
    expect(addressOf(lang, { key: 'mine', genericMine: true, world: 'w', name: 'Sirius', tileIndex: 2 }))
      .toContain(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
    expect(held).not.toContain('<button');
  });
  const figure = (building: PlanetBuilding, person: PostPerson, input: ShiftInput, peers: PlanetBuilding[] = []) => renderToStaticMarkup(
    <LanguageScope lang={lang}><PostFigure building={building} person={person}
      world={{ ...world, shift: input, buildings: [building, ...peers] }} /></LanguageScope>);

  it('quotes the real output with the post on and off and distinguishes a trace and a stopped line', () => {
    const mine = site('mine', { recipe: 'extract:ore' });
    const input: ShiftInput = { ...shift, posts: [{ buildingId: mine.id, level: 1, key: mine.key,
      baseBatchesPerDay: 10, workforce: 35, runPct: 100, recipe: mine.recipe! }] };
    for (const postBonus of [0, 0.12]) {
      const reading = figure(mine, engineer, { ...input, posts: [{ ...input.posts[0]!, postBonus }] });
      expect(reading).toContain(lang === 'fr' ? '10 → 11,2' : '10 → 11.2');
    }
    expect(figure(mine, engineer, { ...input, world: { ...input.world, deposits: {} } })).toContain(postWords[lang].trace);
    expect(figure(mine, engineer, { ...input, posts: [{ ...input.posts[0]!, runPct: 0 }] })).toContain(postWords[lang].quiet);
    expect(figure({ ...mine, limiting: 'deposit_dry' }, engineer, input)).toContain(postWords[lang].dry);
  });

  it('adds only this depot’s tonnes and shows the actual total after staffing', () => {
    const input: ShiftInput = { ...shift, services: [{ id: 'site', level: 1, key: 'depot', workforce: 35 }] };
    expect(figure(site('depot'), engineer, input)).toContain('700 → 724 T');
    const weak = figure(site('depot'), engineer, { ...input, services: [{ ...input.services[0]!, workforce: 0 }] });
    expect(weak).not.toContain('700 → 724 T');
    expect(weak).toContain('→');
  });

  it('shows the fixed horizon plus the telescope reach and respects a stronger holder', () => {
    const scope = site('telescope', { service: { rate: 1 } });
    const peer = site('telescope', { id: 'peer', holder: { bonus: 0.12 } });
    const input: ShiftInput = { ...shift, services: [{ id: 'site', level: 1, key: 'telescope', workforce: 35 }] };
    expect(figure(scope, pilot, input)).toContain(lang === 'fr' ? '260 → 274,4 pc' : '260 → 274.4 pc');
    expect(figure(scope, pilot, input, [peer])).toContain(postWords[lang].unchanged);
  });

  it('keeps focus on Cancel and sends only the chosen identity after a deliberate confirmation', async () => {
    const refresh = vi.fn(async () => {});
    const reject = { ...pilot, role: 'merchant' as const };
    const screen = await mountScreen(<BuildingPost building={site('spaceport')} world={world}
      hand={[pilot, reject]} refresh={refresh} />, () => ({ body: { ok: true } }), lang);
    try {
      await screen.press(screen.all('.building-post summary')[0]!);
      const candidates = screen.all('.building-post__choice');
      expect(candidates).toHaveLength(1);
      const choice = candidates[0]!, name = characterName(pilot.id);
      expect(choice.textContent).toContain(name);
      await screen.press(choice);
      expect(screen.focused()).toBe(screen.find('.unlock-cancel'));
      expect(screen.find('.unlock-review').textContent).toContain(postWords[lang].fate(name));
      await screen.press(screen.find('.unlock-cancel'));
      expect(screen.orders()).toEqual([]);
      expect(screen.all('.unlock-review')).toHaveLength(0);
      await screen.press(choice);
      const field = screen.find('input'), confirm = screen.find('.unlock-confirm');
      await screen.press(confirm);
      expect(screen.orders()).toEqual([]);
      expect(confirm.getAttribute('aria-disabled')).toBe('true');
      await pressCheck(screen, field);
      expect(confirm.getAttribute('aria-disabled')).toBe('false');
      await pressCheck(screen, field);
      expect(confirm.getAttribute('aria-disabled')).toBe('true');
      await pressCheck(screen, field);
      expect(confirm.getAttribute('aria-disabled')).toBe('false');
      await screen.press(confirm);
      expect(screen.orders()).toEqual([{ method: 'POST', path: '/planets/w/buildings/site/post', body: { npcId: pilot.id } }]);
      expect(refresh).toHaveBeenCalledOnce();
      expect(screen.all('.unlock-review')).toHaveLength(0);
    } finally { await screen.close(); }
  });

  it('names each post, and leaves no block where there is none', () => {
    for (const key of ALL_BUILDING_KEYS) {
      const rule = BUILDING_POSTS[key];
      const text = show(lang, site(key));
      // Without a post there is nothing to fold: the block is absent.
      if (runsAlone(key) || !rule) expect(text).toBe('');
      else {
        expect(text).toContain(postRoles(lang, key));
        expect(text).toContain(postEffect(lang, rule.effect));
        expect(text).toContain(postWords[lang].none);
      }
    }
  });
  it('a spaceport accepts a pilot, never a merchant, even with a larger roll', () => {
    const merchant: PostPerson = { ...pilot, id: 'another', role: 'merchant', statRolls: { trade_bonus: 0.3 } };
    expect(show(lang, site('spaceport'), [merchant])).toContain(postWords[lang].none);
    expect(show(lang, site('spaceport'), [pilot, merchant])).toContain(postWords[lang].choose);
    expect(show(lang, site('spaceport', { status: 'constructing' }), [pilot])).not.toContain(postWords[lang].choose);
    expect(show(lang, site('spaceport', { condition: { abandoned: true } }), [pilot])).toContain(postWords[lang].inactive);
  });
  it('gives the same name and percentage before and after the choice, respecting punctuation', () => {
    const html = renderToStaticMarkup(<LanguageScope lang={lang}><PostFigure building={site('spaceport')}
      person={pilot} world={world} /></LanguageScope>);
    const held = show(lang, site('spaceport', { holder: { ...pilot, supplied: true, bonus: 0.072 } }));
    for (const rendered of [html, held]) {
      expect(rendered).toContain(characterName(pilot.id));
      expect(rendered).toContain('crew/human-pilot-she-2.webp');
      expect(rendered).toContain(lang === 'fr' ? '7,2\u00a0%' : '7.2%');
    }
    const where = addressOf(lang, { key: 'spaceport', world: 'w', name: 'Sirius', tileIndex: 5 });
    expect(where).toContain('Sirius');
    expect(where).toContain(postWords[lang].plot(6));
    expect(postWords[lang].lose(characterName(pilot.id))).toContain(characterName(pilot.id));
  });
  it('keeps an unsupplied holder in place and says why the bonus sleeps', () => {
    const idle = show(lang, site('spaceport', { holder: { ...pilot, people: 'forged', supplied: false, bonus: 0 } }), [pilot]);
    expect(idle).toContain(postWords[lang].asleep);
    expect(idle).not.toContain(postWords[lang].choose);
  });
});
