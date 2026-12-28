/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
// Shared by the clock and the kit without loading a renderer in the sound layer.
export function seedOf(s: string) {
  let n = 5381;
  for (const c of s) n = (Math.imul(n, 33) ^ c.charCodeAt(0)) >>> 0;
  return n;
}
