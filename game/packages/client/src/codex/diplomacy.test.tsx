/** @verifies docs/BACKLOG.md#O1-53 | docs/MANUAL_PLAN.md §§5/6/10.89 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/MANUAL_PLAN.md §§5, 10.97 */
/** @verifies docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_GUIDE.md §3.2/§4.1/§5.1/§6/§8/§15 | docs/MANUAL_PLAN.md §5. */
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_SYSTEM.md §6/§9 | docs/DESIGN_SYSTEM_APP.md §5/§6 | docs/MANUAL_PLAN.md §5. */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as shared from '@atg/shared';
import { diplomacySection } from './diplomacy';
import { CODEX_FACTS, count, pct } from './facts';
import { codexEn as c } from './strings';

describe('O3 · Player Codex', () => {
  const section = renderToStaticMarkup(<diplomacySection.Body planetId={null} />);
  const label = c.diplomacy.exact;
  const rows = new Map(Array.from(section.matchAll(
    /<li class="ls-codex-fact"><span>([^<]+)<\/span><strong>([^<]+)<\/strong><\/li>/g,
  ), (match) => [match[1], match[2]]));

  it('reveals consent, access and recovery in prose and keeps the equations under a disclosure', () => {
    expect(diplomacySection.id).toBe('diplomacy');
    expect(diplomacySection.title).toBe(c.diplomacy.title);
    for (const text of [c.diplomacy.signals, c.diplomacy.tables, c.diplomacy.members,
      c.diplomacy.copies, c.diplomacy.guest, c.diplomacy.peace]) {
      expect(section).toContain(text);
    }
    expect(section).toContain('class="ls-codex-exact"><summary>Exact rule &amp; formula</summary>');
    expect(rows.size).toBe(Object.keys(label).length);
    expect(section).not.toContain('undefined');
  });

  it('uses the rolling social allowance and current simulated port and receipt limits', () => {
    const d = shared.diplomaticAllowance(0, 0);
    expect(CODEX_FACTS.diplomacy.allowance).toBe(shared.diplomaticAllowance);
    expect(section).toContain(`Hails <strong>${d.maxPings}</strong>`);
    expect(section).toContain(`Grant slots <strong>${d.maxShares}</strong>`);
    expect(rows.get(label.window)).toBe(`${shared.HAIL_WINDOW_REAL_HOURS} real h`);
    expect(rows.get(label.baseHails)).toBe(String(d.maxPings));
    expect(rows.get(label.baseGrants)).toBe(String(d.maxShares));
    expect(rows.get(label.increment)).toBe(`+${shared.DIPLOMATIC_BONUS_PINGS} / +${shared.DIPLOMATIC_BONUS_SHARES}`);
    expect(rows.get(label.founders)).toBe(String(shared.CHARTER_FOUNDERS));
    expect(rows.get(label.mint)).toBe(`${count(shared.CHARTER_CELLS)} T`);
    expect(rows.get(label.grace)).toBe(`${shared.BANNER_GRACE_HOURS} real h`);
    expect(rows.get(label.tier)).toBe(String(shared.INTEL_TIER_STRATEGIC));
    expect(rows.get(label.deep)).toBe(String(shared.INTEL_TIER_DEEP_SIGHT));
    expect(rows.get(label.report)).toBe(`${shared.EXCHANGE_MIN_T}–${shared.EXCHANGE_MAX_T} T`);
    expect(rows.get(label.young)).toBe(`${count(shared.COMBAT.receiptLimitT)} T`);
    expect(rows.get(label.age)).toBe(`${shared.COMBAT.shieldDays} real days`);
    expect(rows.get(label.distance)).toBe(`${count(shared.NEIGHBOUR_PC)} pc`);
    expect(rows.get(label.docks)).toBe(String(shared.DOCK_RESERVED_SELF_MAX));
    expect(rows.get(label.defaultStay)).toBe(`${shared.DOCK_DWELL_HOURS_DEFAULT} game h`);
    expect(rows.get(label.limits)).toBe(`${shared.DOCK_DWELL_HOURS_MIN}–${shared.DOCK_DWELL_HOURS_MAX} game h`);
    expect(rows.get(label.impound)).toBe(`${shared.COMBAT.impoundHours} game h`);
    expect(rows.get(label.diplomat)).toBe(`+${shared.specialityHails(shared.SPECIALITY_MAX_ROLL)}`);
    expect(rows.get(label.wear)).toBe(pct(shared.LANDING_WEAR_FRACTION));
  });

});
