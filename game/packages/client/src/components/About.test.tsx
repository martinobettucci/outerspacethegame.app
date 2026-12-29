/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @spec docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-85 | docs/DESIGN_SYSTEM_APP.md §14.139 */
/** @verifies docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 */
import { afterEach, describe, expect, it } from 'vitest';
import { unitNote } from '../i18n/catalogue';
import { BUILDINGS, GEAR, gearEffect, hullFigures, purposeOf, unitFigures } from '@atg/shared';
import { resourceName } from '../i18n/terms';
import { tonnes } from '../unlock/unlockCopy';
import { mountScreen } from '../testkit/liveScreen';
import { About, GearAbout, ListAbout, PurposeLine } from './About';

let screen: Awaited<ReturnType<typeof mountScreen>> | null = null;
afterEach(async () => {
  await screen?.close();
  screen = null;
});
const text = async (node: React.ReactElement) => {
  screen = await mountScreen(node);
  return (screen.all('.about')[0] ?? screen.all('.purpose-line')[0])!.textContent!.replace(/\s/gu, ' ');
};
const plain = (value: string) => value.replace(/\s/gu, ' ');

describe('About a thing (§14.139)', () => {
  it('gives the sentence, then the figures of a building', async () => {
    const shown = await text(<About kind="building" itemKey="mine" />);
    expect(shown.indexOf(plain(purposeOf('building', 'mine', 'en')))).toBe(0);
    for (const batches of BUILDINGS.mine.batchesPerDayByLevel!) expect(shown).toContain(String(batches));
  });

  it('puts the standard grade beside an enhanced one, with the hulls and the place of fitting', async () => {
    const shown = await text(<About kind="gear" itemKey="bilge_purifier_enhanced" />);
    expect(shown).toContain(plain(purposeOf('gear', 'bilge_purifier', 'en')));
    expect(shown).toContain(plain(gearEffect('bilge_purifier_enhanced', 'en')));
    expect(shown).toContain('Standard grade: ' + plain(gearEffect('bilge_purifier', 'en')));
    expect(shown).toContain('every hull');
    expect(shown).toContain('warehouse');
  });

  // @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §§14.190, 14.209
  it.each(['en', 'fr'] as const)('leaves the fitting line out where the ship is known (%s)', async (lang) => {
    screen = await mountScreen(<GearAbout itemKey="cargo_netting" said={{ fitted: true }} />, undefined, lang);
    const read = screen.all('.about-line').map((line) => plain(line.textContent ?? '')).join(' ');
    expect(read).toContain(lang === 'en' ? 'Fits:' : 'Se monte sur :');
    expect(read).not.toContain(lang === 'en' ? 'Each copy is fitted' : 'Chaque exemplaire se monte');
  });

  // @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209
  it.each(['en', 'fr'] as const)('says that a copy serves one ship, and names no world of the captain (%s)', async (lang) => {
    const cost = plain(tonnes(GEAR.cargo_netting!.installCost.steel_l!, lang)) + ' '
      + resourceName(lang, 'steel_l').toLowerCase();
    screen = await mountScreen(<About kind="gear" itemKey="cargo_netting" />, undefined, lang);
    expect(screen.all('.about-line').map((line) => plain(line.textContent ?? ''))).toContain(lang === 'en'
      ? `Each copy is fitted on one ship, for ${cost}. The ship must be stored in a warehouse or docked on your large combat hull.`
      : `Chaque exemplaire se monte sur un seul vaisseau, pour ${cost}. Le vaisseau doit être rangé dans un entrepôt ou amarré à votre grand vaisseau de combat.`);
  });

  it('names only the hulls with a place for the fitting', async () => {
    const shown = await text(<About kind="gear" itemKey="cargo_l2" />);
    expect(shown).toContain('small cargo hull, medium cargo hull, large cargo hull');
    expect(shown).not.toContain('fighter');
    expect(shown).toContain('L1: Containers');
  });

  it('says that a freight article is carried, never fitted', async () => {
    const shown = await text(<About kind="gear" itemKey="colonizer" />);
    expect(shown).toContain('Carried in a hold');
    expect(shown).not.toContain('every hull');
  });

  it('reads a unit level beside the level before', async () => {
    const shown = await text(<About kind="unit" itemKey="tank_ground" level={2} />);
    const attack = unitFigures('tank_ground', 2, 'en').find((row) => row.id === 'attack')!;
    expect(shown).toContain(plain(purposeOf('unit', 'tank_ground', 'en')));
    expect(shown).toContain(`${attack.label}${attack.value}L1: ${attack.before}`);
    expect(shown).toContain(plain(unitNote('en', 'tank_ground')));
  });

  it('reads a hull from the catalogue', async () => {
    const shown = await text(<About kind="hull" itemKey="civil_s" />);
    for (const row of hullFigures('civil_s', 'en')) expect(shown).toContain(row.label + row.value);
  });

  it('gives a list the sentence alone', async () => {
    const shown = await text(<PurposeLine kind="gear" itemKey="ore_hopper" />);
    expect(shown).toBe(plain(purposeOf('gear', 'ore_hopper', 'en')));
  });

  it('lets a list open the figures with the keyboard, the sentence always shown', async () => {
    screen = await mountScreen(<ListAbout kind="gear" itemKey="cargo_netting" />);
    const details = screen.all('details')[0] as unknown as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(screen.all('.purpose-line')[0]!.textContent).toBe(purposeOf('gear', 'cargo_netting', 'en'));
    expect(details.querySelector('summary')!.textContent).toBe('What it changes');
    expect(details.textContent).toContain(gearEffect('cargo_netting', 'en'));
  });
});
