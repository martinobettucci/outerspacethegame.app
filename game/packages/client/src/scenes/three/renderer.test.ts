/** @verifies docs/BACKLOG.md#O1 | docs/DAT.md §14.114 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRenderer } from './renderer';

/** A graphics card that answers just enough for three.js to draw one mesh. A
 * lost context answers null to every question, as the browser does. */
function card({ links = true } = {}) {
  const state = { lost: false, reports: 0 };
  const names = new Map<string, number>();
  const code = (name: string) => names.get(name) ?? names.set(name, names.size + 1).get(name)!;
  const is = (value: unknown, name: string) => value === code(name);
  const report = (text: string) => () => {
    state.reports++;
    return state.lost ? null : text;
  };
  const answers: Record<string, (...args: unknown[]) => unknown> = {
    isContextLost: () => state.lost,
    getContextAttributes: () => ({ alpha: true }),
    getExtension: () => null,
    getShaderPrecisionFormat: () => ({ precision: 1 }),
    getParameter: (p) => is(p, 'VERSION') ? 'WebGL 2.0'
      : is(p, 'SCISSOR_BOX') || is(p, 'VIEWPORT') ? [0, 0, 1, 1] : 16,
    getProgramParameter: (_, p) => state.lost ? null : is(p, 'LINK_STATUS') ? links : 0,
    getShaderParameter: () => links,
    getProgramInfoLog: report(links ? '' : 'the link failed'),
    getShaderInfoLog: report(''),
    getShaderSource: () => '',
    getError: () => 0,
  };
  const gl = new Proxy({} as Record<string, unknown>, {
    get: (_, key: string) => answers[key] ?? (/^[A-Z0-9_]+$/.test(key) ? code(key)
      : key.startsWith('create') ? () => ({}) : () => null),
  });
  const canvas = { width: 1, height: 1, style: {}, addEventListener() {}, removeEventListener() {},
    getContext: () => gl } as unknown as HTMLCanvasElement;
  return { canvas, state };
}

function drawing(canvas: HTMLCanvasElement) {
  const renderer = createRenderer({ canvas });
  const scene = new Scene(), camera = new PerspectiveCamera();
  const mesh = new Mesh(new PlaneGeometry(), new MeshBasicMaterial());
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { renderer, compile: () => renderer.compile(scene, camera), draw: () => renderer.render(scene, camera) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the shader reports of every scene', () => {
  it('reports a shader that does not compile while the game is written', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { canvas } = card({ links: false });
    drawing(canvas).draw();
    expect(error.mock.calls.flat().join(' ')).toContain('the link failed');
  });

  it('reads no report once the card is lost, even before the page hears of it', () => {
    const { canvas, state } = card();
    const scene = drawing(canvas);
    scene.compile();
    state.lost = true;
    expect(scene.draw).not.toThrow();
    expect(state.reports).toBe(0);
  });

  it('reads no report in the built game', () => {
    vi.stubEnv('DEV', false);
    const { canvas, state } = card({ links: false });
    drawing(canvas).draw();
    expect(state.reports).toBe(0);
  });

  it('builds every renderer of the game in one place', () => {
    const root = fileURLToPath(new URL('../..', import.meta.url));
    const builders = (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .filter((file) => /new\s+(\w+\.)?WebGLRenderer\b/.test(readFileSync(join(root, file), 'utf8')))
      .map((file) => relative(root, join(root, file)));
    expect(builders).toEqual(['scenes/three/renderer.ts']);
  });
});
