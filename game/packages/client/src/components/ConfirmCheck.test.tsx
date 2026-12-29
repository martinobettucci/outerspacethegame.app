/** @verifies docs/BACKLOG.md#O1-117 | docs/DESIGN_SYSTEM_APP.md §14.208 */
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { pressCheck } from '../testkit/pressCheck';
import { askCouncil } from '../diplomacy/councilDecision';
import { DecisionDialog } from '../diplomacy/Pieces';
import { ExchangeDialog } from '../exchange/ExchangeDialog';
import { ConfirmCheck } from './ConfirmCheck';

let screen: LiveScreen;
afterEach(() => screen?.close());
const field = () => screen.all('input[type=checkbox]')[0]!;

it('labels the choice in both languages and reports each change', async () => {
  const change = vi.fn();
  function Choice() {
    const [checked, setChecked] = useState(false);
    return <ConfirmCheck checked={checked} onChange={value => { change(value); setChecked(value); }} />;
  }
  screen = await mountScreen(<Choice />);
  expect(screen.all('label')[0]!.textContent).toBe('I confirm this choice');
  await pressCheck(screen, field());
  await screen.speak('fr');
  expect(screen.all('label')[0]!.textContent).toBe('Je confirme ce choix');
  await pressCheck(screen, field());
  expect(change.mock.calls).toEqual([[true], [false]]);
});

it('leaves a disabled choice alone', async () => {
  const change = vi.fn();
  screen = await mountScreen(<ConfirmCheck checked={false} disabled onChange={change} />);
  await expect(pressCheck(screen, field())).rejects.toThrow('disabled');
  expect(field().checked).toBe(false);
  expect(change).not.toHaveBeenCalled();
});

async function confirmOnce(order: ReturnType<typeof vi.fn>) {
  const key = screen.all('button[type=submit]')[0]!;
  const form = screen.all('form')[0]!;
  expect(key.disabled).toBe(true);
  await screen.submit(form);
  expect(order).not.toHaveBeenCalled();
  await pressCheck(screen, field());
  expect(key.disabled).toBe(false);
  await screen.submit(form);
  expect(order).toHaveBeenCalledTimes(1);
}

it('requires a tick before accepting a diplomatic decision', async () => {
  const finish = vi.fn();
  screen = await mountScreen(<DecisionDialog decision={{ ask: askCouncil('declareWar', 'Bo'), tick: true, finish }} />);
  await confirmOnce(finish);
  expect(finish).toHaveBeenCalledWith(true);
});

it('requires a tick before listing a world', async () => {
  const execute = vi.fn(async () => ({}));
  screen = await mountScreen(<ExchangeDialog overlay={{ title: 'Sale', decision: {
    title: 'Sale', rows: [['World', 'Sirius']], worldName: 'Sirius', confirm: 'List', done: 'listed', execute,
  } }} back={vi.fn()} close={vi.fn()} complete={vi.fn()} />);
  await confirmOnce(execute);
});
