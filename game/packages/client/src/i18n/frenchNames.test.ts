/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @verifies docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 */
/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.123 | docs/MANUAL_PLAN.md §10.105 */
/** @verifies docs/BACKLOG.md#O6-71 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DESIGN_SYSTEM_APP.md §14.109 | docs/DAT.md §14.93 | docs/MANUAL_PLAN.md §10.93 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_BUILDING_KEYS,
  ALL_TECH_KEYS,
  ALL_UNIT_KEYS,
  GEAR,
  frenchOf,
} from '@atg/shared';
import { combatText } from '../combat/copy';
import { canvasNames } from './canvasNames';
import { term, titleTerm } from './catalogue';
import { t as en } from './en';
import { fr } from './fr';
import { drawnFigure, engravings } from './engravings';
import { catalogueKey, heldLabel, machineName } from './storedLabels';
import { technologyLabels, technologyName, technologyNote } from './technologyLabels';

/** Turning an underscore into a space prints a key as if it were a name. */
const UNDERSCORE = String.raw`(?:'_'|"_"|\/(?:_|\[_[^\]]*\])\+?\/[gu]*)\s*`;
const RAW_KEY = new RegExp(String.raw`\.(?:replace(?:All)?\(\s*${UNDERSCORE},|split\(\s*${UNDERSCORE}\)\s*\.join\(\s*['"] )`);
/** Any other source names an exact legitimate use here, with its reason. */
const ALLOWED: Record<string, string> = {
  'client/src/i18n/timeCopyAudit.ts': 'builds a pattern that recognises identifiers',
  'shared/src/audio.ts': 'builds the file name of a spoken line, never shown',
};
const packages = join(import.meta.dirname, '../../..');

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('No key is printed as a name', () => {
  it.each([
    "key.replace(/_/g, ' ')",
    "key.replaceAll('_', ' ')",
    'key.replace("_", " ")',
    "key.replace(/_+/gu, ' ')",
    'key.replace(/[_-]/g, " ")',
    "key.split('_').join(' ')",
  ])('recognises %s', (line) => {
    expect(RAW_KEY.test(line)).toBe(true);
  });

  it.each(["key.replace(/^unit_/, '')", "key.split('_')[0]", "key.replace('unit_', '')", "id.split('_l')"])('leaves %s alone', (line) => {
    expect(RAW_KEY.test(line)).toBe(false);
  });

  it('finds the pattern nowhere in the client, the server or the shared rules', () => {
    const found = ['client', 'server', 'shared'].flatMap((name) => {
      const files = sources(join(packages, name, 'src'));
      expect(files.length, name).toBeGreaterThan(50);
      return files
        .filter((path) => RAW_KEY.test(readFileSync(path, 'utf8')))
        .map((path) => relative(packages, path).replaceAll('\\', '/'));
    });
    expect(found.sort()).toEqual(Object.keys(ALLOWED).sort());
  });
});

describe('The level mark', () => {
  /** A line that writes L beside a level must also write the French N. */
  const ENGLISH_MARK = /(?:['"`· ]L['"]\s*\+\s*|[^\p{L}]L\$\{)[\w.!?]*[lL]evel/u;
  const FRENCH_MARK = /N\$\{|N'\s*\+/;
  const ENGLISH_ONLY = ['fittingAdvice.ts', 'i18n/en.ts', 'codex/strings.ts', 'three/colonyModels.ts', 'three/tracker.ts'];
  it('is never a bare English L in a component', () => {
    expect(ENGLISH_MARK.test("name + ' · L' + building.level")).toBe(true);
    expect(ENGLISH_MARK.test('`L${f.biddingLevel}`')).toBe(true);
    const found = sources(join(packages, 'client/src'))
      .filter((path) => !ENGLISH_ONLY.some((name) => path.endsWith(name)))
      .flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, i, all) =>
        // The French branch of a sentence may be the line above.
        ENGLISH_MARK.test(line) && !FRENCH_MARK.test((all[i - 1] ?? '') + line) ? [`${relative(packages, path)}:${i + 1}`] : []));
    expect(found).toEqual([]);
  });
});

