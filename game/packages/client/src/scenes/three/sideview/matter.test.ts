/** @spec docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §10 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recipes } from './matter';
import { skies } from './port';
import { evening } from './stage';

const picture = (name: string) => existsSync(new URL('../../../../public/generated/' + name + '.webp', import.meta.url));

describe('pictures of the rooms', () => {
  it.each(Object.entries(recipes))('%s has its colour and its relief in the game', (_, { map }) => {
    expect(picture(map), map).toBe(true);
    expect(picture(map + '-height'), map + '-height').toBe(true);
  });
  it.each((['cold', 'temperate', 'hot', 'poison'] as const).flatMap((c) => [skies(c, false), skies(c, true)]))('%s is in the game', (name) => expect(picture(name)).toBe(true));
  it.each(['human', 'forged', 'vess'])('the %s people have their cloth and their faces', (who) => {
    expect(picture('interiors/cloth-' + who)).toBe(true);
    expect(picture('interiors/face-' + who)).toBe(true);
  });
  it('gives a building the same sky at each visit, and both skies to the world', () => {
    const ids = Array.from({ length: 40 }, (_, i) => 'building-' + i), seen = ids.map(evening);
    expect(ids.map(evening)).toEqual(seen);
    expect(new Set(seen).size).toBe(2);
  });
});
