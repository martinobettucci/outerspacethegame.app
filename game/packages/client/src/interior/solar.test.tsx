/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GENERATOR_CELLS, SOLAR_HOURS, SOLAR_SKY, type GeneratorLevel, type SkyPicture } from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../api';
import { readWorksite } from '../scenes/three/worksite/site';
import { IntegrityBlock } from '../components/panel/SmallBlocks';
import { WorksBlock } from '../components/panel/WorksBlock';
import { GeneratorPanel } from '../components/GeneratorReadings';
import { LanguageScope } from '../i18n/session';
import { interiorLabels } from '../i18n/interiorLabels';
import { sampleSolar, solarCondition, solarRepair, solarState } from '../scenes/three/sideview/sampleSolar';
import { contentSignature } from '../scenes/three/sideview/stage';
import { daylightOf, paceOf, peopled, standsBy, underSky } from '../scenes/three/sideview/standby';
import { roomPlan, type RoomPlan } from './roomPlan';
import { objectName, roomLine, signText } from './signs';
import { roomAudible, roomTone } from './useRoomSound';
import { receiveSkies } from '../scenes/three/sky/skyClock';
import { InteriorView } from './InteriorView';
import { showDesk, useInterior } from './useInterior';
import { mountScreen } from '../testkit/liveScreen';
import { world as testWorld } from '../stockUses/world.fixture';
import { panelWords } from '../i18n/panelBlocks';
import { powerLabels } from '../i18n/powerLabels';

vi.mock('../audio/useAudio', () => {
  const manager = { listener: { field: vi.fn(), clear: vi.fn(), hears: () => true }, silenceRoom: vi.fn() };
  return { useAudio: () => ({ manager }) };
});
vi.mock('./scene', () => ({ loadScene: async () => { throw Error('offline'); } }));

const panelWorld = (state: ReturnType<typeof solarState>, patch: Partial<PlanetDetail> = {}) =>
  testWorld({ stock: 20, planet: { ...state.planet, tiles: 12, population: 100, popCap: 200, ...patch } });
