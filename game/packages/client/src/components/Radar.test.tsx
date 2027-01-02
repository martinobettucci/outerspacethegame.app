/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
/** @verifies docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { RadarInstrument, ShipContact } from '@atg/shared';
import { joinFixes, placeRadar, withoutBeacons } from '../scenes/three/radarBerths';
import { RadarCard } from './RadarMarks';
import { BeaconMarks } from './BeaconMarks';
import { RadarDesk, RadarGroups, RadarSwitch } from './RadarSwitch';
import { mountScreen } from '../testkit/liveScreen';

const fix = (id: string, x: number, y: number): ShipContact => ({
  id, x, y, name: 'Sirius ' + id, ownerName: 'Héloïse', category: 'cargo', size: 's',
  tier: 0, status: 'transit', protected: false,
});
const a = fix('a', 100, 145), b = fix('b', 136, 155);
const later = { ...a, x: 200, y: 145 };
const idle = () => {};

describe('radar on the chart', () => {
  it('uses only current grants and never continues past either reading', () => {
    const before = [{ ...a, tier: 2 as const, destination: { x: 787, y: 561 } }, b];
    const now = [later, fix('c', 35, 40)];
    expect(joinFixes(now, before, 0.25)).toEqual([{ ...later, x: 125 }, now[1]]);
    expect(joinFixes(now, before, 2)).toEqual(now);
    expect(joinFixes(now, before, -1)[0]).toEqual(a);
    expect(joinFixes([], before, 0)).toEqual([]);
    expect(withoutBeacons(now, [{ id: 'a' }])).toEqual([now[1]]);
  });
  it('moves a friendly broadcast at the shared fix and keeps the announced position current', () => {
    const html = renderToStaticMarkup(
      <BeaconMarks beacons={[{ ...a, link: 'friend' }]} positions={new Map([[a.id, { x: 25, y: 30 }]])}
        lang="en" selected={a.id} select={idle} project={(x, y) => ({ x, y })} />);
    expect(html).toContain('x1="25" y1="30"');
    expect(html).toContain('at 100 · 145 pc');
    expect(html.match(/class="beacon-mark"/g)).toHaveLength(1);
  });
  it('groups on screen, then separates at higher zoom and clears the names of worlds', () => {
    const single = placeRadar([b, a], 420, 400, []);
    expect(single).toHaveLength(1);
    expect(single[0]?.ids).toEqual(['a', 'b']);
    const world = { x: 84, y: 125, w: 132, h: 26 };
    const close = placeRadar([a, { ...b, x: 250 }], 480, 400, [world]);
    expect(close).toHaveLength(2);
    for (const box of close) {
      expect(box.w).toBeGreaterThanOrEqual(44);
      expect(box.h).toBeGreaterThanOrEqual(44);
      expect(box.x + box.w <= world.x || box.x >= world.x + world.w ||
        box.y + box.h <= world.y || box.y >= world.y + world.h).toBe(true);
    }
    expect(placeRadar([{ ...a, x: -1 }], 500, 300, [])).toEqual([]);
  });
  it('finds a free target across an open panel even when the whole neighbourhood is taken', () => {
    const covered = { x: 0, y: 0, w: 340, h: 400 };
    const [mark] = placeRadar([a], 720, 400, [covered]);
    expect(mark?.ids).toEqual(['a']);
    expect(mark!.x).toBeGreaterThan(covered.w);
    expect(mark!.origin).toMatchObject({ x: a.x, y: a.y });
    expect(placeRadar([a], 320, 400, [covered])).toEqual([]);
  });
  it('keeps a phone crowd inside the chart with no overlapping names or buttons', () => {
    const many = Array.from({ length: 300 }, (_, i) => fix(String(i), i * 19 % 320, i * 37 % 452));
    const boxes = placeRadar(many, 320, 452, [{ x: 0, y: 0, w: 320, h: 60 }]);
    expect(boxes.flatMap(box => box.ids).sort()).toEqual(many.map(c => c.id).sort());
    boxes.forEach((box, i) => {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(60);
      expect(box.x + box.w).toBeLessThanOrEqual(320);
      expect(box.y + box.h).toBeLessThanOrEqual(452);
      for (const other of boxes.slice(i + 1)) expect(
        box.x + box.w <= other.x || box.x >= other.x + other.w ||
        box.y + box.h <= other.y || box.y >= other.y + other.h,
      ).toBe(true);
    });
  });
  it.each(['en', 'fr'] as const)('shows the reading and the Defense link in %s', lang => {
    const render = (rows: ShipContact[]) => renderToStaticMarkup(
      <RadarCard rows={rows} lang={lang} select={idle} close={idle} defend={idle} />);
    const html = render([a]);
    expect(html).toContain(a.name);
    expect(html).toContain(a.ownerName);
    expect(html).toContain(lang === 'fr' ? 'Défense' : 'Defense');
    expect(html).not.toContain('Destination');
    const full = render([{ ...a, tier: 3, heading: { x: 0, y: 1 }, destination: b, manifest: {
      cargo: { ore: 17 }, items: [], accessories: ['beacon_transponder'], upgrades: {},
      hp: 5, maxHp: 10, harvesting: false, units: [],
    } }]);
    expect(full).toContain('90°');
    expect(full).toContain('Destination');
    expect(full).toContain(lang === 'fr' ? 'Cargaison' : 'Cargo');
    expect(full).toContain(lang === 'fr' ? 'Équipement' : 'Equipment');
    expect(render([a, b])).toContain(b.name);
    expect(render([])).toBe('');
  });
});

describe('radar controls', () => {
  it.each(['en', 'fr'] as const)('names the group, the switches and dormant instruments in %s', lang => {
    const world: RadarInstrument = { kind: 'world', id: 'w', name: 'Vega', on: true, running: true, radiusPc: 22 };
    const rows = [world, { ...world, id: 'w2', name: 'Sol', on: false },
      { ...world, kind: 'probe' as const, id: 'p', name: 'Bravo', on: false, running: false }];
    const html = renderToStaticMarkup(<RadarGroups rows={rows} lang={lang} busy={false} save={idle} />);
    expect(html.match(/role="switch"/g)).toHaveLength(3);
    expect(html).toContain('aria-pressed="mixed"');
    expect(html).toContain(lang === 'fr' ? '22,00 pc' : '22.00 pc');
    expect(html).toContain(lang === 'fr' ? 'Tous les mondes' : 'All worlds');
    expect(html).toContain(lang === 'fr' ? 'Tous les vaisseaux' : 'All ships');
    expect(html).toContain(lang === 'fr' ? 'Toutes les sondes' : 'All probes');
    expect(html).toContain(lang === 'fr' ? 'Me prévenir' : 'Warn me');
    expect(html).toContain(lang === 'fr' ? 'Veille suspendue' : 'Watch paused');
  });
});

it('confirms changes from the server, rereads on retry and never guesses after a refusal', async () => {
  const watch = { kind: 'probe', name: 'Swan', id: 'p', on: false, radiusPc: 60, running: true };
  let fail = false;
  const screen = await mountScreen(<RadarSwitch id="p" kind="probe" settings={idle} viewer="pilot" />, r => {
    if (r.method === 'GET' && r.path === '/galaxy/radar?kind=probe&id=p') return { body: [watch] };
    if (r.method === 'POST' && r.path === '/galaxy/radar') {
      if (fail) return { status: 404, body: { error: 'not_found' } };
      watch.on = true;
      return { body: [watch] };
    }
  });
  const button = () => screen.all('[role="switch"]')[0]!;
  try {
    expect(button().getAttribute('aria-checked')).toBe('false');
    // The panel around it already gives the range, beside the key that frames it.
    expect(screen.all('.watch-instrument')[0]!.textContent).not.toContain('60');
    await screen.press(button());
    expect(button().getAttribute('aria-checked')).toBe('true');
    await screen.speak('fr');
    expect(button().textContent).toContain('Me prévenir');
    expect(screen.orders()).toEqual([{ method: 'POST', path: '/galaxy/radar', body: { id: 'p', kind: 'probe', on: true } }]);
    fail = true;
    await screen.press(button());
    expect(screen.all('[role="switch"]')).toHaveLength(0);
    expect(screen.find('alert').textContent).toContain('sans confirmation');
    await screen.press(screen.find('button', /Réessayer/));
    expect(button().getAttribute('aria-checked')).toBe('true');
    expect(screen.orders()).toHaveLength(2);
  } finally { await screen.close(); }
});

it('applies a mixed group to that family only and clears the private page on a changed session', async () => {
  const row = { kind: 'world', id: 'a', name: 'Ada', on: true, radiusPc: 60, running: true };
  const rows = [row, { ...row, name: 'Bell', id: 'b', on: false }, { ...row, kind: 'ship', id: 'c', on: false }];
  let expired = false;
  let denied = 0;
  const screen = await mountScreen(<RadarDesk viewer="pilot" revision={0} denied={() => denied++} />, r => {
    if (r.path !== '/galaxy/radar') return;
    if (expired) return { status: 403, body: { error: 'session_changed' } };
    if (r.method === 'POST') rows[1]!.on = true;
    return { body: rows };
  });
  try {
    const group = screen.find('button', /All worlds/);
    expect(group.getAttribute('aria-pressed')).toBe('mixed');
    await screen.press(group);
    expect(group.getAttribute('aria-pressed')).toBe('true');
    expect(screen.orders().map(o => o.body)).toEqual([{ all: 'world', on: true }]);
    expect(screen.all('[role="switch"]').map(k => k.getAttribute('aria-checked'))).toEqual(['true', 'true', 'false']);
    expired = true;
    await screen.wait(15_001);
    expect(denied).toBe(1);
    expect(screen.all('[role="switch"]')).toHaveLength(0);
  } finally { await screen.close(); }
});
