/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
/** Retro twin-filament VU meter, 120x62. Each input snaps to 9 states, so a full atlas is 81 frames. */
const CX = 60,
  CY = 92; // shared needle pivot, hidden below the viewBox
const SWEEP = (72 * Math.PI) / 180;
const STEPS = 8,
  RED = 6; // state 6 = 0.75, start of the red zone
const YELLOW = '#ffe14a',
  CYAN = '#4df3ff',
  RUBY = '#ff3b2a';

/** Lower edge of each 1/8 bucket; NaN and negatives become 0, overflow becomes 8. */
const quantize = (v: number): number => (v > 0 ? Math.min(STEPS, Math.floor(v * STEPS)) : 0);
const num = (v: number): string => String(Math.round(v * 100) / 100);

function at(r: number, k: number): string {
  const a = (k / STEPS - 0.5) * SWEEP;
  return `${num(CX + r * Math.sin(a))} ${num(CY - r * Math.cos(a))}`;
}
const ray = (r0: number, r1: number, k: number): string => `M${at(r0, k)}L${at(r1, k)}`;
const arc = (r: number, a: number, b: number): string => `M${at(r, a)}A${r} ${r} 0 0 1 ${at(r, b)}`;
const line = (d: string, color: string, width: number, opacity = 1): string =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`;

/** Even states are the five long major gradations; odd states are short minors. */
function ticks(r: number, len: number, from: number, to: number): string {
  let d = '';
  for (let k = from; k <= to; k++) d += ray(r, r + (k % 2 === 0 ? len : len * 0.45), k);
  return d;
}

function scale(r: number, len: number, color: string): string {
  const amber = ticks(r, len, 0, RED - 1),
    red = ticks(r, len, RED, STEPS),
    rail = arc(r, 0, STEPS);
  return (
    line(arc(r + len / 2, RED, STEPS), RUBY, len, 0.28) +
    `<g transform="translate(0 .6)">${line(amber + red, '#000', 1.4, 0.8)}</g>` +
    line(rail, color, 2.6, 0.16) +
    line(rail, color, 0.8, 0.95) +
    line(amber, '#ffb02e', 0.9) +
    line(red, '#ff5a45', 1.1)
  );
}

/** Stacked strokes give the filament glow without a blur filter. A needle at zero stays still. */
function needle(tip: number, k: number, color: string, core: string, motion: string): string {
  const d = ray(43, tip, k);
  return (
    `<g stroke-linecap="round"${k > 0 ? ` class="${motion}"` : ''}>` +
    `<g transform="translate(.8 1)">${line(d, '#000', 1.2, 0.4)}</g>` +
    line(d, color, 3.4, 0.16) +
    line(d, color, 1.5, 0.6) +
    line(d, core, 0.6) +
    `</g>`
  );
}

/** Lettering is drawn as strokes, so it never depends on installed fonts. */
const type = (d: string, x: number, color: string): string =>
  `<g transform="translate(${x} 39.9)">${line(d, color, 1.9, 0.2)}${line(d, color, 0.7)}</g>`;

function jewel(x: number, color: string, lit: number, pulse = false): string {
  const dot = (dx: number, dy: number, r: number, fill: string, opacity: number): string =>
    `<circle cx="${num(x + dx)}" cy="${num(53.3 + dy)}" r="${r}" fill="${fill}" opacity="${num(opacity)}"/>`;
  return (
    dot(0, 0, 3.3, '#89939a', 1) +
    dot(0, 0, 2.8, '#07090a', 1) +
    `<g${pulse ? ` class="p"` : ''}>${dot(0, 0, 4.4, color, 0.24 * lit)}` +
    `${dot(0, 0, 2.2, color, 0.22 + 0.78 * lit)}</g>` +
    dot(-0.7, -0.8, 0.6, '#fff', 0.75)
  );
}

const gradient = (id: string, stops: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`;
const stop = (offset: number, color: string, opacity = 1): string =>
  `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`;

// @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
// A picture drawn as a file cannot read the page: the caller says `still`.
const STYLE =
  `<style>.a,.b{transform-origin:60px 92px}` +
  `.a{animation:q 1.3s ease-in-out infinite alternate}.b{animation:q .9s ease-in-out infinite alternate}` +
  `.p{animation:p .9s ease-in-out infinite alternate}` +
  `@keyframes q{to{transform:rotate(-.5deg)}}@keyframes p{to{opacity:.45}}</style>`;
const DEFS =
  `<defs>` +
  gradient('m', stop(0, '#929ca2') + stop(0.12, '#4d565b') + stop(0.6, '#2b3135') + stop(1, '#14181a')) +
  gradient('l', stop(0, '#50575b') + stop(0.25, '#33393c') + stop(1, '#1a1e20')) +
  gradient('s', stop(0, '#fff', 0.28) + stop(1, '#fff', 0.02)) +
  `<radialGradient id="g" cx=".5" cy=".85" r=".8">${stop(0, '#2a3b3c')}${stop(1, '#080b0d')}</radialGradient></defs>`;
const HOT = 'M0 0v4.4M2.6 0v4.4M0 2.2h2.6M4 0h2.6v4.4H4zM8 0h2.6M9.3 0v4.4';
const JET = 'M2.6 0v4.4H0v-1.2M6.6 0H4v4.4h2.6M4 2.2h2.2M8 0h2.6M9.3 0v4.4';

export function jetMeter(heat: number, thrust: number, still=false): string {
  const h = quantize(heat),
    t = quantize(thrust),
    hot = h >= RED || t >= RED;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="62" viewBox="0 0 120 62" fill="none">` +
    (still ? '' : STYLE) +
    DEFS +
    `<rect x=".5" y=".5" width="119" height="61" rx="6" fill="url(#m)" stroke="#0b0d0e"/>` +
    `<rect x="5" y="4" width="110" height="47" rx="5" fill="url(#g)" stroke="#050607" stroke-width="1.6"/>` +
    scale(75, 5, YELLOW) +
    scale(62, 4, CYAN) +
    type(HOT, 8.7, YELLOW) +
    type(JET, 100.7, CYAN) +
    needle(80, h, YELLOW, '#fffbe0', 'a') +
    needle(67, t, CYAN, '#efffff', 'b') +
    `<path d="M10 5.5H110Q113.5 5.5 113.5 9V13Q60 9 6.5 24V9Q6.5 5.5 10 5.5z" fill="url(#s)"/>` +
    `<rect x="2" y="47" width="116" height="12.5" rx="2.5" fill="url(#l)" stroke="#090b0c" stroke-width=".8"/>` +
    line('M4.5 47.9H115.5', '#fff', 0.6, 0.35) +
    line('M23 53.3H52M68 53.3H97', '#050607', 1.2) +
    line('M23 54.2H52M68 54.2H97', '#fff', 0.4, 0.22) +
    jewel(14, YELLOW, h / STEPS) +
    jewel(60, RUBY, hot ? 1 : 0, hot) +
    jewel(106, CYAN, t / STEPS) +
    `</svg>`;
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(svg).replace(/[()']/g, (c) => `%${c.charCodeAt(0).toString(16)}`)
  );
}
