/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O4 | docs/ANIMATION.md §1–§4 | docs/ASSET_PIPELINE.md §10.6 | docs/DESIGN_SYSTEM_APP.md §14.14 | docs/OVERHAUL.md §O6.9 | docs/MANUAL_PLAN.md §10 */
// panelHealth.ts
type Rgb = readonly [number, number, number];

const CELLS = 24;
const PER_GROUP = 4;
const VERMILION: Rgb = [217, 72, 47];
const BRASS: Rgb = [201, 146, 62];
const ICE: Rgb = [150, 220, 255];
const SOOT: Rgb = [13, 16, 19];
const GREEN: Rgb = [58, 222, 132];
const CYAN: Rgb = [72, 222, 255];
const AMBER: Rgb = [255, 180, 48];
const EMBER: Rgb = [255, 134, 30];
const RED: Rgb = [255, 50, 36];

/** Distillation column: domed vessel, trays, overhead line, condenser drum, return line, footing. */
const TOWER =
  'M13.5 27.5v-17a4 4 0 0 1 8 0v17M13.5 13.5h8m-8 4h8m-8 4h8M17.5 6.5v-2h8v8' +
  'M23.5 14.5a2 2 0 0 1 4 0v5a2 2 0 0 1-4 0zM25.5 21.5v3h-4M10.5 27.5h18';

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const css = (c: Rgb): string => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
const cellX = (i: number): number => 44 + i * 7 + Math.floor(i / PER_GROUP) * 3;
const each = (n: number, draw: (i: number) => string): string =>
  Array.from({ length: n }, (_, i) => draw(i)).join('');
const stop = (offset: number, color: string, alpha = 1): string =>
  `<stop offset="${offset}" stop-color="${color}" stop-opacity="${alpha}"/>`;

/** Whole percent; 0 and 100 are reserved for truly destroyed and truly intact. */
function toPercent(hp: number): number {
  if (typeof hp !== 'number' || Number.isNaN(hp) || hp <= 0) return 0;
  return hp >= 1 ? 100 : Math.min(99, Math.max(1, Math.round(hp * 100)));
}

/** Unlit lens tint: vermilion, then sunset brass, then blue ice, sunk into smoked glass. */
function dormant(i: number): string {
  const t = (i / (CELLS - 1)) * 2;
  return css(mix(SOOT, t < 1 ? mix(VERMILION, BRASS, t) : mix(BRASS, ICE, t - 1), 0.27));
}

function active(i: number, pct: number): string {
  if (pct <= 25) return css(RED);
  if (pct <= 65) return css(mix(EMBER, AMBER, (pct - 26) / 39));
  return css(mix(GREEN, CYAN, i / (CELLS - 1)));
}

const cell = (i: number, fill: string, extra = ''): string =>
  `<rect ${extra}x="${cellX(i)}" y="9" width="6" height="14" rx="1" fill="${fill}"/>`;

const engrave = (d: string): string =>
  `<g fill="none"><path d="${d}" stroke="#ffe9b4" stroke-opacity=".55" transform="translate(.6 .7)"/>` +
  `<path d="${d}" stroke="#2c1b08"/></g>`;

