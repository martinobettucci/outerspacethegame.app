/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VehicleReadout, type VehicleReadoutProps } from './VehicleReadout';

const BASE: VehicleReadoutProps = {
  lang: 'en',
  name: 'Kestrel',
  role: 'Courier',
  size: 'Light',
  hp: 72,
  maxHp: 100,
  berth: { name: 'North quay', used: 5, capacity: 8 },
  equipment: ['Ion drive', 'Scanner'],
  fuel: 1250.5,
  personnel: 4,
  travellers: 12,
  freight: 30,
  restrictions: [],
};

function render(overrides: Partial<VehicleReadoutProps> = {}): string {
  return renderToStaticMarkup(<VehicleReadout {...BASE} {...overrides} />);
}

/** Visible text, with entities decoded and every space made plain. */
function plain(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function widths(html: string, className: string): number[] {
  const pattern = new RegExp(`class="${className}"[^>]* width="([^"]+)"`, 'g');
  return Array.from(html.matchAll(pattern), (match) => Number(match[1]));
}

function count(html: string, fragment: string): number {
  return html.split(fragment).length - 1;
}

const FILL = 'vr-vehicle__fill';
const EXCESS = 'vr-vehicle__excess';

describe('VehicleReadout identity and language', () => {
  it('names the article after the vehicle', () => {
    const html = render();
    const id = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}">Kestrel</h3>`);
    expect(html).toContain('lang="en"');
  });

  it('gives each plate its own heading id', () => {
    const html = renderToStaticMarkup(
      <>
        <VehicleReadout {...BASE} />
        <VehicleReadout {...BASE} name="Heron" />
      </>,
    );
    const ids = Array.from(html.matchAll(/aria-labelledby="([^"]+)"/g), (match) => match[1]);
    expect(new Set(ids).size).toBe(2);
  });

  it('writes French labels and numbers', () => {
    const html = render({ lang: 'fr' });
    const text = plain(html);
    expect(html).toContain('lang="fr"');
    expect(text).toContain('Coque');
    expect(text).toContain('72 %');
    expect(text).toContain('1 250,5');
    expect(text).toContain('Prises : 5 / 8');
    expect(text).toContain('Libres : 3');
    expect(text).toContain('Aucun refus signalé');
  });

  it('escapes received text and marks blank names', () => {
    expect(render({ name: '<b>X</b>' })).toContain('&lt;b&gt;X&lt;/b&gt;');
    expect(plain(render({ name: '  ' }))).toContain('Unnamed vehicle');
  });

  it('renders the same markup every time', () => {
    expect(renderToString(<VehicleReadout {...BASE} />)).toBe(
      renderToString(<VehicleReadout {...BASE} />),
    );
  });
});

describe('VehicleReadout hull', () => {
  it.each([
    { hp: 0, maxHp: 100, width: 0, percent: ' 0%' },
    { hp: 29, maxHp: 100, width: 58, percent: ' 29%' },
    { hp: 72, maxHp: 100, width: 144, percent: ' 72%' },
    { hp: 999, maxHp: 1000, width: 199.8, percent: ' 99%' },
    { hp: 1, maxHp: 1000, width: 0.2, percent: ' <1%' },
    { hp: 100, maxHp: 100, width: 200, percent: ' 100%' },
  ])('draws $hp / $maxHp in proportion', ({ hp, maxHp, width, percent }) => {
    const html = render({ hp, maxHp });
    expect(widths(html, FILL)).toEqual([width]);
    expect(plain(html)).toContain(percent);
    expect(plain(html)).not.toContain('Readings to check');
  });

  it('shows an over-limit hull without clamping it', () => {
    const html = render({ hp: 125 });
    const text = plain(html);
    expect(text).toContain('125 / 100');
    expect(text).toContain('Over limit by 25');
    expect(text).toContain('Readings to check: Hull');
    expect(widths(html, FILL)).toEqual([160]);
    expect(widths(html, EXCESS)).toEqual([40]);
  });

  it.each([
    { hp: -4, maxHp: 100, raw: '-4 / 100' },
    { hp: Number.NaN, maxHp: 100, raw: 'NaN / 100' },
    { hp: Number.POSITIVE_INFINITY, maxHp: 100, raw: 'Infinity / 100' },
    { hp: 10, maxHp: 0, raw: '10 / 0' },
    { hp: 10, maxHp: Number.NaN, raw: '10 / NaN' },
  ])('rejects $hp / $maxHp and shows what was received', ({ hp, maxHp, raw }) => {
    const html = render({ hp, maxHp });
    expect(plain(html)).toContain(`Unavailable received: ${raw}`);
    expect(plain(html)).toContain('Readings to check: Hull');
    expect(widths(html, FILL)).toEqual([]);
  });
});

