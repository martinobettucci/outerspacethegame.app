/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/MANUAL_PLAN.md §10.214 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 | docs/MANUAL_PLAN.md §10.214 */
import { ALL_BUILDING_KEYS, BUILDINGS, WORKS_SHARES, type BuildingKey, type SkyPicture } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanetBuilding, WorkReading } from '../api';
import { siteName } from '../i18n/genericMine';
import { interiorLabels } from '../i18n/interiorLabels';
import { LanguageScope } from '../i18n/session';
import { resourceName } from '../i18n/terms';
import { worksLabels } from '../i18n/worksLabels';
import { sampleSite, sampleWorks, SITE_AT, SITE_HOUR } from '../scenes/three/sideview/sampleRoom';
import { contentSignature } from '../scenes/three/sideview/stage';
import { standsBy } from '../scenes/three/sideview/standby';
import { readWorksite } from '../scenes/three/worksite/site';
import { describeNotice } from '../scenes/siteNotice';
import { InteriorView } from './InteriorView';
import { hasInterior, hasRoom } from './roomPlan';
import { roomLine } from './signs';
import { isSite, LOADS, sitePlan, siteStep } from './site';
import { outsideOf, outsideStep } from './telescope';
import { roomTone, SITE_HITS } from './useRoomSound';

vi.mock('../audio/useAudio', () => ({ useAudio: () => ({ manager: {} }) }));

const at = (hours: number) => new Date(SITE_AT + hours * SITE_HOUR).toISOString();
const plan = (works: Partial<WorkReading> = {}, more = {}) => sampleSite('refinery', 'structure', { works, ...more });

describe('what is a site', () => {
  it.each(ALL_BUILDING_KEYS)('%s: the first works open, a new level keeps its room, a demolition its place', (key) => {
    const b = (status: string, upgradeTo: number | null = null) => ({ key, status, upgradeTo }) as PlanetBuilding;
    expect(isSite(b('constructing')), 'first works').toBe(true);
    expect(hasInterior(b('constructing'))).toBe(true);
    for (const other of [b('constructing', 2), b('demolishing'), b('active'), b('disabled'), b('retooling')]) {
      expect(isSite(other), other.status).toBe(false);
      expect(hasInterior(other), other.status).toBe(hasRoom(key));
    }
  });
  it('has all 32 of them', () => { expect(ALL_BUILDING_KEYS).toHaveLength(32); });
});

describe('the real progress', () => {
  it('goes through the three stages of the outside model, and never back', () => {
    const { building, planet } = sampleWorks('refinery', { done: 0 }), seen: [string, number][] = [];
    for (let h = 0; h <= 10; h += 0.05) { const { stage, share } = JSON.parse(siteStep(building, planet, SITE_AT + h * SITE_HOUR)); seen.push([stage, share]); }
    expect([...new Set(seen.map(([s]) => s))]).toEqual(['grounds', 'structure', 'semi']);
    for (const stage of ['grounds', 'structure', 'semi']) {
      const shares = seen.filter(([s]) => s === stage).map(([, v]) => v);
      expect(shares).toEqual([...shares].sort((a, b) => a - b));
      expect(shares[0]).toBeLessThan(0.06); expect(shares.at(-1)).toBeGreaterThan(0.94);
    }
    expect(seen.find(([s]) => s === 'structure')).toBeDefined();
    const at25 = JSON.parse(siteStep(building, planet, SITE_AT + WORKS_SHARES.structure * 10 * SITE_HOUR));
    expect(at25).toMatchObject({ stage: 'structure', share: 0 });
  });
  it('moves by steps that an eye would notice, not at each second', () => {
    const { building, planet } = sampleWorks('refinery', { done: 0 }), steps = new Set<string>();
    for (let i = 0; i <= 36_000; i += 5) steps.add(siteStep(building, planet, SITE_AT + i * 1000));
    expect(steps.size).toBeLessThan(260);
    expect(steps.size).toBeGreaterThan(150);
  });
  it('fills the store by quarters of the price, from what the works have really taken', () => {
    const goods = (done: number) => sampleSite('refinery', 'structure', { done }).site!.goods;
    expect(goods(0).map((g) => g.resource).sort()).toEqual(Object.keys(BUILDINGS.refinery.placementCost).sort());
    expect(goods(0).every((g) => g.loads === 0)).toBe(true);
    expect(goods(2.6).every((g) => g.loads === 1)).toBe(true);
    expect(goods(9.9).every((g) => g.loads === LOADS - 1)).toBe(true);
    expect(plan({ prepaid: true }).site!.goods.every((g) => g.loads === LOADS)).toBe(true);
  });
  it('stands still in a sealed world, a suspension and after a stop that was foreseen', () => {
    const later = (works: Partial<WorkReading>, planet = {}) => sampleSite('refinery', 'structure', { works, planet }, 3).site!;
    const now = plan().site!.share;
    expect(later({}).stage).toBe('semi');
    expect(later({ state: 'suspended', workers: 0 })).toMatchObject({ stage: 'structure', share: now });
    expect(later({ state: 'waiting', waitingFor: ['ore'] })).toMatchObject({ stage: 'structure', share: now });
    expect(later({ stop: { at: at(0), goods: ['ore'] } })).toMatchObject({ stage: 'structure', share: now, stop: 'missing' });
  });
});

