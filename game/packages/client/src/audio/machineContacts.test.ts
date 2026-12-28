/** @spec docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
/** @verifies docs/BACKLOG.md#O1-90 | docs/BACKLOG.md#O1-91 | docs/AUDIO_PLAN.md §15 | docs/ASSET_PIPELINE.md §10.18 | docs/MOVEMENTS.md §§01–03 | docs/DAT.md §14.170 */
import { expect, it, vi } from 'vitest';
import { ListeningDesk } from './listeningDesk';
import type { Contact } from './machineContacts';

const point = (seconds: number, mark: number, x = -.45): Contact =>
  ({ seconds, mark, x, y: 0, selected: true, id: 'pit.tip', hit: 'tip', power: 1 });
function room() {
  const sink = { play: vi.fn(), stop: vi.fn(), prime: vi.fn() };
  const desk = new ListeningDesk(() => {}, () => {}, sink);
  const plot = {}, screen = {};
  const view = (p: Contact) => desk.field(plot, [], 4, 0, false, [p]);
  desk.enable(true);
  return { desk, sink, view, screen };
}
it('arms at the last visible reading, once per crossing, on the side of the impact', () => {
  const { desk, sink, view } = room();
  view(point(9.39, 0));
  expect(sink.prime).toHaveBeenCalledWith(['tip']);
  view(point(9.4, 1));
  view(point(9.4, 1));
  view(point(9.45, 1));
  expect(sink.play).toHaveBeenCalledTimes(1);
  expect(sink.play.mock.calls[0]![0]).toBe('tip');
  expect(sink.play.mock.calls[0]![1].pan).toBeCloseTo(-.36);
  expect(sink.play.mock.calls[0]![2]).toBe('pit.tip');
  expect(sink.prime).toHaveBeenCalledTimes(1);
  desk.dispose();
});
it('never replays a photograph, a gap, a masked view or a muted crossing', () => {
  const { desk, sink, view, screen } = room();
  view(point(1, 1)); view(point(1, 2)); view(point(5, 3));
  view(point(5.1, 4, 1.1)); view(point(5.15, 4));
  desk.field(screen, [], 4, 15, true);
  view(point(5.2, 5));
  desk.clear(screen);
  desk.enable(false); view(point(5.25, 6)); desk.enable(true);
  view(point(5.25, 6));
  expect(sink.play).not.toHaveBeenCalled();
  view(point(5.3, 7));
  expect(sink.play).toHaveBeenCalledOnce();
  expect(sink.stop).toHaveBeenCalled();
  desk.dispose();
});

it('prepares only contacts visible in the audible view and deduplicates their takes', () => {
  const { desk, sink, view, screen } = room();
  view(point(1, 0, 1));
  desk.enable(false);
  view(point(1.05, 0));
  const contact: Contact = { ...point(1, 0), id: 'basin.dip', hit: 'dip' };
  const duplicate = { ...contact, id: 'next.dip' };
  desk.field(screen, [], 4, 15, true, [contact, duplicate]);
  expect(sink.prime).not.toHaveBeenCalled();
  desk.enable(true);
  view(point(1.1, 1));
  expect(sink.prime.mock.calls).toEqual([[['dip']]]);
  desk.clear(screen);
  expect(sink.prime.mock.calls).toEqual([[['dip']], [['tip']]]);
  expect(sink.play).not.toHaveBeenCalled();
  desk.dispose();
});
