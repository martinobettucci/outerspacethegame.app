/** @verifies docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GalaxyBody, ShipView, StargateView } from '../api';
import { GatePassage } from './GatePassage';

const gate = {
  id: 'g', aBodyId: 'home', bBodyId: 'far', ownerId: 'me', status: 'active',
  tollResource: null, tollAmount: 0, stakeholder: true, admitted: true, lostBodyId: 'far',
} as StargateView;
const vessel = {
  id: 's', status: 'hovering', hoverBodyId: 'home', hullCategory: 'probe', hullSize: 's',
  settlers: 0, crewCount: 0, cargo: {}, accessories: [],
} as unknown as ShipView;
const show = (ship: ShipView, bodies: unknown[], route = gate) =>
  renderToStaticMarkup(
    <GatePassage ship={ship} fleet={[]} gates={[route]} bodies={bodies as GalaxyBody[]}
      onNotice={() => undefined} onPassed={() => undefined} />,
  );

describe('a crossing toward a lost world', () => {
  it('names open space and the missing return before the crossing', () => {
    const html = show(vessel, [{ id: 'far', name: 'Velix' }]);
    expect(html).toContain('Open space near Velix');
    expect(html).toContain('Far world lost · no gate back');
    expect(html).toContain('Far world lost, no gate back');
    expect(html).toContain('One-way exit');
  });
  it('does not invent a name for a world beyond the chart', () => {
    expect(show(vessel, [])).toContain('Open space near a lost world');
  });
  it('holds the personal craft even without a chart contact', () => {
    const html = show({ ...vessel, hullCategory: 'personal' }, []);
    expect(html).toContain('Personal craft need an allied destination');
    expect(html).toMatch(/<button[^>]*disabled/);
  });
  it('keeps a living route unchanged', () => {
    const html = show(vessel, [{ id: 'far', name: 'Velix' }], { ...gate, lostBodyId: null });
    expect(html).not.toContain('lost');
    expect(html).toContain('Velix');
  });
});
