/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/** @verifies docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
import { describe, expect, it } from 'vitest';
import {
  TRANSFER_PALETTE,
  classifyTransfer,
  describeTransfer,
  drawTransfer,
  formatTonnes,
  graduationStep,
} from './transferGlass';

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Painted {
  readonly kind: 'fill' | 'stroke';
  readonly style: string;
  readonly points: readonly Point[];
  readonly moves: readonly Point[];
}

interface Label {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly pixels: number;
}

interface ContextState {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  font: string;
  textAlign: string;
  textBaseline: string;
  shadowColor: string;
  shadowBlur: number;
  globalAlpha: number;
  dash: readonly number[];
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
}

/** Records commands and device space geometry. Unlisted methods will throw. */
class RecordingContext implements ContextState {
  fillStyle = '#010203';
  strokeStyle = '#040506';
  lineWidth = 3;
  lineCap = 'square';
  lineJoin = 'bevel';
  font = '12px serif';
  textAlign = 'end';
  textBaseline = 'top';
  shadowColor = '#070809';
  shadowBlur = 4;
  globalAlpha = 0.5;
  dash: readonly number[] = [3, 2];
  scaleX = 1;
  scaleY = 1;
  offsetX = 0;
  offsetY = 0;

  readonly log: string[] = [];
  readonly painted: Painted[] = [];
  readonly labels: Label[] = [];
  nonFinite = 0;
  failOnText = false;

  private readonly stack: ContextState[] = [];
  private points: Point[] = [];
  private moves: Point[] = [];

  get depth(): number {
    return this.stack.length;
  }

  snapshot(): ContextState {
    return {
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      shadowColor: this.shadowColor,
      shadowBlur: this.shadowBlur,
      globalAlpha: this.globalAlpha,
      dash: this.dash,
      scaleX: this.scaleX,
      scaleY: this.scaleY,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
    };
  }

  save(): void {
    this.record('save');
    this.stack.push(this.snapshot());
  }

  restore(): void {
    this.record('restore');
    const saved = this.stack.pop();
    if (saved === undefined) throw new Error('restore without save');
    Object.assign(this, saved);
  }

  translate(x: number, y: number): void {
    this.record('translate', x, y);
    this.offsetX += x * this.scaleX;
    this.offsetY += y * this.scaleY;
  }

  scale(x: number, y: number): void {
    this.record('scale', x, y);
    this.scaleX *= x;
    this.scaleY *= y;
  }

  setLineDash(segments: readonly number[]): void {
    this.record('setLineDash', ...segments);
    this.dash = [...segments];
  }

  beginPath(): void {
    this.record('beginPath');
    this.points = [];
    this.moves = [];
  }

  closePath(): void {
    this.record('closePath');
  }

  moveTo(x: number, y: number): void {
    this.record('moveTo', x, y);
    const point = this.device(x, y);
    this.points.push(point);
    this.moves.push(point);
  }

  lineTo(x: number, y: number): void {
    this.record('lineTo', x, y);
    this.points.push(this.device(x, y));
  }

  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    this.record('quadraticCurveTo', cx, cy, x, y);
    this.points.push(this.device(cx, cy), this.device(x, y));
  }

  arc(x: number, y: number, r: number, start: number, end: number): void {
    this.record('arc', x, y, r, start, end);
    if (r < 0) throw new Error('negative radius');
    this.points.push(this.device(x - r, y - r), this.device(x + r, y + r));
  }

  fill(): void {
    this.record(`fill ${this.fillStyle}`);
    this.paint('fill', this.fillStyle);
  }

  stroke(): void {
    this.record(`stroke ${this.strokeStyle}`, this.lineWidth);
    this.paint('stroke', this.strokeStyle);
  }

  fillText(text: string, x: number, y: number, maxWidth: number): void {
    if (this.failOnText) throw new Error('text failure');
    this.record(`fillText ${text} ${this.font} ${this.textAlign} ${this.fillStyle}`, x, y, maxWidth);
    const size = /(\d+(?:\.\d+)?)px/.exec(this.font);
    const pixels = Number(size?.[1] ?? 0) * this.scaleY;
    this.labels.push({ text, ...this.device(x, y), pixels });
  }

  texts(): string[] {
    return this.labels.map((label) => label.text);
  }

  paintedWith(style: string): Painted[] {
    return this.painted.filter((shape) => shape.style === style);
  }

  private record(name: string, ...values: number[]): void {
    for (const value of values) {
      if (!Number.isFinite(value)) this.nonFinite += 1;
    }
    this.log.push(`${name} ${values.join(' ')}`);
  }

  private device(x: number, y: number): Point {
    return {
      x: this.offsetX + x * this.scaleX,
      y: this.offsetY + y * this.scaleY,
    };
  }

  private paint(kind: Painted['kind'], style: string): void {
    this.painted.push({
      kind,
      style,
      points: [...this.points],
      moves: [...this.moves],
    });
  }
}

