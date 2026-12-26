/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { RoomKey } from '../../../interior/roomPlan';
import type { Builder, Mood } from './stage';
import { buildPort } from './port';
import { buildStore } from './store';

/** O1.59 adds one line here for each further building. */
export const rooms: Record<RoomKey, { build: Builder; mood: Mood }> = {
  warehouse: { build: buildStore, mood: { key: 2.7, keyColor: 0xffe2b8, rim: 1.0, fill: 0.8, haze: 0.022, dust: 0.02, exposure: 1.0, low: 0x3a5468, high: 0x1c2b38 } },
  spaceport: { build: buildPort, mood: { key: 2.5, keyColor: 0xffdcae, rim: 1.5, fill: 0.7, haze: 0.012, dust: 0.022, exposure: 1.0, low: 0x3f5a70, high: 0x20303e } },
};
