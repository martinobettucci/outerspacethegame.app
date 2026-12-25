/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.3–§14.5 | docs/OVERHAUL.md §O1 | docs/ASSET_PIPELINE.md §10 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
export interface RoundTripFuel {
  lang?: 'en' | 'fr';
  available: number; // units aboard after fill
  capacity: number; // tank cap, in units
  outbound: number; // cost of the outbound leg, may exceed cap
  inbound: number; // cost of the inbound leg, may exceed cap
  width?: number; // 244..340 px
}

/** Pure: same input, same SVG string. Every x position shares one linear unit scale. */
export function roundTripFuelSvg(input: RoundTripFuel): string {
  const { capacity: cap, outbound: out, inbound: home, width = 292 } = input;
  for (const v of [input.available, cap, out, home, width]) {
    if (!Number.isFinite(v) || v < 0) {
      throw new RangeError('Fuel indicator inputs must be finite and non-negative');
    }
  }

  const TEAL = '#95efe2',
    AMBER = '#ffd18b',
    RED = '#ff8374';
  const COBALT = '#325163',
    ETCH = '#7da5b3',
    STEEL = '#c1dfe9',
    PIT = '#06131f';

  // --- Scale -------------------------------------------------------------
  const W = Math.min(340, Math.max(244, width));
  const fr = input.lang === 'fr';
  const outbound = fr ? 'ALLER' : 'OUT';
  const inbound = fr ? 'RETOUR' : 'HOME';
  const limit = fr ? 'LIMITE' : 'LIMIT';
  const H = 54,
    X0 = fr ? 54 : 42,
    X1 = W - 10,
    span = X1 - X0;
  const available = input.available;
  const total = out + home;
  const domain = Math.max(cap, available, total) || 1;
  const eps = 1e-9;
  const short = total - available > eps ? total - available : 0;
  const X = (units: number): number => X0 + (units / domain) * span;
  const n = (v: number): string => String(+v.toFixed(2));

  // One cell is one unit while cells stay at least 4px; then 2, 5, 10, 20...
  const raw = (domain * 4) / span;
  let step = 1,
    lead = 1;
  if (raw > 1) {
    const mag = 10 ** Math.floor(Math.log10(raw));
    const m = raw / mag;
    lead = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
    step = lead * mag;
  }
  const pitch = (step / domain) * span;

  const xStop = X(available),
    xCap = X(cap),
    xOut = X(out),
    xEnd = X(total);
  const LANE = 7,
    OUT_Y = 14,
    HOME_Y = 25,
    RAIL_Y = 37;

  // --- Route cells: lit within reach, hollow and slashed beyond it -------
  const lane = (from: number, to: number, y: number, color: string): string => {
    if (to - from <= eps) return '';
    const cuts = [from, to];
    if (available > from && available < to) cuts.push(available);
    for (let k = Math.floor(from / step) + 1; k * step < to; k++) cuts.push(k * step);
    cuts.sort((a, b) => a - b);

    let lit = '',
      lost = '',
      slash = '';
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1]!,
        b = cuts[i]!;
      if (b - a <= eps) continue;
      const x = X(a) + 0.5;
      const w = Math.max(0.6, X(b) - X(a) - 1);
      if ((a + b) / 2 < available) {
        lit += `M${n(x)} ${y}h${n(w)}v${LANE}h${n(-w)}z`;
        continue;
      }
      lost += `M${n(x)} ${y}h${n(w)}v${LANE}h${n(-w)}z`;
      if (w >= 4 && w < 8) {
        slash += `M${n(x)} ${y + LANE}L${n(x + w)} ${y}`;
      } else if (w >= 8) {
        // 45-degree hatch, trimmed arithmetically so no clipPath id is needed
        for (let s = x - LANE + 2; s < x + w; s += 5) {
          const l = Math.max(s, x),
            r = Math.min(s + LANE, x + w);
          if (r > l) {
            slash += `M${n(l)} ${n(y + LANE - (l - s))}L${n(r)} ${n(y + LANE - (r - s))}`;
          }
        }
      }
    }

    const glowEnd = X(Math.min(to, available));
    const glow =
      available - from > eps
        ? `<rect x="${n(X(from) - 1)}" y="${y - 1.5}" width="${n(glowEnd - X(from) + 2)}" height="${LANE + 3}" rx="2" fill="${color}" opacity=".16"/>`
        : '';
    return (
      glow +
      (lit ? `<path d="${lit}" fill="${color}"/>` : '') +
      (lost
        ? `<path d="${lost}" fill="${RED}" fill-opacity=".12" stroke="${RED}" stroke-width=".8"/>`
        : '') +
      (slash ? `<path d="${slash}" fill="none" stroke="${RED}" stroke-width=".8"/>` : '')
    );
  };

  // --- Engraved tank scale: exists only from zero to cap -----------------
  const sub = pitch >= 16 ? 4 : pitch >= 8 ? 2 : 1;
  const major = sub * (lead === 5 ? 4 : 5);
  let ticks = '';
  if (cap > 0) {
    const count = Math.floor((cap / step) * sub + 1e-9);
    for (let i = 0; i <= count; i++) {
      const len = i % major === 0 ? 7 : i % sub === 0 ? 4.5 : 2.5;
      ticks += `M${n(X((i * step) / sub))} ${RAIL_Y + 1}v${len}`;
    }
  }

  const slot = (y: number): string =>
    `<rect x="${X0 - 1.5}" y="${y - 1.5}" width="${n(span + 3)}" height="${LANE + 3}" rx="1.5" fill="${PIT}" stroke="${COBALT}" stroke-width=".7"/>`;
  const legend = (s: string, x: number, y: number, color: string, anchor = 'start'): string =>
    `<text x="${n(x)}" y="${y}" fill="${color}" text-anchor="${anchor}" textLength="${n(s.length * 5.85)}" lengthAdjust="spacingAndGlyphs">${s}</text>`;

  // --- Turnaround link between the two legs ------------------------------
  const turnColor = out - available > eps ? RED : TEAL;
  const turn =
    out > eps && home > eps
      ? `<path d="M${n(xOut)} ${OUT_Y + LANE}V${HOME_Y}" stroke="${turnColor}"/>` +
        `<path d="M${n(xOut - 2)} 22h4l-2 2.6z" fill="${turnColor}"/>`
      : '';

  // --- Shortfall span and route beyond the physical tank -----------------
  const gap = short
    ? `<path d="M${n(xStop)} 8H${n(xEnd)}M${n(xEnd)} 5V33" fill="none" stroke="${RED}" stroke-width="1.1"/>`
    : '';
  const pastCap =
    xEnd > xCap + 4
      ? `<path d="M${n(xCap + 4)} ${RAIL_Y}H${n(xEnd)}" stroke="${RED}" stroke-width="1.2" stroke-dasharray="1 3"/>`
      : '';

  // --- Optical stop: housing, status lens, blade, foot -------------------
  const s = n(xStop);
  const lens = short
    ? `<circle cx="${s}" cy="5.7" r="2.3" fill="${RED}"/><path d="M${n(xStop - 1.6)} 7.3l3.2-3.2" stroke="${PIT}" stroke-width=".9"/>`
    : `<circle cx="${s}" cy="5.7" r="2.3" fill="${TEAL}"/><circle cx="${n(xStop - 0.7)}" cy="5" r=".6" fill="#fff"/>`;
  const stop =
    `<rect x="${n(xStop - 1.6)}" y="10" width="3.2" height="36" fill="${PIT}"/>` +
    `<path d="M${s} 10V46" stroke="#e4ecff" stroke-width="1.1"/>` +
    `<rect x="${n(xStop - 3.5)}" y="45.5" width="7" height="2.6" rx=".6" fill="${COBALT}" stroke="${STEEL}" stroke-width=".7"/>` +
    `<path d="M${n(xStop - 5)} 2h10v5l-3.5 4h-3l-3.5-4z" fill="${COBALT}" stroke="${STEEL}" stroke-width=".7"/>` +
    lens;

  const label = fr
    ? 'ALLER ' + n(out).replace('.', ',') + ' · RETOUR ' + n(home).replace('.', ',') +
      ' · LIMITE ' + n(available).replace('.', ',') + ' · manque ' + n(short).replace('.', ',')
    : `OUT ${n(out)}, HOME ${n(home)}, LIMIT ${n(available)}, beyond reach ${n(short)}`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}" height="${H}" viewBox="0 0 ${n(W)} ${H}" role="img" aria-label="${label}">` +
    `<path d="M5.5 .5H${n(W - 5.5)}L${n(W - 0.5)} 5.5V48.5L${n(W - 5.5)} 53.5H5.5L.5 48.5V5.5Z" fill="none" stroke="${COBALT}"/>` +
    `<path d="M${X0 - 6.5} 13V47" stroke="${COBALT}" stroke-width=".7"/>` +
    `<path d="M18 36.5C16 39.5 14.8 41 14.8 42.8a3.2 3.2 0 0 0 6.4 0C21.2 41 20 39.5 18 36.5Z" fill="none" stroke="${ETCH}" stroke-width=".9"/>` +
    slot(OUT_Y) +
    slot(HOME_Y) +
    lane(0, out, OUT_Y, TEAL) +
    lane(out, total, HOME_Y, AMBER) +
    turn +
    `<path d="${ticks}" transform="translate(.6 .4)" fill="none" stroke="${PIT}" stroke-width=".8"/>` +
    `<path d="${ticks}" fill="none" stroke="${ETCH}" stroke-width=".7"/>` +
    `<path d="M${X0} ${RAIL_Y}H${n(xCap)}" stroke="${COBALT}" stroke-width="1.6"/>` +
    `<path d="M${X0} ${RAIL_Y}H${s}" stroke="${TEAL}" stroke-width="1.6"/>` +
    pastCap +
    `<rect x="${n(xCap - 1.5)}" y="34.8" width="3" height="11" rx=".6" fill="${ETCH}"/>` +
    gap +
    stop +
    `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9" font-weight="700">` +
    legend(outbound, 8, 20, TEAL) +
    legend(inbound, 8, 31, AMBER) +
    legend(limit, xStop - 7, 9.2, STEEL, 'end') +
    `</g></svg>`
  );
}