interface Request {
  w: number;
  h: number;
  from: number;
  to: number;
  limit: number;
  amount: number;
  t: number;
  still: boolean;
}

const NORMAL: Request = {
  w: 320,
  h: 110,
  from: 42,
  to: 54,
  limit: 100,
  amount: 12,
  t: 0.25,
  still: false,
};

function drawOn(target: RecordingContext, change: Partial<Request> = {}): void {
  const r = { ...NORMAL, ...change };
  drawTransfer(
    target as unknown as CanvasRenderingContext2D,
    r.w,
    r.h,
    r.from,
    r.to,
    r.limit,
    r.amount,
    r.t,
    r.still,
  );
}

function render(change: Partial<Request> = {}): RecordingContext {
  const context = new RecordingContext();
  drawOn(context, change);
  return context;
}

function firstOf<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) throw new Error('expected at least one item');
  return item;
}

const SIZES: readonly (readonly [number, number])[] = [
  [320, 110],
  [320, 180],
  [450, 145],
  [580, 110],
  [580, 180],
];

describe('labels', () => {
  it('prints titles, readings and units in tonnes', () => {
    const texts = render().texts();
    expect(texts).toEqual(
      expect.arrayContaining(['BEFORE', 'AFTER', '42.0 T', '54.0 T', 'LOAD +12.0 T', 'READY']),
    );
  });

  it('numbers both scales from zero to capacity', () => {
    const texts = render().texts();
    for (const mark of ['0', '20', '40', '60', '80', '100']) {
      expect(texts.filter((text) => text === mark)).toHaveLength(2);
    }
  });

  it('drops a numeral that would touch the capacity numeral', () => {
    const texts = render({ limit: 101 }).texts();
    expect(texts).toContain('101');
    expect(texts).toContain('50');
    expect(texts).not.toContain('100');
  });

  it('names an unload and keeps its sign', () => {
    expect(render({ to: 30, amount: -12 }).texts()).toContain('UNLOAD -12.0 T');
  });

  it('reports an empty request', () => {
    const context = render({ to: 42, amount: 0 });
    expect(context.texts()).toContain('NO LOAD');
    expect(context.paintedWith(TRANSFER_PALETTE.slug)).toHaveLength(0);
    expect(context.paintedWith(TRANSFER_PALETTE.hatch)).toHaveLength(0);
  });

  it.each(SIZES)('keeps text at nine pixels or more at %d by %d', (w, h) => {
    const sizes = render({ w, h }).labels.map((label) => label.pixels);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(8.999);
  });
});

describe('levels', () => {
  it('places the source surface in proportion to capacity', () => {
    const fuel = firstOf(render().paintedWith(TRANSFER_PALETTE.fuel));
    expect(firstOf(fuel.points).y).toBeCloseTo(87 - 60 * 0.42, 6);
  });

  it('keeps the hatched reservoir between the two levels', () => {
    const context = render({ from: 40, to: 60, amount: 20 });
    const hatch = firstOf(context.paintedWith(TRANSFER_PALETTE.hatch));
    expect(hatch.moves.length).toBeGreaterThan(4);
    for (const point of hatch.points) {
      expect(point.y).toBeGreaterThanOrEqual(51 - 1e-6);
      expect(point.y).toBeLessThanOrEqual(63 + 1e-6);
      expect(point.x).toBeGreaterThanOrEqual(224);
      expect(point.x).toBeLessThanOrEqual(274);
    }
  });

  it('shows an overfill above the capacity line', () => {
    const context = render({ from: 90, to: 105, amount: 15 });
    const hatch = firstOf(context.paintedWith(TRANSFER_PALETTE.hatch));
    const highest = Math.min(...hatch.points.map((point) => point.y));
    expect(highest).toBeLessThan(27);
    expect(highest).toBeGreaterThanOrEqual(20);
  });

  it('draws the projection as solid fuel when the source is missing', () => {
    const context = render({ from: Number.NaN });
    expect(context.paintedWith(TRANSFER_PALETTE.fuel)).toHaveLength(1);
    expect(context.paintedWith(TRANSFER_PALETTE.hatch)).toHaveLength(0);
    expect(context.texts()).toContain('-- T');
    expect(context.texts()).toContain('NO DATA');
  });
});

