/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import * as T from 'three';
import { gateState, gateModel } from './gate';
import { navigationAids } from './chartTraffic';
import { disposeTree } from './atelier';
import type { StargateView, GalaxyBody } from '../../api';

const site: StargateView = {
  id: 'assembly',
  ownerId: 'owner',
  aBodyId: 'end',
  bBodyId: 'far',
  status: 'building',
  startedAt: new Date(100).toISOString(),
  completesAt: new Date(1100).toISOString(),
  tollResource: null,
  tollAmount: 0,
};
const open = { ...site, status: 'active', admitted: true };
const near = { id: 'end', x: 10, y: 15, bodyType: 'planet', size: 's' } as GalaxyBody;
const remote = { ...near, id: 'far', x: 500, y: 40 } as GalaxyBody;

describe('Gate assembly and observer limits', () => {
  it('charges only a finished coil and keeps the barrier down until the worker has settled', () => {
    expect(gateState(site, 799)).toBe('building');
    expect(gateState(site, 800)).toBe('charging');
    expect(gateState(site, 1101)).toBe('charging');
    expect(gateState({ ...site, startedAt: null }, 1101)).toBe('building');
    expect(gateState(open, 1101)).toBe('active');
    expect(gateState({ ...open, admitted: false }, 1101)).toBe('closed');
  });
  it('uses the same physical aperture and a frozen uniform for motion reduction', () => {
    const vertices: number[] = [];
    for (const mode of ['building', 'charging', 'active', 'closed'] as const) {
      const { model, tick } = gateModel(mode);
      try {
        tick(0);
        const box = new T.Box3().setFromObject(model);
        expect(box.getSize(new T.Vector3()).x).toBeLessThan(1.05);
        let count = 0;
        model.traverse((o) => {
          if (o instanceof T.Mesh) count += o.geometry.attributes.position.count;
        });
        vertices.push(count);
        const aperture = model.getObjectByName('Transit aperture') as
          | T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
          | undefined;
        expect(!!aperture).toBe(mode === 'active' || mode === 'closed');
        if (!aperture) continue;
        expect(aperture.material.uniforms.clockSeconds!.value).toBe(0);
        expect(aperture.material.uniforms.ignition!.value).toBe(1);
        tick(12, 0.7);
        expect(aperture.material.uniforms.ignition!.value).toBe(0.7);
        expect(aperture.material.uniforms.clockSeconds!.value).toBe(12);
        expect(!!model.getObjectByName('Locked')).toBe(mode === 'closed');
      } finally {
        disposeTree(model);
      }
    }
    expect(vertices[0]).toBeGreaterThan(200);
    expect(vertices[1]!).toBeGreaterThan(vertices[0]!);
    expect(vertices[3]!).toBeGreaterThan(vertices[2]!);
  });
  it('draws a single local gate without leaking the direction or location of an unseen endpoint', () => {
    const hidden = navigationAids([near], [], [], [site, open]);
    const both = navigationAids([near, remote], [], [], [open]);
    try {
      expect(hidden.children.map((c) => c.name)).toEqual(['Gate · active']);
      expect(new T.Box3().setFromObject(hidden).max.x).toBeLessThan(30);
      expect(both.children.filter((c) => c.name === 'Gate · active')).toHaveLength(2);
      expect(both.children.filter((c) => c instanceof T.Line)).toHaveLength(1);
    } finally {
      disposeTree(hidden);
      disposeTree(both);
    }
  });
});
