/** @spec docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM_APP.md §14.192 | docs/MANUAL_PLAN.md §10.170 */
/** @verifies docs/BACKLOG.md#O1-109 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.192 */
/** The player searches and filters the tree of one world. */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ACCESSORY_NODES, ALL_BUILDING_KEYS, ALL_RESOURCE_IDS, ALL_TECH_KEYS, TECH_NODES, titleTerm, type TechNodeKey,
} from '@atg/shared';
import type { PlanetDetail } from '../api';
import { mountScreen, type Found } from '../testkit/liveScreen';
import { TechTree } from './TechTree';

vi.mock('../engineering/ResearchDelivery', () => ({ Ledger: () => null }));

const world = (unlocked: TechNodeKey[]) => ({
  id: 'home', name: 'Aube', climate: 'temperate', tiles: 8, buildings: [], deposits: [], hibernation: null,
  colony: { issued: false, stored: 0, port: false, researched: false, cost: { ore: 5 } },
  stock: Object.fromEntries(ALL_RESOURCE_IDS.map((k) => [k, { amount: 900, ratePerDay: 0 }])),
  tech: {
    available: [...ALL_BUILDING_KEYS, ...ACCESSORY_NODES], maskAllowed: ALL_TECH_KEYS, unlocked, maxLevel: {},
    governingArchetypes: [],
  },
}) as unknown as PlanetDetail;

const counted = (kind: string) => ALL_TECH_KEYS.filter((key) =>
  (TECH_NODES[key].kind === 'program' ? 'study' : TECH_NODES[key].kind) === kind).length;

let screen: Awaited<ReturnType<typeof mountScreen>>;
let planet: PlanetDetail;
const onClose = vi.fn();
afterEach(async () => {
  await screen?.close();
  onClose.mockClear();
});

const open = async (lang: 'en' | 'fr' = 'en', unlocked: TechNodeKey[] = ['mine', 'workshop']) => {
  planet = world(unlocked);
  screen = await mountScreen((l) => <TechTree planet={planet} lang={l} onUnlock={() => {}} onClose={onClose} />,
    () => undefined, lang);
};
const one = (selector: string) => {
  const hit = screen.all(selector)[0];
  if (!hit) throw new Error('Not on the screen: ' + selector);
  return hit;
};
const text = (selector: string) => (screen.all(selector)[0]?.textContent ?? '').replace(/\s/gu, ' ');
const field = () => one('.tech-filter input');
const kindKey = (name: string) => screen.all('.tech-filter__kind').find((b) => b.textContent.includes(name))!;
const stateKey = (name: string) => screen.all('.tech-tree-legend button').find((b) => b.textContent === name)!;
const keys = () => screen.all('.tech-tree-node');
const names = () => keys().map((n) => n.querySelector('strong')!.textContent);
const key = (name: string) => keys().find((n) => n.querySelector('strong')!.textContent === name)!;
const keydown = async (target: Found, pressed: string) => {
  await act(async () => {
    target.dispatchEvent({ type: 'keydown', target, bubbles: true, defaultPrevented: false, key: pressed } as never);
  });
};

