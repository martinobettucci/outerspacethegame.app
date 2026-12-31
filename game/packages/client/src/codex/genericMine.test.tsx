/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @verifies docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 | docs/MANUAL_PLAN.md §10.176 */
/** @spec docs/BACKLOG.md#O5-34 | docs/MANUAL_PLAN.md §10.134 | docs/DAT.md §14.153 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/MANUAL_PLAN.md §10.134 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.157 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  ABANDON_RETURN, BASIC_RESOURCES, BUILDINGS, DEMOLISH_REFUND_RATIO, GENERIC_MINE, TRACE_MINING_T_PER_DAY,
  WORK_CREWS, type Language, type ResourceId,
} from '@atg/shared';
import { mineWords } from '../i18n/genericMine';
import { formatPeople } from '../i18n/displayUnits';
import { resourceName } from '../i18n/terms';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { bookFor } from './language';
import { CODEX_SECTIONS } from './sections';

const { Body } = CODEX_SECTIONS.find(chapter => chapter.id === 'deposits')!;
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });
async function open(lang: Language, level: number, artificial = false, missing = false, population = 1000) {
  const planet = { id: 'planet', civil: { artificial }, buildings: [{ key: 'mine', level }], population };
  screen = await mountScreen(<Body lang={lang} planetId="planet" />,
    req => !missing && req.path === '/planets/planet' ? { body: planet } : undefined, lang);
  return screen.all('[data-part="generic-mine-guide"]').map(n => n.textContent).join(' ');
}
describe.each(['en', 'fr'] as const)('mining guide · %s', lang => {
  it.each([[2, false, false], [3, true, false], [3, false, true]] as const)(
    'stays out of sight before discovery, on a platform and after a failed reading (%s, %s, %s)',
    async (level, platform, missing) => {
      expect(await open(lang, level, platform, missing)).toBe('');
      expect(screen!.all('p').some(p => /generic mine|mine générique/iu.test(p.textContent))).toBe(false);
    },
  );
  it.each([1000, 8000])('explains the release at delivery on a world of %i', async population => {
    const text = await open(lang, GENERIC_MINE.level, false, false, population);
    expect(text).toContain(lang === 'fr' ? 'fonctionne seule' : 'runs on its own');
    expect(text).toContain(lang === 'fr' ? 'équipe se libère' : 'crew becomes free');
    expect(text).not.toMatch(/Workforce|recommended crew|too many workers|équipe conseillée|trop de personnel|alerte/iu);
  });
  it('explains the permanent choice with the current shared figures', async () => {
    const { level, cost, hours, totalPerDay, limit } = GENERIC_MINE;
    const { perDay, pct } = bookFor(lang);
    const text = await open(lang, level);
    expect(text).toContain(lang === 'fr' ? 'Mine générique autonome' : 'Autonomous Generic Mine');
    expect(text).toContain(lang === 'fr' ? 'définitive' : 'permanent');
    for (const [good, amount] of Object.entries(cost)) {
      expect(text).toContain(resourceName(lang, good as ResourceId));
      expect(text).toContain(amount + ' T');
    }
    for (const n of [TRACE_MINING_T_PER_DAY, totalPerDay, BUILDINGS.mine.batchesPerDayByLevel![level - 1]!])
      expect(text).toContain(perDay(n));
    expect(text).toContain(String(BASIC_RESOURCES.length));
    expect(text).toContain(hours + ' h');
    expect(text).toContain(String(limit));
    expect(text).toContain(pct(ABANDON_RETURN));
    expect(text).toContain(pct(DEMOLISH_REFUND_RATIO));
    expect(text).toContain(mineWords[lang].guide.crew(formatPeople(lang, WORK_CREWS[level - 1]!)));
  });
});
