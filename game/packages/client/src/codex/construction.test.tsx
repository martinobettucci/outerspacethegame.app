/** @verifies docs/BACKLOG.md#O1-118 | docs/DESIGN_SYSTEM_APP.md §14.209 | docs/MANUAL_PLAN.md §10.187 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  PREFABRICATION, PREFABRICATION_SAVING, SCHOOL, WORK_CREWS, WORK_CREW_SAVING,
  WORK_MIN_DURATION, type Language,
} from '@atg/shared';
import { titleTerm } from '../i18n/catalogue';
import { crewWords } from '../i18n/construction';
import { formatPeople } from '../i18n/displayUnits';
import { panelWords } from '../i18n/panelBlocks';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { bookFor } from './language';
import { CODEX_SECTIONS } from './sections';

const { Body } = CODEX_SECTIONS.find(chapter => chapter.id === 'buildings')!;
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

async function read(lang: Language, unlocked: string[], maskAllowed: readonly string[] = PREFABRICATION, missing = false, id = 'planet') {
  const planet = { id, buildings: [], peoples: { trades: {} },
    tech: { available: PREFABRICATION, maskAllowed, unlocked } };
  screen = await mountScreen(<Body lang={lang} planetId="planet" />,
    req => !missing && req.path === '/planets/planet' ? { body: planet } : undefined, lang);
  return screen.all('[data-part="construction-guide"]').map(n => n.textContent).join(' ');
}

describe.each(['en', 'fr'] as const)('the one panel of the buildings · %s', lang => {
  it('explains the lines once, under the names that they bear', async () => {
    await read(lang, []);
    const said = screen!.all('p').map(p => p.textContent!)
      .filter(text => text.includes(lang === 'fr' ? 'ouvre le même panneau' : 'opens the same panel'));
    expect(said).toHaveLength(1);
    const { block } = panelWords[lang];
    for (const id of ['make', 'shift', 'works', 'gear', 'storage', 'effects', 'integrity', 'change'] as const)
      expect(said[0]).toContain(block[id]);
  });
});

describe.each(['en', 'fr'] as const)('works passage · %s', lang => {
  const { pct } = bookFor(lang);
  it('explains both keys, the crew and trade, using today’s rules', async () => {
    const text = await read(lang, []);
    for (const n of WORK_CREWS) expect(text).toContain(formatPeople(lang, n));
    for (const n of [WORK_MIN_DURATION, WORK_CREW_SAVING, SCHOOL.maxPct / 100, SCHOOL.saturationPct / 100])
      expect(text).toContain(pct(n));
    const { suspend, resume, apply, recall } = crewWords[lang];
    for (const key of [suspend, resume, apply, recall]) expect(text).toContain(key);
    expect(text).not.toMatch(/pr[eé]fabrication/iu);
    // A retool takes a crew by the same rule, and so does Prefabrication.
    expect(text).toMatch(lang === 'fr' ? /changer d’outillage/iu : /retool/iu);
    expect(crewWords[lang].effect('9 %')).toMatch(lang === 'fr' ? /changements d’outillage/u : /retools/u);
  });
  it('gives the cumulative saving of each known study and the next available one', async () => {
    const text = await read(lang, ['smelter', PREFABRICATION[0]]);
    expect(text).toContain(titleTerm(lang, PREFABRICATION[0]));
    expect(text).toContain(pct(PREFABRICATION_SAVING));
    expect(text).toContain(titleTerm(lang, PREFABRICATION[1]));
    expect(text).toContain(pct(PREFABRICATION_SAVING * 2));
    expect(text).not.toContain(titleTerm(lang, PREFABRICATION[2]));
  });
  it('does not disclose trades or research from a different world', async () => {
    const text = await read(lang, ['smelter'], PREFABRICATION, false, 'a-different-world');
    expect(text).toContain(crewWords[lang].resume);
    expect(text).not.toMatch(/pr[eé]fabrication/iu);
    expect(text).not.toContain(crewWords[lang].lines.trade);
  });
  it.each([false, true])('hides an unseen branch on a masked world or a failed reading (%s)', async missing => {
    const text = await read(lang, ['smelter'], [], missing);
    expect(text).toContain(crewWords[lang].resume);
    expect(text).not.toMatch(/pr[eé]fabrication/iu);
    if (missing) expect(text).not.toContain(crewWords[lang].lines.trade);
  });
});

// @verifies docs/BACKLOG.md#O1-118 | docs/MANUAL_PLAN.md §10.187
describe.each(['en', 'fr'] as const)('the passage on the technology tree · %s', lang => {
  it('says once that each world learns for itself, and how a building travels', async () => {
    await read(lang, []);
    const said = lang === 'fr'
      ? 'Chaque planète apprend pour elle-même, et ce qu’elle fabrique peut servir ailleurs. Seul un plan imprimé porte le modèle d’un bâtiment sur une autre planète.'
      : 'Each planet learns for itself, and what it makes can be used elsewhere. Only a printed plan carries a building design to another planet.';
    expect(screen!.all('p').filter(p => p.textContent === said)).toHaveLength(1);
  });
});
