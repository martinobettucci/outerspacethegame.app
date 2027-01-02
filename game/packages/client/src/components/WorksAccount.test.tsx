/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/DESIGN_SYSTEM_APP.md §14.158 | docs/MANUAL_PLAN.md §10.135 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/DESIGN_SYSTEM_APP.md §14.149 | docs/DAT.md §14.143 | docs/MANUAL_PLAN.md §10.127 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { WorkReading } from '../api';
import { DurationProvider } from '../hooks/durations';
import { startsWaitingText, takeAtPace } from '../unlock/WorksPrice';
import { takenNow } from '../scenes/three/works/progress';
import { StillWorks, WorksAccount, WorksTakes } from './WorksAccount';

// One instant for the shared clock and for the readings.
vi.hoisted(() => vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] }));
const HOUR = 3_600_000, NOW = 1_800_000_000_000;
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString();
/** Twelve game hours of works in three real hours, a third of them done. */
const work = (over: Partial<WorkReading> = {}): WorkReading => ({
  id: 'w', kind: 'build', state: 'running', prepaid: false, totalMs: 3 * HOUR, doneMs: HOUR, asOf: at(0),
  price: { ore: 30, silicon: 6 }, taken: { ore: 10, silicon: 2 }, perDay: { ore: 60, silicon: 12 },
  waitingFor: [], stop: null, endsAt: at(2), returns: { ore: 5, silicon: 1 }, ...over,
});
const show = (reading: WorkReading, lang: 'en' | 'fr' = 'en') =>
  renderToStaticMarkup(<DurationProvider value={4}><WorksAccount works={reading} lang={lang} /></DurationProvider>)
    .replace(/\s/gu, ' ');

describe('the goods of a work under way', () => {
  it('keeps the paid part and drops every active rate during a manual suspension', () => {
    const frozen = work({ state: 'suspended', perDay: {}, endsAt: null, workers: 0 });
    const text = show(frozen);
    expect(text).toContain('Suspended by you');
    expect(text).toContain('10 T taken of 30 T');
    expect(text).not.toMatch(/an hour|a day|real time|by themselves/);
    expect(show(frozen, 'fr')).toContain('Suspendu par vous');
    expect(renderToStaticMarkup(<StillWorks works={frozen} label="A" lang="en" />)).toContain('Suspended by you');
  });
  it('names the reduced crew and says where waiting workers remain', () => {
    const short = work({ state: 'waiting', waitingFor: ['ore'], workers: 4, requestedWorkers: 12 });
    expect(show(short)).toMatch(/4k.*12k/);
    expect(show(short, 'fr')).toContain('L’équipe reste sur place.');
  });
  it.each(['en', 'fr'] as const)('announces the lost hands and the longer wait once in %s, without a clock', lang => {
    const html = show(work({ workers: 4, requestedWorkers: 12 }), lang);
    const notice = html.split('aria-atomic="true">')[1]!.split('<')[0]!;
    expect(notice).toMatch(/4k.*12k/);
    expect(notice).toContain(lang === 'fr' ? 'plus de temps' : 'longer');
    expect(notice).not.toMatch(/real time|temps réel/);
  });
  it('gives what was taken, what is left and the pace', () => {
    const html = show(work());
    expect(html).toContain('Under way');
    expect(html).toContain('10 T taken of 30 T');
    // Shorter than a day: a take by the day would pass the whole price.
    expect(html).toContain('20 T still to take · 2.5 T an hour');
    expect(show(work(), 'fr')).toContain('20 T encore à prendre · 2,5 T par heure');
  });
  it('follows the clock between two readings, and stops with the work', () => {
    expect(show(work({ asOf: at(-1) }))).toContain('20 T taken of 30 T');
    expect(show(work({ asOf: at(-1), state: 'waiting', waitingFor: ['ore'] }))).toContain('10 T taken of 30 T');
    expect(show(work({ asOf: at(-1), stop: { at: at(-0.5), goods: ['ore'] } }))).toContain('15 T taken of 30 T');
  });
  it('announces a shortage with its time and the end that follows', () => {
    const html = show(work({ stop: { at: at(1), goods: ['ore'] }, endsAt: at(5) }));
    expect(html).toContain('Runs short in 4 h in game · 1 h real time: Ore');
    expect(html).toContain('Expected end in 20 h in game · 5 h real time.');
    // The clock is on the screen and never in the announcement.
    expect(html.split('aria-atomic="true">')[1]!.split('<')[0]).toBe('Will run short: Ore');
  });
  it('names every good waited for, and never invents an end', () => {
    const html = show(work({ state: 'waiting', waitingFor: ['ore', 'silicon'], stop: { at: at(0), goods: ['ore', 'silicon'] }, endsAt: null }));
    expect(html).toContain('Waits for: Ore, Silicon');
    expect(html).toContain('no end can be foreseen');
    expect(html.match(/data-short="true"/g)).toHaveLength(2);
    expect(show(work({ state: 'waiting', waitingFor: ['ore'], endsAt: at(3) }), 'fr')).toContain('Attend : Minerai');
  });
  it('says when all is paid, and when the world stands still', () => {
    const paid = show(work({ prepaid: true, taken: { ore: 30, silicon: 6 }, perDay: {} }));
    expect(paid).toContain('Everything is already paid');
    expect(paid).toContain('30 T taken of 30 T');
    expect(paid).not.toContain('still to take');
    expect(show(work({ state: 'held', stop: null, endsAt: null }))).toContain('Stands still with the world');
  });
  it('keeps a stopped work in the list with its share, without a countdown', () => {
    const line = (reading: WorkReading, lang: 'en' | 'fr') =>
      renderToStaticMarkup(<StillWorks works={reading} label="03 · Mine · L1" lang={lang} />).replace(/\s/gu, ' ');
    const html = line(work({ state: 'waiting', waitingFor: ['ore'] }), 'en');
    expect(html).toContain('Waits for: Ore');
    expect(html).toContain('33% built');
    expect(html).not.toContain('role="timer"');
    expect(line(work({ state: 'held' }), 'fr')).toContain('À l’arrêt avec ce monde');
  });
});

