/** @verifies docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ClaimLine, Dumpers, Harvesters } from './Attribution';
import { observeClaims, signClaim, withdrawClaim } from './recovery';
import { LanguageScope } from '../i18n/session';

it('distinguishes no permission from an authorized reading with no names', () => {
  expect(render(<Dumpers />)).toBe('');
  expect(render(<Harvesters />)).toBe('');
  expect(render(<Dumpers names={[]} />)).toContain('No recorded dumps');
  expect(render(<Harvesters names={[]} />)).toContain('No active harvesters');
});

it('names every contributor and active hull, with no new target controls or reserve', () => {
  const reading = render(<>
    <Dumpers names={['North', 'South']} />
    <Harvesters names={[{ shipName: 'Light', ownerName: 'West' }, { shipName: 'Light', ownerName: 'East' }]} />
  </>);
  for (const name of ['North', 'South', 'West', 'East']) expect(reading).toContain(name);
  expect(reading.match(/Light/g)).toHaveLength(2);
  expect(reading).not.toMatch(/<button|fuel|stock|reserve|href=|%</i);
});

it('waits for new fleet data before reporting a signed order lost, recovered or interrupted', () => {
  const idle = [{ id: 'tug', claimingTargetId: null }];
  const signed = signClaim({ fleet: idle, targets: new Map() }, 'hull', Date.now() + 60_000);
  // Chart refreshes can change the list of call signs while the fleet read is in flight.
  const redraw = observeClaims(signed, idle);
  expect(redraw.ended).toEqual([]);
  expect(redraw.state.targets.has('hull')).toBe(true);
  const win = observeClaims(redraw.state, [...idle, { id: 'hull', claimingTargetId: null }]);
  expect(win.ended).toEqual([{ id: 'hull', recovered: true }]);
  expect(observeClaims(win.state, [...idle]).ended).toEqual([]);
  const active = observeClaims(signed, [{ id: 'tug', claimingTargetId: 'hull' }]);
  expect(active.ended).toEqual([]);
  expect(observeClaims(active.state, idle).ended).toEqual([{ id: 'hull', recovered: false }]);
  expect(observeClaims(withdrawClaim(active.state, 'hull'), idle).ended).toEqual([]);
});

it('identifies the claimed beacon, deadline and withdrawal operation', () => {
  const deadline = '2026-03-25T02:03:04.000Z';
  const markup = render(<ClaimLine signal="DRIFT" claimsAt={deadline} cancel={async () => {}} />);
  expect(markup).toContain('role="group"');
  expect(markup).toContain('aria-label="Active claim"');
  expect(markup).toContain('DRIFT');
  expect(markup).toContain(deadline);
  expect(markup).toContain('02:03:04 UTC');
  expect(markup).toContain('Cancel claim');
});

it('translates the readings and the viewer’s issued hull name, never another captain’s choice', () => {
  const markup = render(<LanguageScope lang="fr">
    <Dumpers names={['North']} />
    <Dumpers names={[]} />
    <Harvesters names={[]} />
    <Harvesters names={[
      { shipName: 'First hauler', ownerName: 'Me', issuedName: 'hauler' },
      { shipName: 'First hauler', ownerName: 'East' },
    ]} />
    <ClaimLine signal="DRIFT" claimsAt="2026-03-25T02:03:04.000Z" cancel={async () => {}} />
  </LanguageScope>);
  for (const text of ['Largué par', 'Aucun largage enregistré', 'Aucun collecteur en activité',
    'Premier cargo · Me', 'First hauler · East', 'Annuler la récupération']) expect(markup).toContain(text);
  expect(markup).not.toMatch(/Dumped by|Harvesters|Cancel claim|Active claim/);
});

it('does not report a signed claim lost from a fleet reading that left before the signature', () => {
  const now = Date.parse('2026-03-25T02:00:00Z');
  const idle = [{ id: 'tug', claimingTargetId: null }];
  const signed = signClaim({ fleet: idle, targets: new Map() }, 'hull', now + 6_000);
  const stale = observeClaims(signed, [...idle], now + 100);
  expect(stale.ended).toEqual([]);
  const seen = observeClaims(stale.state, [{ id: 'tug', claimingTargetId: 'hull' }], now + 200);
  expect(seen.ended).toEqual([]);
  // Once observed, its disappearance is evidence, whatever the clock says.
  expect(observeClaims(seen.state, [...idle], now + 300).ended).toEqual([{ id: 'hull', recovered: false }]);
  // Never observed, it is over at its deadline.
  expect(observeClaims(stale.state, [...idle], now + 6_001).ended).toEqual([{ id: 'hull', recovered: false }]);
});

it('does not announce an interruption after the captain withdrew, even if an older reading still shows the claim', () => {
  const working = [{ id: 'tug', claimingTargetId: 'hull' }], idle = [{ id: 'tug', claimingTargetId: null }];
  const { state } = observeClaims({ fleet: idle, targets: new Map() }, working, 0);
  const withdrawn = withdrawClaim(state, 'hull');
  const late = observeClaims(withdrawn, [...working], 1);
  expect(late.ended).toEqual([]);
  const settled = observeClaims(late.state, [...idle], 2);
  expect(settled.ended).toEqual([]);
  // The next attempt on the same wreck is watched again.
  const again = observeClaims(signClaim(settled.state, 'hull', 50), [...working], 3);
  expect(observeClaims(again.state, [...idle], 4).ended).toEqual([{ id: 'hull', recovered: false }]);
});
