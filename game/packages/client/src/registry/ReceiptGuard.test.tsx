/** @verifies docs/BACKLOG.md#O5-20 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §16 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ReceiptGuard, type ReceiptGuardProps } from './ReceiptGuard';

function render(overrides: Partial<ReceiptGuardProps> = {}): string {
  const props: ReceiptGuardProps = {
    locale: 'en',
    docket: 'docket-1',
    createdMs: 0,
    expiresMs: 900_000,
    nowMs: 1_000,
    totalCents: 299,
    count: 1,
    minimum: null,
    depositPercent: 100,
    busy: false,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  return renderToStaticMarkup(<ReceiptGuard {...props} />);
}
const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/\s+/g, ' ');

describe('the docket of a purchased world', () => {
  it.each([
    ['en', 'Every deposit of these worlds is lowered to 80% of normal.'],
    ['fr', 'Chaque gisement de ces mondes est abaissé à 80 % de la normale.'],
  ] as const)('says the reduction beside the switch and describes the switch with it (%s)', (locale, sentence) => {
    const html = render({ locale, depositPercent: 80 });
    expect(textOf(html).split(sentence)).toHaveLength(2);
    const id = html.match(/<p[^>]*class="deed-guard__lowered"[^>]*id="([^"]+)"/)![1]!;
    const lever = html.match(/<button[^>]*role="switch"[^>]*>/)![0];
    expect(lever.match(/aria-describedby="([^"]+)"/)![1]!.split(' ')).toContain(id);
    // The sentence and the switch share one place on the plate.
    expect(html).toMatch(/class="deed-guard__arming"><p[^>]*class="deed-guard__lowered"[\s\S]*?<\/p><button/);
  });

  it.each(['en', 'fr'] as const)('says nothing of the deposits when nothing is lowered (%s)', (locale) => {
    const html = render({ locale });
    expect(textOf(html)).not.toMatch(/deposit|gisement/i);
    expect(html).not.toContain('deed-guard__lowered');
  });
});
