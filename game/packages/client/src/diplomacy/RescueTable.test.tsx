/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.236 | docs/MANUAL_PLAN.md §10.213 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyResidents, formatWatch, resourceName, type RescueOrder, type RescueTable } from '@atg/shared';
import { PlanetStats } from '../components/PlanetStats';
import { formatPeople } from '../i18n/displayUnits';
import { tableWords } from '../i18n/exchangeTable';
import { mountScreen, type LiveScreen, type Service } from '../testkit/liveScreen';
import { statsWorld } from '../testkit/statsWorld';

let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

const colony = () => {
  const p = statsWorld({ rescue: { lost: true, nextAt: null } });
  const counts = emptyResidents();
  counts.forged.actives = 54;
  return { ...p, population: 54, pyramid: counts.forged, peoples: { ...p.peoples, counts } };
};
const nextAt = new Date(Date.now() + 86_400_000).toISOString();
function captain(): Service {
  let number = 0;
  const table: RescueTable = { visit: 'here', until: new Date(Date.now() + 600_000).toISOString(),
    remainingMs: 600_000, offered: [], stock: { ore: 500, food_2: 1.5 }, minimum: { key: 'ore', tons: 3.780414 }, quote: null };
  return request => {
    if (request.method === 'GET') return { body: { ships: [] } };
    const order = request.body as RescueOrder;
    if (order.kind === 'agree') return { body: { kind: 'landed', nextAt } };
    if (order.kind === 'leave') return { body: { kind: 'left' } };
    if (order.kind === 'offer') {
      table.offered = order.lines;
      const enough = order.lines.some(l => l.key === 'ore' && l.tons >= 200);
      table.quote = enough ? { ticket: 'ticket-' + ++number, count: 200, paid: [{ key: 'ore', tons: 189.02069 }],
        warnings: { water: { days: 0.95, cause: { resource: 'hydrogen', days: 0.8 } },
          food: { days: 4, hungry: ['vess'] }, oxygen: { days: 5 } }, homeless: true, crowded: false }
        : { ticket: null, count: 0, paid: [], warnings: {}, homeless: false, crowded: false };
    }
    return { body: { kind: 'table', table: structuredClone(table) } };
  };
}

async function tick(page: LiveScreen) {
  const box = page.find('input[type="checkbox"]');
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), 'checked')!.set!.call(box, true);
  await page.press(box);
}
const call = '[data-testid="rescue-call"]';
const buy = '[data-testid="rescue-agree"]';

