/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§6 | docs/DESIGN_SYSTEM_APP.md §14.15 | docs/MANUAL_PLAN.md §5/§10 | docs/OVERHAUL.md §O6.9 */
/** Stroke-only numerals in a 9x12 cell: no fonts, identical on every platform. */
const GLYPHS = [
  'M2.5 2.5 5 0V12',
  'M1 3A3.5 3 0 0 1 8 3C8 6.5 1 8 1 12H8',
  'M1 0H8L4.5 4.5A3.7 3.7 0 1 1 .8 9.5',
] as const;
const SCREWS = [
  [7, 7, 24],
  [139, 7, -38],
  [7, 48, 71],
  [139, 48, 8],
] as const;
const DETENT_DEG = 40;
const KNOB = 'translate(31 27.5)';
const MINT = '#c4f7df';

type Stop = readonly [offset: number, color: string, opacity?: number];
const stops = (...list: readonly Stop[]): string =>
  list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
const radial = (id: string, ...list: readonly Stop[]): string =>
  `<radialGradient id="${id}">${stops(...list)}</radialGradient>`;
const linear = (id: string, ...list: readonly Stop[]): string =>
  `<linearGradient id="${id}" x2="1" y2="1">${stops(...list)}</linearGradient>`;

/** Nearest valid detent; non-finite input rests on channel 1. */
const toDetent = (n: number): number => (Number.isFinite(n) ? Math.min(3, Math.max(1, Math.round(n))) : 1);
const windowX = (index: number): number => 67 + 27 * index;

/** Damped detent bounce: each half-swing keeps 40% of the previous one. */
function motion(direction: 1 | -1): string {
  const frames = [12, -4.8, 1.92, -0.77, 0]
    .map((deg, i) => `${i * 25}%{transform:rotate(${(deg * direction).toFixed(2)}deg)}`)
    .join('');
  return (
    `<style>@media (prefers-reduced-motion:no-preference){` +
    `.r{animation:d .44s ease-in-out}.l{animation:w .44s ease-in}}` +
    `@keyframes d{${frames}}@keyframes w{0%,40%{opacity:.15}}</style>`
  );
}

function channelWindow(path: string, index: number, selected: boolean): string {
  const segments = [0, 1, 2]
    .map(
      (k) =>
        `<rect x="${(-9 + 6.3 * k).toFixed(1)}" y="35" width="5.4" height="4" rx=".6" fill="${selected ? '#3df0ff' : '#0d4a52'}"/>`,
    )
    .join('');
  return (
    `<g transform="translate(${windowX(index)} 0)">` +
    `<rect x="-11" y="14" width="22" height="30" rx="2" fill="#05161a" stroke="#020a0c"/>` +
    `<path d="M-9.5 44.6H9.5" stroke="#4b8b8b" stroke-opacity=".6" stroke-width=".5"/>` +
    `<g transform="translate(-4.5 17)" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${path}" stroke="#010708" transform="translate(-.5 -.6)"/>` +
    `<path d="${path}" stroke="#3c7f7b" transform="translate(.5 .6)"/>` +
    `<path d="${path}" stroke="${MINT}" stroke-opacity="${selected ? 1 : 0.72}"/></g>` +
    `<rect x="-10" y="33" width="20" height="8" rx="1" fill="#010809"/>${segments}` +
    (selected ? `<ellipse cy="37" rx="11" ry="6" fill="url(#c)"/>` : '') +
    `<circle cy="9" r="2.4" fill="#020a0c" stroke="#3a6a6c" stroke-width=".4"/></g>`
  );
}

const screw = ([x, y, angle]: (typeof SCREWS)[number]): string =>
  `<g transform="translate(${x} ${y})"><circle r="3.3" fill="#031013"/><circle r="2.6" fill="url(#n)"/>` +
  `<g transform="rotate(${angle})"><path d="M-2 0H2" stroke="#171c1d" stroke-width=".9"/>` +
  `<path d="M-1.9 .6H1.9" stroke="#fffdf0" stroke-opacity=".6" stroke-width=".25"/></g></g>`;

