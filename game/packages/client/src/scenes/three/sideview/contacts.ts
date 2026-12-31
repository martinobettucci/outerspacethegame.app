/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/ANIMATION.md §18 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/ANIMATION.md §18 */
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
  ['flight', 'house', 14, 'a flight is let into both floors, its rail into theirs'],
  ['pendant', 'house', 4, 'a lamp hangs from a beam'],
  ['Section', 'house', 7, 'the floor of a house lies on its cut slab'],
  ['*cabin', 'house', 7, 'the cabin of a lift comes to rest in the floor'],
  ['house', 'plants', 6, 'leaves brush the wall behind them'],
  ['planter', 'plants', 5, 'the plants grow out of their box'],
  ['pergola', 'plants', 8, 'the plants climb on it'],
  ['lift shaft', 'house', 6, 'the shaft goes through the floors'],
  ['bed', 'bedding', 3, 'the mattress lies between its boards'],
  ['blanket', 'bed*', 16, 'a blanket is tucked in all round'],
  ['rock', 'seam', 12, 'a seam lies in its wall'],
  ['Skip/skip', 'Rope/rope', 24, 'the rope holds the skip by its ring'],
  ['*rope', '*sheave', 5, 'the rope lies in the groove of its wheel'],
  ['rubble', 'rock', 12, 'broken rock lies in its own dust'],
  ['fallen rock', 'rock', 12, 'broken rock lies in its own dust'],
  ['gas line', 'seam', 12, 'the pipe of a well goes into the rock'],
  ['gallery lamp', 'set', 4, 'the lamps hang from the sets'],
  ['burning lens', 'desk', 8, 'a lit lens closes round its lamp'],
  ['burning lens', 'lamp column', 8, 'a lit lens closes round its lamp'],
  ['*link turret', '*link upper', 11, 'an arm turns on the pin of its shoulder'],
  ['*link upper', '*link fore', 7, 'an arm turns on the pin of its elbow'],
  ['*link fore', '*link head', 7, 'an arm turns on the pin of its wrist'],
  ['*coolant', 'coolant tank', 80, 'the coolant fills its tank'],
  ['Capsule/capsule', 'pack tube', 24, 'a capsule leaves its tube, and goes round each corner, inside a closed joint'],
  ['Capsule/capsule', 'packer', 7, 'a capsule comes down through the lid of the packer'],
  ['Capsule/capsule', 'filler *', 5, 'a capsule leaves through the roof of its housing'],
  ['*cabin', 'Floor', 7, 'the cabin of a lift comes to rest in the floor'],
  ['*coincidence', 'timing column', 8, 'a lit lens closes round its lamp'],
  ['*signals', 'timing column', 40, 'a signal climbs inside the glass of its column'],
  ['*wing', 'probe body', 14, 'a wing turns on the shaft in the side of its probe'],
  // A building site: what is built is let into the ground, and the hook holds its load.
  ['crystals', 'soil', 12, 'their roots run in the ground'],
  ...['building', 'own parts', 'digging', 'pit', 'pit bench', 'survey', 'welding', 'crane mast', 'pump', 'trailer', 'barge', 'rails', 'scaffold', 'flood lamps', 'safety line'].map((part) => ['soil', part, 7, 'it stands in the ground'] as const),
  ['fresh concrete', 'pit', 5, 'the shutters stand against the boards of the pit'],
  ['*rake head', 'fresh concrete', 6, 'the rake goes through fresh concrete'],
  ['tracks', 'Digger/*', 4, 'the machine turns on its tracks'],
  ['barge', 'water', 140, 'the piles and the barge stand in the water'],
  ['barge', 'soil', 140, 'the piles go down into the bed'],
  ['safety line', 'water', 80, 'the ladder goes down to the water'],
  ['Crane hook/hook', 'Crane load/sling', 3, 'the hook holds the ring of the sling'],
  ['Crane hook', 'hook', 3, 'one piece: it hangs still while the works are stopped'],
  ['hook', 'sling', 3, 'the hook holds the ring of the sling'],
  ['tracks', 'Digger', 4, 'the machine stands on its tracks'],
  ['Crane ropes*', 'Crane trolley*', 40, 'the ropes wind on the trolley'],
  ['Crane ropes*', 'Crane hook*', 7, 'the ropes hold the hook'],
  ['frame', 'keel', 9, 'a frame of a hull stands on its keel'],
  ['frame', 'bulkhead', 9, 'the long bars of the frames end in the bulkhead'],
  ['Hull', 'bulkhead', 60, 'the bulkhead closes the skin'],
  ['Hull', 'frame', 60, 'the frames are inside the skin'],
  ['Hull', 'keel', 60, 'the keel is inside the skin'],
  ['bulkhead', 'keel', 12, 'the keel ends in the bulkhead'],
  ['*hull plate', '*plate clamp', 10, 'the pads of the clamp hold the plate'],
  ['*forming roll', 'roll stand', 13, 'the shaft of a roll turns in its bearings'],
  ['*weld light', '*', 5, 'the light of a weld is where the torch meets the steel'],
  // The lab in its own building.
  ['wheel post *', 'reactor *', 7, 'the pipe of a wheel ends in the foot of its reactor'],
  ['pack tube', 'packer', 7, 'the tubes end in the lid of the packer'],
  ['cover', 'house', 5, 'the posts of a cover are bolted to the edge of its bridge'],
  ['water main', 'house', 8, 'the water goes through the wall of the core'],
  ['extractor *', 'house', 6, 'the air leaves through the roof of the pod'],
  ['cradle', 'house', 5, 'the lantern stands on the cap'],
  ['cradle', 'crown', 14, 'the crown is let into the lattice'],
  // Somebody lies or sits there: soft under them.
  ['person/*', 'blanket', 40, 'the blanket lies over somebody asleep'],
  ['person/*', 'bedding', 12, 'the mattress and the pillow give way'],
  ['person/pelvis', 'seat', 9, 'the cushion gives way'],
  ['person/thigh *', 'seat', 6, 'the edge of the seat gives way'],
  ['person/hand *', '*/cup', 3.2, 'the fingers close round the cup'],
  ['person/hand *', '*/block', 3.2, 'the fingers hold the block'],
  ['*handle', '*ladle bowl', 4, 'one tool'],
  ['*handle', '*can', 4, 'one tool'],
  ['*ladle bowl', 'pot', 5, 'the ladle turns in the soup'],
  ['*handle', 'pot', 2, 'the ladle leans on the rim'],
  // Clothes and hands: soft on hard.
  ['own/thigh *', 'own/thigh *', 3, 'the cloth of both trousers'],
  ['own/foot *', 'own/foot *', 2.5, 'one shoe brushes the other on a turn'],
  ['own/shin *', 'own/shin *', 3, 'one trouser leg brushes the other on a turn'],
  ['own/shin *', 'own/foot *', 2, 'a shoe brushes the other trouser leg on a turn'],
  ['person/foot *', 'stairs', 1, 'a sole brushes the edge of a step'],
  ['own/hand *', 'own/thigh *', 1.5, 'a hand brushes the trousers'],
  ['own/belly', 'own/thigh *', 2, 'somebody who kneels bends over their knee'],
  ['person/foot *', 'flight', 1.7, 'a sole brushes the edge of a step'],
  ['person/shin *', 'flight', 2, 'a trouser leg brushes the edge of a step'],
  ['own/belly', 'own/hand *', 3.2, 'the hands lie on the lap'],
  ['own/chest', 'own/hand *', 1, 'a sleeve brushes the shirt'],
  ['own/pelvis', 'own/hand *', 1, 'the hands lie on the lap'],
  ['own/belly', 'own/forearm *', 2, 'the sleeves lie on the lap'],
  ['own/belly', 'own/upper arm *', 2.2, 'a sleeve brushes the shirt'],
  ['own/pack', 'own/upper arm *', 2, 'a sleeve brushes the pack'],
  ['own/chest', 'own/forearm *', 3.5, 'the arm crosses the chest at the far side of a wheel'],
  ['person/shin *', 'stairs', 1.6, 'a trouser leg brushes the edge of a step'],
  ['person/hand *', '*/steering wheel', 3.2, 'the fingers close round the rim'],
  ['person/hand *', '*/rim', 3.2, 'the fingers close round the wheel of a valve'],
  ['person/hand *', '*/handle', 3.2, 'the fingers close round the bar of a tool'],
  ['feed *', 'tank *', 7, 'the necks and the lamp of a feed are let into its shell'],
  ['burning lens', 'pump desk', 8, 'a lit lens closes round its lamp'],
  ['burning lens', 'feed lamp *', 14, 'a lit lens closes round its lamp'],
  ['burning lens', 'tank lamp *', 14, 'a lit lens closes round its lamp'],
  ['burning lens', 'line *', 8, 'a lit lens closes round its lamp'],
  ['burning lens', 'silo *', 4, 'the red frame lies on the shell round its glass'],
  ['burning lens', 'tank *', 4, 'the red frame lies on the shell round its glass'],
  ['burning lens', 'control desk', 8, 'a lit lens closes round its lamp'],
  ['burning lens', 'bin *', 4, 'the red frame lies on the shell round its glass'],
  ['Tug', 'Wheels', 7, 'the wheels of a parked tug stand in their arches'],
  ['Tug', 'steering wheel', 3.5, 'the wheel is held by its column'],
  ['mixing tanks', 'terraces', 6, 'each branch leaves its riser'],
  ['*handle', '*sickle blade', 4, 'one tool'],
  ['*press plate', 'line *', 11, 'the rod of the press slides in its cylinder'],
  ['*filler', 'line *', 6, 'the nozzle slides in its guide'],
  ['*dosing arm', '*dosing trolley', 7, 'the arm slides in its trolley'],
  ['*/probe', 'canal surface', 60, 'the probe goes down into the water'],
  ['*/cup', 'bath liquor', 60, 'the cup goes down into the liquor of its bath'],
  ['*/bath crystal', 'bath liquor', 60, 'the crystal is dipped into the liquor and dissolves'],
  ['*lift plate', 'Floor', 13, 'the plate of a lift goes down through its well'],
  ['Good*', 'Floor', 5, 'a good goes down through the well of its lift'],
  ['person/hand *', 'Torch', 4, 'the fingers close round the grip'],
  ['person/hand *', 'Small case*', 3.5, 'the fingers hold the edges of the case'],
  ['person/forearm *', 'Small case*', 2.5, 'the sleeves lie against the case'],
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
