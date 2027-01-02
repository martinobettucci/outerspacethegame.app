/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @verifies docs/BACKLOG.md#O1-111 | docs/DESIGN_SYSTEM_APP.md §14.197 | docs/MANUAL_PLAN.md §10.175 */
/** @spec docs/BACKLOG.md#O5-43 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
/** @verifies docs/BACKLOG.md#O5-43 | docs/DESIGN_SYSTEM_APP.md §14.191 | docs/MANUAL_PLAN.md §10.169 */
import { ARTIFICIAL_LAND, BUILDINGS, emptyResidents, isGenerator, type BuildingKey, jobsOptimal, recipesForBuilding, recommendedCrew, settleShift, type ShiftInput } from '@atg/shared';
import { readFileSync } from 'node:fs';
import { act, useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { specimen } from '../../studies/yard/specimen';
import type { PlanetDetail } from '../api';
import { formatPeople } from '../i18n/displayUnits';
import { LanguageScope } from '../i18n/session';
import type { Language } from '../i18n/terms';
import { mountScreen, type Found, type LiveScreen } from '../testkit/liveScreen';
import { BuildingPanel } from './BuildingPanel';
import { CrewSlider } from './CrewSlider';
import { ServiceShift } from './ServiceShift';

vi.mock('../scenes/three/panelHardware', () => ({ mountPart: () => ({ set() {}, unmount() {} }) }));
vi.mock('../audio/useAudio', () => ({ useAudio: () => ({
  manager: { listener: { field() {}, clear() {} }, action: { visible() {} } },
}) }));

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const plain = (text: string) => text.replace(/\s/gu, ' ');
const said = (selector: string) => plain(screen!.all(selector).map((e) => e.textContent).join(' '));
const times = (text: string, part: string) => text.split(part).length - 1;
const field = () => screen!.all('.crew-slider input[type="number"]')[0]!;
const track = () => screen!.all('.crew-slider input[type="range"]')[0]!;
const key = () => screen!.all('.crew-slider__best')[0];
const mark = () => screen!.all('.crew-slider__mark')[0];
const tick = () => screen!.all('.hw-mark')[0];

type Desk = Partial<ComponentProps<typeof CrewSlider>> & { start?: number; heard?: (n: number) => void };
function Station({ start, heard, current = 10, assigned = current, adults = 100, best = 70, ...rest }: Desk) {
  const [value, set] = useState(start ?? current);
  return <CrewSlider {...rest} current={current} assigned={assigned} adults={adults} best={best}
    value={value} edit={(n) => { heard?.(n); set(n); }} />;
}
const open = async (desk: Desk = {}, lang: Language = 'en') => {
  screen = await mountScreen(<Station {...desk} />, undefined, lang);
};

describe('the range of the crew slider (§14.191)', () => {
  it('runs in whole people from none to the crew plus the free adults', async () => {
    // Twenty of the thirty assigned work elsewhere: ten here, seventy free.
    await open({ current: 10, assigned: 30, adults: 40 });
    expect(track().getAttribute('min')).toBe('0');
    expect(track().getAttribute('max')).toBe('20');
    expect(track().getAttribute('step')).toBe('1');
    expect(field().getAttribute('max')).toBe('20');
    // The people left free are a result of a change: nothing to say before one.
    expect(screen!.all('.crew-slider__left')).toHaveLength(0);
    await screen!.type(field(), '12');
    expect(said('.crew-slider__left')).toContain('Free after change 8k');
  });

  it('still lets a falling population release its crew', async () => {
    await open({ current: 50, assigned: 80, adults: 40 });
    expect(track().getAttribute('max')).toBe('50');
    expect(said('.crew-slider__left')).toContain('Overbooked 40k');
    await screen!.type(field(), '0');
    expect(field().getAttribute('aria-invalid')).toBe('false');
  });

  it('keeps the typed number and the slider on one value', async () => {
    const heard = vi.fn();
    await open({ heard });
    await screen!.type(field(), '33');
    expect(track().value).toBe('33');
    await screen!.type(track(), '12');
    expect(field().value).toBe('12');
    expect(heard).toHaveBeenLastCalledWith(12);
  });

  it('refuses a number beyond the end or in pieces, and says up to what', async () => {
    await open();
    await screen!.type(field(), '120');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(screen!.all('.crew-slider__left')).toHaveLength(0);
    expect(plain(screen!.find('alert').textContent)).toBe('Choose a whole number up to 100k.');
    expect(track().value).toBe('100');
    await screen!.type(field(), '2.5');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(track().value).toBe('2');
  });
});

describe.each([
  ['en', 'Best crew', 'Take everyone free'],
  ['fr', 'Meilleure équipe', 'Prendre tout le personnel libre'],
] as const)('the mark and its button · %s', (lang, best, everyone) => {
  it('marks the best crew and moves the slider there, with no order', async () => {
    const heard = vi.fn();
    await open({ heard }, lang);
    expect(plain(mark()!.textContent!)).toBe('70k');
    expect(Number(mark()!.style['--at'])).toBe(0.7);
    expect(Number(tick()!.style['--at'])).toBe(0.7);
    expect(plain(key()!.textContent!)).toBe(best);
    expect(key()!.getAttribute('type')).toBe('button');
    await screen!.press(key()!);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledWith(70);
    expect(field().value).toBe('70');
    expect(track().value).toBe('70');
    expect(screen!.orders()).toHaveLength(0);
  });

  it('points past the end of the track when too few are free', async () => {
    await open({ adults: 70 }, lang);
    expect(plain(mark()!.textContent!)).toBe('70k');
    expect(mark()!.hasAttribute('data-beyond')).toBe(false);
    await screen!.close();
    await open({ adults: 40 }, lang);
    expect(Number(mark()!.style['--at'])).toBe(1);
    expect(mark()!.hasAttribute('data-beyond')).toBe(true);
    expect(plain(mark()!.textContent!)).toBe('70k →');
    expect(plain(key()!.textContent!)).toBe(everyone);
    await screen!.press(key()!);
    expect(field().value).toBe('40');
  });

  it('has nothing to move when nobody is there', async () => {
    await open({ current: 0, adults: 0 }, lang);
    expect(track().disabled).toBe(true);
    expect(plain(key()!.textContent!)).toBe(everyone);
    expect(key()!.disabled).toBe(true);
  });
});

describe('past the mark, and without a mark', () => {
  it('allows more people than the best crew', async () => {
    await open();
    await screen!.type(field(), '90');
    expect(field().getAttribute('aria-invalid')).toBe('false');
    expect(track().value).toBe('90');
    expect(screen!.all('[role="alert"]')).toHaveLength(0);
  });

  it('draws neither mark nor key for a building that ignores its crew', async () => {
    await open({ best: 0 });
    expect(mark()).toBeUndefined();
    expect(tick()).toBeUndefined();
    expect(key()).toBeUndefined();
    expect(track().getAttribute('max')).toBe('100');
  });
});

const fire = async (target: Found, type: string, fields: object = {}) => {
  let free = true;
  await act(async () => {
    free = target.dispatchEvent({ type, target: target as never, bubbles: true, defaultPrevented: false, ...fields });
  });
  return free;
};
const finger = (x: number, y = 20) => ({ pointerId: 4, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y });
const touched = (x: number) => ({ touches: [{ clientX: x, clientY: 20 }] });

describe('a finger on the crew slider', () => {
  // The track is 232 px: the grip travels from 16 to 216. Ten people of a hundred sit at 36.
  const grip = async () => {
    const heard = vi.fn();
    await open({ heard });
    const range = track() as Found & { hasPointerCapture: () => boolean };
    range.getBoundingClientRect = () => ({ left: 0, top: 0, right: 232, bottom: 44, width: 232, height: 44, x: 0, y: 0 });
    range.hasPointerCapture = () => false;
    return { range, heard };
  };

  it('holds the page only when it starts on the grip', async () => {
    const { range } = await grip();
    expect(await fire(range, 'touchstart', touched(40))).toBe(false);
    expect(await fire(range, 'touchstart', touched(150))).toBe(true);
  });

  it('leaves the crew alone while the panel scrolls, even if the field of the browser moves', async () => {
    const { range, heard } = await grip();
    await fire(range, 'pointerdown', finger(116));
    await fire(range, 'touchstart', touched(116));
    await screen!.type(range, '90');
    await fire(range, 'pointermove', finger(118, 80));
    await fire(range, 'pointercancel', finger(118, 80));
    await fire(range, 'touchcancel', touched(118));
    expect(heard).not.toHaveBeenCalled();
    expect(field().value).toBe('10');
  });

  it('sets the crew on a tap, and follows a sideways drag', async () => {
    const { range, heard } = await grip();
    await fire(range, 'pointerdown', finger(116));
    expect(heard).not.toHaveBeenCalled();
    await fire(range, 'pointerup', finger(116));
    expect(field().value).toBe('50');
    await fire(range, 'pointerdown', finger(176));
    await fire(range, 'pointermove', finger(196, 22));
    expect(field().value).toBe('90');
    await fire(range, 'pointermove', finger(136, 22));
    await fire(range, 'pointerup', finger(136, 22));
    expect(field().value).toBe('60');
  });
});

const staff = (more: Partial<ComponentProps<typeof ServiceShift>> = {}) => function Desk() {
  const [value, set] = useState(more.value ?? 40);
  return <ServiceShift current={40} optimal={100} assigned={40} adults={200}
    {...more} value={value} edit={set} commit={() => {}} />;
};
const serve = async (more: Partial<ComponentProps<typeof ServiceShift>> = {}, lang: Language = 'en') => {
  const Desk = staff(more);
  screen = await mountScreen(<Desk />, undefined, lang);
};

describe('what the drawing cannot say on a service or a line', () => {
  it.each([
    ['en', 'People past the mark add nothing.', '30k add nothing here.'],
    ['fr', 'Au-delà du repère, le personnel n’apporte rien.', '30k n’apportent rien ici.'],
  ] as const)('says that extra hands stand idle · %s', async (lang, rule, idle) => {
    await serve({}, lang);
    expect(said('[data-block=shift]')).not.toContain(rule);
    await screen!.type(field(), '100');
    expect(said('[data-block=shift]')).toContain(idle);
    expect(said('[data-block=shift]')).not.toContain(rule);
    expect(said('[data-block=shift]')).not.toMatch(/Full service from|Plein service/);
  });

  it('counts no idle hands when one setting alone cannot give them', async () => {
    await serve({ value: 100, pooled: true });
    expect(said('[data-block=shift]')).toContain('People past the mark add nothing.');
  });

  it('says that a military line slows past the mark', async () => {
    await serve({ rule: 'curve' });
    expect(said('[data-block=shift]')).not.toContain('Past the mark');
    await screen!.type(field(), '100');
    expect(said('[data-block=shift]')).toContain('Past the mark, the work slows down.');
    expect(said('[data-block=shift]')).not.toContain('Best at');
    // 0.7 × 100 hands, rounded as an industry rounds its crew.
    expect(plain(mark()!.textContent!)).toBe('70k');
  });

  it('says once that a crew changes nothing, without a mark', async () => {
    await serve({ rule: 'free' });
    expect(mark()).toBeUndefined();
    expect(key()).toBeUndefined();
    expect(said('[data-block=shift]')).toContain('A crew changes nothing here.');
  });

  it('writes the best number on its mark only', async () => {
    await serve();
    expect(times(said('[data-block=shift]'), '70k')).toBe(1);
    expect(said('[data-block=shift]')).not.toContain('Adults · planet');
    expect(said('[data-block=shift]')).not.toContain('Other shifts');
  });

  it('leaves it to the mark when too few are free', async () => {
    await serve({ adults: 50 });
    expect(said('.crew-slider__mark')).toBe('70k →');
    expect(screen!.all('.crew-slider__note')).toHaveLength(0);
  });
});

describe('the industry panel', () => {
  const site = specimen('smelter', 'temperate', 'steel_l', 1, 1);
  const idle = () => {};
  const panel = async (crew: number, lang: Language = 'en', adults = 1000) => {
    const apply = vi.fn();
    const shift: ShiftInput = {
      world: { population: 1000, planetMultiplier: 1, stocks: { ore: 900, carbon: 900 }, deposits: {},
        residents: { ...emptyResidents(), human: { actives: 1000, children: 0, seniors: 0 } } },
      posts: [{ buildingId: site.building.id, key: 'smelter', level: 1, recipe: 'steel_l', runPct: 100,
        baseBatchesPerDay: BUILDINGS.smelter.batchesPerDayByLevel![0], workforce: crew }],
      services: [], repairs: [], storageBaseT: 100_000, depotBonusT: 0, actives: 1000, assigned: crew, attending: 0,
    };
    const { workforceU, effBatchesPerDay, limiting } = settleShift(shift).rates.industries[0]!;
    const building = { ...site.building, workforce: crew, workforceU, effBatchesPerDay, limiting,
      workforceOptimal: jobsOptimal('smelter', 1, 1000) };
    const planet = { id: 'home', buildings: [building], shift, idle: [], tiles: 4, deposits: [],
      stock: { ore: { amount: 100, ratePerDay: 0 } }, tech: { unlocked: [], available: [] } } as unknown as PlanetDetail;
    screen = await mountScreen(<LanguageScope lang={lang}>
      <BuildingPanel lang={lang} bodyId="home" world={planet} refresh={async () => {}}
        site={{ ...site, building }} building={building} scale={1} ore={0} repairBlocked={false}
        gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
        storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
        workforceAssignable={adults} workforceAssigned={crew} maxLevelBySeed={3} onApply={apply} onLocate={idle}
        onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
        colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
        onFabricate={idle} onStudy={idle} onBuildShip={idle} />
    </LanguageScope>, undefined, lang);
    return { apply, best: recommendedCrew(building.workforceOptimal) };
  };

  it('has one slider, its mark at the recommended crew, and orders on Apply only', async () => {
    const { apply, best } = await panel(10);
    expect(screen!.all('.crew-slider')).toHaveLength(1);
    expect(screen!.all('[data-room-desk="shift"]')).toHaveLength(1);
    expect(screen!.all('[data-room-desk="shift"] input')[0]).toBe(field());
    expect(screen!.all('.production-workforce input')[0]).toBe(field());
    expect(plain(mark()!.textContent!)).toBe(plain(formatPeople('en', best)));
    await screen!.press(key()!);
    expect(field().value).toBe(String(best));
    expect(apply).not.toHaveBeenCalled();
    await screen!.press(screen!.all('[data-block=make] button[data-preview="true"]')[0]!);
    expect(apply).toHaveBeenCalledWith({ workforce: best });
  });

  it.each(['en', 'fr'] as const)('keeps no sentence for what the mark says, even with no crew · %s', async (lang) => {
    const { best } = await panel(0, lang);
    const text = said('[data-block=make]');
    expect(text).not.toMatch(/An industry is best|Une industrie est au mieux/);
    expect(text).not.toMatch(/planet-wide|sur la planète/);
    expect(screen!.all('.shift-forecast__example')).toHaveLength(0);
    expect(times(text, plain(formatPeople(lang, best)))).toBe(1);
  });

  it('refuses the order beyond the free adults', async () => {
    await panel(10, 'en', 20);
    await screen!.type(field(), '21');
    expect(plain(screen!.find('alert').textContent)).toBe('Choose a whole number up to 20k.');
    expect(screen!.all('[data-block=make] button[data-preview="true"]')[0]!.disabled).toBe(true);
    expect(field().getAttribute('aria-describedby')).toBe(screen!.find('alert').id);
  });
});

describe('every building of the catalogue', () => {
  const idle = () => {};
  const show = (key: BuildingKey, level = 1, cap = 3, lang: Language = 'en') => {
    const site = specimen(key, 'temperate', recipesForBuilding(key)[0]?.id ?? null, level, 1);
    const planet = { id: 'home', buildings: [site.building], idle: [], tiles: 4, deposits: [],
      peoples: { counts: { forged: { children: 0, actives: 0, seniors: 0 } },
        workshop: { capacity: 0, order: 0, overhauls: 0, hold: null, crew: { state: 'empty', crew: 0, best: 28 },
          recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } } },
      stock: { ore: { amount: 100, ratePerDay: 0 } }, tech: { unlocked: [], available: [] } } as unknown as PlanetDetail;
    return mountScreen(<LanguageScope lang={lang}>
      <BuildingPanel lang={lang} bodyId="home" world={planet} refresh={async () => {}}
        site={site} building={site.building} scale={1} ore={0} repairBlocked={false}
        gearInventory={{ items: [], capacity: 50, privateFree: 50, fabricating: [] }}
        storage={{ storageUsedT: 0, storageCapT: 100, storagePooledT: 0, storageU: 0, storageNext: null }}
        workforceAssignable={100} workforceAssigned={20} maxLevelBySeed={cap} onApply={idle} onLocate={idle}
        onRepair={async () => {}} onLevelUp={idle} onDemolish={idle} onClose={idle}
        colony={{ researched: true, issued: false, stored: 0, port: true, cost: {} }}
        onFabricate={idle} onStudy={idle} onBuildShip={idle} />
    </LanguageScope>, undefined, lang);
  };
  const keys = Object.keys(BUILDINGS) as BuildingKey[];
  const crewless = (key: BuildingKey) => isGenerator(key) || key === ARTIFICIAL_LAND;

  it.each(keys)('%s sets its people with this control, or has none', async (key) => {
    screen = await show(key);
    expect(screen.all('.crew-slider')).toHaveLength(crewless(key) ? 0 : 1);
    expect(screen.all('.crew-slider input[type="range"]')).toHaveLength(crewless(key) ? 0 : 1);
  });

  it.each(keys)('%s says that its world stops it below level 3', async (key) => {
    screen = await show(key, 1, 1);
    const line = said('[data-world-limit]');
    if (key === ARTIFICIAL_LAND) return expect(line).toBe('');
    expect(line).toContain('The DNA of this world limits this building to level 1.');
    expect(line.includes('more foods')).toBe(key === 'farm');
    expect(screen.all('[data-room-desk="level"]')).toHaveLength(0);
  });

  it('says it in French, and nothing of it at level 3 or while a level is left', async () => {
    screen = await show('farm', 2, 2, 'fr');
    expect(said('[data-world-limit]')).toContain('L’ADN de ce monde limite ce bâtiment au niveau 2. Une ferme de niveau supérieur ferait plus de nourritures.');
    await screen.close();
    screen = await show('farm', 3, 3);
    expect(said('[data-world-limit]')).toBe('');
    expect(said('[data-last-level]')).toBe('This is the highest level.');
    await screen.close();
    screen = await show('farm', 1, 2);
    expect(said('[data-world-limit]')).toBe('');
  });
});

describe('the handle of every slider', () => {
  it('hides the one of the browser in any window, reviews included', () => {
    const css = readFileSync(new URL('../styles/bridge.css', import.meta.url), 'utf8');
    const native = css.split('\n').filter((line) => /\.hw-(range|switch|horizontal|vertical|rotary)>input\[type=/.test(line));
    expect(native.length).toBeGreaterThan(3);
    for (const line of native) expect(line).toMatch(/^:root \.hw-/);
  });
});
