/** @verifies docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §14.111 */
/** @verifies docs/BACKLOG.md#O6-31 | docs/DAT.md §2/§14 | docs/DESIGN_SYSTEM_APP.md §5/§8 | CLAUDE.md §21/22 | CLAUDE.md §23 */
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createStation } from './station';
import { StationGate, StationWait } from './StationGate';
import { stationCopy } from './stationCopy';

// Focus, retry and keyboard use need a browser: see the browser run in the unit's proof.

describe('StationGate', () => {
  it('announces the wait politely in the language of the bridge', () => {
    const html = renderToStaticMarkup(<StationWait lang="fr" />);
    expect(html).toMatch(/data-area="true" lang="fr"/);
    expect(html).toContain('<p role="status">' + stationCopy.fr.loading + '</p>');
    expect(html).not.toContain('tabindex');
  });

  it('shows the wait until the station arrives, then no wait at all', async () => {
    const station = createStation('market', async () => ({ name }: { name: string }) => <h1>{name}</h1>);
    const page = () =>
      renderToString(<StationGate station={station}>{(Market) => <Market name="Census" />}</StationGate>);
    expect(page()).toContain('role="status"');
    await station.load();
    expect(page()).toContain('<h1>Census</h1>');
    expect(page()).not.toContain('role="status"');
  });

  it('keeps the wait chosen by an overlay', () => {
    const station = createStation('codex', () => new Promise<() => null>(() => {}));
    const html = renderToString(
      <StationGate station={station} fallback={<p role="status">Codex…</p>}>
        {(Codex) => <Codex />}
      </StationGate>,
    );
    expect(html).toContain('<p role="status">Codex…</p>');
    expect(html).not.toContain('station-wait');
  });

  it('has the same messages in both languages', () => {
    expect(Object.keys(stationCopy.fr)).toEqual(Object.keys(stationCopy.en));
  });
});
