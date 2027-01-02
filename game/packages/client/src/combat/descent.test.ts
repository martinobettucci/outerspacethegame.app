/** @verifies docs/BACKLOG.md#O4-21 | docs/DESIGN_SYSTEM_APP.md §14.135 | docs/MANUAL_PLAN.md §10.118 */
import { it, expect } from 'vitest';
import { descentPlan } from '@atg/shared';
import { landingRisk } from './descent';

it('shows only the captain’s own margin and the conditional cost in both languages', () => {
  for (const fr of [false,true]) {
    const text = landingRisk(fr, {hp:108, descent:descentPlan(1,false,[])});
    expect(text).toContain('108');
    expect(text).toContain(fr ? 'inconnus' : 'unknown');
    expect(text).toContain(fr ? 'demi-tour' : 'turn back');
    expect(text).toContain(fr ? 'cargaison' : 'cargo');
    const cover = landingRisk(fr, {hp:90, descent:descentPlan(1,true,[])});
    expect(cover).toContain(fr ? 'survol sans tir' : 'no hover shot');
    expect(cover).not.toContain('turret');
  }
});
