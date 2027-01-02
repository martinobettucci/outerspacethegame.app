/** @verifies docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-43 | docs/DESIGN_SYSTEM_APP.md §14.101 */
/** @verifies docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM.md §§6.16/9 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ESCORT_RANGE_PC, type CompanyHull } from '@atg/shared';
import { CODEX_FACTS } from '../codex/facts';
import { codexEn } from '../codex/strings';
import { codexFr } from '../codex/stringsFr';
import { OrbitCompany } from './OrbitCompany';

const hull = (id: string, name: string, over: Partial<CompanyHull> = {}): CompanyHull => ({
  id, name, hullCategory: 'cargo', hullSize: 's', place: 'near', follows: true, settlers: 0,
  fuel: { units: 12.5, capacity: 40, grade: 'ion' }, ...over,
});
const probe = { en: 'A probe cannot escort.', fr: 'Une sonde ne peut pas escorter.' };
const hulls = [
  hull('a', 'Berthed', { place: 'berth' }),
  hull('b', 'Loose'),
  hull('c', 'Scout', { follows: false, reason: probe, fuel: { units: 0, capacity: 0, grade: 'cold' } }),
];
const render = (lang: 'en' | 'fr', kept: string[] = [], list: CompanyHull[] | null = hulls, failed = false) =>
  renderToStaticMarkup(
    <OrbitCompany lang={lang} carrier="Ark" hulls={list} failed={failed} kept={new Set(kept)} onKeep={() => {}} />,
  );
const rows = (html: string) => html.split('<li ').slice(1);

describe('the orbit list of a departing Crusader', () => {
  it('names who follows and who stays, with the fuel and the reason of each', () => {
    const html = render('en');
    expect(html).toContain('Leaving with Ark');
    expect(html).toContain('2 follow · 1 stays');
    const [berth, loose, scout] = rows(html);
    expect(berth).toContain('Follows');
    expect(berth).toContain('12.5 / 40.0 u');
    expect(berth).not.toContain('<button');
    expect(loose).toContain('aria-label="Keep behind: Loose"');
    expect(loose).toContain('aria-pressed="false"');
    expect(scout).toContain('Stays');
    expect(scout).toContain(probe.en);
    expect(scout).toContain('No fuel tank');
    expect(scout).not.toContain('<button');
  });

  it('names what an escort takes from the port, only when it leaves', () => {
    const list = [hull('e', 'Follower', { place: 'escort', settlers: 250,
      foundingSupplies: [{ key: 'food', tons: 12 }, { key: 'oxygen', tons: 8.5 }] })];
    expect(render('en', [], list)).toContain('Founding supplies from port · Real meals 12\u00a0T · Oxygen 8.5\u00a0T');
    expect(render('fr', [], list)).toContain('Provisions de fondation depuis le port · Vrais repas 12\u00a0T · Oxygène 8,5\u00a0T');
    expect(render('en', ['e'], list)).not.toContain('Founding supplies');
  });

  it('shows the kept hull as staying, in place, in both languages', () => {
    const html = render('fr', ['b', 'a']);
    expect(html).toContain('1 suit · 2 restent');
    const [berth, loose, scout] = rows(html);
    expect(berth).toContain('Suit');
    expect(loose).toContain('Reste ici sur votre ordre.');
    expect(loose).toContain('aria-pressed="true"');
    expect(loose).toContain('12,5 / 40,0 u');
    expect(scout).toContain(probe.fr);
  });

  it('names an issued hull in the reading language', () => {
    const issued = [hull('d', 'First hauler', { issuedName: 'hauler' })];
    expect(render('fr', [], issued)).toContain('Laisser ici : Premier cargo');
    expect(render('en', [], issued)).toContain('Keep behind: First hauler');
  });

  it('tells reading, failure and an empty orbit apart', () => {
    expect(render('en', [], null)).toContain('Reading the orbit');
    expect(render('en', [], null, true)).toContain('could not be read');
    expect(render('en', [], [])).toContain('No other hull is here.');
  });

  it('teaches the rule in the Codex with the range of the server', () => {
    expect(CODEX_FACTS.crusaderEscortRange).toBe(ESCORT_RANGE_PC);
    expect(codexEn.crusader.company(String(ESCORT_RANGE_PC))).toContain(`within ${ESCORT_RANGE_PC} pc`);
    expect(codexFr.crusader.company(String(ESCORT_RANGE_PC))).toContain(`à moins de ${ESCORT_RANGE_PC} pc`);
  });
});
