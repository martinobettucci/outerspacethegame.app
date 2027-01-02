/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 */
import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { lampLevel, siteLamps } from './siteLamps';

describe('lamps of a site', () => {
  it('shine at night, and more with the output', () => {
    expect(lampLevel(1.6, 1, 1)).toBeGreaterThan(lampLevel(1.6, 1, 0.3));
    expect(lampLevel(1.6, 1, 0.3)).toBeGreaterThan(lampLevel(1.6, 0, 1));
  });
  it('stay out at every hour where nothing works', () => {
    for (const night of [0, 0.5, 1]) expect(lampLevel(1.6, night, 0)).toBeLessThan(0.35 * lampLevel(1.6, 0, 1) + 0.2);
    expect(lampLevel(1.6, 1, 0)).toBeLessThan(0.32 * lampLevel(1.6, 1, 0.3));
  });
  it('are found by their skin, and no other material is touched', () => {
    const root = new Group();
    const lamp = new Mesh(new BoxGeometry(), new MeshBasicMaterial()), wall = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    lamp.material.color.setScalar(1.5);
    lamp.userData.skin = 'lamp';
    root.add(lamp, wall);
    const set = siteLamps(root);
    set(1, 1);
    expect(lamp.material.color.r).toBeGreaterThan(1.5);
    set(1, 0);
    expect(lamp.material.color.r).toBeLessThan(0.5);
    set(0, 1);
    expect(lamp.material.color.r).toBeCloseTo(1.5 * 0.62, 5);
    expect(wall.material.color.r).toBe(1);
  });
});