/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_SYSTEM_APP.md §14.158 */
describe.each(['en', 'fr'] as const)('the start and the crew of works in %s', lang => {
  const plain = (reading: WorkReading) => show(reading, lang).replace(/<[^>]*>/g, ' ');
  const count = (text: string, part: RegExp) => text.match(part)?.length ?? 0;

  it('says at what amount the work starts and when, once each', () => {
    const waiting = work({ state: 'waiting', waitingFor: ['ore'], toStart: { ore: 0.8 }, startsAt: at(1), endsAt: at(3) });
    const html = show(waiting, lang), screen = html.split('class="site-stage__spoken"')[0]!;
    expect(screen).toContain(lang === 'fr'
      ? 'Reprend à 0,8 T de minerai, dans 4 h en jeu · 1 h en temps réel'
      : 'Restarts at 0.8 T of ore, in 4 h in game · 1 h real time');
    expect(count(screen, /0[.,]8 T/g)).toBe(1);
    expect(screen).not.toMatch(/by themselves|repartent seuls/);
    // The spoken line has the amount, never the clock.
    const notice = html.split('aria-atomic="true">')[1]!.split('<')[0]!;
    expect(notice).toBe(lang === 'fr' ? 'Reprend à 0,8 T de minerai' : 'Restarts at 0.8 T of ore');
    // Nothing done yet: it starts, it does not restart.
    expect(show({ ...waiting, doneMs: 0 }, lang)).toContain(lang === 'fr' ? 'Commence à 0,8 T' : 'Starts at 0.8 T');
    const two = work({ state: 'waiting', waitingFor: ['ore', 'silicon'], toStart: { ore: 2.5 }, startsAt: null, endsAt: null });
    expect(show(two, lang)).toContain(lang === 'fr' ? 'Reprend à 2,5 T de minerai. Attend : Silicium' : 'Restarts at 2.5 T of ore. Waits for: Silicon');
    // A list row keeps the goods alone: the panel beside it has the figure.
    const row = renderToStaticMarkup(<StillWorks works={waiting} label="A" lang={lang} />);
    expect(row).not.toMatch(/0[.,]8/);
  });

  it('tells a suspended work who comes back, never who is missing', () => {
    const paused = work({ state: 'suspended', perDay: {}, endsAt: null, workers: 0, requestedWorkers: 20 });
    const text = plain(paused);
    expect(text).toContain(lang === 'fr'
      ? 'Aucun ouvrier mobilisé, aucune matière prise. 20k ouvriers reviennent à la reprise.'
      : 'No workers or goods are used. 20k workers return when you resume.');
    expect(count(text, /20k/g)).toBe(1);
    expect(text).not.toContain(lang === 'fr' ? 'Il reste' : 'Only 0k');
    const alone = plain({ ...paused, requestedWorkers: 0 });
    expect(alone).toContain(lang === 'fr' ? 'aucune matière prise.' : 'No workers or goods are used.');
    expect(alone).not.toMatch(lang === 'fr' ? /reviennent/ : /return when/);
  });
});

