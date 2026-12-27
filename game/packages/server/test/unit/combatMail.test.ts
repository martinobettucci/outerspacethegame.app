/** @verifies docs/BACKLOG.md#O6-71 | docs/COMBAT.md §7 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import type { CombatHit } from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { frenchReport } from '../../src/messages/combatMail.js';
import { guards } from '../../src/messages/catalogue.js';

const title = (text: string) => frenchReport({ title: text, detail: '' })?.title;
const detail = (text: string) => frenchReport({ title: '', detail: text })?.detail;

/** Every sentence written by a call of `reportCombat`, and every reason
 * given to `terminate` or `finish`, with a sample for each quantity. */
function written() {
  const root = fileURLToPath(new URL('../../src/', import.meta.url));
  const found = { title: new Set<string>(), detail: new Set<string>() };
  const samples = (node: ts.Node): string[] => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
    if (ts.isParenthesizedExpression(node)) return samples(node.expression);
    if (ts.isConditionalExpression(node)) return [...samples(node.whenTrue), ...samples(node.whenFalse)];
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return samples(node.left).flatMap((a) => samples(node.right).map((b) => a + b));
    if (ts.isTemplateExpression(node))
      return node.templateSpans.reduce<string[]>((all, span) => {
        const code = span.expression.getText();
        const inner = ts.isConditionalExpression(span.expression) ? samples(span.expression)
          : /toFixed\(2\)/u.test(code) ? ['3.25'] : /toFixed\(1\)/u.test(code) ? ['7.5']
          : /unit_key|^term\(/u.test(code) ? ['light turret'] : /name|world|destination|losses/u.test(code) ? ['Rysh'] : ['2'];
        return all.flatMap((a) => inner.map((b) => a + b + span.literal.text));
      }, [node.head.text]);
    return [];
  };
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const text = readFileSync(join(entry.parentPath, entry.name), 'utf8');
    if (!text.includes('reportCombat')) continue;
    const source = ts.createSourceFile(entry.name, text, ts.ScriptTarget.Latest, true);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText();
        const event = node.arguments.at(-1)!;
        if (name === 'reportCombat' && ts.isObjectLiteralExpression(event)) {
          for (const part of event.properties) {
            const key = part.name?.getText();
            if (ts.isPropertyAssignment(part) && (key === 'title' || key === 'detail'))
              for (const sample of samples(part.initializer)) found[key].add(sample);
          }
        } else if (name === 'terminate' || name === 'finish') {
          const why = ts.isBinaryExpression(event) ? event.right : event;
          for (const sample of samples(why)) found.detail.add(sample);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  // The client reads debris reports itself, see hazardLabels.ts.
  const debris = /^Debris|HP lost|in a debris field|^ lost to a supernova/u;
  return { titles: [...found.title].filter((s) => !debris.test(s)), details: [...found.detail].filter((s) => !debris.test(s)) };
}

describe('French reading of the combat mailbox', () => {
  it('knows every sentence the server writes', () => {
    const { titles, details } = written();
    expect(titles.length).toBeGreaterThan(20);
    expect(details.length).toBeGreaterThan(24);
    expect(titles.filter((s) => !title(s))).toEqual([]);
    expect(details.filter((s) => !detail(s))).toEqual([]);
    for (const guard of Object.values(guards)) {
      const { en, fr } = typeof guard === 'function' ? guard(.5) : guard;
      expect(detail(en)).toBe(fr);
    }
  });

  it('keeps names and quantities, with French marks', () => {
    expect(frenchReport({ title: 'Ship seized · First hauler',
      detail: 'The hull, damage, crew, installed fit and cargo changed hands together.' })).toEqual({
      title: 'Vaisseau capturé · First hauler',
      detail: 'La coque, ses dégâts, son équipage, son équipement et sa cargaison ont changé de mains ensemble.',
    });
    expect(detail('1234.50 T, 1 article and 2 reserve hulls captured. 3703.50 T and 0 articles held for local collection.'))
      .toBe('Capturés : 1\u202f234,50 T, 1 article et 2 vaisseaux de réserve. À retirer sur place : 3\u202f703,50 T et 0 articles.');
    // The wording of reports stored before the singular forms.
    expect(detail('1.00 T, 1 articles and 1 reserve hulls captured. 3.00 T and 1 articles held for local collection.'))
      .toBe('Capturés : 1,00 T, 1 article et 1 vaisseau de réserve. À retirer sur place : 3,00 T et 1 article.');
    expect(detail('1 hit · 7.2 HP of fire')).toBe('1 impact · 7,2 PV de dégâts');
    expect(detail('Comet Watch must maintain control for 24 game hours.')).toBe('Comet Watch doit garder le contrôle pendant 24 heures de jeu.');
    expect(detail('2 ships and 1 world lost to a supernova. Your personal ship is protected. Check outstanding claims in the Exchange.'))
      .toMatch(/^2 vaisseaux perdus et 1 monde perdu dans une supernova\./u);
    expect(detail('1 world lost to a supernova. Your personal ship is protected. Check outstanding claims in the Exchange.'))
      .toMatch(/^1 monde perdu dans une supernova\./u);
  });

  /** @verifies docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137. Migration 137 writes
   * its report in SQL: the scan above cannot see it. */
  it('reads the report on removed probe pads, with French names and marks', () => {
    expect(frenchReport({ title: 'Rysh · one probe pad per planet',
      detail: '2 extra probe pads removed. Returned to this world’s store: carbon 7.5 T, ore 1256 T.' })).toEqual({
      title: 'Rysh · une seule rampe de sondes par planète',
      detail: '2 rampes de sondes en trop retirées. Rendu à la réserve de ce monde : carbone 7,5 T, minerai 1\u202f256 T.',
    });
    expect(detail('1 extra probe pad removed. Nothing had been paid for it, so nothing is returned.'))
      .toBe('1 rampe de sondes en trop retirée. Rien n’avait été payé pour elle : rien n’est rendu.');
    expect(detail('3 extra probe pads removed. Nothing had been paid for them, so nothing is returned.'))
      .toBe('3 rampes de sondes en trop retirées. Rien n’avait été payé pour elles : rien n’est rendu.');
  });

  it('translates a battery or a building, never a hull with the same name', () => {
    const shot = (from: 'ship' | 'unit'): CombatHit => ({ source: 'cannon L2', target: 'Defense screen', damage: 3, replay: {
      from: from === 'ship' ? { kind: 'ship', category: 'combat', size: 's' } : { kind: 'unit', key: 'cannon', level: 2 },
      to: { kind: 'screen' }, returnDamage: 0, sourceLost: true, targetLost: false,
    } });
    const report = { title: 'Destroyed · cannon L2, Icarus', detail: '1 hit · 3.0 HP of fire' };
    expect(frenchReport({ ...report, hits: [shot('unit')] })).toMatchObject({
      title: 'Détruit · Canon orbital N2, Icarus', names: { 'cannon L2': 'Canon orbital N2', 'Defense screen': 'Écran de défense' },
    });
    expect(frenchReport({ ...report, hits: [shot('ship')] })).toMatchObject({
      title: 'Détruit · cannon L2, Icarus', names: { 'Defense screen': 'Écran de défense' },
    });
  });

  it('says where a vehicle built aboard is stored', () => {
    expect(detail('tank ground L2 entered the onboard warehouses.')).toMatch(/ N2 · rangement dans les entrepôts du bord\.$/u);
  });

  it('reads each unit under its present name and under the one written before', () => {
    for (const [now, before, french] of [
      ['light turret', 'turret light', 'Tourelle légère'],
      ['heavy turret', 'turret heavy', 'Tourelle lourde'],
      ['orbital cannon', 'cannon', 'Canon orbital'],
      ['ground tank', 'tank ground', 'Char terrestre'],
      ['anti-air tank', 'tank antiair', 'Char antiaérien'],
      ['combined tank', 'tank combined', 'Char polyvalent'],
    ] as const)
      for (const written of [now, before]) {
        expect(detail(written + ' opened fire on Icarus.'), written).toBe(french + ' · tir ouvert sur Icarus.');
        expect(detail(written + ' L2 entered the ground buffer.'), written)
          .toBe(french + ' N2 · rangement dans la réserve au sol.');
      }
  });

  it('leaves an unknown sentence as it was written', () => {
    expect(frenchReport({ title: 'Debris · Icarus', detail: '3.0 HP lost.' })).toBeUndefined();
    expect(frenchReport({ title: 'Something else', detail: 'Ownership changed.' }))
      .toEqual({ title: 'Something else', detail: 'Le propriétaire a changé.' });
  });
});
