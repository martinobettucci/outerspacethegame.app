/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SupplyStrip } from './SupplyStrip.js';
import type { SupplyStripProps } from './SupplyStrip.js';

const STORES = { food: 1.23, water: 0.9, oxygen: 0.0126 };

const markup = (props: Partial<SupplyStripProps> = {}): string =>
  renderToStaticMarkup(<SupplyStrip lang="en" stores={STORES} crew={3} {...props} />);

/** Text content with tags removed, entities decoded and spaces normalised. */
const textOf = (html: string): string =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

const count = (html: string, needle: string): number => html.split(needle).length - 1;

describe('SupplyStrip', () => {
  it('renders on the server without a DOM event or an effect', () => {
    expect(renderToString(<SupplyStrip lang="fr" stores={STORES} crew={3} />)).toContain(
      'supply-strip',
    );
  });

  it('shows amounts, durations and the constraint', () => {
    const html = markup();
    const text = textOf(html);
    expect(text).toContain('First to run out: oxygen, 7 days at standard rations.');
    expect(text).toContain('Food: 1.23 T, 41 days at standard rations.');
    expect(text).toContain('Water: 900 kg, 30 days at standard rations.');
    expect(text).toContain('Oxygen: 12.6 kg, 7 days at standard rations, Limit.');
    expect(count(html, 'data-mark="limit"')).toBe(1);
  });

  it('gives the source to the gram, the rations and the scale in the details', () => {
    const text = textOf(markup({ stores: { ...STORES, food: 1.234567891 } }));
    expect(text).toContain('1.234567 T ÷ (3 × 10 kg/day) → 41.15 d');
    expect(text).toContain('0.0126 T ÷ (3 × 600 g/day) → 7 d');
    expect(text).toContain(
      'Rations per person per day: food 10 kg, water 10 kg, oxygen 600 g. Crew: 3.',
    );
    expect(text).toContain('A full cartridge is 30 days or more; each compartment is 5 days.');
  });

  it('speaks French, with French punctuation', () => {
    const html = markup({ lang: 'fr' });
    const text = textOf(html);
    expect(html).toContain('lang="fr"');
    expect(text).toContain(
      'Premier stock à s’épuiser : oxygène, 7 jours à la ration standard.',
    );
    expect(text).toContain('Vivres : 1,23 T, 41 jours à la ration standard.');
  });

  it('names every supply involved in a tie', () => {
    const html = markup({ stores: { food: 0.4, water: 0.4, oxygen: 0.024 }, crew: 4 });
    expect(textOf(html)).toContain('Run out together: food, water and oxygen, 10 days');
    expect(count(html, 'data-mark="tie"')).toBe(3);
  });

  it('distinguishes a tiny stock from a depleted one', () => {
    const tiny = markup({ stores: { food: 1e-7, water: 1, oxygen: 1 }, crew: 1 });
    expect(textOf(tiny)).toContain('Food: <1 g, less than 0.1 day at standard rations, Limit.');
    expect(textOf(tiny)).toContain('0.0000001 T');
    expect(count(tiny, 'supply-strip__fluid')).toBe(3);

    const empty = markup({ stores: { food: 0, water: 1, oxygen: 1 }, crew: 1 });
    expect(textOf(empty)).toContain('Depleted: food.');
    expect(count(empty, 'supply-strip__fluid')).toBe(2);
    expect(count(empty, 'data-state="empty"')).toBe(1);
  });

  it('never predicts oxygen for a save that did not record it', () => {
    const html = markup({ stores: { food: 0.2, water: 0.1, oxygen: null }, crew: 1 });
    const text = textOf(html);
    expect(text).toContain('Oxygen: No record, duration cannot be predicted.');
    expect(text).toContain('No usable record: oxygen; the real limit may come sooner.');
    expect(count(html, 'data-mark="known-limit"')).toBe(1);
    expect(count(html, 'data-state="unknown"')).toBe(1);
  });

  it('keeps the stocks but drops the durations without a crew', () => {
    const html = markup({ crew: 0 });
    const text = textOf(html);
    expect(text).toContain('No crew: no ration demand.');
    expect(text).toContain('Food: 1.23 T, No crew.');
    expect(text).not.toContain('at standard rations');
    expect(count(html, 'data-state="idle"')).toBe(3);
    expect(html).not.toContain('supply-strip__fluid');
  });

  it('draws the fluid in proportion to the reference', () => {
    const html = markup({ stores: { food: 0.15, water: 0.3, oxygen: 1 }, crew: 1 });
    expect(html).toMatch(/supply-strip__fluid" width="50%"/);
    expect(count(html, 'supply-strip__meniscus')).toBe(1);
  });

  it('starts closed and ties the button to the details', () => {
    const html = markup();
    const id = /aria-controls="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/class="supply-strip__details" hidden=""/);
    expect(html).toContain('aria-label="Supply calculation details"');
  });

  it('promises neither an arrival nor a safe passage', () => {
    expect(textOf(markup())).not.toMatch(/arriv|landing|safe/i);
    expect(textOf(markup({ lang: 'fr' }))).not.toMatch(/arriv|atterriss|sécurité|sans danger/i);
  });
});
