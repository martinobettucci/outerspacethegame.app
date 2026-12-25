/** @verifies docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
import { storageBrake, type StorageReading } from '@atg/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StorageCurve } from './StorageCurve';

const instant = Date.UTC(2026, 11, 24, 21, 7, 42);

function render(change: Partial<StorageReading> = {}, lang: 'en' | 'fr' = 'en') {
  const storage: StorageReading = {
    storageU: 0.85, storageCapT: 1000, storageUsedT: 850, storagePooledT: 90,
    storageNext: { u: 1, atMs: instant },
    ...change,
  };
  return renderToStaticMarkup(<StorageCurve storage={storage} lang={lang} />).replace(/\s/g, ' ');
}

describe('colony storage scope', () => {
  it.each([0, 0.17, 0.7, 0.72, 0.85, 0.999999, 1, 1.15, 2.5])(
    'marks the shared one-sided factor at server utilisation %f',
    (u) => {
      const result = render({
        storageU: u, storageUsedT: Math.round(u * 1000), storagePooledT: 0,
        storageNext: u >= 1 ? null : { u: u < 0.7 ? 0.7 : u < 0.85 ? 0.85 : 1, atMs: null },
      });
      const marker = result.match(/<circle cx="([^"]+)%" cy="([^"]+)%"/);
      expect(Number(marker?.[1])).toBeCloseTo(Math.min(1, u) * 100);
      expect(Number(marker?.[2])).toBeCloseTo((1 - storageBrake(u)) * 100);
      expect(Number(result.match(/×([\d.]+)/)?.[1])).toBeCloseTo(storageBrake(u), 3);
      expect(result).not.toContain('NaN');
    },
  );

  it('plots the one-sided curve and preserves the last step and the overflow branch', () => {
    const markup = render({ storageU: 1.25, storageUsedT: 1250, storageNext: null });
    const path = markup.match(/<path d="([^"]+)"/)?.[1] ?? '';
    const samples = [...path.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map(([, u, y]) => ({
      u: Number(u), y: Number(y),
    }));
    expect(samples[0]).toEqual({ u: 0, y: 0 });
    expect(samples).toContainEqual({ u: 0.7, y: 0 });
    expect(samples.some(({ u }) => Math.abs(u - 0.85) < 1e-8)).toBe(true);
    for (const { u, y } of samples) expect(y).toBeCloseTo(1 - storageBrake(u), 10);
    const last = samples.findLast(({ u }) => u < 1);
    expect(last?.u).toBeCloseTo(1, 10);
    expect(last?.y).toBeLessThan(1);
    expect(samples.slice(-2)).toEqual([{ u: 1, y: 1 }, { u: 1.25, y: 1 }]);
  });

  it('keeps the pool inside the total and names both shares without relying on colour', () => {
    const view = render();
    expect(view).toContain('850 / 1,000 T');
    expect(view).toContain('Ready <b>760 T');
    expect(view).toContain('Market pools <b>90 T');
    expect(view).toContain('width:76%');
    expect(view).toContain('width:9%');
    expect(view).toContain('Next 100%');
    expect(view).toContain('2026-12-24T21:07:42.000Z');
    expect(view).toContain('21:07:42 UTC');
  });

  it('gives a focus target and a numeric description independent of the plot', () => {
    const view = render();
    expect(view).toContain('tabindex="0"');
    expect(view).toContain('aria-label="Colony storage"');
    expect(view).toContain('aria-describedby=');
    expect(view).toContain('850 tonnes used out of 1,000 tonnes');
    expect(view).toContain('Ready 760 tonnes. Market pools 90 tonnes, included in the total.');
    expect(view).toContain('Full output through 70%');
    expect(view).toContain('At 85% storage allows 60.65%');
    expect(view).toContain('Production stops at 100%');
  });

  it('distinguishes no rising forecast from a store beyond the final threshold', () => {
    const flat = render({ storageNext: { u: 1, atMs: null } });
    expect(flat).toContain('Next 100%');
    expect(flat).toContain('No forecast at this rate');
    expect(flat).not.toContain('<time');
    const over = render({ storageU: 1.25, storageUsedT: 1250, storageNext: null });
    expect(over).toContain('125%');
    expect(over).toContain('Over capacity · halted');
    expect(over).toContain('No higher threshold');
    expect(over).not.toContain('<time');
  });

  it('does not turn a rounded tonnage into a false halt', () => {
    const near = render({ storageU: 0.9999999, storageUsedT: 1000 });
    expect(near).toContain('&lt;100%');
    expect(near).toContain('Braking');
    expect(near).not.toContain('halted');
  });

  it('distinguishes a small brake from a perfect output multiplier', () => {
    const near = render({ storageU: 0.70001, storageUsedT: 700.01, storageNext: { u: 0.85, atMs: null } });
    expect(near).toContain('&gt;70%');
    expect(near).toContain('Output <b>&lt;1');
    expect(near).toContain('Braking');
  });

  it('uses the console language for fractions, reserves and times', () => {
    const view = render({ storagePooledT: 5.25 }, 'fr');
    expect(view).toContain('Stockage de la colonie');
    expect(view).toContain('Réserves du marché <b>5,25 T');
    expect(view).toContain('×0,607');
    expect(view).toContain('Seuil suivant 100 %');
    expect(view).toContain('24 déc. 2026');
    expect(view).toContain('21:07:42 UTC');
  });
});