/** Pure renderer: the caller (player layer) owns any caching of the three results. */
export function tuningDrum(channel: number, still=false): string {
  const selected = toDetent(channel);
  const angle = (selected - 2) * DETENT_DEG;
  const lampX = windowX(selected - 1);
  const ticks = [-DETENT_DEG, 0, DETENT_DEG]
    .map(
      (a) =>
        `<path d="M0-21.7V-23.7" transform="${KNOB} rotate(${a})" stroke="${MINT}" stroke-width=".9"/>`,
    )
    .join('');

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="292" height="110" viewBox="0 0 146 55">` +
    (still?'':motion(selected === 1 ? 1 : -1)) +
    `<defs>${linear('p', [0, '#1d4b50'], [0.45, '#0f2f36'], [1, '#071a20'])}` +
    linear('e', [0, '#6fa5a3'], [0.5, '#17383d'], [1, '#020a0d']) +
    linear('n', [0, '#fbfaf1'], [0.35, '#b9b9b0'], [0.65, '#73756f'], [1, '#363a39']) +
    linear('d', [0, '#4c504e'], [0.55, '#a3a49c'], [1, '#efeee4']) +
    radial('k', [0.7, '#000', 0.7], [1, '#000', 0]) +
    radial('v', [0.76, '#000', 0], [0.9, '#000', 0.16], [1, '#000', 0.72]) +
    radial('c', [0, '#3df0ff', 0.4], [1, '#3df0ff', 0]) +
    radial('a', [0, '#ff9a1f', 0.8], [1, '#ff9a1f', 0]) +
    `<pattern id="b" width="146" height="2.4" patternUnits="userSpaceOnUse">` +
    `<path d="M0 .5H146" stroke="#9fd" stroke-opacity=".07" stroke-width=".4"/>` +
    `<path d="M0 1.6H146" stroke="#000" stroke-opacity=".16" stroke-width=".5"/></pattern></defs>` +
    // Brushed, bevelled faceplate; everything outside it stays transparent.
    `<rect x="1" y="1" width="144" height="53" rx="6" fill="url(#p)"/>` +
    `<rect x="1.5" y="1.5" width="143" height="52" rx="5.5" fill="url(#b)" stroke="url(#e)"/>` +
    SCREWS.map(screw).join('') +
    ticks +
    GLYPHS.map((path, i) => channelWindow(path, i, i === selected - 1)).join('') +
    `<g class="l"><circle cx="${lampX}" cy="9" r="4.6" fill="url(#a)"/>` +
    `<circle cx="${lampX}" cy="9" r="1.7" fill="#ffb52e"/></g>` +
    // Fixed light on the cap: only the knurl and pointer rotate beneath it.
    `<circle cx="32" cy="30" r="22" fill="url(#k)"/><g transform="${KNOB}">` +
    `<circle r="20.6" fill="#030c0f"/><circle r="17" fill="url(#n)"/>` +
    `<path d="M0 0-13.4-8.7A16 16 0 0 1-8.7-13.4ZM0 0 13.4 8.7A16 16 0 0 1 8.7 13.4Z" fill="#fff" fill-opacity=".22"/>` +
    `<path d="M0 0-12.3-10.3A16 16 0 0 1-10.3-12.3ZM0 0 12.3 10.3A16 16 0 0 1 10.3 12.3Z" fill="#fff" fill-opacity=".38"/>` +
    `<g fill="none" stroke="#25292a" stroke-opacity=".28" stroke-width=".3"><circle r="14.6"/><circle r="12.4"/><circle r="10.2"/><circle r="8"/></g>` +
    `<circle r="6" fill="url(#d)" stroke="#4a4e4c" stroke-width=".4"/></g>` +
    `<g transform="${KNOB} rotate(${angle})"><g class="r"><g fill="none" stroke-width="3.4">` +
    `<circle r="18.6" stroke="#9c9e96"/>` +
    `<circle r="18.6" stroke="#15191a" pathLength="72" stroke-dasharray="1 1"/>` +
    `<circle r="18.6" stroke="#f6f4e8" pathLength="72" stroke-dasharray=".3 1.7" stroke-dashoffset="-1"/></g>` +
    `<path d="M0-15.4V-8" stroke="#0a1c1f" stroke-width="2.8" stroke-linecap="round"/>` +
    `<path d="M0-15.2V-8.2" stroke="${MINT}" stroke-width="1.2" stroke-linecap="round"/></g></g>` +
    `<circle cx="31" cy="27.5" r="20.3" fill="url(#v)"/></svg>`;

  // Also escape ' ( ) so the result is safe inside an unquoted CSS url().
  return (
    'data:image/svg+xml,' +
    encodeURIComponent(svg).replace(/['()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)
  );
}
