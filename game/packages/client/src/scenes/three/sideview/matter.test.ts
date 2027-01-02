/** @spec docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 */
/** @verifies docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §10 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MeshBasicMaterial } from 'three';
import { Kit } from './kit';
import { glowing, Matter, recipes } from './matter';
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

describe('what glows', () => {
  it('dims by its colour alone, one kind at a time, whether its parts are made before or after', () => {
    const matter = new Matter(), colour = (stuff: (typeof glowing)[number]) => (matter.of(stuff) as MeshBasicMaterial).color.r, lamp = matter.of('lamp');
    expect([colour('lamp'), colour('beacon'), colour('standby')]).toEqual([1, 1, 0]);
    matter.shine({ lamp: 0.25, gauge: 0.5, standby: 0.75 });
    expect(glowing.map(colour)).toEqual([0.25, 0.5, 1, 0.75]);
    expect(matter.of('lamp')).toBe(lamp);
    // Every kind is drawn like the lamp: no new drawing to prepare, and none of them throws a shadow.
    const kit = new Kit();
    for (const stuff of glowing) kit.box(stuff, 0xffffff, [0, 0, 0], [1, 1, 1], { bevel: 0 });
    matter.mesh(kit, 'Lamps').traverse((o) => { expect(o.castShadow).toBe(false); expect(o.receiveShadow).toBe(false); });
    for (const stuff of glowing) expect(matter.of(stuff)).toMatchObject({ type: 'MeshBasicMaterial', vertexColors: true, toneMapped: false });
    matter.dispose();
  });
});
