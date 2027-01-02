/** @verifies docs/BACKLOG.md#O1-57 | docs/DESIGN_SYSTEM_APP.md §14.190 : en français, 0 et 1 sont au singulier. */
import { describe, expect, it } from 'vitest';
import { diplomacyLabels } from './diplomacyLabels';
import { announcementLabels } from './announcementLabels';
import { orbitLabels } from './orbitLabels';
import { freightLabels } from './freightLabels';

const counts = [0, 1, 2];

describe('French counts', () => {
  it('keep the singular for none and for one', () => {
    expect(counts.map(diplomacyLabels.fr.openCount)).toEqual(['0 ouvert', '1 ouvert', '2 ouverts']);
    expect(counts.map((n) => orbitLabels.fr.count(n, n))).toEqual(['0 suit · 0 reste', '1 suit · 1 reste', '2 suivent · 2 restent']);
    expect(counts.map(announcementLabels.fr.days)).toEqual(['0 jour réel', '1 jour réel', '2 jours réels']);
    expect(counts.map(freightLabels.fr.containerCount)).toEqual(['0 conteneur', '1 conteneur', '2 conteneurs']);
  });

  it('leave English alone', () => {
    expect(counts.map(diplomacyLabels.en.openCount)).toEqual(['0 open', '1 open', '2 open']);
    expect(orbitLabels.en.count(0, 1)).toBe('0 follow · 1 stays');
  });
});
