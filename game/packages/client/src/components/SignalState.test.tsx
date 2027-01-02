/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §§14.91, 14.111 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SignalState } from './SignalState';

const src = fileURLToPath(new URL('..', import.meta.url));
const read = (file: string) => readFileSync(join(src, file), 'utf8');

describe('the receiver of a wait or a failure', () => {
  it('announces a wait politely and a failure at once', () => {
    expect(renderToStaticMarkup(<SignalState>Loading…</SignalState>)).toContain('<p role="status">Loading…</p>');
    expect(renderToStaticMarkup(<SignalState kind="empty">None</SignalState>)).toContain('role="status"');
    const failed = renderToStaticMarkup(
      <SignalState kind="failed" area actions={<button type="button">Retry</button>}>
        No answer
      </SignalState>,
    );
    expect(failed).toContain('<p role="alert">No answer</p>');
    expect(failed).toContain('<button type="button">Retry</button>');
    expect(failed).toContain('data-area="true"');
  });

  it('leaves the announcement to a parent that already makes it', () => {
    expect(renderToStaticMarkup(<SignalState silent>Loading…</SignalState>)).not.toContain('role=');
  });

  it('serves every station that waits or fails', () => {
    for (const file of [
      'App.tsx',
      'stations/StationGate.tsx',
      'scenes/GalaxyMap.tsx',
      'scenes/PlanetView.tsx',
      'scenes/RuinSurface.tsx',
      'screens/MarketScreen.tsx',
      'screens/FleetScreen.tsx',
      'diplomacy/Pieces.tsx',
    ])
      expect(read(file), file).toContain('<SignalState');
  });

  it('leaves no style of the former rings and voids behind', () => {
    const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(css|tsx)$/.test(f) && !f.includes('.test.'));
    for (const file of files) expect(read(file), file).not.toMatch(/ls-bootstrap__|scene-state|ops-loader|comms-loading/);
  });

  // @verifies docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
  it('keeps its trace still while motion is reduced', () => {
    expect(read('components/signalState.css')).toMatch(/:root\[data-motion='reduce'\][\s\S]*animation: none/);
  });
});
