/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 | docs/DESIGN_SYSTEM_APP.md §14.136 | docs/MANUAL_PLAN.md §10.119 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 */
/** @verifies docs/BACKLOG.md#O1-63 | docs/DESIGN_SYSTEM_APP.md §14.5 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/BACKLOG.md#O3-5 | docs/DESIGN_SYSTEM_APP.md §14.104 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { berthLabels } from './berthLabels';
import { describe, expect, it } from 'vitest';
import { untranslatedPairs, type Caption } from './captionPairs';
import { bankHeadings, lampNotes } from './banks';
import { textFor } from './language';
import { term } from './catalogue';
import { exchangeText } from '../exchange/en';
import { marketFr } from '../exchange/fr';
import { ALL_BUILDING_KEYS, ALL_UNIT_KEYS, GEAR } from '@atg/shared';
import { signLabels } from './signLabels';
import { bridgeLabels } from './bridgeLabels';
import { colonyLabels } from './colonyLabels';
import { diplomacyLabels } from './diplomacyLabels';
import { fleetLabels } from './fleetLabels';
import { helmLabels } from './helmLabels';
import { industryLabels } from './industryLabels';
import { cradleLabels } from './cradleLabels';
import { transponderLabels } from './transponderLabels';

function captions(catalogue: object, parent = ''): Caption[] {
  return Object.entries(catalogue).flatMap(([name, value]) => {
    const key = parent + '.' + name;
    if (value && typeof value === 'object') return captions(value, key);
    return [{ key, kind: 'visible' as const, text: typeof value === 'function' ? '' : String(value) }];
  });
}

const panels = {
  bridge: bridgeLabels,
  cradle: cradleLabels,
  transponder: transponderLabels,
  sign: signLabels,
  colony: colonyLabels,
  industry: industryLabels,
  fleet: fleetLabels,
  berths: berthLabels,
  helm: helmLabels,
  banks: bankHeadings,
  lamps: lampNotes,
  comms: diplomacyLabels,
  port: { en: exchangeText, fr: marketFr },
  common: { en: textFor('en'), fr: textFor('fr') },
};

describe('Bilingual station captions', () => {
  for (const [station, labels] of Object.entries(panels)) {
    it(station + ' keeps its captions and status keys when the bridge language changes', () => {
      const [en, fr] = [captions(labels.en), captions(labels.fr)] as const;
      expect(fr.map((x) => x.key).sort()).toEqual(en.map((x) => x.key).sort());
      // The title is a proper name. These words have the same spelling in both languages.
      const shared = [
        'ATG — Across The Galaxies',
        'Faction',
        'Factions',
        'Public',
        'Seniors',
        'Stock',
        'stock',
        'direct',
        'via',
      ];
      const flags = untranslatedPairs(en, fr, { allow: shared });
      expect([...new Set(flags.map((x) => x.original))].sort()).toEqual([]);
    });
  }
  it('covers live build cards, kits, ships and units without printing internal keys to the player', () => {
    const keys = [...ALL_BUILDING_KEYS, ...ALL_UNIT_KEYS, ...Object.keys(GEAR)];
    expect(
      keys.map((key) => term('fr', key)).filter((label) => label.includes('_') || !label.trim()),
    ).toEqual([]);
    const same = keys.filter((key) => term('fr', key) === term('en', key));
    expect(same.sort()).toEqual(['casino', 'mine', 'vivarium']);
    expect(term('en', 'probe_pad')).toBe('probe pad');
    expect(term('fr', 'probe_pad')).toBe('rampe de sondes');
    expect(term('fr', 'plan_probe_pad')).toBe('plan de rampe de sondes\u00a0N1');
    expect(term('fr', 'plan_warehouse')).toBe('plan d’entrepôt\u00a0N1');
    expect(term('fr', 'metamorphic_hull')).toBe('coque métamorphe');
  });
});
