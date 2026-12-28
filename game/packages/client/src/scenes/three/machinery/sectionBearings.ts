/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** The inspection rigs and the microphones use the same local centres.
 * Keep these measurements independent of the lazy geometry factories. */
export const filterX = -.16, filterZ = -.176;
export const sampleX = (bridge: number) => filterX + .64 * bridge;
export const coolingX = [.208, .358] as const;
export const coolingY = .26, coolingZ = .282;

// The central bay can stand alone. Additional foods take the outer bays.
export const harvestX = (i: number, count: number) => count === 1 ? 0 : .27 * (2 * i / (count - 1) - 1);

export const pitHeight = .57, shaftZ = -.13, crownY = .764;
export const crushY = .465, crushZ = .029;
export const boreZ = .128, bitY = .257;

export const separatorX = (index: number, count: number) => .064 * (index - (count - 1) / 2);
export const separatorY = .557, separatorZ = -.092;

export const pistonX = (i: number) => i ? .291 : -.041;
export const pistonY = (i: number) => i ? .593 : .389;
export const pistonZ = .127, bladeZ = .193;
export const ventX = (i: number) => -.402 + .061 * i;
export const ventY = (i: number) => .498 + .064 * i;
export const ventZ = .169;
