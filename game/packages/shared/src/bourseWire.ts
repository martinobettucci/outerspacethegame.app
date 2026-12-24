/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
// Wire contract for /bourse. Amounts in integer mT, prices in micro-quote per base unit, dates ISO.
export type BourseDepot = { kind: 'world'; bodyId: string } | { kind: 'title' };
export interface BoursePlaceRow { bodyId: string; name: string; own: boolean; open: boolean; suspended: boolean; canOpen: boolean; x: number; y: number }
export interface BourseLevel { price: number; mT: number }
export interface BourseBook { bodyId: string; base: string; quote: string; bids: BourseLevel[]; asks: BourseLevel[]; last: { price: number; at: string } | null; vault: Record<string, number>; feeBp: number }
export interface BourseOrder { id: string; bodyId: string; place: string; give: string; get: string; side: 'buy' | 'sell'; price: number; openMt: number; filledMt: number; depot: BourseDepot; lockedMt: number; bondMt: number; expiresAt: string }
export interface BoursePosition { bodyId: string; place: string; resource: string; mT: number; onSiteMt: number; dueAt: string | null; depotBodyId: string | null; lockedMt: number; bondMt: number }
export interface BourseTrip { id: string; resource: string; mT: number; from: { bodyId: string; name: string }; to: { bodyId: string; name: string }; dueAt: string | null; containers: number; atDestination: boolean; status: 'ready' | 'offered' | 'accepted' | 'aboard'; shipId: string | null; reward: { resource: string; mT: number } | null; mine: boolean }
export interface BourseDesk { places: BoursePlaceRow[]; orders: BourseOrder[]; positions: BoursePosition[]; trips: BourseTrip[]; carrierOffers: BourseTrip[]; depots: { bodyId: string; name: string; stock: Record<string, number>; free: Record<string, number>; sharePct: Record<string, number> }[]; ships: { id: string; name: string; bodyId: string | null; freeContainers: number }[]; serverNow: string; timeScale: number }
export interface BourseQuoteRow { bodyId: string; place: string; averagePrice: number | null; executableMt: number; feeMt: number; netMt: number; last: { price: number; at: string } | null; feeBp: number; trip: { distancePc: number; fuelU: number; fuelType: string; days: number; tolls: Record<string, number> } | null }
export interface BourseReceipt { ok: boolean; refusal: string | null; missingMt: number | null; lockMt: number; bondMt: number; feeMt: number; fills: { price: number; mT: number }[]; restingMt: number; dueAt: string; protection: string | null }
// GET  /bourse                                        -> BourseDesk
// GET  /bourse/:bodyId/book?base=&quote=              -> BourseBook   (404 for an unvisited place)
// GET  /bourse/compare?give=&get=&mT=&shipId=         -> { rows: BourseQuoteRow[] }
// POST /bourse/place   { bodyId, open }               POST /bourse/share { bodyId, resource, pct }
// POST /bourse/preview { bodyId, give, get, mT, price, hours: 24|72|168|0, depot } -> BourseReceipt  (0 = immediate; mT always counts the base; read only)
// POST /bourse/order   same body                      -> { orderId: string|null, receipt: BourseReceipt }
// POST /bourse/cancel  { orderId }
// POST /bourse/withdraw { bodyId, resource, mT }      -> becomes an ordinary exchange claim at the place
// POST /bourse/load    { tripId, shipId, mT }         POST /bourse/deliver { tripId }
// POST /bourse/seal    { bodyId, resource, mT, toBodyId } -> creates a trip from a title
// POST /bourse/offer   { tripId, reward: { resource, mT, depotBodyId } }  POST /bourse/unoffer { tripId }  POST /bourse/accept { tripId, shipId }