describe.each(['en', 'fr'] as const)('short readings in %s', lang => {
  const kg = lang === 'fr' ? 'moins de 1 kg' : 'less than 1 kg';
  const rounded = lang === 'fr' ? '0,33 T' : '0.33 T';

  it.each([1, 3600])('keeps a gram in both accounts at ×%i and leaves the exact progress alone', scale => {
    const w = work({ state: 'waiting', doneMs: 0, waitingFor: ['ore'], endsAt: null, price: { ore: 15, silicon: 1 },
      taken: { ore: 0.329947, silicon: 0.999999 } });
    for (const card of [<WorksAccount works={w} lang={lang} />, <WorksTakes good="ore" buildings={[]} orders={[w]} lang={lang} />]) {
      const html = renderToStaticMarkup(<DurationProvider value={scale}>{card}</DurationProvider>);
      const text = html.replace(/<[^>]*>/g, ' ').replace(/\s/gu, ' ');
      expect.soft(text).toContain(rounded);
      expect.soft(text).not.toMatch(/[.,]\d{4}/);
    }
    const silicon = renderToStaticMarkup(<WorksTakes good="silicon" buildings={[]} orders={[w]} lang={lang} />);
    expect(silicon.replace(/\s/gu, ' ')).toContain(kg);
    expect(takenNow(w, 'ore', 0)).toBe(0.329947);
    expect(show(w, lang)).toContain('value="0.329947"');
  });

  it('keeps an exact kilo boundary after adding or reserving goods', () => {
    const shortage = (need: number, have: number) => startsWaitingText({ short: [{ good: 'ore', need, have }] }, lang)!
      .replace(/\s/gu, ' ');
    const exact = shortage(0.1 + 0.2, 0.3 - 0.1);
    expect(exact).toContain(lang === 'fr' ? '0,3 T' : '0.3 T');
    expect(exact).toContain(lang === 'fr' ? '0,2 T' : '0.2 T');
    const gram = shortage(0.300001, 0.199999);
    expect(gram).toContain(lang === 'fr' ? '0,301 T' : '0.301 T');
    expect(gram).toContain(lang === 'fr' ? '0,199 T' : '0.199 T');
  });

  it('separates zero, a trace and exactly a kilo in the quote and the rate', () => {
    const pace = (n: number) => takeAtPace(n, HOUR, HOUR, lang).replace(/\s/gu, ' ');
    expect(pace(0)).toMatch(/^0 T /);
    // One pace on the bill, never the day and the hour side by side (§14.190).
    expect(pace(24)).not.toContain('·');
    for (const trace of [0.0000001, 0.000001, 0.000999]) expect(pace(trace)).toContain(kg);
    expect(pace(0.001)).toContain(lang === 'fr' ? '0,001 T' : '0.001 T');
    expect(pace(0.329947)).toContain(rounded);
    const shortage = startsWaitingText({ short: [{ good: 'ore', need: 0.0011, have: 0.0006 }] }, lang)!;
    expect(shortage.replace(/\s/gu, ' ')).toContain(kg);
    expect(shortage.replace(/\s/gu, ' ')).toContain(lang === 'fr' ? '0,002 T' : '0.002 T');
  });
});
