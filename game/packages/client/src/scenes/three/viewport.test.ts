/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
import { expect, it, vi } from 'vitest';
import type { WebGLRenderer } from 'three';
import { ownViewport } from './viewport';

function instance(domElement = {}) {
  return { domElement, dispose: vi.fn(), forceContextLoss: vi.fn() } as unknown as WebGLRenderer;
}

it('keeps the active context across a strict remount, then releases it exactly once', async () => {
  const first = instance(),
    second = instance(first.domElement);
  const retire = ownViewport(first);
  retire();
  retire();
  const last = ownViewport(second);
  await Promise.resolve();
  expect(first.dispose).toHaveBeenCalledTimes(1);
  expect(first.forceContextLoss).not.toHaveBeenCalled();
  last();
  last();
  await Promise.resolve();
  expect(second.dispose).toHaveBeenCalledTimes(1);
  expect(second.forceContextLoss).toHaveBeenCalledTimes(1);
});

it('does not keep abandoned canvases alive when a different instrument opens', async () => {
  const old = instance(),
    next = instance();
  const done = ownViewport(old);
  done();
  const retire = ownViewport(next);
  await Promise.resolve();
  expect(old.forceContextLoss).toHaveBeenCalledOnce();
  expect(next.forceContextLoss).not.toHaveBeenCalled();
  retire();
  await Promise.resolve();
});
