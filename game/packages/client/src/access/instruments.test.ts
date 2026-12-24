/** @verifies docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { describe, it, expect } from 'vitest';
import { Mesh, MeshStandardMaterial } from 'three';
import { calibrationGlass } from './calibrationGlass';
import { dressCabinet } from './dressCabinet';
import { jetMeter } from '../scenes/three/jetMeter';
import { panelHealth } from '../scenes/three/panelHealth';
import { tuningDrum } from '../broadcast/tuningDrum';
import { clockWords, instrument } from './instrument';
import { BRIDGE_ACCESS_DEFAULTS } from './BridgeAccess';
import { DEFAULT_ACCESS_PROFILE } from './accessProfile';

describe('Standing instrument desk', () => {
  it('attaches surface detail to the case, never the luminous dial', () => {
    const rig = calibrationGlass(1605);
    const old = rig.root.getObjectByName('brass') as Mesh;
    const screen = rig.root.getObjectByName('screen') as Mesh;
    const phosphor = screen.material,
      solid = old.material;
    const release = dressCabinet(rig.root);
    expect(screen.material).toBe(phosphor);
    expect(old.material).toBeInstanceOf(MeshStandardMaterial);
    let count = 0;
    for (const name of ['brass', 'chassis']) {
      const mesh = rig.root.getObjectByName(name) as Mesh;
      const a = mesh.geometry.attributes;
      expect(a.normal!.count).toBe(a.position!.count);
      expect(a.uv!.count).toBe(a.position!.count);
      expect(Array.from(a.uv!.array).every(Number.isFinite)).toBe(true);
      (mesh.material as MeshStandardMaterial).addEventListener('dispose', () => count++);
    }
    release();
    release();
    expect(count).toBe(2);
    expect(old.material).toBe(solid);
    rig.dispose();
  });
  it.each([
    ['engine', (quiet: boolean) => jetMeter(0.98, 0.64, quiet)],
    ['repair', (quiet: boolean) => panelHealth(0.3, true, quiet)],
    ['receiver', (quiet: boolean) => tuningDrum(2, quiet)],
  ] as const)('leaves the %s illustration intact without a private animation', (_, asset) => {
    const quiet = decodeURIComponent(asset(true)),
      active = decodeURIComponent(asset(false));
    expect(quiet).toContain('<svg');
    expect(quiet).not.toContain('@keyframes');
    expect(quiet).not.toMatch(/animation:/);
    expect(active).toContain('@keyframes');
    expect(active.replace(/<style>.*?<\/style>/gs, '')).toBe(quiet);
  });
  it('keeps restored settings aligned with a fresh bridge', () => {
    expect(BRIDGE_ACCESS_DEFAULTS).toEqual(DEFAULT_ACCESS_PROFILE);
    expect(instrument('fr', 'access')).toMatch(/passerelle/);
    expect(Object.keys(clockWords.fr).sort()).toEqual(Object.keys(clockWords.en).sort());
  });
});