const ids = (plan: RoomPlan) => plan.objects.map(o => o.id);
const levels: GeneratorLevel[] = [1, 2, 3];
const weather = Object.keys(SOLAR_SKY) as SkyPicture['weather'][];
const hurt = solarCondition(1, 'damaged');
describe('the owner’s reading, under the panels', () => {
  for (const level of levels) it('keeps the actual current in every sky, even at night, level ' + level, () => {
    for (const kind of weather) for (const share of [0.5, 1, 2]) for (const hour of [0, 12]) {
      const plan = sampleSolar(level, { weather: kind, hour, sunMinutes: share * SOLAR_HOURS * 60 });
      expect(underSky(plan)).toBe(true);
      expect(daylightOf(plan)).toBe(hour ? 1 : 0);
      expect(paceOf(plan)).toBeCloseTo(SOLAR_SKY[kind] * Math.min(1, share));
      expect(plan.crew).toBe(0);
      expect(roomAudible(plan) && peopled(plan)).toBe(true);
      expect(standsBy(plan)).toBe(false);
      expect(plan.solar?.parked).toBe(!hour || SOLAR_SKY[kind] === SOLAR_SKY.thunderstorm);
    }
  });
  it('uses the current of this very installation, never a forecast, the load of another machine or a missing reading', () => {
    const state = solarState(2);
    const power = state.planet.power!, site = power.sites[0]!;
    site.reading.now = GENERATOR_CELLS[1] * 0.13;
    power.sites.unshift({ ...site, buildingId: 'other', reading: site.next! });
    expect(paceOf(roomPlan(state))).toBeCloseTo(0.13);
    for (const other of [{ buildingId: 'elsewhere' }, { key: 'wind_turbine' }, { level: 1 }]) {
      power.sites[1] = { ...site, ...other } as typeof site;
      const plan = roomPlan(state);
      expect(paceOf(plan)).toBe(0);
      expect(roomAudible(plan)).toBe(false);
      expect(ids(plan)).not.toContain('desk-power');
    }
    delete state.planet.power;
    expect(paceOf(roomPlan(state))).toBe(0);
  });
  it('keeps the colony voice at the meter’s load with no staff, and silent during a stop', () => {
    const tone = (options: Parameters<typeof solarState>[1]) => {
      const reading = solarState(3, options);
      const room = roomPlan(reading), site = readWorksite(panelWorld(reading), reading.building as PlanetBuilding, 1);
      expect(site.building.workforce).toBe(0);
      expect(site.load).toBeCloseTo(paceOf(room)!);
      const sound = roomTone(site, roomAudible(room), 0);
      expect(sound.clip).toBe('solar_field');
      return sound.power;
    };
    const full = tone({ hour: 12 }), grey = tone({ weather: 'overcast' }), storm = tone({ weather: 'thunderstorm' });
    expect(full).toBeGreaterThan(grey);
    expect(grey).toBeGreaterThan(storm);
    expect(storm).toBeGreaterThan(0);
    expect(tone({ hour: 0 })).toBe(full);
    expect(tone({ stop: 'paused' })).toBe(0);
    expect(tone({ stop: 'storage_full' })).toBe(0);
    expect(tone({ stop: 'stopped', patch: { condition: solarCondition(3, 'abandoned') } })).toBe(0);
  });
  it('holds a broken panel without cutting the current until the actual stop', () => {
    const plan = sampleSolar(1, { patch: { condition: hurt, workforce: 80 } });
    expect(plan.solar).toMatchObject({ pace: 1, damaged: true, state: 'running' });
    expect(plan.crew).toBe(0);
    expect(ids(plan)).toEqual(['desk-power', 'desk-guard', 'desk-level']);
    for (const state of ['ruined', 'abandoned', 'repair'] as const) {
      const off = sampleSolar(2, { patch: { condition: solarCondition(2, state) } });
      expect(ids(off).includes('desk-guard')).toBe(state !== 'ruined');
      expect(off.solar).toMatchObject({ pace: 0, state });
      expect(roomAudible(off)).toBe(false);
    }
  });
  it.each(levels)('goes to the repair order of this field alone, level %i', level => {
    for (const state of ['running', 'waiting', 'held', 'suspended'] as const) {
      const onSite = sampleSolar(level, solarRepair(level, state));
      expect(onSite.solar).toMatchObject({ state: 'repair', held: state !== 'running', pace: 0 });
      expect(ids(onSite)).toEqual(['desk-power', 'desk-guard', 'desk-stand']);
      const elsewhere = sampleSolar(level, solarRepair(level, state, 'another'));
      expect(ids(elsewhere)).toEqual(['desk-power', 'desk-guard']);
    }
  });
  it('keeps the sky live when the field is cut off, with no change of shell for power or weather', () => {
    const on = sampleSolar(2);
    for (const stop of ['paused', 'storage_full', 'sealed', 'stopped'] as const) {
      const plan = sampleSolar(2, { stop, hour: 0, weather: 'rain' });
      expect(plan.solar).toMatchObject({ state: stop, pace: 0 });
      expect(roomAudible(plan)).toBe(false);
      expect(standsBy(plan)).toBe(true);
      expect(peopled(plan)).toBe(true);
      expect(contentSignature(plan)).toBe(contentSignature(on));
    }
    const calm = sampleSolar(2, { stop: 'paused', wind: 0 });
    expect(peopled(calm)).toBe(false);
    expect(contentSignature(sampleSolar(2, { hour: 10, weather: 'blizzard' }))).toBe(contentSignature(on));
    expect(contentSignature(sampleSolar(2, { patch: { condition: hurt } }))).not.toBe(contentSignature(on));
  });
  it('shows the work in hand, even in a hold, without guessing how many people are there', () => {
    for (const state of ['running', 'waiting', 'held', 'suspended']) {
      const work = sampleSolar(2, { patch: { works: { kind: 'level', state, workers: 4 }, status: 'constructing', upgradeTo: 3 } });
      expect(work.solar).toMatchObject({ state: 'upgrade', held: state !== 'running', pace: 0 });
      expect(ids(work)).toEqual(['desk-power', 'desk-stand']);
      expect(work.crew).toBe(0);
    }
    for (const status of ['demolishing', 'occupied', 'unpowered']) {
      const plan = sampleSolar(2, { patch: { status } });
      expect(paceOf(plan)).toBe(0);
      expect(ids(plan)).not.toContain('desk-level');
      expect(ids(plan).includes('desk-stand')).toBe(status === 'demolishing');
    }
  });
  for (const lang of ['en', 'fr'] as const) it('keeps the figures in Power and the very same choices in the backup list, ' + lang, () => {
    const state = solarState(1, { weather: 'overcast' });
    const plan = roomPlan(state);
    const site = state.planet.power!.sites[0]!;
    expect(renderToStaticMarkup(<LanguageScope lang={lang}><GeneratorPanel site={site} lang={lang} onRun={() => {}} /></LanguageScope>)).toContain('data-use-target="power"');
    expect(ids(plan)).toEqual(['desk-power', 'desk-level']);
    expect(ids(sampleSolar(3))).toEqual(['desk-power']);
    expect(ids(sampleSolar(1, { planet: { tech: { maxLevel: { solar_field: 1 } } } }))).toEqual(['desk-power']);
    const t = interiorLabels[lang];
    expect(t.inside.solar_field).toBeTruthy();
    for (const { objects } of [plan, sampleSolar(2, { patch: { condition: hurt, status: 'demolishing' } })]) for (const o of objects) {
      expect(o.kind).toBe('desk');
      if (o.kind !== 'desk') continue;
      expect(o.action).toEqual({ open: 'desk', desk: o.desk });
      expect(objectName(o, lang)).toBe(t.desks[o.desk]);
      expect(signText(o, lang)).toBe('');
    }
    expect(roomLine(plan, lang)).not.toMatch(/[0-9%]/);
    expect(roomLine(plan, lang)).not.toBe(roomLine(sampleSolar(1, { hour: 0 }), lang));
    expect(plan.notes).toEqual([]);
  });
});

