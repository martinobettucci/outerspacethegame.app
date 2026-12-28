/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 */
/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */

/** What may touch what in a room, by name, and how deep in centimetres. Everything else may
 * not touch at all. A part is named by its builder (`Kit.part`), a limb by `FLESH`. */
export const contacts: readonly (readonly [a: string, b: string, cm: number, why: string])[] = [
  // The building holds together: its parts are let into each other.
  ['Section', 'Ceiling', 9, 'beams rest in the end walls'],
  ['Section', 'Floor', 7, 'the slab ends in the walls'],
  ['Section', 'Roof', 7, 'the roof ends in the walls'],
  ['Section', 'Walls', 6, 'the back wall ends in the side walls'],
  ['Walls', 'dock door', 7, 'the frame of a door is let into the wall'],
  ['Walls', 'gallery', 6, 'the gallery hangs from the posts of the wall'],
  ['Ceiling', 'Walls', 6, 'the beams of the roof end in the back wall'],
  ['Walls', 'great door', 5, 'the rail of the door is let into the wall'],
  ['Hulls', 'landing gear', 15, 'the legs of a hull come out of its belly'],
  ['fuel post', 'hose', 11, 'the hoses leave the reel of the post'],
  ['Hulls', 'hose', 8, 'the coupling of a hose closes in the belly'],
  ['rack', 'aisle sign', 5, 'the girder of the sign is bolted to both racks'],
  ['Trolley', 'Crane bridge', 7, 'the trolley runs between the beams of its bridge'],
  ['Ropes', 'Trolley', 7, 'the ropes wind on the trolley'],
  ['Ropes', 'Spreader', 7, 'the ropes hold the spreader'],
  ['Spreader', 'lock', 7, 'the locks are part of the spreader'],
  ['Crane bridge/lock', 'Container/Container', 6, 'the locks turn in the corners of the container'],
  ['Crane bridge/hook', 'Engine/Engine', 3, 'the hook holds the ring of the sling'],
  // Clothes and hands: soft on hard.
  ['own/thigh *', 'own/thigh *', 3, 'the cloth of both trousers'],
  ['own/foot *', 'own/foot *', 2.5, 'one shoe brushes the other on a turn'],
  ['own/shin *', 'own/shin *', 3, 'one trouser leg brushes the other on a turn'],
  ['own/shin *', 'own/foot *', 2, 'a shoe brushes the other trouser leg on a turn'],
  ['person/foot *', 'stairs', 1, 'a sole brushes the edge of a step'],
  ['own/hand *', 'own/thigh *', 1.5, 'a hand brushes the trousers'],
  ['own/belly', 'own/thigh *', 2, 'somebody who kneels bends over their knee'],
  ['person/shin *', 'stairs', 1.6, 'a trouser leg brushes the edge of a step'],
  ['person/hand *', '*/steering wheel', 3.2, 'the fingers close round the rim'],
  ['person/hand *', '*/rim', 3.2, 'the fingers close round the wheel of a valve'],
  ['person/hand *', '*/handle', 3.2, 'the fingers close round the bar of a tool'],
  ['feed *', 'tank *', 7, 'the necks and the lamp of a feed are let into its shell'],
  ['burning lens', 'pump desk', 8, 'a lit lens closes round its lamp'],
  ['burning lens', 'feed lamp *', 14, 'a lit lens closes round its lamp'],
  ['burning lens', 'tank lamp *', 14, 'a lit lens closes round its lamp'],
  ['*/probe', 'bed water', 60, 'the probe goes down into the water'],
  ['person/hand *', 'Torch', 4, 'the fingers close round the grip'],
  ['person/hand *', 'Small case*', 3, 'the fingers hold the edges of the case'],
  ['person/forearm *', 'Small case*', 2.2, 'the sleeves lie against the case'],
];
/** Drawn edges are not exact to the millimetre: under this, two parts lie against each other. */
export const LINE = 0.006;

const known = new Map<string, number>();
const fits = (rule: string, name: string) => rule === name || (rule.endsWith('*') && name.startsWith(rule.slice(0, -1))) || (rule.startsWith('*') && name.endsWith(rule.slice(1)));
export function allowed(a: string, b: string): number {
  const key = a + '|' + b, was = known.get(key);
  if (was !== undefined) return was;
  const deep = contacts.reduce((n, [x, y, cm]) => ((fits(x, a) && fits(y, b)) || (fits(x, b) && fits(y, a)) ? Math.max(n, cm / 100) : n), LINE);
  known.set(key, deep);
  return deep;
}
