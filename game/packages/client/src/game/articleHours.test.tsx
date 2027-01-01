/** @verifies docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247 */
import {
  ALL_TECH_KEYS, GEAR, SHIP_BUILD_HOURS, type Archetype, type BuildingKey, type HullSize,
} from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import type { PlanetBuilding, PlanetDetail } from '../api';
import { BuildingPanel } from '../components/BuildingPanel';
import { GearBlock, madeHere } from '../components/panel/GearBlock';
import { HullBlock } from '../components/panel/HullBlock';
import { YardReadout } from '../components/YardReadout';
import { durationPair, span } from '../hooks/durations';
import { readWorksite } from '../scenes/three/worksite/site';
import { LanguageScope } from '../i18n/session';
import { PlanetSpends, type ColonyAsk } from '../scenes/PlanetSpends';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { statsWorld } from '../testkit/statsWorld';
import { articleHours, hullHours } from './articleHours';

type Service = NonNullable<PlanetBuilding['service']>;
type Lang = 'en' | 'fr';

const service = (rate: number, more: Partial<Service> = {}): Service =>
  ({ rate, articleRate: rate, effective: rate, present: 5, needed: 10, standby: 0, lacks: [], ...more });

/** A site of the seeded world, turned into the maker under test. */
const site = (key: BuildingKey, read: Service | null = service(0.5), more: Partial<PlanetBuilding> = {}): PlanetBuilding =>
  ({ ...statsWorld().buildings.find((b) => b.id === 'port')!, id: 'site', key, level: 3, service: read, ...more });

const world = (buildings: PlanetBuilding[], governingArchetypes: Archetype[] = []): PlanetDetail => statsWorld({
  buildings,
  tech: { available: ALL_TECH_KEYS, maskAllowed: ALL_TECH_KEYS, unlocked: ALL_TECH_KEYS, maxLevel: {}, governingArchetypes, worksFactor: 1 },
});

describe('the hours of an article and of a hull', () => {
  const cryo = GEAR.cryo_larder!, router = GEAR.salvo_router!;
  it('takes twice the catalogue hours on a bench at half its rate', () => {
    expect(articleHours(site('lab'), cryo, 1)).toBe(2 * cryo.fabricationHours);
  });
  it('takes the catalogue hours times the government on a site without service', () => {
    expect(articleHours(site('lab', null), cryo, 0.75)).toBe(cryo.fabricationHours * 0.75);
    expect(articleHours(undefined, cryo, 0.5)).toBe(cryo.fabricationHours * 0.5);
  });
  it('reads the rate of the service when no rate of bench is given', () => {
    expect(articleHours(site('lab', service(0.25, { articleRate: undefined })), cryo, 1)).toBe(4 * cryo.fabricationHours);
  });
  it('gives a weapon the hours of its own line, whatever the bench and the government', () => {
    expect(articleHours(site('weapon_foundry', service(0.5, { lineHours: 30 })), router, 0.5)).toBe(30);
  });
  it('gives no hours to a weapon whose line cannot run', () => {
    expect(articleHours(site('weapon_foundry'), router, 1)).toBeUndefined();
    expect(articleHours(undefined, router, 1)).toBeUndefined();
  });
  it.each(['s', 'm', 'l'] as HullSize[])('lays a hull %s from the effect of its yard', (size) => {
    expect(hullHours(site('shipyard'), size, 1)).toBe(2 * SHIP_BUILD_HOURS[size]);
    expect(hullHours(site('shipyard', null), size, 0.75)).toBe(SHIP_BUILD_HOURS[size] * 0.75);
    expect(hullHours(undefined, size, 1)).toBe(SHIP_BUILD_HOURS[size]);
  });
});

/** The writing of the confirmation, on one line. */
const time = (hours: number, lang: Lang) => span(hours * 3_600_000, lang).replaceAll(' ', '\u00a0');
const gear = (host: PlanetBuilding, lang: Lang, governing: Archetype[] = []) => renderToStaticMarkup(
  <LanguageScope lang={lang}>
    <GearBlock building={host} world={world([host], governing)} maxLevelBySeed={3} lang={lang} onFabricate={() => undefined} />
  </LanguageScope>);
/** One card of the list, then its line of facts. */
const card = (html: string, key: string) => html.split('<article').find((part) => part.includes(`data-use-target="make:${key}"`)) ?? '';
const facts = (html: string, key: string) => /<small>([^<]*)<\/small>/.exec(card(html, key))?.[1] ?? '';

