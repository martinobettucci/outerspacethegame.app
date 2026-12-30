/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
/** Fractional credit measures only the rounding of the planet's staff.
 * It cannot take a shift, fill a seat or increase production. */
const unit = 1_000_000_000n;
const person = 1000n;

type Crew = { id: string; workforce: number };

function census(value: number): bigint {
  const count = Math.round(value * Number(person));
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Unexpected adult count');
  return BigInt(count);
}

function whole(value: number): bigint {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Unexpected staffing count');
  return BigInt(value);
}

/** Convert the physical census once, then apportion only whole seats.
 * Null indicates that the adult count did not drop. The SQL caller and
 * the independent balance run both use the same integer calculation. */
export function survivingShifts(
  rows: readonly Crew[],
  adultsBefore: number,
  adultsAfter: number,
  credit: number,
): { retained: Crew[]; credit: number } | null {
  const before = census(adultsBefore),
    after = census(adultsAfter);
  if (after >= before) return null;
  const remainder = whole(credit);
  if (remainder >= unit) throw new RangeError('Invalid staffing remainder');
  const occupied = rows.reduce((total, row) => total + whole(row.workforce), 0n);
  if (occupied === 0n) return { retained: [], credit: 0 };
  const effective = occupied * unit + remainder;
  const ceiling = before * (unit / person);
  // A full colony can use no more than its adult population, including
  // any fractional credit earned before the last manual reassignment.
  const basis = effective < ceiling ? effective : ceiling;
  const keep = (basis * after + before / 2n) / before;
  const budget = keep / unit;
  const nextCredit = budget === 0n ? 0 : Number(keep % unit);
  const shares = rows.map(({ id, workforce }) => {
    const weight = BigInt(workforce) * budget;
    return { id, n: weight / occupied, remainder: weight % occupied };
  });
  let extra = budget - shares.reduce((sum, r) => sum + r.n, 0n);
  shares.sort((a, b) =>
    a.remainder === b.remainder
      ? a.id < b.id
        ? -1
        : a.id > b.id
          ? 1
          : 0
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  const retained = shares.map(({ id, n }) => {
    const add = extra > 0n;
    if (add) extra--;
    return { id, workforce: Number(n) + Number(add) };
  });
  return { retained, credit: nextCredit };
}

/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191
 * The Forged taken apart leave the free adults first. Only the posts that the
 * adults left cannot hold are emptied, shared between the teams. Null when every
 * post still has its adult. */
export function overfullShifts(rows: readonly Crew[], adults: number): { retained: Crew[]; credit: number } | null {
  const occupied = rows.reduce((total, row) => total + row.workforce, 0);
  return occupied > Math.floor(adults + 1e-6) ? survivingShifts(rows, occupied, adults, 0) : null;
}
