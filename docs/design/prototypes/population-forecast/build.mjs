/** @spec docs/BACKLOG.md#O1-100 | docs/DESIGN_SYSTEM_APP.md §14.154 */
/** Draws the three proposals of the population forecast. The numbers are
 * fictitious: a world without housing, run with the daily shares of the game.
 * Usage: node build.mjs <node_modules of the client, for the fonts> <packages/e2e> */
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(process.argv[3] + '/')('@playwright/test');
const fonts = pathToFileURL(process.argv[2]).href, here = import.meta.dirname;
const DAYS = [0, 30, 60, 90, 120], INK = '#f5f8ff', DIM = '#a8b8ce', LINE = '#24384a', SURFACE = '#0a1826';
const PEOPLES = [
  { name: 'Humains', hue: '#4f8fe8', days: [20, 60, 30], cells: [52, 128, 60] },
  { name: 'Vess', hue: '#2fa37a', days: [40, 100, 30], cells: [30, 62, 18] },
  { name: 'Forgés', hue: '#d9772f', cells: [0, 38, 4] },
];
function run(people) {
  let [c, a, s] = people.cells; const out = [[c, a, s]];
  for (let d = 1; d <= 120; d++) {
    if (people.days) {
      const [x, y, z] = [c / people.days[0], a / people.days[1], s / people.days[2]];
      c -= x; a += x - y; s += y - z;
    } else { const worn = a * 0.01, repaired = Math.min(s, 0.45); a += 0.9 - worn + repaired; s += worn - repaired; }
    out.push([c, a, s]);
  }
  return out;
}
const sum = (v) => v[0] + v[1] + v[2], k = (v) => Math.round(v) + 'k';
const data = PEOPLES.map((p) => ({ ...p, run: run(p) }));
const mix = (hex, share) => { const n = (h, i) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(n(hex, i) * share + n(SURFACE, i) * (1 - share)).toString(16).padStart(2, '0')).join(''); };
const SHADE = [1, 0.84, 0.68, 0.53, 0.4], AGE = [1, 0.7, 0.45];
const W = 712, H = 268, TOP = 26, BASE = 226, MAX = 272;
const y = (v) => BASE - (v / MAX) * (BASE - TOP);
const text = (x, yy, s, o = '') => `<text x="${x}" y="${yy}" ${o}>${s}</text>`;
const grid = (x0, x1) => [0, 100, 200].map((v) => `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="${LINE}"/>` + text(x0 - 8, y(v) + 4, k(v).replace('0k', v ? '0k' : '0'), 'text-anchor="end" class="dim"')).join('');
const column = (x, w, top, bottom, fill, round) => { const h = bottom - top; const r = round ? Math.min(4, h) : 0;
  return h <= 0 ? '' : `<path fill="${fill}" d="M${x} ${bottom}V${top + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${bottom}z"/>`; };