describe('the meter at the foot of the mast', () => {
  for (const lang of ['en', 'fr'] as const) for (const working of [true, false]) {
    it('unfolds Power without switching it, ' + lang + (working ? ' running' : ' upgrading'), async () => {
      const state = solarState(1, { stop: working ? null : 'stopped' });
      const order = vi.fn();
      const screen = await mountScreen(<section className="ls-building-panel">
        <GeneratorPanel site={state.planet.power!.sites[0]!} lang={lang} onRun={working ? order : undefined} />
      </section>, undefined, lang);
      try {
        const panel = screen.all('.ls-building-panel')[0]!;
        const box = screen.all('[data-block=power]')[0]!, line = screen.find('summary');
        expect(line.textContent).toContain(panelWords[lang].block.power);
        await screen.press(line);
        expect(box.open).toBe(false);
        screen.find('section').focus();
        expect(showDesk(panel as unknown as HTMLElement, 'power')).toBe(true);
        await screen.wait(5);
        expect(box.open).toBe(true);
        expect(screen.focused()).toBe(working ? screen.find('button', powerLabels[lang].stop) : line);
        expect(order).not.toHaveBeenCalled();
        expect(screen.orders()).toEqual([]);
      } finally {
        await screen.close();
        vi.useRealTimers();
      }
    });
  }
});