describe('VehicleReadout berth', () => {
  it('draws one mark per place', () => {
    const html = render();
    expect(plain(html)).toContain('North quay');
    expect(plain(html)).toContain('Taken: 5 / 8');
    expect(plain(html)).toContain('Free: 3');
    expect(count(html, 'data-mark="taken"')).toBe(5);
    expect(count(html, 'data-mark="free"')).toBe(3);
    expect(count(html, 'data-mark="over"')).toBe(0);
  });

  it('separates the places beyond capacity', () => {
    const html = render({ berth: { name: 'North quay', used: 10, capacity: 8 } });
    expect(count(html, 'data-mark="taken"')).toBe(8);
    expect(count(html, 'data-mark="over"')).toBe(2);
    expect(plain(html)).toContain('Taken: 10 / 8');
    expect(plain(html)).toContain('Over limit by 2');
    expect(plain(html)).not.toContain('Free:');
  });

  it('switches to a proportional gauge for many places', () => {
    const html = render({ berth: { name: 'Main dock', used: 30, capacity: 40 } });
    expect(count(html, 'data-mark=')).toBe(0);
    expect(widths(html, FILL)).toEqual([144, 150]);
  });

  it('accepts a berth without places', () => {
    const html = render({ berth: { name: 'Closed dock', used: 0, capacity: 0 } });
    expect(plain(html)).toContain('Taken: 0 / 0');
    expect(plain(html)).toContain('Free: 0');
    expect(html).not.toContain('NaN');
  });

  it.each([
    { used: -1, capacity: 8 },
    { used: 2.5, capacity: 8 },
    { used: 2, capacity: Number.NaN },
  ])('rejects $used / $capacity', ({ used, capacity }) => {
    const text = plain(render({ berth: { name: 'North quay', used, capacity } }));
    expect(text).toContain(`received: ${used} / ${capacity}`);
    expect(text).toContain('Readings to check: Berth');
    expect(text).not.toContain('Free:');
  });

  it('does not treat a missing berth as a fault', () => {
    const text = plain(render({ berth: null }));
    expect(text).toContain('No berth indicated');
    expect(text).not.toContain('Readings to check');
  });
});

describe('VehicleReadout loads', () => {
  it('distinguishes no fuel reading, empty and invalid', () => {
    expect(plain(render({ fuel: null }))).toContain('Fuel Not reported');
    expect(plain(render({ fuel: null }))).not.toContain('Readings to check');
    expect(plain(render({ fuel: 0 }))).toContain('Fuel 0 ');
    expect(plain(render({ fuel: -1 }))).toContain('Fuel Unavailable received: -1');
  });

  it('lists every faulty reading in order', () => {
    const text = plain(
      render({ hp: -1, personnel: 1.5, travellers: -2, freight: Number.NEGATIVE_INFINITY }),
    );
    expect(text).toContain('Readings to check: Hull, Personnel, Travellers, Freight');
    expect(text).toContain('Personnel Unavailable received: 1.5');
    expect(text).toContain('Freight Unavailable received: -Infinity');
  });

  it('announces rounding', () => {
    expect(plain(render({ freight: 12.34567 }))).toContain('Freight ≈12.346');
    expect(plain(render({ freight: 12.5 }))).toContain('Freight 12.5');
  });
});

describe('VehicleReadout equipment', () => {
  it('needs no disclosure up to three parts', () => {
    const html = render({ equipment: ['A1', 'B2', 'C3'] });
    expect(html).not.toContain('<details');
    expect(plain(html)).toContain('Fitted equipment: 3 A1 B2 C3');
  });

  it('puts the remaining parts in a closed native disclosure', () => {
    const html = render({ equipment: ['A1', 'B2', 'C3', 'D4', 'D4'] });
    const [before = '', after = ''] = html.split('<details');
    expect(plain(before)).toContain('A1 B2 C3');
    expect(before).not.toContain('D4');
    expect(after).toContain('<summary>2 more parts</summary>');
    expect(count(after, '<li>D4</li>')).toBe(2);
    expect(html).not.toMatch(/<details[^>]* open/);
  });

  it('uses the singular in both languages', () => {
    const equipment = ['A1', 'B2', 'C3', 'D4'];
    expect(render({ equipment })).toContain('<summary>1 more part</summary>');
    expect(render({ equipment, lang: 'fr' })).toContain('<summary>1 autre pièce</summary>');
  });

  it('says when nothing is fitted', () => {
    expect(plain(render({ equipment: [] }))).toContain('No equipment reported');
  });
});

describe('VehicleReadout review', () => {
  it('shows every cause outside any disclosure, repeats and blanks included', () => {
    const restrictions = ['Hull too weak', 'No pilot', 'No pilot', ' ', 'Berth closed'];
    const html = render({ restrictions });
    const text = plain(html);
    expect(text).toContain('Refusal causes: 5');
    expect(text).toContain('Hull too weak No pilot No pilot Cause not described Berth closed');
    expect(html).not.toContain('<details');
    expect(text).not.toContain('No refusal reported');
  });

  it('never turns a reading into a refusal', () => {
    const text = plain(
      render({ hp: 0, fuel: 0, berth: { name: 'North quay', used: 8, capacity: 8 } }),
    );
    expect(text).toContain('No refusal reported');
    expect(text).not.toContain('Refusal causes');
  });

  it('keeps all information in compact mode', () => {
    const overrides = { equipment: ['A1', 'B2', 'C3', 'D4'], restrictions: ['No pilot'] };
    const compact = render({ ...overrides, compact: true });
    expect(compact).toContain('data-compact=""');
    expect(render(overrides)).not.toContain('data-compact');
    expect(plain(compact)).toBe(plain(render(overrides)));
  });

  it('hides every drawing from assistive technology', () => {
    const html = render();
    const drawings = html.match(/<svg[^>]*>/g) ?? [];
    expect(drawings.length).toBeGreaterThan(0);
    expect(drawings.every((tag) => tag.includes('aria-hidden="true"'))).toBe(true);
  });
});
