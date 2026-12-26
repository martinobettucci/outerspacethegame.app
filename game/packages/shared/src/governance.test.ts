/** @spec docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-22 | docs/BACKLOG.md §P2 “Governance v1” | docs/GAME_BOOK.md §11/§21 | docs/DESIGN_GUIDE.md §4.1 | docs/BALANCE_LOG.md Round 41 */
/**
 * Gouvernance v1 (GB §11, DG §4.1) : exigences par taille, G 1.0, 0.75 (moyen)
 * ou 0.5 (grand),
 * bonus +2 %/tier du gouverneur installé le plus faible, rôle du vaisseau
 * personnel parqué (satisfait l'exigence, ne porte ni ne dilue le bonus).
 */
import { describe, expect, it } from 'vitest';
import { foundingGovernors, governanceMultiplier, GOVERNORS_MAX, GOVERNORS_REQUIRED } from './governance.js';

describe('exigences par taille (canon GB §11)', () => {
  it('S 0 / M 1 / L 3 — et les caps d\'installation les égalent', () => {
    expect(GOVERNORS_REQUIRED).toEqual({ s: 0, m: 1, l: 3 });
    expect(GOVERNORS_MAX).toEqual({ s: 0, m: 1, l: 3 });
  });
});

describe('governanceMultiplier', () => {
  it('petit monde : toujours 1.0, même sans rien', () => {
    expect(
      governanceMultiplier({ size: 's', installedTiers: [], personalShipParked: false }),
    ).toEqual({ g: 1, required: 0, governedCount: 0, fullyGoverned: true });
  });

  it('moyen sans gouverneur : 0.75 ; le vaisseau personnel parqué rétablit 1.0', () => {
    expect(
      governanceMultiplier({ size: 'm', installedTiers: [], personalShipParked: false }),
    ).toEqual({ g: 0.75, required: 1, governedCount: 0, fullyGoverned: false });
    const parked = governanceMultiplier({
      size: 'm',
      installedTiers: [],
      personalShipParked: true,
    });
    expect(parked.g).toBe(1);
    expect(parked.governedCount).toBe(1);
  });

  it('grand : 0.5 à 1–2 gouverneurs (canon), 1.0 + bonus à 3', () => {
    for (const [installedTiers, personalShipParked] of [[[], false], [[2], false], [[2, 3], false], [[], true], [[4], true]] as const)
      expect(governanceMultiplier({ size: 'l', installedTiers, personalShipParked }).g).toBe(0.5);
    // 3 installés rare/epic/legendary : min = rare (tier 2) → +4 %.
    expect(
      governanceMultiplier({ size: 'l', installedTiers: [2, 3, 4], personalShipParked: false }).g,
    ).toBe(1.04);
  });

  it('le vaisseau parqué complète l\'exigence sans diluer le bonus', () => {
    // Grand : 2 installés epic + le vaisseau → pleinement gouverné,
    // bonus = min des INSTALLÉS (3) → 1.06, pas min(3, 0-du-vaisseau).
    const r = governanceMultiplier({
      size: 'l',
      installedTiers: [3, 3],
      personalShipParked: true,
    });
    expect(r.fullyGoverned).toBe(true);
    expect(r.g).toBe(1.06);
    // Gouverné UNIQUEMENT par le vaisseau : pas de bonus.
    expect(
      governanceMultiplier({ size: 'm', installedTiers: [], personalShipParked: true }).g,
    ).toBe(1);
  });
});

/** @verifies docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §11 | docs/FLIGHT.md §7 */
describe('the governors that a founding appoints', () => {
  const crew = [
    { id: 'c', rarity: 'rare' as const },
    { id: 'a', rarity: 'uncommon' as const },
    { id: 'd', rarity: 'legendary' as const },
    { id: 'b', rarity: 'rare' as const },
    { id: 'e', rarity: 'common' as const },
  ];
  const named = (size: 's' | 'm' | 'l', seated?: number) => foundingGovernors(crew, size, seated).map((c) => c.id);

  it('seats the best grades first, then the lowest identity, up to the seats of the world', () => {
    expect(named('s')).toEqual([]);
    expect(named('m')).toEqual(['d']);
    expect(named('l')).toEqual(['d', 'b', 'c']);
    expect(named('l', 2)).toEqual(['d']);
    expect(named('m', 3)).toEqual([]);
  });
});
