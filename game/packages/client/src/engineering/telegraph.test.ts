/** @verifies docs/BACKLOG.md#O6-72 | docs/DESIGN_SYSTEM_APP.md §14.109 */
/** @verifies docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
// drawTelegraph.test.ts
import { describe, expect, it, vi } from 'vitest';
import { describeTelegraph, drawTelegraph, formatHours, formatTransit, readFuel } from './telegraph';

function render(
  seconds = 0,
  have = 1234.9,
  need = 1499.1,
  progress: number | null = 0.5,
  reduced = false,
  w = 360,
  h = 76,
) {
  const log: unknown[][] = [];
  const state = { fillStyle: '' as unknown, globalAlpha: 1 };
  const spy = (name: string) =>
    vi.fn((...args: unknown[]): void => {
      log.push([
        name,
        typeof state.fillStyle === 'string' ? state.fillStyle : 'gradient',
        state.globalAlpha,
        ...args,
      ]);
    });
  const ctx = Object.assign(state, {
    save: spy('save'),
    restore: spy('restore'),
    translate: spy('translate'),
    scale: spy('scale'),
    beginPath: spy('beginPath'),
    closePath: spy('closePath'),
    moveTo: spy('moveTo'),
    lineTo: spy('lineTo'),
    arc: spy('arc'),
    fill: spy('fill'),
    stroke: spy('stroke'),
    fillRect: spy('fillRect'),
    fillText: spy('fillText'),
    createRadialGradient: vi.fn((...args: number[]) => {
      log.push(['gradient', ...args]);
      return { addColorStop: spy('colorStop') };
    }),
  });
  drawTelegraph(ctx as unknown as CanvasRenderingContext2D, w, h, seconds, have, need, progress, reduced);
  return { ctx, log, texts: ctx.fillText.mock.calls.map((call) => call[0]) };
}

describe('drawTelegraph', () => {
  it('rounds fuel conservatively and rejects bad data', () => {
    expect(readFuel(100.9, 100.95)).toMatchObject({ have: 100, need: 101, short: 1 });
    expect(readFuel(0, 0)).toMatchObject({ short: 0, ratio: 1 });
    expect(readFuel(Number.NaN, 5)).toBeNull();
    expect(readFuel(5, -1)).toBeNull();
  });
  it('formats transit and hours without rounding up', () => {
    expect([0.57, 0.99999, 1, null].map(formatTransit)).toEqual(['57.0%', '99.9%', '100.0%', 'STBY']);
    expect([3599, 3600, -1].map(formatHours)).toEqual(['00000.9', '00001.0', '-----.-']);
  });
  it('cuts the caption of the dial in the language of the captain', () => {
    const caption = (lang: 'en' | 'fr') => {
      const { ctx } = render();
      ctx.fillText.mockClear();
      drawTelegraph(ctx as unknown as CanvasRenderingContext2D, 360, 76, 0, 10, 20, 0.5, true, false, lang);
      return ctx.fillText.mock.calls.map((call) => String(call[0]));
    };
    expect(caption('en')).toContain('PROPELLANT % OF NEED');
    expect(caption('fr')).toContain('CARBURANT % DU BESOIN');
    expect(caption('fr')).not.toContain('PROPELLANT % OF NEED');
  });
  it('exposes a text equivalent', () => {
    expect(describeTelegraph(3600, 1234.9, 1499.1, 0.5)).toBe(
      'CELL DRIVE / 00001.0 HRS / ABOARD 1,234 T / REQUIRED 1,500 T / SHORTFALL 266 T / TRANSIT 50.0%',
    );
  });
  it('draws heading, totals, shortfall and calibration', () => {
    const { ctx, texts } = render();
    expect(texts).toEqual(
      expect.arrayContaining([
        'CELL DRIVE',
        '1,234 T',
        '1,500 T',
        'SHORTFALL 266 T',
        '50.0%',
        '0',
        '25',
        '50',
        '75',
        '100',
      ]),
    );
    expect(ctx.fillRect).toHaveBeenCalledWith(164, 57, 70, 9);
    expect(ctx.save).toHaveBeenCalledTimes(1);
    expect(ctx.restore).toHaveBeenCalledTimes(1);
  });
  it('points the needle straight up at 50 %', () => {
    const { ctx } = render(0, 50, 100);
    expect(
      ctx.lineTo.mock.calls.some(
        ([x, y]) => Math.abs(Number(x) - 64) < 1e-6 && Math.abs(Number(y) - 15) < 1e-6,
      ),
    ).toBe(true);
  });
  it('animates normally and holds still when reduced', () => {
    expect(render(1.25).log).not.toEqual(render(2.5).log);
    expect(render(1.25, 10, 20, 0.5, true).log).toEqual(render(2.5, 10, 20, 0.5, true).log);
  });
  it('never presents invalid fuel as OK', () => {
    const { texts } = render(0, Number.NaN);
    expect(texts).toContain('NO FUEL DATA');
    expect(texts).not.toContain('FUEL OK');
  });
  it('scales to the canvas and skips an empty one', () => {
    expect(render(0, 1, 1, 0, false, 720, 152).ctx.scale).toHaveBeenCalledWith(2, 2);
    expect(render(0, 1, 1, 0, false, 0, 76).log).toHaveLength(0);
  });
});