describe('flow', () => {
  /** Slug starts on the first pipe leg, which spans x 96 to 128 at y 80. */
  function slugStarts(change: Partial<Request>): number[] {
    const slugs = firstOf(render(change).paintedWith(TRANSFER_PALETTE.slug));
    return slugs.moves
      .filter((point) => Math.abs(point.y - 80) < 1e-9 && point.x < 128)
      .map((point) => Math.round(point.x * 1000) / 1000);
  }

  it('spaces slugs evenly and advances them toward the destination', () => {
    expect(slugStarts({ t: 0.25 })).toEqual([103, 117]);
    expect(slugStarts({ t: 0.375 })).toEqual([96, 106.5, 120.5]);
  });

  it('reverses slugs for an unload', () => {
    const unload = { to: 30, amount: -12 };
    expect(slugStarts({ ...unload, t: 0.25 })).toEqual([103, 117]);
    expect(slugStarts({ ...unload, t: 0.375 })).toEqual([99.5, 113.5, 127.5]);
  });

  it('repeats after the shared six second cycle', () => {
    expect(render({ t: 6.25 }).log).toEqual(render({ t: 0.25 }).log);
  });

  it('is deterministic for equal input', () => {
    expect(render().log).toEqual(render().log);
  });

  it('accepts negative and extreme time', () => {
    for (const t of [-0.1, -1e9, 1e308, -1e308]) {
      expect(render({ t }).nonFinite).toBe(0);
    }
  });
});

describe('reduced motion', () => {
  it('produces one snapshot for every time value', () => {
    const snapshot = render({ still: true, t: 0 }).log;
    for (const t of [0.1, 1, 999.37, -4, Number.NaN, Infinity]) {
      expect(render({ still: true, t }).log).toEqual(snapshot);
    }
  });

  it('matches the first animated frame', () => {
    expect(render({ still: true, t: 7.7 }).log).toEqual(render({ t: 0 }).log);
  });

  it('keeps slugs visible while frozen', () => {
    const context = render({ still: true });
    expect(context.paintedWith(TRANSFER_PALETTE.slug)).toHaveLength(1);
  });

  it('differs from a later animated frame', () => {
    expect(render({ still: true }).log).not.toEqual(render({ t: 0.2 }).log);
  });

  it('holds a blocked transfer motionless', () => {
    const blocked = { from: 95, to: 115, amount: 20 };
    expect(render({ ...blocked, t: 1.1 }).log).toEqual(render({ ...blocked, t: 3.7 }).log);
  });
});

describe('overdraw', () => {
  it('crosses the destination tank and stops the flow', () => {
    const context = render({ from: 95, to: 115, amount: 20 });
    const crosses = context.paintedWith(TRANSFER_PALETTE.cross);
    expect(crosses).toHaveLength(1);
    expect(firstOf(crosses).moves).toHaveLength(2);
    for (const point of firstOf(crosses).points) {
      expect(point.x).toBeGreaterThan(224);
      expect(point.x).toBeLessThan(274);
    }
    expect(context.texts()).toContain('OVER LIMIT');
    expect(context.paintedWith(TRANSFER_PALETTE.slug)).toHaveLength(0);
  });

  it('detects a projection that the caller already clamped', () => {
    const context = render({ from: 90, to: 100, amount: 20 });
    expect(context.paintedWith(TRANSFER_PALETTE.cross)).toHaveLength(1);
  });

  it('shows the cross even when another reading is missing', () => {
    const context = render({ from: Number.NaN, to: 150 });
    expect(context.paintedWith(TRANSFER_PALETTE.cross)).toHaveLength(1);
  });

  it('marks an unload below zero', () => {
    const context = render({ from: 5, to: -7, amount: -12 });
    expect(context.paintedWith(TRANSFER_PALETTE.cross)).toHaveLength(1);
    expect(context.texts()).toContain('BELOW ZERO');
  });

  it('accepts a transfer that fills the tank exactly', () => {
    const context = render({ from: 88, to: 100, amount: 12 });
    expect(context.paintedWith(TRANSFER_PALETTE.cross)).toHaveLength(0);
    expect(context.texts()).toContain('READY');
  });
});

describe('robustness', () => {
  it('emits only finite commands for combined hostile readings', () => {
    const values = [Number.NaN, Infinity, -5, 5e-324, 1e308];
    let nonFinite = 0;
    let unbalanced = 0;
    for (const from of values) {
      for (const to of values) {
        for (const limit of values) {
          for (const amount of values) {
            const context = render({ from, to, limit, amount });
            nonFinite += context.nonFinite;
            unbalanced += context.depth;
          }
        }
      }
    }
    expect(nonFinite).toBe(0);
    expect(unbalanced).toBe(0);
  });

  it.each(['from', 'to', 'limit', 'amount', 't'] as const)(
    'stays finite when %s alone is hostile',
    (key) => {
      for (const value of [Number.NaN, Infinity, -Infinity, 0, -1, 1e-12]) {
        const context = render({ [key]: value });
        expect(context.nonFinite).toBe(0);
        expect(context.texts()).toContain('BEFORE');
      }
    },
  );

  it('omits the scale when capacity is unusable', () => {
    for (const limit of [0, -10, Number.NaN, Infinity]) {
      const context = render({ limit });
      expect(context.texts()).toContain('NO DATA');
      expect(context.texts()).not.toContain('0');
      expect(context.paintedWith(TRANSFER_PALETTE.cross)).toHaveLength(0);
    }
  });

  it('issues no commands for an unusable size', () => {
    for (const size of [0, -20, 0.5, Number.NaN, Infinity]) {
      expect(render({ w: size }).log).toHaveLength(0);
      expect(render({ h: size }).log).toHaveLength(0);
    }
  });

  it.each([...SIZES, [120, 40], [2000, 100], [100, 2000]] as const)(
    'keeps geometry inside %d by %d',
    (w, h) => {
      const context = render({ w, h });
      const points: Point[] = [...context.painted.flatMap((shape) => shape.points), ...context.labels];
      const outside = points.filter(
        (point) => point.x < -0.01 || point.y < -0.01 || point.x > w + 0.01 || point.y > h + 0.01,
      );
      expect(outside).toEqual([]);
      expect(context.nonFinite).toBe(0);
    },
  );
});

