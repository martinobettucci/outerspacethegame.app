/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.108 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.108 | docs/MANUAL_PLAN.md §10.92 | CLAUDE.md §18 */
/** A confirmation that announces an offer awaiting another player leaves when a
 * fresh reading shows the offer is over. */
import { afterEach, expect, it, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { mountScreen, type LiveScreen, type Request } from '../testkit/liveScreen';
import { Council, useOrders } from './orders';
import { DecisionDialog } from './Pieces';
import { Charts } from './Charts';
import { Access } from './Access';

vi.mock('../state.tsx', () => ({ useAppState: () => ({ me: null, setView: () => {} }) }));

let screen: LiveScreen;
afterEach(() => screen?.close());

function Desk({ children }: { children: ReactNode }) {
  const orders = useOrders();
  return <>
    <p role="status">{orders.notice?.text}</p>
    <Council.Provider value={{
      peerId: 'bo', drafts: new Map(), navigate: () => {}, issue: orders.issue, run: orders.run, busy: orders.busy,
      channels: [{ withId: 'bo', withName: 'Bo' }] as never,
      allowance: { pings: 0, maxPings: 5, shares: 0, maxShares: 5 },
    }}>{children}</Council.Provider>
    {orders.decision && <DecisionDialog decision={orders.decision} />}
  </>;
}
const notice = () => screen.all('[role="status"]')[0]!.textContent;
const confirm = () => screen.submit(screen.all('.dip-dialog form')[0] ?? screen.all('form').at(-1)!);

it('keeps the report offer notice while the buyer has not paid, and drops it after', async () => {
  let status: 'none' | 'offered' | 'delivered' = 'none';
  const report = () => ({
    id: 'r1', targetName: 'Velix', portName: 'Velix', outgoing: true, otherName: 'Bo', createdAt: new Date().toISOString(),
    resource: 'fuel_cells', tons: 1, offered: status === 'offered', report: null, ships: [],
  });
  screen = await mountScreen(<Desk><Charts /></Desk>, (r: Request) => {
    if (r.method === 'POST') { status = 'offered'; return { body: { ok: true, id: 'r1' } }; }
    if (r.path === '/diplomacy/charts') return { body: {
      before: null, sources: [{ id: 'velix', name: 'Velix', telescope: 0 }], grants: [],
      reports: status === 'none' ? [] : [report()], candidates: [{ id: 'velix', name: 'Velix' }],
    } };
    return undefined;
  });
  await screen.press(screen.find('button', 'Scan report'));
  const paid = screen.all('input').find((e) => e.getAttribute('type') === 'checkbox')!;
  // The test document has no native checkbox: hand the change to the component.
  const [, props] = Object.entries(paid).find(([key]) => key.startsWith('__reactProps'))!;
  await act(async () => {
    (props as { onChange: (e: object) => void }).onChange({ target: { checked: true } });
  });
  await screen.submit(screen.all('form')[0]!);
  await confirm();
  expect(notice()).toBe('Report offered. Awaiting local payment.');
  await screen.wait(20_000);
  expect(notice()).toBe('Report offered. Awaiting local payment.');
  status = 'delivered';
  await screen.wait(5_000);
  expect(notice()).toBe('');
});

it('drops the peace offer notice once the rival answers', async () => {
  let war: { id: string; name: string; proposal: string | null }[] = [{ id: 'bo', name: 'Bo', proposal: null }];
  screen = await mountScreen(<Desk><Access /></Desk>, (r: Request) => {
    if (r.method === 'POST') { war = [{ ...war[0]!, proposal: 'mine' }]; return { body: { ok: true } }; }
    return r.path === '/diplomacy/hostilities' ? { body: war } : undefined;
  });
  await screen.press(screen.find('button', /Offer peace/));
  await confirm();
  expect(notice()).toBe('Peace offered to Bo.');
  await screen.wait(20_000);
  expect(notice()).toBe('Peace offered to Bo.');
  war = [];
  await screen.wait(5_000);
  expect(notice()).toBe('');
});
