/** @verifies docs/BACKLOG.md#O1-77 | docs/DESIGN_SYSTEM_APP.md §14.129 | docs/MANUAL_PLAN.md §10.111 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { LanguageScope } from '../i18n/session';
import { textFor } from '../i18n/language';
import { siteActivity } from '../scenes/three/siteActivity';
import { readWorksite } from '../scenes/three/worksite/site';
import { limitingText, ResourceBreakdown } from './ResourceLedger';
import { readResource } from './resourceReading';
import { WorkshopMonitor } from './WorkshopMonitor';

vi.mock('react-dom', async (load) => ({ ...(await load<object>()), createPortal: (node: unknown) => node }));

const paused = {
  id: 'a', key: 'mine', level: 1, recipe: 'extract:ore', tileIndex: 0, status: 'active', completesAt: null,
  workforce: 35, workforceOptimal: 50, workforceU: 0.7, effBatchesPerDay: 0, runPct: 0, limiting: 'paused',
} as unknown as PlanetBuilding;
const world = { name: 'W', population: 100, popCap: 200, planetEfficiency: 1, climate: 'temperate', machining: [], buildings: [paused] } as unknown as PlanetDetail;

describe.each(['en', 'fr'] as const)('a paused building in %s', (lang) => {
  const word = lang === 'fr' ? 'Production suspendue' : 'Production paused';
  const show = (node: React.ReactNode) => renderToStaticMarkup(<LanguageScope lang={lang}>{node}</LanguageScope>);

  it('has one word, on the panel and in the statistics', () => {
    expect(textFor(lang).planet.limiting.paused).toBe(word);
    expect(limitingText(lang, 'paused')).toBe(word);
  });

  it('says it on the inspection screen', () => {
    const html = show(<WorkshopMonitor lang={lang} site={readWorksite(world, paused, 1)} source="x" reason={limitingText(lang, 'paused')} close={() => {}} />);
    expect(html).toContain(word);
  });

  it('says it in the ledger, and gives instead the stop that would remain', () => {
    const open = (site: PlanetBuilding) => show(<ResourceBreakdown resource="ore" lang={lang} buildings={[site]}
      reading={readResource({ made: [{ source: { kind: 'building', id: 'a' }, tPerDay: 0 }], used: [], daily: [] }, { amount: 1, ratePerDay: 0 })} />);
    expect(open(paused)).toContain(word);
    const dry = open({ ...paused, limiting: 'deposit_dry' });
    expect(dry).toContain(textFor(lang).planet.limiting.deposit_dry);
    expect(dry).not.toContain(word);
  });
});

describe('the ground under a paused building', () => {
  it('stays still', () => {
    expect(siteActivity(paused, world).load).toBe(0);
    expect(readWorksite(world, paused, 1).load).toBe(0);
  });
});
