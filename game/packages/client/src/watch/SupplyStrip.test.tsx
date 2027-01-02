/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { emptyWatch, type Watch } from '@atg/shared';
import { SupplyStrip } from './SupplyStrip.js';
import type { SupplyStripProps } from './SupplyStrip.js';

const STORES = { food_2: 0.123, water: 0.09, oxygen: 0.0126 };
const crewOf = (crew: Partial<Watch>): Watch => ({ ...emptyWatch(), ...crew });
const humans = (human: number) => crewOf({ human });

const markup = (props: Partial<SupplyStripProps> = {}): string =>
  renderToStaticMarkup(<SupplyStrip lang="en" stores={STORES} crew={humans(3)} {...props} />);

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
    expect(renderToString(<SupplyStrip lang="fr" stores={STORES} crew={humans(3)} />)).toContain(
      'supply-strip',
    );
  });

  it('shows amounts, durations and the constraint', () => {
    const html = markup();
    const text = textOf(html);
    expect(text).toContain('First loss: the crew · no oxygen, 7 days.');
    expect(text).toContain('Food: 123 kg, 41 days for this crew.');
    expect(text).toContain('Water: 90 kg, 30 days for this crew.');
    expect(text).toContain('Oxygen: 12.6 kg, 7 days for this crew, Limit.');
    expect(count(html, 'data-mark="limit"')).toBe(1);
  });

  it('gives the source to the gram, the rations and the scale in the details', () => {
    const text = textOf(markup({ stores: { ...STORES, food_2: 0.1234567891 } }));
    expect(text).toContain('0.123456 T · 3 kg of real meals/day → 41.15 d');
    expect(text).toContain('0.0126 T · 1.8 kg/day → 7 d');
    expect(text).toContain(
      'Rations per person per day Human × 3: real meals 1 kg, water 1 kg, oxygen 600 g.',
    );
    expect(text).toContain('A full cartridge is 30 days or more; each compartment is 5 days.');
  });

  it('speaks French, with French punctuation', () => {
    const html = markup({ lang: 'fr' });
    const text = textOf(html);
    expect(html).toContain('lang="fr"');
    expect(text).toContain(
      'Première perte : l’équipage · plus d’oxygène, 7 jours.',
    );
    expect(text).toContain('Vivres : 123 kg, 41 jours pour cet équipage.');
  });

  it('names every supply involved in a tie', () => {
    const html = markup({ stores: { food_2: 0.04, water: 0.04, oxygen: 0.024 }, crew: humans(4) });
    expect(textOf(html)).toContain('First loss: the crew · not enough to eat, 10 days');
    expect(count(html, 'data-mark="tie"')).toBe(3);
  });

  it('distinguishes a tiny stock from a depleted one', () => {
    const tiny = markup({ stores: { food_2: 1e-7, water: 1, oxygen: 1 }, crew: humans(1) });
    expect(textOf(tiny)).toContain('Food: <1 g, less than 0.1 day for this crew, Limit.');
    expect(textOf(tiny)).toContain('0.0000001 T');
    expect(count(tiny, 'supply-strip__fluid')).toBe(3);

    const empty = markup({ stores: { food_2: 0, water: 1, oxygen: 1 }, crew: humans(1) });
    expect(textOf(empty)).toContain('Crew in danger · not enough to eat.');
    expect(count(empty, 'supply-strip__fluid')).toBe(2);
    expect(count(empty, 'data-state="empty"')).toBe(1);
  });

  it('never predicts oxygen for a save that did not record it', () => {
    const html = markup({ stores: { food_2: 0.02, water: 0.01, oxygen: null }, crew: humans(1) });
    const text = textOf(html);
    expect(text).toContain('Oxygen: No record, duration cannot be predicted.');
    expect(text).toContain('No usable record: oxygen; the real limit may come sooner.');
    expect(count(html, 'data-mark="known-limit"')).toBe(1);
    expect(count(html, 'data-state="unknown"')).toBe(1);
  });

  it('keeps the stocks but drops the durations without a crew', () => {
    const html = markup({ crew: humans(0) });
    const text = textOf(html);
    expect(text).toContain('No crew: no ration demand.');
    expect(text).toContain('Food: 123 kg, No crew.');
    expect(text).not.toContain('for this crew');
    expect(count(html, 'data-state="idle"')).toBe(3);
    expect(html).not.toContain('supply-strip__fluid');
  });

  it('draws the fluid in proportion to the reference', () => {
    const html = markup({ stores: { food_2: 0.015, water: 0.03, oxygen: 1 }, crew: humans(1) });
    expect(html).toMatch(/supply-strip__fluid" width="50%"/);
    expect(count(html, 'supply-strip__meniscus')).toBe(1);
  });

  it('names the function a Forged crew loses, and its own rations', () => {
    const stores = { food_2: 0, water: 0.003, oxygen: 0, cells: 0.001 };
    const text = textOf(markup({ stores, crew: crewOf({ forged: 1 }) }));
    expect(text).toContain('First loss: the Forged go on standby · no fuel cells, 4 days.');
    expect(text).toContain('Forged × 1: water 300 g, fuel cells 250 g.');
    expect(text).not.toMatch(/Food|Oxygen/);
    const asleep = textOf(markup({ lang: 'fr', stores: { ...stores, cells: 0 }, crew: crewOf({ forged: 1 }) }));
    expect(asleep).toContain('Forgés en veille · plus de piles à combustible.');
  });

  it('says that a crew fed by its host is awake, and that its empty reserve holds the ship', () => {
    const stores = { food_2: 0, water: 0.003, oxygen: 0, cells: 0, watch: null };
    const text = textOf(markup({ stores, crew: crewOf({ forged: 1 }) }));
    expect(text).toContain('Not ready to leave · no fuel cells.');
    expect(text).not.toContain('on standby');
    const partly = { ...stores, food_2: 0.01, water: 1, oxygen: 1, watch: crewOf({ human: 1 }) };
    expect(textOf(markup({ stores: partly, crew: crewOf({ human: 1, forged: 1 }) }))).toContain('Not ready to leave · no fuel cells.');
  });

  it('names each food aboard when its people eat something else than their own', () => {
    const stores = { food_1: 0.008, food_3: 0.008, water: 1, oxygen: 1 };
    const text = textOf(markup({ stores, crew: crewOf({ vess: 1 }) }));
    expect(text).toContain('First loss: the crew · not enough to eat, 17 days.');
    expect(text).not.toMatch(/silicon|emergency/i);
    expect(text).toContain('Staple rations 8 kg');
    expect(text).toContain('Cultured meals 8 kg');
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