describe('what stops a site', () => {
  const says = (works: Partial<WorkReading>, more = {}) => { const p = plan(works, more); return { stop: p.site!.stop, notes: p.notes, dark: standsBy(p), crew: p.crew }; };
  it('works, with its crew, and says nothing', () => {
    expect(says({})).toEqual({ stop: null, notes: [], dark: false, crew: 6 });
  });
  it.each([
    ['suspended by hand', { state: 'suspended', workers: 0 }, 'suspended', { say: 'siteSuspended' }, 0],
    ['a good is missing: its crew stays', { state: 'waiting', waitingFor: ['ore', 'silicon'] }, 'missing', { say: 'siteMissing', goods: ['ore', 'silicon'] }, 6],
    ['an older order is served first', { state: 'waiting', waitingFor: [] }, 'queue', { say: 'siteQueue' }, 6],
    ['the colony sleeps', { state: 'held' }, 'held', { say: 'siteHeld' }, 0],
    ['nobody was sent', { workers: 0 }, 'nobody', { say: 'siteNobody' }, 0],
  ] as [string, Partial<WorkReading>, string, object, number][])('%s: dark, one cause, said once', (_, works, stop, note, crew) => {
    expect(says(works)).toEqual({ stop, notes: [note], dark: true, crew });
  });
  it('sends people by steps with the crew really posted', () => {
    expect([0, 1, 5, 10, 20, 50].map((workers) => sampleSite('refinery', 'semi', { workers }).crew)).toEqual([0, 1, 2, 3, 6, 6]);
  });
  it('has no object and no marker, in any state', () => {
    for (const key of ALL_BUILDING_KEYS) for (const stage of ['grounds', 'structure', 'semi'] as const) expect(sampleSite(key, stage).objects, key).toEqual([]);
  });
});

describe('what builds the picture again', () => {
  const now = contentSignature(plan());
  it('is the stage, the crew and the kind of the building', () => {
    for (const other of [sampleSite('refinery', 'semi'), sampleSite('refinery', 'grounds'), sampleSite('refinery', 'structure', { workers: 5 }), sampleSite('smelter', 'structure')]) expect(contentSignature(other)).not.toBe(now);
    expect(contentSignature(sampleSite('mine', 'structure', { recipe: 'extract:ore' }))).not.toBe(contentSignature(sampleSite('mine', 'structure', { recipe: 'extract:hydrogen' })));
  });
  it('is never the progress, the goods, a stop, the hour or the rain', () => {
    for (const other of [sampleSite('refinery', 'structure', { done: 5.5 }), plan({ state: 'waiting', waitingFor: ['ore'] }), plan({}, { outside: { daylight: 0, fall: { kind: 'rain', strength: 1 } } })]) expect(contentSignature(other)).toBe(now);
  });
});