describe('French sentences', () => {
  const leaves = (value: object): string[] =>
    Object.values(value).flatMap((v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? leaves(v as object) : []));

  it('never send the reader to a control under its English name', () => {
    const french = new Set(leaves(fr));
    // Two words or more: a single English word can also be a French one.
    const controls = leaves(en).filter((text) => /^\p{Lu}[\p{L}]+(?: [\p{L}]+){1,3}$/u.test(text) && !french.has(text));
    expect(controls).toContain('Send probe');
    const quoted = sources(join(packages, 'client/src')).flatMap((path) =>
      readFileSync(path, 'utf8').split('\n').flatMap((line, i) =>
        (line.match(/'[^'\n]*'|"[^"\n]*"|`[^`\n]*`/g) ?? [])
          .filter((text) => /[éèêàç’]|\b(?:vous|votre|une|les|des|dans)\b/.test(text) && !/\b(?:the|your|and|to)\b/.test(text))
          .flatMap((text) => controls.filter((name) => text.includes(name)))
          .map((name) => `${relative(packages, path)}:${i + 1} ${name}`)));
    expect(quoted).toEqual([]);
  });

  it('name every canvas that takes the keyboard', () => {
    for (const kind of ['chart', 'backup', 'colony'] as const) {
      expect(canvasNames.fr[kind]).toMatch(/flèches/);
      expect(canvasNames.en[kind]).toMatch(/[Aa]rrows/);
    }
  });
});

describe('French capitals', () => {
  it('cancel the English capitals of every rule that sets them', () => {
    const sheets = (folder: string): string[] =>
      readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const path = join(folder, entry.name);
        return entry.isDirectory() ? sheets(path) : entry.name.endsWith('.css') ? [path] : [];
      });
    const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
    const french = flat(readFileSync(join(packages, 'client/src/styles/french-case.css'), 'utf8'));
    const missing = sheets(join(packages, 'client/src')).flatMap((path) =>
      [...readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*text-transform:\s*capitalize/g)]
        .flatMap((rule) => rule[1]!.split(',').map(flat))
        .filter((selector) => !french.includes(selector + ',') && !french.includes(selector + ' )')));
    expect(missing).toEqual([]);
  });
});

describe('A French name after « de »', () => {
  it('loses the vowel of « de » before a vowel, and keeps it before « hangar »', () => {
    expect(term('fr', 'plan_warehouse')).toBe('plan d’entrepôt\u00a0N1');
    expect(term('fr', 'plan_residential')).toBe('plan d’habitations\u00a0N1');
    expect(term('fr', 'plan_mine')).toBe('plan de mine\u00a0N1');
    expect(frenchOf('eau')).toBe('d’eau');
    expect(frenchOf('hangar')).toBe('de hangar');
  });
});

describe('Technology Constellation', () => {
  it('names and describes every node in both languages', () => {
    for (const key of ALL_TECH_KEYS) {
      for (const lang of ['en', 'fr'] as const) {
        expect(technologyName(lang, key), key).toMatch(/^\p{Lu}[^_]*$/u);
        expect(technologyNote(lang, key), key).toMatch(/\S/);
      }
      expect(technologyNote('fr', key), key).not.toBe(technologyNote('en', key));
    }
    const same = ALL_TECH_KEYS.filter((key) => technologyName('fr', key) === technologyName('en', key));
    expect(same.sort()).toEqual(['casino', 'gear_vivarium', 'mine']);
    expect(Object.keys(technologyLabels.fr.states)).toEqual(Object.keys(technologyLabels.en.states));
  });
});

describe('Labels written in English at the time of the act', () => {
  it('reads every catalogue label back, whatever its level', () => {
    for (const key of [...ALL_BUILDING_KEYS, ...ALL_UNIT_KEYS, ...Object.keys(GEAR)])
      expect(catalogueKey(term('en', key)), key).toBe(key);
    expect(machineName('turret heavy L2', 'fr')).toBe('Tourelle lourde N2');
    expect(machineName('Turret heavy · L2', 'fr')).toBe('Tourelle lourde · N2');
    expect(machineName('turret heavy L2', 'en')).toBe('turret heavy L2');
  });

  it('reads a unit under its present name and under the one written before', () => {
    for (const [before, now, french] of [
      ['turret light L2', 'light turret L2', 'Tourelle légère N2'],
      ['Turret heavy · L1', 'Heavy turret · L1', 'Tourelle lourde · N1'],
      ['cannon L3', 'orbital cannon L3', 'Canon orbital N3'],
      ['tank ground L2', 'ground tank L2', 'Char terrestre N2'],
      ['Tank antiair · L2', 'Anti-air tank · L2', 'Char antiaérien · N2'],
      ['Tank combined · L3', 'Combined tank · L3', 'Char polyvalent · N3'],
    ] as const) {
      expect(machineName(now, 'fr'), now).toBe(french);
      expect(machineName(before, 'fr'), before).toBe(french);
    }
  });

  it('names a ground unit the same on the technology map and in the surface command', () => {
    for (const lang of ['en', 'fr'] as const)
      for (const key of ALL_UNIT_KEYS) expect(combatText(lang).unitNames[key]).toBe(titleTerm(lang, key));
  });

  it('never translates a name a player chose', () => {
    expect(machineName('Marie Celeste', 'fr')).toBe('Marie Celeste');
    expect(heldLabel('ship', 'Mine', 'fr')).toBe('Mine');
    expect(heldLabel('world', 'Refinery', 'fr')).toBe('Refinery');
    expect(heldLabel('card', 'refinery', 'fr')).toBe('Raffinerie');
  });
});

describe('Engraved plates', () => {
  const plates = (value: object): string[] =>
    Object.values(value).flatMap((v) => (typeof v === 'string' ? [v] : plates(v as object)));
  it('carries French words on every canvas instrument', () => {
    const [en, fr] = [plates(engravings.en), plates(engravings.fr)];
    expect(fr).toHaveLength(en.length);
    const same = en.filter((word, i) => word === fr[i]);
    expect(same).toEqual(['AIR']);
    expect([drawnFigure('12.5', 'fr'), drawnFigure('12.5', 'en')]).toEqual(['12,5', '12.5']);
  });
});