describe.each(['en', 'fr'] as Lang[])('the card of an article · %s', (lang) => {
  it('writes the time on this site and never the catalogue base', () => {
    const html = gear(site('lab'), lang);
    expect(card(html, 'cryo_larder')).toContain(time(48, lang));
    expect(card(html, 'cryo_larder')).not.toMatch(/\bbase\b/i);
    expect(facts(html, 'cryo_stasis_pod')).toContain('· ' + time(96, lang));
    expect(html).not.toMatch(/h (de )?base/);
  });

  const makers = [...new Set(Object.values(GEAR).filter((d) => !d.design && d.fabricator !== 'weapon_foundry').map((d) => d.fabricator))];
  it.each(makers)('writes it on every card of the %s', (key) => {
    const host = site(key), html = gear(host, lang);
    for (const made of madeHere(host))
      expect(facts(html, made.key), made.key).toContain(`· ${time(2 * made.fabricationHours, lang)}`);
  });

  it('keeps the time on a card that the site refuses for its level', () => {
    const html = gear(site('workshop', service(0.5), { level: 1 }), lang);
    expect(card(html, 'salvage_grapnel')).toContain('id="salvage_grapnel-limit"');
    expect(facts(html, 'salvage_grapnel')).toContain(`· ${time(2 * GEAR.salvage_grapnel!.fabricationHours, lang)}`);
  });

  it('applies the government of the world, written like the confirmation', () => {
    // Three quarters of 24 hours, on a bench at 35 % of its rate.
    expect(facts(gear(site('lab', service(0.35)), lang, ['industrialist']), 'cryo_larder'))
      .toContain(`· ${time(24 * 0.75 / 0.35, lang)}`);
  });

  it('gives every weapon the time of its line, with its minutes', () => {
    const foundry = site('weapon_foundry', service(0.5, { lineHours: 12.25 }));
    const html = gear(foundry, lang);
    for (const made of madeHere(foundry))
      expect(facts(html, made.key), made.key).toContain('· 12\u00a0h\u00a015\u00a0min');
  });

  it.each([
    ['a stopped line', () => site('weapon_foundry'), 'salvo_router'],
    ['a site with nobody at work', () => site('lab', service(0)), 'cryo_larder'],
  ] as const)('writes no time for %s', (_, host, key) => {
    const line = facts(gear(host(), lang), key);
    expect(line).not.toBe('');
    expect(line).not.toMatch(/\d\s(h|d|j|min)|∞|—|·\s*·|·\s*$/);
  });
});

const readout = (lang: Lang, hours?: number) => renderToStaticMarkup(
  <LanguageScope lang={lang}><YardReadout category="cargo" size="m" hours={hours} /></LanguageScope>);
const crewLine = (html: string) => /<strong>[^<]*<\/strong><span>(.*?)<\/span>/.exec(html)?.[1]?.replaceAll('<!-- -->', '') ?? '';

describe.each(['en', 'fr'] as Lang[])('the card of a hull · %s', (lang) => {
  it('writes the time it is given, like the confirmation', () => {
    expect(crewLine(readout(lang, 12.25))).toMatch(/· 12\u00a0h\u00a015\u00a0min$/);
    expect(readout(lang, 12.25)).not.toMatch(/h (de )?base/);
  });
  it('writes the catalogue hours of the size when no yard is read', () => {
    expect(crewLine(readout(lang))).toMatch(new RegExp(`· ${time(SHIP_BUILD_HOURS.m, lang)}$`));
  });
  it('writes no time and no separator for a stopped yard', () => {
    expect(crewLine(readout(lang, Infinity))).not.toBe('');
    expect(crewLine(readout(lang, Infinity))).not.toMatch(/∞|—|\d\s(h|d|j)$|·\s*$/);
  });
  it('takes the effect of the yard and the government, from the panel', () => {
    const yard = site('shipyard');
    const html = renderToStaticMarkup(<LanguageScope lang={lang}>
      <HullBlock building={yard} world={world([yard], ['industrialist'])} maxLevelBySeed={3} lang={lang} onBuildShip={() => undefined} />
    </LanguageScope>);
    expect(html).toContain(`${time(SHIP_BUILD_HOURS.s * 0.75 / 0.5, lang)}`);
  });
  it('is handed the same world by the building panel', () => {
    const yard = site('shipyard', service(0.25));
    const planet = world([yard]);
    const html = renderToStaticMarkup(<LanguageScope lang={lang}>
      <BuildingPanel lang={lang} bodyId={planet.id} building={yard} site={readWorksite(planet, yard, 1)} world={planet} storage={planet}
        climate={planet.climate} refresh={async () => undefined} scale={1} ore={0} repairBlocked={false} workforceAssignable={0}
        workforceAssigned={0} maxLevelBySeed={3} onApply={() => undefined} onLocate={() => undefined} onRepair={async () => undefined}
        onLevelUp={() => undefined} onDemolish={() => undefined} onClose={() => undefined} onBuildShip={() => undefined} />
    </LanguageScope>);
    expect(html).toContain(`${time(4 * SHIP_BUILD_HOURS.s, lang)}`);
  });
});

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as Lang[])('the confirmation · %s', (lang) => {
  const duration = async (host: PlanetBuilding, asked: ColonyAsk) => {
    screen = await mountScreen(
      <PlanetSpends planet={world([host])} asked={asked} scale={1} close={() => undefined} accepted={() => undefined} />,
      undefined, lang);
    return screen.all('.unlock-review').map((node) => node.textContent ?? '').join(' ').replace(/\s/gu, ' ');
  };
  const written = (hours: number) => durationPair(hours * 3_600_000, 1, lang).replace(/\s/gu, ' ');

  it('gives an article the time of its card', async () => {
    const lab = site('lab');
    expect(await duration(lab, { kind: 'fabricate', hostId: lab.id, itemKey: 'cryo_larder' })).toContain(written(48));
  });
  it('gives a hull the time of its card', async () => {
    const yard = site('shipyard');
    expect(await duration(yard, { kind: 'hull', input: { yardId: yard.id, category: 'cargo', size: 'm', name: 'Loutre' } }))
      .toContain(written(2 * SHIP_BUILD_HOURS.m));
  });
});
