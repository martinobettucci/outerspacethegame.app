/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GalaxyBody } from '../api';
import { tripLabels } from '../i18n/tripLabels';
import { TripSight, tripKind } from './TripSight';

const world = { id: 'w', bodyType: 'planet', name: 'Aster', x: 10, y: 20, size: 'm', climate: 'hot', owned: false, ownerId: null, ownerName: null } as GalaxyBody;
const show = (props: Partial<Parameters<typeof TripSight>[0]> & Pick<Parameters<typeof TripSight>[0], 'target'>) =>
  renderToStaticMarkup(
    <TripSight lang="en" name="Name" distancePc={12.5} fleet={[]} wrecks={[]} gate={false} {...props} />,
  );

describe('destination picture', () => {
  it('tells contacts, open space and a lost contact apart', () => {
    expect(tripKind({ x: 1, y: 1 }, undefined)).toBe('space');
    expect(tripKind({ x: 1, y: 1, id: 'w' }, world)).toBe('body');
    // A vanished world is not empty space: it must not read as a chosen point.
    expect(tripKind({ x: 1, y: 1, id: 'w' }, undefined)).toBe('lost');
    expect(tripKind({ x: 1, y: 1, beacon: { kind: 'wreck', id: 'a', name: 'A' } }, undefined)).toBe('wreck');
  });
  it('says the same thing about every point of open space', () => {
    const plain = (x: number, y: number) => show({ target: { x, y }, name: 'Deep space' }).replaceAll(/[\d.,  ]+/g, '');
    expect(plain(10, 20)).toBe(plain(7123.4, 91));
    expect(show({ target: { x: 1, y: 2 } })).toContain(tripLabels.en.unknown);
    expect(show({ target: { x: 1, y: 2 }, lang: 'fr' })).toContain(tripLabels.fr.unknown);
  });
  it('names the type and the owner, and claims no detail before the survey', () => {
    const html = show({ target: world, body: world });
    expect(html).toContain('Planet · M · hot');
    expect(html).toContain('Owner · Unclaimed');
    expect(html).toContain('data-survey="reading"');
    expect(html).toContain('Silhouette of Name');
    expect(show({ target: world, body: { ...world, owned: true } })).toContain('Your world');
    expect(show({ target: world, body: { ...world, ownerName: 'Vesna' } })).toContain('Vesna');
  });
  it('shows the hull of a wreck and the gate of a world', () => {
    const wreck = { id: 'a', x: 1, y: 2, name: 'Old', hullCategory: 'combat', hullSize: 'l' };
    expect(show({ target: { x: 1, y: 2, beacon: { kind: 'wreck', id: 'a', name: 'Old' } }, wrecks: [wreck] })).toContain('hull-combat_l.webp');
    expect(show({ target: world, body: world, gate: true })).toContain(tripLabels.en.gate);
  });
});