describe.each(['fr', 'en'] as const)('the two separate signs of a repair · %s', lang => {
  it('unfolds the guard and then the repair order, leaving both untouched', async () => {
    const site = solarCondition(2, 'repair'), reading = solarState(2, solarRepair(2, 'suspended'));
    const building = reading.building as PlanetBuilding;
    const job: WorkReading = {
      id: 'mend', kind: 'repair', state: 'suspended', doneMs: 0, totalMs: site.repairDueAt! - site.incidentAt!,
      subject: { store: 'world', name: building.key, hostId: building.id }, asOf: new Date().toISOString(),
      price: { ore: site.repairOre }, taken: {}, prepaid: false, waitingFor: [], perDay: {},
      stop: null, endsAt: null, returns: {},
    };
    const world = panelWorld(reading, { name: 'Oryn', orders: [job], planetEfficiency: 1, machining: [] });
    expect(ids(roomPlan({ ...reading, planet: world }))).toEqual(['desk-power', 'desk-guard', 'desk-stand']);
    const locate = vi.fn(), order = vi.fn();
    const screen = await mountScreen(<section className="ls-building-panel">
      <WorksBlock building={building} site={readWorksite(world, building, 1)} world={world} lang={lang}
        scale={1} refresh={order} />
      <IntegrityBlock site={site} building={building} lang={lang} scale={1} ore={20} paced blocked={false}
        onLocate={locate} onRepair={order} />
    </section>, undefined, lang);
    try {
      const panel = screen.find('.ls-building-panel');
      for (const [desk, opened, selector] of [['guard', 'integrity', '.site-zoom'],
        ['stand', 'works', '[data-testid=work-toggle]']] as const) {
        const block = screen.find('[data-block=' + opened + ']');
        if (block.open) await screen.press(block.querySelector('summary')!);
        expect(block.open).toBe(false);
        expect(showDesk(panel as unknown as HTMLElement, desk)).toBe(true);
        await screen.wait(5);
        expect(block.open).toBe(true);
        expect(screen.focused()).toBe(screen.find(selector));
      }
      expect(locate).not.toHaveBeenCalled();
      expect(order).not.toHaveBeenCalled();
      expect(screen.orders()).toEqual([]);
    } finally {
      await screen.close();
      vi.useRealTimers();
    }
  });
});

it('keeps the live sky, both languages and the same controls when the picture is lost', async () => {
  const state = solarState(1);
  const planet = panelWorld(state), building = state.building as PlanetBuilding;
  const site = readWorksite(planet, building, 1);
  const other = vi.fn(), order = vi.fn();
  const message = vi.spyOn(console, 'warn').mockImplementation(() => {});
  function Visit() {
    const room = useInterior(building.id);
    return <InteriorView building={building} planet={planet} craft={null} gear={null} room={{ ...room, order }}
      site={site} command={other} people={other} sales={other} chart={other} defend={other} study={other} />;
  }
  receiveSkies({ atMs: 1, skies: { [planet.id]: state.solarSky! } });
  const screen = await mountScreen(<Visit />, undefined, 'en');
  try {
    expect(message).toHaveBeenCalledWith('Unable to open the interior scene', expect.any(Error));
    expect(screen.find('.room-list').textContent).toContain(interiorLabels.en.offline);
    for (const lang of ['en', 'fr'] as const) {
      await screen.speak(lang);
      const t = interiorLabels[lang];
      expect(screen.find('.room-view').getAttribute('aria-label')).toBe(t.inside.solar_field);
      for (const [hour, pose] of [[12, 'tracking'], [0, 'parked']] as const) {
        const sky = solarState(1, { hour }).solarSky!;
        await act(async () => receiveSkies({ atMs: 2, skies: { [planet.id]: sky } }));
        expect(screen.find('.room-plate').textContent).toContain(t.solar[pose]);
      }
      for (const desk of ['level', 'power'] as const) {
        await screen.press(screen.find('button', t.desks[desk]));
        expect(order).toHaveBeenLastCalledWith(desk, undefined, undefined);
      }
      expect(screen.all('.room-notes')).toHaveLength(0);
    }
    await act(async () => receiveSkies(null));
    expect(screen.find('.room-plate').textContent).toContain(interiorLabels.fr.solar.waiting);
    expect(other).not.toHaveBeenCalled();
    expect(screen.requests).toEqual([]);
  } finally {
    await screen.close();
    receiveSkies(null);
    message.mockRestore();
    vi.useRealTimers();
  }
});
