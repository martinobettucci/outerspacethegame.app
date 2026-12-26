/** @spec docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 */
/** @verifies docs/BACKLOG.md#O4-20 | docs/COMBAT.md §7 | docs/DAT.md §§14.33, 14.64 | docs/DESIGN_SYSTEM_APP.md §§14.55, 14.83 | docs/MANUAL_PLAN.md §10.33 */
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { CombatOperation, CombatReport } from '@atg/shared';
import { ReportDetail } from '../combat/CombatReports';
import { localOperation, localReport } from './combatMail';
import { localFleet } from './issuedNames';
import { LanguageScope } from './session';

const report: CombatReport = {
  id: '4', incident: 'x', eventAt: 0, kind: 'board', round: 2,
  title: 'Boarding · Icarus', detail: 'Grapnel must maintain control for 2 game hours.',
  hits: [{ source: 'cannon L2', target: 'cannon L2', damage: 4, replay: {
    from: { kind: 'unit', key: 'cannon', level: 2 }, to: { kind: 'ship', category: 'cargo', size: 's' },
    returnDamage: 0, sourceLost: false, targetLost: false,
  } }],
  french: { title: 'Abordage · Icarus', detail: 'Grapnel doit garder le contrôle pendant 2 heures de jeu.',
    names: { 'cannon L2': 'Canon orbital N2' } },
};

it('reads a report in the language of the bridge', () => {
  expect(localReport(report, 'en')).toBe(report);
  const french = localReport(report, 'fr');
  expect(french).toMatchObject({ title: 'Abordage · Icarus', hits: [{ source: 'Canon orbital N2', target: 'cannon L2' }] });
  const { french: _, ...older } = report;
  expect(localReport(older, 'fr')).toBe(older);
  const page = (lang: 'en' | 'fr') => renderToStaticMarkup(<LanguageScope lang={lang}>
    <ReportDetail report={{ ...localReport(report, lang), hits: [] }} entries={[]} choose={() => undefined} />
  </LanguageScope>);
  expect(page('en')).toContain('</svg>Board<');
  expect(page('fr')).toContain('</svg>Abordage<');
  expect(page('fr')).toContain('Grapnel doit garder');
});

it('names a threatened hull as the roster of its owner does', () => {
  const ships = localFleet([{ id: 'h', name: 'First hauler', issuedName: 'hauler' as const }], 'fr');
  const hold: CombatOperation = { id: 'o', own: false, kind: 'board', actorId: 'g', actorName: 'Grapnel',
    targetId: 'h', targetName: 'First hauler', dueAt: 0, interrupted: false };
  expect(localOperation(hold, ships)).toMatchObject({ actorName: 'Grapnel', targetName: 'Premier cargo' });
  // The attacker sees the public name of a hull that is not theirs.
  expect(localOperation(hold, []).targetName).toBe('First hauler');
  const { targetId: _, ...world } = hold;
  expect(localOperation({ ...world, kind: 'occupy', targetName: 'Rysh' }, ships).targetName).toBe('Rysh');
});
