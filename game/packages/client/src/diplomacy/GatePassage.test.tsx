/** @verifies docs/BACKLOG.md#O2-38 | docs/DAT.md §14.90 */
/** @verifies docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
/** @verifies docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GalaxyBody, ShipView, StargateView } from '../api';
import { LanguageScope } from '../i18n/session';
import { STARGATE_EXIT_SCATTER_MAX_PC } from '@atg/shared';
import { GatePassage } from './GatePassage';

const gate = {
  id: 'g',
  aBodyId: 'home',
  bBodyId: 'far',
  ownerId: 'me',
  status: 'active',
  tollResource: null,
  tollAmount: 0,
  stakeholder: true,
  admitted: true,
  lostBodyId: 'far',
} as StargateView;
const vessel = {
  id: 's',
  status: 'hovering',
  hoverBodyId: 'home',
  hullCategory: 'probe',
  hullSize: 's',
  settlers: 0,
  crewCount: 0,
  crewPeople: { human: 0, forged: 0, vess: 0 },
  survival: { food: 0, cultured: 0, water: 0, oxygen: 0, cells: 0, silicon: 0, watch: null, standby: false },
  cargo: {},
  fuel: { cold: 0, hot: 0, gas: 0 },
  fuelType: 'cold',
  accessories: [],
} as unknown as ShipView;
const show = (ship: ShipView, bodies: unknown[], route = gate) =>
  renderToStaticMarkup(
    <GatePassage
      ship={ship}
      fleet={[]}
      gates={[route]}
      bodies={bodies as GalaxyBody[]}
      onNotice={() => undefined}
      onPassed={() => undefined}
    />,
  );

describe('a crossing toward a lost world', () => {
  it('has a separate inspection and a translated shortage without leaking an unseen world', () => {
    const html = renderToStaticMarkup(
      <LanguageScope lang="fr">
        <GatePassage
          ship={vessel}
          fleet={[]}
          gates={[{ ...gate, tollResource: 'water', tollAmount: 1.75, stakeholder: false }]}
          bodies={[]}
          onNotice={() => undefined}
          onPassed={() => undefined}
        />
      </LanguageScope>,
    );
    expect(html).toContain('Examiner la dispersion');
    expect(html).toContain('Espace libre près d’un monde perdu');
    expect(html).toContain('À charger · 1,75 T · Eau');
    expect(html).toContain('Monde distant perdu');
    expect(html).toContain('Aucune porte de retour');
    expect(html).toContain(String(STARGATE_EXIT_SCATTER_MAX_PC));
    expect(html).not.toMatch(/Open space|Far side|lost world|water|Load /);
  });
  it('never offers an entrance on a lost endpoint including with stale docking data', () => {
    expect(show({ ...vessel, hoverBodyId: 'far' }, [])).toBe('');
  });
  it('declares a restricted channel and a personal craft in the local language', () => {
    for (const [changes, route, needle] of [
      [{ settlers: 1 }, gate, 'Les colons'],
      [{ hullCategory: 'personal' }, gate, 'destination alliée'],
      [{}, { ...gate, admitted: false, restricted: true }, 'autorisation requise'],
      [{}, { ...gate, admitted: false, restricted: false }, 'Accès fermé'],
      [{ hullCategory: 'cargo', crewCount: 0 }, gate, 'Équipage à bord'],
    ] as const) {
      const html = renderToStaticMarkup(
        <LanguageScope lang="fr">
          <GatePassage
            ship={{ ...vessel, ...changes } as ShipView}
            fleet={[]}
            gates={[route]}
            bodies={[]}
            onNotice={() => undefined}
            onPassed={() => undefined}
          />
        </LanguageScope>,
      );
      expect(html).toContain(needle);
      expect(html).toContain('disabled');
    }
  });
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