describe('the search and the filter of the tree', () => {
  it.each([
    ['en', 'Buildings', 'Units', 'Accessories', 'Studies'],
    ['fr', 'Bâtiments', 'Unités', 'Accessoires', 'Études'],
  ] as const)('shows the four kinds with their icon, name and number (%s)', async (lang, ...words) => {
    await open(lang);
    const shown = screen.all('.tech-filter__kind');
    expect(shown).toHaveLength(4);
    (['building', 'unit_card', 'accessory', 'study'] as const).forEach((kind, i) => {
      expect(shown[i]!.textContent).toBe(`${words[i]}${counted(kind)}`);
      expect(shown[i]!.querySelector('svg')).not.toBeNull();
      expect(shown[i]!.getAttribute('aria-pressed')).toBe('false');
    });
    expect(field().getAttribute('type')).toBe('search');
    expect(field().getAttribute('aria-label')).toBeTruthy();
  });

  it('says each fact once', async () => {
    await open();
    const whole = text('.tech-tree-layer');
    expect(whole).not.toContain('Global');
    expect(whole).not.toContain('deterministic map');
    expect(whole).not.toContain('topology');
    expect(whole).not.toContain('T0 roots');
    expect(screen.all('.tech-tree-counts span')).toHaveLength(2);
    expect(screen.all('.tech-tree-tier')).toHaveLength(6);
  });

  it.each([
    ['fr', 'Atelier', 'Prérequis manquant', 'Débloquez d’abord les technologies qui y mènent.'],
    ['en', 'Mine', 'Protocol Unlocked', 'This protocol is permanently known on this world.'],
  ] as const)('writes the state of the open file once, on its key (%s)', async (lang, name, word, why) => {
    await open(lang, name === 'Mine' ? ['mine'] : []);
    await screen.press(key(name));
    expect(text('.tech-dossier__status')).toBe(why);
    expect(text('.tech-dossier__unlock')).toBe(word);
    expect(screen.all('.tech-dossier__status strong')).toHaveLength(0);
  });

  it('keeps the held kinds and gives them back', async () => {
    await open();
    await screen.press(kindKey('Units'));
    expect(kindKey('Units').getAttribute('aria-pressed')).toBe('true');
    expect(keys()).toHaveLength(counted('unit_card'));
    await screen.press(kindKey('Studies'));
    expect(keys()).toHaveLength(counted('unit_card') + counted('study'));
    await screen.press(kindKey('Units'));
    await screen.press(kindKey('Studies'));
    expect(keys()).toHaveLength(ALL_TECH_KEYS.length);
  });

  it('filters by a state of the legend, and follows the world as it changes', async () => {
    await open();
    expect(stateKey('Unlocked').getAttribute('aria-pressed')).toBe('false');
    await screen.press(stateKey('Unlocked'));
    expect(stateKey('Unlocked').getAttribute('aria-pressed')).toBe('true');
    expect(names().sort()).toEqual(['Mine', 'Workshop']);
    expect(text('.tech-filter__count')).toBe('2 technologies');
    planet = world(['mine', 'workshop', 'depot']);
    await screen.speak('en');
    expect(names().sort()).toEqual(['Depot', 'Mine', 'Workshop']);
    expect(text('.tech-filter__count')).toBe('3 technologies');
  });

  it.each([['en', 'sunlight', 'Solar field', '1 technology'], ['fr', 'GRACE AU SOLEIL', 'Champ solaire', '1 technologie']] as const)(
    'searches the names and the sentences and announces the number (%s)', async (lang, query, name, count) => {
      await open(lang);
      expect(text('.tech-filter__count')).toBe('');
      await screen.type(field(), query);
      expect(names()).toEqual([name]);
      expect(one('.tech-filter__count').getAttribute('role')).toBe('status');
      expect(text('.tech-filter__count')).toBe(count);
    });

  it('keeps, dimmed, the building that makes a found accessory, and opens nothing by itself', async () => {
    await open();
    const opened = text('.tech-dossier h3');
    const piece = titleTerm('en', 'hull_patch_kit');
    await screen.type(field(), piece);
    expect(names()).toContain(piece);
    expect(key('Workshop').hasAttribute('data-dimmed')).toBe(true);
    expect(key('Workshop').getAttribute('aria-label')).toContain('holds a result');
    expect(key(piece).hasAttribute('data-dimmed')).toBe(false);
    expect(text('.tech-dossier h3')).toBe(opened);
    // The dimmed building still opens its file.
    await screen.press(key('Workshop'));
    expect(text('.tech-dossier h3')).toBe('Workshop');
  });

  it('keeps the open file when its key leaves the chart', async () => {
    await open();
    await screen.press(key('Workshop'));
    await screen.press(kindKey('Studies'));
    expect(key('Workshop')).toBeUndefined();
    expect(text('.tech-dossier h3')).toBe('Workshop');
  });

  it.each([['en', 'Nothing matches.', 'Clear everything'], ['fr', 'Rien ne correspond.', 'Tout effacer']] as const)(
    'says in one sentence that nothing matches, and clears everything (%s)', async (lang, sentence, clear) => {
      await open(lang);
      await screen.press(screen.all('.tech-filter__kind')[0]!);
      await screen.press(screen.all('.tech-tree-legend button')[0]!);
      await screen.type(field(), 'zzzz');
      expect(keys()).toHaveLength(0);
      expect(text('.tech-tree-empty p')).toBe(sentence);
      expect(text('.tech-tree-empty button')).toBe(clear);
      expect(one('.tech-tree-empty button').querySelector('svg')).not.toBeNull();
      await screen.press(one('.tech-tree-empty button'));
      expect(keys()).toHaveLength(ALL_TECH_KEYS.length);
      expect(screen.all('[aria-pressed="true"]').filter((b) => !b.matches('.tech-tree-node'))).toHaveLength(0);
      expect(screen.focused()).toBe(field());
      expect(screen.all('.tech-tree-empty')).toHaveLength(0);
    });

  it('clears the search field alone with its cross', async () => {
    await open();
    expect(screen.all('.tech-filter__clear')).toHaveLength(0);
    await screen.press(kindKey('Buildings'));
    await screen.type(field(), 'sunlight');
    await screen.press(one('.tech-filter__clear'));
    expect(keys()).toHaveLength(counted('building'));
    expect(screen.focused()).toBe(field());
    expect(screen.all('.tech-filter__clear')).toHaveLength(0);
  });

  it('reaches the field with « / », clears it with Escape before Escape closes the window', async () => {
    await open();
    await keydown(screen.focused(), '/');
    expect(screen.focused()).toBe(field());
    await screen.type(field(), 'sunlight');
    await keydown(field(), 'Escape');
    expect(onClose).not.toHaveBeenCalled();
    expect(keys()).toHaveLength(ALL_TECH_KEYS.length);
    await keydown(field(), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('puts the field right after the close key, so that one Tab reaches it', async () => {
    await open();
    const order = screen.all('.tech-tree-layer button, .tech-tree-layer input');
    expect(screen.focused()).toBe(order[0]);
    expect(order[1]).toBe(field());
  });
});
