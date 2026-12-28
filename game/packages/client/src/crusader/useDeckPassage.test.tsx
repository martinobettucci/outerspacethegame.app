/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { combat, flagship, hull } from '../testkit/crusader';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { useDeckPassage } from './useDeckPassage';

let screen: LiveScreen;
afterEach(() => screen?.close());

function Passage({ foreign = false, scale = 1 }: { foreign?: boolean; scale?: number }) {
  const [present, change] = useState(true);
  const ships = present ? foreign ? [hull('same name', { name: 'Sillage' })] : [flagship()] : [];
  const { deck, reason } = useDeckPassage('Sillage', ships, [], true, scale);
  return <>
    <output>{deck?.ship.id ?? reason}{deck?.battle?.engagement?.id}</output>
    <button onClick={() => change(false)}>lost</button>
    <button onClick={() => change(true)}>new</button>
  </>;
}

it('opens no private feed for a foreign id and never uses a cached name as authority', async () => {
  screen = await mountScreen(<Passage foreign />);
  expect(screen.requests).toEqual([]);
  expect(screen.all('output')[0]!.textContent).toBe('gone');
});
it('closes before the next feed, matches the boarding receipt and retires it at a new opening', async () => {
  const board = combat();
  screen = await mountScreen(<Passage />, ({ path }) => path === '/combat'
    ? { body: { ...board, operations: [{ id: 'hit', kind: 'board', own: false, targetId: 'Sillage', dueAt: 12 }] } }
    : { body: [{ kind: 'board', incident: 'hit', eventAt: 14, hits: [] }] });
  expect(screen.all('output')[0]!.textContent).toBe('Sillagefight');
  await screen.press(screen.find('button', 'lost'));
  expect(screen.all('output')[0]!.textContent).toBe('captured');
  await screen.wait(12000);
  expect(screen.requests.map((r) => r.path)).toEqual(['/combat', '/combat/reports']);
  await screen.press(screen.find('button', 'new'));
  expect(screen.all('output')[0]!.textContent).toBe('Sillagefight');
  expect(screen.orders()).toEqual([]);
});
it('holds the battery after a failed poll and gives the lost ship no more readings', async () => {
  let n = 0;
  screen = await mountScreen(<Passage />, ({ path }) => path === '/combat'
    ? ++n === 1 ? { body: combat() } : { status: 503, body: {} }
    : { body: [{ hits: [{ replay: { targetLost: true, to: { kind: 'ship', ownId: 'Sillage' } } }] }] });
  await screen.wait(3100);
  expect(screen.all('output')[0]!.textContent).toBe('Sillage');
  await screen.press(screen.find('button', 'lost'));
  expect(screen.all('output')[0]!.textContent).toBe('destroyed');
  await screen.wait(15000);
  expect(n).toBe(2);
});

it('remembers a boarding when the completed operation leaves Defence before the next fleet reading', async () => {
  let round = 0;
  screen = await mountScreen(<Passage />, ({ path }) => path === '/combat'
    ? { body: { ...combat(), operations: round++ ? [] : [
        { id: 'win', kind: 'board', own: false, targetId: 'Sillage', dueAt: 12 },
      ] } }
    : { body: [{ kind: 'board', incident: 'win', eventAt: 14, hits: [] }] });
  await screen.wait(3100);
  expect(round).toBe(2);
  await screen.press(screen.find('button', 'lost'));
  expect(screen.all('output')[0]!.textContent).toBe('captured');
});

it('cannot reuse the previous Defence reading when a refused fleet becomes readable again', async () => {
  const observations: string[] = [];
  const fleet = [flagship()];
  function Station() {
    const [received, accept] = useState(true);
    const { deck } = useDeckPassage('Sillage', received ? fleet : [], [], received);
    if (deck) observations.push(deck.battle?.engagement?.id ?? 'unread');
    return <button onClick={() => accept(!received)}>change</button>;
  }
  let online = true;
  screen = await mountScreen(<Station />, () => online ? { body: combat() } : { status: 503, body: {} });
  expect(observations.at(-1)).toBe('fight');
  await screen.press(screen.find('button', 'change'));
  observations.length = 0;
  online = false;
  await screen.press(screen.find('button', 'change'));
  expect(observations.length).toBeGreaterThan(0);
  expect(observations).not.toContain('fight');
  expect(screen.orders()).toEqual([]);
});

it('can witness a two-hour boarding on the fast clock before the next fleet reading', async () => {
  let round = 0;
  screen = await mountScreen(<Passage scale={3600} />, ({ path }) => path === '/combat'
    ? { body: { ...combat(), operations: ++round === 2 ? [
        { id: 'win', kind: 'board', own: false, targetId: 'Sillage', dueAt: 2100 },
      ] : [] } }
    : { body: [{ kind: 'board', incident: 'win', eventAt: 2100, hits: [] }] });
  await screen.wait(1750);
  expect(round).toBe(2);
  await screen.wait(3050);
  await screen.press(screen.find('button', 'lost'));
  expect(screen.all('output')[0]!.textContent).toBe('captured');
});

it('remembers a witnessed fatal volley on the correct hull if the mailbox cannot be read', async () => {
  let readings = 0;
  screen = await mountScreen(<Passage />, ({ path }) => path === '/combat'
    ? { body: { ...combat(), latestSalvo: ++readings === 2 ? { hits: [{ replay: {
        sourceLost: true, from: { kind: 'ship', ownId: 'Sillage' },
      } }] } : undefined } }
    : { status: 503, body: {} });
  await screen.wait(3100);
  await screen.wait(3400);
  await screen.press(screen.find('button', 'lost'));
  expect(screen.all('output')[0]!.textContent).toBe('destroyed');
  expect(screen.requests.map((r) => r.path)).not.toContain('/combat/reports');
});