const when = (i) => (i ? DAYS[i] + ' j' : 'Auj.');
function facets(draw) {
  const left = 44, gap = 26, w = (W - left - 2 * gap) / 3;
  return data.map((p, n) => { const x0 = left + n * (w + gap), step = w / 5;
    return `<line x1="${x0}" x2="${x0 + w}" y1="${BASE}" y2="${BASE}" stroke="#4a6377"/><circle cx="${x0 + 5}" cy="8" r="5" fill="${p.hue}"/>` + text(x0 + 16, 13, p.name, 'class="name"')
      + DAYS.map((d, i) => { const v = p.run[d], cx = x0 + step * (i + 0.5);
        return draw(p, v, cx, i) + text(cx, y(sum(v)) - 7, k(sum(v)), 'text-anchor="middle" class="val"') + text(cx, BASE + 18, when(i), 'text-anchor="middle" class="dim"'); }).join(''); }).join('');
}
const svg = (inner) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${inner}</svg>`;
const A = svg(grid(44, W) + facets((p, v, cx, i) => column(cx - 12, 24, y(sum(v)), BASE, mix(p.hue, SHADE[i]), true)));
const C = svg(grid(44, W) + facets((p, v, cx) => { let at = BASE; const parts = [[v[1], 0], [v[0], 1], [v[2], 2]].filter(([n]) => n > 0.4);
  return parts.map(([n, s], i) => { const bottom = at, top = at - (BASE - y(n)); at = top; const last = i === parts.length - 1;
    return column(cx - 12, 24, top, bottom - (i ? 2 : 0), mix(p.hue, AGE[s]), last); }).join(''); }));
const B = (() => { const x0 = 44, x1 = W - 128, x = (d) => x0 + (d / 120) * (x1 - x0);
  const bands = [0, 1, 2, 3].map((i) => `<rect x="${x(DAYS[i])}" y="${TOP - 8}" width="${x(30) - x0}" height="${BASE - TOP + 8}" fill="#8bd8ff" opacity="${[0.15, 0.105, 0.065, 0.03][i]}"/>`).join('');
  const ends = data.map((p) => ({ p, v: sum(p.run[120]), at: y(sum(p.run[120])) })).sort((a, b) => a.at - b.at);
  ends.forEach((e, i) => { e.put = i ? Math.max(e.at, ends[i - 1].put + 22) : Math.min(e.at, BASE - 12 - 22 * (ends.length - 1)); });
  return svg(bands + grid(x0, x1) + data.map((p) => { const pts = p.run.map((v, d) => `${x(d).toFixed(1)} ${y(sum(v)).toFixed(1)}`);
    return `<path d="M${pts.join('L')}L${x1} ${BASE}L${x0} ${BASE}z" fill="${p.hue}" opacity=".08"/><path d="M${pts.join('L')}" fill="none" stroke="${p.hue}" stroke-width="2" stroke-linejoin="round"/>`
      + DAYS.map((d) => `<circle cx="${x(d)}" cy="${y(sum(p.run[d]))}" r="5" fill="${p.hue}" stroke="${SURFACE}" stroke-width="2"/>`).join('')
      + text(x0 + 10, y(sum(p.run[0])) - 9, k(sum(p.run[0])), 'class="val"'); }).join('')
    + ends.map((e) => `<path d="M${x1 + 7} ${e.at}L${x1 + 20} ${e.put}" stroke="#6f889b" fill="none"/>` + text(x1 + 25, e.put + 4, `${e.p.name} <tspan class="val">${k(e.v)}</tspan>`, 'class="name"')).join('')
    + DAYS.map((d, i) => text(x(d), BASE + 18, i ? DAYS[i] + ' j' : 'Aujourd’hui', `text-anchor="${i ? 'middle' : 'start'}" class="dim"`)).join('')); })();
const swatch = (list) => `<p class="legend">${list.map(([label, share]) => `<span><i style="background:linear-gradient(90deg,${data.map((p, n) => `${mix(p.hue, share)} ${n * 33.4}% ${(n + 1) * 33.3}%`).join(',')})"></i>${label}</span>`).join('')}</p>`;
const total = (d) => k(data.reduce((n, p) => n + sum(p.run[d]), 0));
const card = (id, letter, title, body, legend) => `<section id="${id}"><header><b>${letter}</b><h1>${title}</h1><em>Maquette · chiffres fictifs</em></header>
<p class="lead">Sans naissances, ce monde passe de <strong>${total(0)}</strong> à <strong>${total(120)}</strong> habitants en 120 jours de jeu.</p>${body}${legend}</section>`;
const html = `<meta charset="utf-8"><link rel="stylesheet" href="${fonts}/@fontsource/orbitron/700.css"><link rel="stylesheet" href="${fonts}/@fontsource-variable/inter/index.css">
<style>body{margin:0;padding:20px;background:#050c15;font:14px 'Inter Variable',sans-serif;color:${INK}}section{width:${W}px;padding:18px 22px 16px;margin-bottom:20px;border:1px solid #2b4558;border-radius:8px;background:${SURFACE}}
header{display:flex;align-items:center;gap:12px}b{padding:4px 9px;border-radius:5px;background:#ffcd7d;color:#1b1206;font:700 14px Orbitron}h1{margin:0;font:700 16px Orbitron;flex:1}em{font-style:normal;font-size:12px;color:#ffcd7d}
.lead{margin:12px 0 14px;color:${DIM}}.lead strong{color:${INK}}svg{display:block;overflow:visible}text{font:13px 'Inter Variable',sans-serif;fill:${INK}}.dim{fill:${DIM};font-size:12px}.name{font-weight:600}.val{font-weight:600;font-size:12.5px}
.legend{display:flex;gap:22px;margin:8px 0 0;color:${DIM};font-size:12.5px}.legend span{display:flex;align-items:center;gap:8px}.legend i{width:39px;height:12px;border-radius:2px}</style>
${card('a', 'A', 'Une colonne par échéance', A, swatch([['Aujourd’hui', SHADE[0]], ['30 jours', SHADE[1]], ['60 jours', SHADE[2]], ['90 jours', SHADE[3]], ['120 jours', SHADE[4]]]))}
${card('b', 'B', 'Une courbe par peuple', B, '')}
${card('c', 'C', 'Les âges dans chaque colonne', C, swatch([['Adultes, ou Forgés en service', AGE[0]], ['Enfants', AGE[1]], ['Seniors, ou Forgés usés', AGE[2]]]))}`;
const { writeFileSync, unlinkSync } = await import('node:fs'); const page0 = here + '/page.html'; writeFileSync(page0, html);
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 820, height: 1300 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(page0).href); await page.evaluate(() => document.fonts.ready);
for (const [id, name] of [['a', 'a-columns'], ['b', 'b-curves'], ['c', 'c-ages']]) await page.locator('#' + id).screenshot({ path: `${here}/${name}.png` });
await browser.close(); unlinkSync(page0);