const screw = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y}" r="2.2" fill="url(#b)" stroke="#3a260d" stroke-width=".6"/>` +
  `<path d="M${x - 1.4} ${y - 0.9}l2.8 1.8" stroke="#24160a" stroke-width=".8"/>`;

const mount = (x: number, w: number): string => {
  const box = `x="${x}" y=".5" width="${w}" height="31" rx="2.5"`;
  return `<rect ${box} fill="url(#b)" stroke="#2a1a09"/><rect ${box} filter="url(#n)"/>`;
};

const DEFS =
  `<defs><linearGradient id="b" x2="0" y2="1">${stop(0, '#f2dba2')}${stop(0.16, '#c99d53')}` +
  `${stop(0.5, '#8d6529')}${stop(0.78, '#b98a45')}${stop(1, '#4c3212')}</linearGradient>` +
  `<linearGradient id="g" x2="0" y2="1">${stop(0, '#30353a')}${stop(0.4, '#0c0f12')}${stop(1, '#1d140d')}</linearGradient>` +
  `<linearGradient id="w" x2="0" y2="1">${stop(0, '#fff', 0.32)}${stop(1, '#fff', 0.03)}</linearGradient>` +
  `<linearGradient id="s">${stop(0, '#ff8a1f', 0)}${stop(0.92, '#ff9a3c', 0.38)}${stop(1, '#ffd9a0', 0.6)}</linearGradient>` +
  `<radialGradient id="c" cy=".42" r=".65">${stop(0, '#fff', 0.58)}${stop(0.4, '#fff', 0.14)}` +
  `${stop(0.7, '#000', 0)}${stop(1, '#000', 0.42)}</radialGradient>` +
  `<clipPath id="k"><rect x="34" y="2" width="202" height="28"/></clipPath>` +
  `<filter id="h" filterUnits="userSpaceOnUse" x="30" y="0" width="218" height="32" color-interpolation-filters="sRGB">` +
  `<feGaussianBlur stdDeviation="2"/></filter><filter id="n"><feTurbulence type="fractalNoise" ` +
  `baseFrequency=".04 .9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .9 0 0 0 0 .7 .5 0 0 0 -.1"/>` +
  `<feComposite in2="SourceGraphic" operator="in"/></filter></defs>`;

// @spec docs/BACKLOG.md#O1-80 | docs/DESIGN_SYSTEM_APP.md §14.137
// A picture drawn as a file cannot read the page: the caller says `still`.
const MOTION =
  `<style>.p{animation:p 2.4s ease-in-out infinite}` +
  `.s{animation:s 4.8s linear infinite}@keyframes p{50%{opacity:.66}}` +
  `@keyframes s{from{opacity:.8;transform:translateX(-40px)}to{opacity:.8;transform:translateX(204px)}}</style>`;

/** Renders the 248x32 structural annunciator as an SVG data URL for an img src. */
export function panelHealth(hpFraction: number, repairing: boolean, still=false): string {
  const pct = toPercent(hpFraction);
  const working = repairing === true;
  const charge = (pct * CELLS) / 100;
  const lit = (paint: (i: number) => string, tag = ''): string =>
    each(Math.ceil(charge), (i) =>
      cell(i, paint(i), `${tag}opacity="${(0.3 + 0.7 * Math.min(1, charge - i)).toFixed(2)}" `),
    );
  const color = (i: number): string => active(i, pct);
  const lamp = `<circle cx="242" cy="16" r="2.6" fill="${working ? '#ff8a1f' : '#4a2208'}"/>`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="248" height="32" viewBox="0 0 248 32">${DEFS}${working && !still ? MOTION : ''}` +
    `<rect x="33" y="1" width="204" height="30" fill="#1a120a"/><rect x="34" y="2" width="202" height="28" fill="url(#g)"/>` +
    `<path d="M34 1.5h202" stroke="#b98b45"/><path d="M34 30.5h202" stroke="#4a3216"/><g clip-path="url(#k)">` +
    `<g fill="none" stroke="#ff8a1f" stroke-opacity=".2">${each(4, (i) => `<circle cx="135" cy="16" r="${20 + i * 26}"/>`)}</g>` +
    `<path fill="#ff8a1f" fill-opacity=".5" d="${each(CELLS, (i) => `M${cellX(i) + 2} 5h2v1h-2zM${cellX(i) + 2} 26h2v1h-2z`)}"/>` +
    each(
      CELLS / PER_GROUP,
      (g) => `<rect x="${43 + g * 31}" y="8" width="29" height="16" rx="1.5" fill="#040607"/>`,
    ) +
    each(
      CELLS / PER_GROUP - 1,
      (g) =>
        `<path d="M${72.5 + g * 31} 4v24" stroke="#000"/><path d="M${73.5 + g * 31} 4v24" stroke="#8b7350" stroke-opacity=".5"/>`,
    ) +
    each(CELLS, (i) => cell(i, dormant(i))) +
    `<g class="p"><g filter="url(#h)">${lit(color)}</g>${lit(color, 'class="l" ')}${lit(() => 'url(#c)')}</g>` +
    `<path d="M44 12.5h182M44 15.5h182M44 18.5h182M44 21.5h182" stroke="#000" stroke-opacity=".16"/>` +
    (working ? `<rect class="s" x="34" y="2" width="40" height="28" fill="url(#s)" opacity="0"/>` : '') +
    `<path d="M34 2h202v9c-60 4-140 4-202 1z" fill="url(#w)"/><path d="M196 2h12l-9 28h-12z" fill="#fff" fill-opacity=".05"/></g>` +
    mount(0.5, 33) +
    mount(236.5, 11) +
    engrave(`M2.5 2.5h29v27h-29zM238.5 2.5h7v27h-7z${TOWER}`) +
    screw(6, 6.5) +
    screw(6, 25.5) +
    screw(242, 6.5) +
    screw(242, 25.5) +
    `<circle cx="242" cy="16" r="3.4" fill="#1c1006"/><g class="p">${working ? `<g filter="url(#h)">${lamp}</g>` : ''}${lamp}</g>` +
    `<circle cx="241.1" cy="15" r=".7" fill="#fff" fill-opacity=".7"/></svg>`;

  const encoded = encodeURIComponent(svg).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}