describe.each(['en', 'fr'] as const)('Population • civilian rescue • %s', lang => {
  const t = tableWords[lang];
  const open = async (service = captain()) => {
    const ordered = vi.fn(), landing = vi.fn();
    const planet = colony();
    screen = await mountScreen(<PlanetStats planet={planet} viewer="pilot" first="population" scale={3600}
      onClose={() => undefined} onOrdered={ordered} onLanding={landing} />, service, lang);
    const page = screen;
    expect(page.all(call)).toHaveLength(1);
    await page.press(page.find(call));
    expect(page.orders()[0]).toMatchObject({ path: '/planets/' + planet.id + '/rescue', body: { kind: 'call' } });
    expect(landing).toHaveBeenCalledWith(true);
    await page.wait(5000);
    expect(landing).toHaveBeenLastCalledWith(false);
    expect(page.find('.table-window').textContent).toContain(t.title);
    return { page, ordered };
  };
  const put = async (page: LiveScreen, amount?: string) => {
    await page.press(page.find('.table-good', new RegExp(resourceName(lang, 'ore'))));
    if (amount) await page.type(page.find('.table-editor input'), amount);
    else await page.press(page.find('button', t.whole));
    await page.submit(page.find('.table-editor'));
  };

  it('lets the server alone name a loss and keeps the key away from a blocked world', async () => {
    const p = colony();
    for (const [rescue, text] of [[undefined, ''], [{ lost: true, nextAt: null, blocked: 'battle' }, 'battle'],
      [{ lost: true, nextAt: null, blocked: 'closed' }, 'closed'], [{ lost: true, nextAt }, 'next']] as const) {
      screen = await mountScreen(<PlanetStats planet={{ ...p, rescue }} viewer="pilot" first="population"
        onClose={() => undefined} />, undefined, lang);
      expect(screen.all(call)).toHaveLength(0);
      if (text) expect(screen.find('[data-testid="rescue-state"]').textContent.length).toBeGreaterThan(10);
      if (text === 'next') expect(screen.find('.rescue-state time').textContent).toBe(formatWatch(lang, Date.parse(nextAt), true));
      expect(screen.orders()).toEqual([]);
      await screen.close();
      screen = undefined;
    }
  });

  it('uses the existing editor, one consent and the signed ticket, then shows the wall date in Population', async () => {
    const { page, ordered } = await open();
    expect(page.all('.table-side')).toHaveLength(2);
    expect(page.all('.table-good')).toHaveLength(2);
    expect(page.find(buy).disabled).toBe(true);
    await put(page);
    expect(page.orders().at(-1)?.body).toEqual({ kind: 'offer', visit: 'here', lines: [{ key: 'ore', tons: 500 }] });
    const title = page.find('#table-theirs'), ship = title.parentElement!.textContent;
    expect(title.textContent).toContain(formatPeople(lang, 200));
    expect(title.getAttribute('aria-live')).toBe('polite');
    expect(ship.split(formatPeople(lang, 200))).toHaveLength(2);
    for (const count of [200, 120, 40, 18, 12]) expect(ship).toContain(formatPeople(lang, count));
    for (const good of ['water', 'oxygen', 'food_2', 'food_3']) expect(ship).toContain(resourceName(lang, good));
    const danger = page.find('[data-testid="rescue-outlook"]').textContent;
    expect(page.find('.rescue-reading').getAttribute('tabindex')).toBe('0');
    expect(danger).toContain(resourceName(lang, 'hydrogen'));
    expect(danger).toMatch(lang === 'fr' ? /réel/ : /real/);
    expect(danger).toMatch(lang === 'fr' ? /mour|mort/ : /die|death/);
    expect(page.find('#table-mine').parentElement!.textContent).toContain(lang === 'fr' ? '189,02069' : '189.02069');
    expect(page.all('[data-testid="confirm-check"]')).toHaveLength(1);
    expect(page.find(buy).disabled).toBe(true);
    await tick(page);
    expect(page.find(buy).disabled).toBe(false);
    expect(page.find(buy).getAttribute('aria-describedby')).toContain(page.find('[data-testid="confirm-check"]').id);
    await page.press(page.find(buy));
    expect(page.orders().at(-1)?.body).toEqual({ kind: 'agree', visit: 'here', ticket: 'ticket-1', confirmed: true });
    expect(ordered).toHaveBeenCalledOnce();
    expect(page.all('.table-window')).toHaveLength(0);
    expect(page.all(call)).toHaveLength(0);
    expect(page.find('[data-testid="rescue-state"]').textContent).toContain(formatWatch(lang, Date.parse(nextAt), true));
  });

  it('revokes consent on any edit and leaves an underpaid offer without spending the day', async () => {
    const { page } = await open();
    await put(page);
    await tick(page);
    await page.press(page.find('button', t.take(resourceName(lang, 'ore'))));
    expect(page.find(buy).disabled).toBe(true);
    expect(page.find('input[type="checkbox"]').checked).toBe(false);
    await put(page, lang === 'en' ? '1.5' : '1,5');
    expect(page.orders().at(-1)?.body).toMatchObject({ lines: [{ key: 'ore', tons: 1.5 }] });
    expect(page.find('input[type="checkbox"]').disabled).toBe(true);
    await page.press(page.find('button', t.back));
    expect(page.orders().at(-1)?.body).toEqual({ kind: 'leave', visit: 'here' });
    expect(page.orders().some(r => (r.body as RescueOrder).kind === 'agree')).toBe(false);
    expect(page.all(call)).toHaveLength(1);
  });

  it('leaves only what is still in stock and takes the waiting time from the server', async () => {
    const normal = captain();
    const { page } = await open(req => {
      const result = normal(req)!;
      const answer = result.body as { table: RescueTable };
      if (answer.table) {
        answer.table.until = new Date(Date.now() - 3_600_000).toISOString();
        answer.table.remainingMs = 30_000;
        if (answer.table.quote) {
          answer.table.stock.ore = 200;
          answer.table.offered = [{ key: 'ore', tons: 200 }];
        }
      }
      return result;
    });
    await put(page);
    const left = page.find('#table-mine').parentElement!.textContent;
    expect(left).toContain(lang === 'fr' ? '10,97931' : '10.97931');
    expect(left).not.toContain('310');
    await page.wait(30_001);
    expect(page.all(buy)).toHaveLength(0);
  });

  it.each(['rescueGone', 'rescueWaiting', 'rescueUnavailable'])('retires the terms after %s in another tab', async key => {
    const normal = captain();
    const { page, ordered } = await open(req => (req.body as RescueOrder | undefined)?.kind === 'agree'
      ? { status: 409, body: { error: 'not_available', detail: { key, args: {} } } } : normal(req));
    await put(page);
    await tick(page);
    await page.press(page.find(buy));
    expect(page.all('.table-side')).toHaveLength(0);
    expect(page.all(buy)).toHaveLength(0);
    expect(page.all('input[type="checkbox"]')).toHaveLength(0);
    const reason = page.find('alert').textContent;
    await page.speak(lang === 'en' ? 'fr' : 'en');
    expect(page.find('alert').textContent).not.toEqual(reason);
    await page.press(page.find('button', tableWords[lang === 'en' ? 'fr' : 'en'].back));
    expect(ordered).toHaveBeenCalledOnce();
    expect(page.orders().at(-1)?.body).toMatchObject({ kind: 'agree' });
  });

  it('keeps a failed agreement closed and translates the refusal in place', async () => {
    const normal = captain();
    const { page } = await open(req => (req.body as RescueOrder | undefined)?.kind === 'agree'
      ? { status: 409, body: { error: 'not_available', detail: { key: 'rescueChanged', args: {} } } } : normal(req));
    await put(page);
    await tick(page);
    await page.press(page.find(buy));
    expect(page.find(buy).disabled).toBe(true);
    const error = page.find('alert').textContent;
    await page.speak(lang === 'en' ? 'fr' : 'en');
    expect(page.find('alert').textContent).not.toEqual(error);
    await page.wait(600_000);
    expect(page.all(buy)).toHaveLength(0);
  });
});
