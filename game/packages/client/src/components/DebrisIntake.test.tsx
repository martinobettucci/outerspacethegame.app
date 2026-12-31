/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 | docs/DESIGN_SYSTEM_APP.md §14.235 | docs/MANUAL_PLAN.md §10.212 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JunkFieldView } from '../api';
import { hull } from '../testkit/fixtures';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { cargoWords, debrisLabels } from '../i18n/debrisLabels';
import { textFor } from '../i18n/language';
import { readChart, type ChartNotice } from '../scenes/chartNotice';
import { debrisCraft } from './recovery';
import { DebrisIntake } from './DebrisIntake';

const field: JunkFieldView = {
  id: '00000000-0000-4000-8000-000000000022', x: 10, y: 10, amountT: 5, floating: { ore: 1.5, water: 0.3 },
};
const pilot = hull({ containers: 3, itemCargo: ['steel'], vehicleContainers: 1, cargo: { ore: 0.6 } });
let screen: LiveScreen | undefined;
afterEach(async () => { await screen?.close(); screen = undefined; });

describe.each(['en', 'fr'] as const)('one recovery order in %s', lang => {
  const words = cargoWords[lang];
  const scoop = textFor(lang).galaxy.collectJunk;
  const ore = lang === 'fr' ? /^Minerai/ : /^Ore/;
  const water = lang === 'fr' ? /^Eau/ : /^Water/;
  it('takes only the chosen material without a collector and previews the true hold', async () => {
    const feedback = vi.fn<(notice: ChartNotice) => void>(), refresh = vi.fn(), scooped = vi.fn();
    const view = screen = await mountScreen(<DebrisIntake field={field} ship={pilot}
      feedback={feedback} refresh={refresh} scooped={scooped} />,
      () => ({ body: { collected: 0.21, fieldLeftT: 5 } }), lang);
    expect(view.all('[data-use-target="scoop"]')).toHaveLength(1);
    expect(view.all('button').some(b => b.textContent === scoop)).toBe(false);
    await view.press(view.find('button', water));
    expect(view.find('button', words.take).disabled).toBe(true);
    expect(view.find('.gx-slip').textContent).toContain(words.full);
    await view.press(view.find('button', ore));
    expect(view.find('.gx-slip').textContent).toContain(lang === 'fr' ? '0,4 T' : '0.4 T');
    for (const bad of ['0', '-1', 'Infinity', '0x1', '1e3', '0...2']) {
      await view.type(view.find('input'), bad);
      expect(view.find('button', words.take).disabled).toBe(true);
      expect(view.find('input').getAttribute('aria-invalid')).toBe('true');
    }
    await view.type(view.find('input'), lang === 'fr' ? '0,25' : '0.25');
    const other = lang === 'en' ? 'fr' : 'en';
    await view.speak(other);
    expect(view.find('input').value).toBe(lang === 'fr' ? '0,25' : '0.25');
    await view.press(view.find('button', cargoWords[other].take));
    expect(view.orders()).toEqual([{ method: 'POST', path: '/ships/' + pilot.id + '/collect-junk',
      body: { fieldId: field.id, resource: 'ore', tons: 0.25 } }]);
    expect(scooped).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalledOnce();
    expect(readChart(lang, feedback.mock.calls[0]![0])).toContain(lang === 'fr' ? '0,21' : '0.21');
  });
  it('distinguishes a box of junk from fragments and keeps the ordinary scoop intact', async () => {
    const ship = hull({ junkCollector: true, accessories: ['junk_collector'] });
    const view = screen = await mountScreen(<DebrisIntake field={{ ...field, floating: { junk: 0.7 } }} ship={ship}
      feedback={vi.fn()} refresh={vi.fn()} scooped={vi.fn()} />,
      () => ({ body: { collected: 0.7, fieldLeftT: 0 } }), lang);
    await view.press(view.find('button', scoop));
    expect(view.orders()[0]!.body).toBeUndefined();
    await view.press(view.find('button', /0[.,]7 T/));
    await view.press(view.find('button', words.take));
    expect(view.orders()[1]!.body).toEqual({ fieldId: field.id, resource: 'junk' });
    const fragments = view.all('button').find(b => b.textContent.startsWith(debrisLabels[lang].mass))!;
    expect(fragments.getAttribute('aria-pressed')).toBe('false');
    expect(view.all('button').some(b => b.textContent === scoop)).toBe(false);
    await view.press(fragments);
    expect(view.find('button', scoop).disabled).toBe(false);
  });
  it('leaves the reading visible on a busy hull with no order', async () => {
    const view = screen = await mountScreen(<DebrisIntake field={field} ship={hull({ morphingShield: 'cold' })}
      feedback={vi.fn()} refresh={vi.fn()} scooped={vi.fn()} />, undefined, lang);
    expect(view.find('.gx-slip').textContent).toContain(words.busy);
    expect(view.all('.drift-pile')).toHaveLength(2);
    expect(view.all('button')).toHaveLength(0);
  });
  it('refreshes after a refusal without spending a different pile when another captain gets there first', async () => {
    let point = field;
    const refresh = vi.fn(), feedback = vi.fn<(notice: ChartNotice) => void>(), scooped = vi.fn();
    const view = screen = await mountScreen(() => <DebrisIntake field={point} ship={pilot}
      feedback={feedback} refresh={refresh} scooped={scooped} />,
      () => ({ status: 409, body: { error: 'not_available' } }), lang);
    await view.press(view.find('button', ore));
    await view.press(view.find('button', words.take));
    expect(scooped).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledOnce();
    expect(readChart(lang, feedback.mock.calls[0]![0])).toContain(textFor(lang).galaxy.collectRefused);
    point = { ...field, floating: { water: 0.3 } };
    await view.speak(lang);
    expect(view.find('.gx-slip').textContent).toContain(words.gone);
    expect(view.orders()).toHaveLength(1);
    expect(view.all('button').every(b => b.getAttribute('aria-pressed') !== 'true')).toBe(true);
  });
});

it('offers a ship in place with a matching half-full box ahead of a distant or full collector', () => {
  const empty = hull({ x: 40, junkCollector: true }), full = hull({ cargo: { water: 8 }, junkCollector: true });
  expect(debrisCraft(field, [empty, full, pilot])[0]).toMatchObject({ ship: pilot, here: true, fits: true });
});