describe('context isolation', () => {
  it('restores the caller state', () => {
    const context = new RecordingContext();
    const before = context.snapshot();
    drawOn(context);
    expect(context.snapshot()).toEqual(before);
    expect(context.depth).toBe(0);
  });

  it('restores the caller state after a drawing failure', () => {
    const context = new RecordingContext();
    const before = context.snapshot();
    context.failOnText = true;
    expect(() => drawOn(context)).toThrow('text failure');
    expect(context.snapshot()).toEqual(before);
    expect(context.depth).toBe(0);
  });

  it('draws the same frame twice on one context', () => {
    const context = new RecordingContext();
    drawOn(context);
    const first = [...context.log];
    drawOn(context);
    expect(context.log.slice(first.length)).toEqual(first);
  });
});

describe('classifyTransfer', () => {
  it.each([
    [42, 54, 100, 12, 'ready'],
    [42, 42, 100, 0, 'idle'],
    [95, 115, 100, 20, 'over'],
    [5, -7, 100, -12, 'under'],
    [110, 90, 100, -20, 'ready'],
    [-5, 5, 100, 10, 'invalid'],
    [42, 54, 0, 12, 'invalid'],
    [42, Number.NaN, 100, 12, 'invalid'],
    [Number.NaN, Infinity, 100, Number.NaN, 'over'],
  ] as const)('maps %d to %d within %d by %d as %s', (from, to, limit, amount, state) => {
    expect(classifyTransfer(from, to, limit, amount)).toBe(state);
  });

  it('absorbs floating point error at capacity', () => {
    expect(classifyTransfer(0.1, 0.1 + 0.2, 0.3, 0.2)).toBe('ready');
  });
});

describe('formatting and graduation', () => {
  it('adapts precision to capacity', () => {
    expect(formatTonnes(0.25, 0.5)).toBe('0.250');
    expect(formatTonnes(2.5, 8)).toBe('2.50');
    expect(formatTonnes(42, 100)).toBe('42.0');
    expect(formatTonnes(1250.5, 5000)).toBe('1250.5');
  });

  it('never prints a small transfer as zero', () => {
    expect(formatTonnes(0.04, 100)).toBe('0.04');
    expect(formatTonnes(-0.04, 100)).toBe('-0.04');
  });

  it('handles zero, large and missing values', () => {
    expect(formatTonnes(-0, 100)).toBe('0.0');
    expect(formatTonnes(2_500_000, 100)).toBe('2.50e+6');
    expect(formatTonnes(Number.NaN, 100)).toBe('--');
  });

  it.each([
    [1, 0.2],
    [12, 5],
    [40, 10],
    [100, 20],
    [250, 50],
    [900, 200],
  ])('divides %d tonnes by %d', (limit, step) => {
    expect(graduationStep(limit)).toBeCloseTo(step, 10);
  });

  it('falls back to capacity below the usable number range', () => {
    expect(graduationStep(5e-324)).toBe(5e-324);
  });
});

describe('describeTransfer', () => {
  it('states the readings and verdict in plain text', () => {
    expect(describeTransfer(42, 54, 100, 12)).toBe(
      'Before 42.0 tonnes. After 54.0 tonnes. Load 12.0 tonnes. ' +
        'Capacity 100 tonnes. Ready to confirm.',
    );
  });

  it('states an overdraw and an unload', () => {
    expect(describeTransfer(95, 115, 100, 20)).toContain('Transfer exceeds capacity.');
    expect(describeTransfer(42, 30, 100, -12)).toContain('Unload 12.0 tonnes.');
  });

  it('names missing readings', () => {
    expect(describeTransfer(Number.NaN, 54, 0, 12)).toBe(
      'Before unknown. After 54.0 tonnes. Load 12.0 tonnes. ' + 'Capacity unknown. Reading unavailable.',
    );
  });
});