describe('the words of a site', () => {
  it('names the building and its stage, never its share or its hours', () => {
    for (const lang of ['en', 'fr'] as const) for (const stage of ['grounds', 'structure', 'semi'] as const) {
      expect(roomLine(sampleSite('refinery', stage), lang)).toBe(worksLabels[lang].stage[stage]);
    }
  });
  it('says the end in one line for a building without a room, in both languages', () => {
    const shut = ALL_BUILDING_KEYS.filter((key) => !hasRoom(key));
    expect(shut.length).toBeGreaterThan(0);
    for (const key of shut) for (const lang of ['en', 'fr'] as const) {
      const text = describeNotice(lang, { built: { key, recipe: null } });
      expect(text).toBe(interiorLabels[lang].siteDone(siteName(lang, { key, recipe: null })));
      expect(text.charAt(0)).toBe(text.charAt(0).toUpperCase());
      expect(text).not.toMatch(/undefined|[a-z]_[a-z]/);
    }
  });
});

describe('the view of a site', () => {
  const room = { open: true, folded: false, fold: vi.fn(), leave: vi.fn(), quit: vi.fn(), order: vi.fn(), panel: {} } as never, nothing = () => undefined;
  const show = (key: BuildingKey, lang: 'en' | 'fr', works: Partial<WorkReading> = {}) => {
    const { building, planet } = sampleWorks(key, { works });
    return renderToStaticMarkup(<LanguageScope lang={lang}><InteriorView building={building} planet={planet} craft={null} gear={null} room={room} site={readWorksite(planet, building, 1)} command={nothing} people={nothing} sales={nothing} chart={nothing} defend={nothing} study={nothing} /></LanguageScope>).replace(/&#x27;/g, "'");
  };
  beforeEach(() => { vi.useFakeTimers({ now: SITE_AT, toFake: ['Date'] }); });
  afterEach(() => { vi.useRealTimers(); });

  it.each(['en', 'fr'] as const)('%s: gives the name, the stage and the way back, and no list of objects', (lang) => {
    const t = interiorLabels[lang], html = show('casino', lang);
    expect(html).toContain('data-room="site"');
    expect(html).toContain(`<h2>${t.site(siteName(lang, { key: 'casino', recipe: null }))}</h2>`);
    expect(html).toContain(`<p role="status">${worksLabels[lang].stage.structure}</p>`);
    expect(html).toContain(t.leave); expect(html).toContain(t.siteLoading);
    expect(html).not.toContain('room-signs'); expect(html).not.toContain('room-sign"');
    expect(html).not.toContain(t.objects);
    // The share, the hours and the crew are in the panel beside it.
    expect(html).not.toMatch(/%|\d+ (hours|heures|adult)/);
  });
  it.each(['en', 'fr'] as const)('%s: says once what stops it, with the names of the goods', (lang) => {
    const html = show('refinery', lang, { state: 'waiting', waitingFor: ['ore', 'silicon'] });
    expect(html.split(interiorLabels[lang].siteMissing([resourceName(lang, 'ore'), resourceName(lang, 'silicon')].join(', ')))).toHaveLength(2);
    expect(show('refinery', lang, { state: 'suspended', workers: 0 }).split(interiorLabels[lang].siteSuspended)).toHaveLength(2);
  });
});

describe('the sky and the sound of a site', () => {
  it('reads the hour and the weather of its own world', () => {
    const sky = { hour: 23, weather: 'rain', parts: [{ weather: 'rain', strength: 0.8 }], sun: { x: 0, y: -1, z: 0, height: -1 } } as unknown as SkyPicture;
    const outside = outsideOf(outsideStep(sky)), { building, planet } = sampleWorks('farm');
    expect(sitePlan({ building, planet, outside }, siteStep(building, planet, SITE_AT)).site!.outside).toEqual(outside);
    expect(outside!.daylight).toBeLessThan(0.3); expect(outside!.fall?.kind).toBe('rain');
  });
  it('is silent when nobody works there', () => {
    const { building, planet } = sampleWorks('farm'), site = readWorksite(planet, building, 1);
    expect(roomTone(site, false, SITE_AT).power).toBe(0);
    expect(new Set(SITE_HITS).size).toBe(SITE_HITS.length);
  });
});
