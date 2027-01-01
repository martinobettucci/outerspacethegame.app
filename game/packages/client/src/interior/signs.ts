/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-58 | docs/BACKLOG.md#O1-76 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import { resourceName, type Language } from '../i18n/terms';
import { formatTonnes } from '../access/bridgeCopy';
import { combatText } from '../combat/copy';
import { titleTerm } from '../i18n/catalogue';
import { routeValue } from '../i18n/issuedNames';
import { formatMetric, formatPeople } from '../i18n/displayUnits';
import { mealWords } from '../i18n/mealWords';
import { interiorLabels } from '../i18n/interiorLabels';
import { fleetLabels } from '../i18n/fleetLabels';
import { worksLabels } from '../i18n/worksLabels';
import type { ProbeLevel, UnitKey } from '@atg/shared';
import type { Counter } from './market';
import type { RoomObject, RoomPlan } from './roomPlan';

const mass = (lang: Language, tonnes: number) => tonnes > 0 && tonnes < 0.001
  ? '< ' + formatTonnes(lang, 0.001) : formatTonnes(lang, tonnes);

/** The kind and the size of a hull, as the panel writes them. */
const hullName = ({ category, size }: { category: string; size: string }, lang: Language) => `${titleTerm(lang, category)} ${size.toUpperCase()}`;

/** What a counter is for. The price and the limits stay in the panel. */
function counterWords(c: Counter, lang: Language): string {
  const t = interiorLabels[lang].counters;
  if (c.kind === 'free') return t.free;
  if (c.kind === 'sale') {
    const { kind, key, level, name } = c.lot;
    return t.sale(kind === 'item' ? titleTerm(lang, key) : kind === 'unit' ? combatText(lang).format.variant(key as UnitKey, level ?? 1) : name, c.sealed);
  }
  return t[c.kind](resourceName(lang, c.give), resourceName(lang, c.get));
}

/** The kinds of probe, in the words of the chart where they are ordered. */
const probeKind = (level: ProbeLevel, lang: Language) => fleetLabels[lang][(['scout', 'telescope', 'tanker'] as const)[level - 1]!];

/** Complete name of an object, for the tag and for a screen reader. */
export function objectName(o: RoomObject, lang: Language): string {
  const t = interiorLabels[lang];
  switch (o.kind) {
    case 'berth': {
      const what = !o.hull ? t.freeBerth : o.hull.ship ? o.hull.ship.name : t.visitor(o.hull.size.toUpperCase());
      return t.berth(o.n, o.size.toUpperCase()) + ' · ' + what;
    }
    case 'desk':
      return t.desks[o.desk];
    case 'bulk':
      return `${resourceName(lang, o.resource)} · ${mass(lang, o.amount)}`;
    case 'bank':
      return o.size === 'items' ? t.itemBank(o.stored, o.capacity) : t.bank(o.size.toUpperCase(), o.stored, o.capacity);
    case 'vehicle':
      if (o.ship) return `${o.ship.name} · ${o.size.toUpperCase()} · ${t.stored}`;
      if (o.unit) return `${combatText(lang).format.variant(o.unit.key, o.unit.level)} · #${o.unit.id.slice(0, 6)} · ${t.stored}`;
      return t.covered(o.size.toUpperCase());
    case 'item':
      return `${titleTerm(lang, o.itemKey)} × ${o.count}`;
    case 'place':
      return t.places[o.place](formatPeople(lang, o.count));
    case 'line': {
      const words = mealWords[lang].lines, said = { running: words.working, slowed: words.slowed, missing: words.starved, stopped: words.stopped, refit: words.refit, idle: words.idle };
      return `${words.line(o.n, resourceName(lang, o.food))} · ${said[o.state]}`;
    }
    case 'free':
      return t.freeLine;
    case 'pattern':
      return t.pattern(titleTerm(lang, o.item));
    case 'bench':
      return t.bench(o.item && titleTerm(lang, o.item), o.making);
    case 'couch':
      return t.couch(o.n, o.job, o.going);
    case 'workbench':
      return t.workbench(o.n, o.item && titleTerm(lang, o.item), o.going, o.more);
    case 'care':
      return t.care[o.place];
    case 'counter':
      return t.counter(o.n, counterWords(o.of, lang));
    case 'table':
      return t.skyTable;
    case 'guidance':
      return t.table(o.garrisons, o.ships, o.target);
    case 'study':
      return t.studyTable;
    case 'cradle':
      return t.cradle(o.grade ? probeKind(o.grade, lang) : null);
    case 'starts':
      return t.starts(o.left);
    case 'probe':
      return `${o.ship.name} · ${probeKind(o.level, lang)}`;
    case 'rack':
      return t.rack(o.count);
    case 'slip':
      return t.slip(o.hull && hullName(o.hull, lang), o.hull?.stage);
    case 'arrivals':
      return t.arrivals(o.waiting.length);
  }
}

/** Text of a permanent sign. An object without one is named when aimed at. */
export function signText(o: RoomObject, lang: Language): string | null {
  if (o.kind === 'berth') return `${o.n} · ${o.size.toUpperCase()}`;
  if (o.kind === 'bank')
    return `${o.size === 'items' ? interiorLabels[lang].itemsShort : o.size.toUpperCase()} ${o.stored}/${o.capacity}`;
  // The number of residents of the world is in the heading: these two places keep their icon.
  if (o.kind === 'place') return o.place === 'children' || o.place === 'seniors' ? formatPeople(lang, o.count) : '';
  if (o.kind === 'arrivals') return o.waiting.length ? String(o.waiting.length) : null;
  if (o.kind === 'line' || o.kind === 'counter') return String(o.n);
  return o.kind === 'desk' || o.kind === 'free' || o.kind === 'bench' || o.kind === 'couch' || o.kind === 'workbench' || o.kind === 'care' || o.kind === 'table' || o.kind === 'guidance'
    || o.kind === 'cradle' || o.kind === 'starts' || o.kind === 'probe' || o.kind === 'rack' || o.kind === 'study' || o.kind === 'slip' || o.kind === 'pattern' ? '' : null;
}

/** One line under the name of the room. */
export function roomLine(plan: RoomPlan, lang: Language) {
  // The hours and the share of the works stay in the panel.
  if (plan.site) return worksLabels[lang].stage[plan.site.stage];
  const t = interiorLabels[lang];
  if (plan.key === 'spaceport') {
    const berths = plan.objects.filter((o) => o.kind === 'berth');
    return t.berthsTaken(berths.filter((o) => o.kind === 'berth' && o.hull).length, berths.length);
  }
  if (plan.homes) {
    return t.homesLine(formatPeople(lang, plan.homes.count), plan.homes.part);
  }
  const paced = plan.water ?? plan.crystal ?? plan.farm ?? plan.refinery ?? plan.cells ?? plan.lab;
  if (paced) {
    const { pace } = paced;
    const share = pace > 0 && pace < 0.01 ? t.tricklePace : routeValue(Math.round(pace * 100), lang) + (lang === 'fr' ? '\u202f%' : '%');
    if (plan.farm) return t.farmLine(plan.farm.lines.filter((line) => line.pace > 0).length, share);
    return t.waterLine(resourceName(lang, plan.crystal?.resource ?? (plan.water ?? plan.refinery ?? plan.cells ?? plan.lab)!.product.resource), share);
  }
  if (plan.mine) {
    const { pace, goods } = plan.mine, what = goods.length > 1 ? t.mineGoods(goods.length) : resourceName(lang, goods[0]!.resource);
    return t.waterLine(what, pace > 0 && pace < 0.01 ? t.tricklePace : routeValue(Math.round(pace * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  }
  if (plan.smelter) {
    const { pace, job, feeds } = plan.smelter, what = job !== 'burn' ? resourceName(lang, job) : t.smelterBurning(feeds[0] ? resourceName(lang, feeds[0].resource) : '');
    return t.waterLine(what, pace > 0 && pace < 0.01 ? t.tricklePace : routeValue(Math.round(pace * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  }
  if (plan.workshop) {
    const { pace, couches, benches, more } = plan.workshop, jobs = [...new Set(couches.flatMap((c) => c.job ?? []))], made = benches.filter((b) => b.item).length + more;
    const share = pace > 0 && pace < 0.01 ? t.tricklePace : routeValue(Math.round(pace * 100), lang) + (lang === 'fr' ? '\u202f%' : '%');
    return t.workshopLine(jobs, made, share);
  }
  if (plan.market) return t.marketLine(plan.market.counters.filter((c) => c.kind !== 'free').length, plan.market.counters.length);
  if (plan.clinic) return t.clinicLine(routeValue(Math.round(plan.clinic.share * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  // The figure of the panel, written the same way.
  if (plan.telescope) return plan.telescope.range > 0 ? t.telescopeLine(formatMetric(lang, plan.telescope.range, 'pc', plan.telescope.digits)) : t.telescopeDark;
  if (plan.research) return t.researchLine(routeValue(Math.round(plan.research.share * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  if (plan.obs) return t.obsLine(routeValue(Math.round(plan.obs.share * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  if (plan.probe) return plan.probe.grade ? t.probeLine(probeKind(plan.probe.grade, lang)) : t.probeEmpty;
  if (plan.foundry) {
    const { state, piece, damaged, queue, missing, full, waiting, short } = plan.foundry, f = t.foundry;
    const store = waiting ? f.awaitingSpace : f.full;
    const line = state === 'running' && piece
      ? [titleTerm(lang, piece.item), f[piece.board ? 'board' : 'gun'][piece.stage - 1]]
      : [state === 'full' ? store : state === 'running' ? f.idle : f[state]];
    if (state === 'missing' && missing.length) line.push(missing.map(r => resourceName(lang, r)).join(', '));
    if (damaged) line.push(f.damaged);
    if (short && state === 'running') line.push(f.short);
    if (full && state !== 'full') line.push(store);
    if (queue && state !== 'queued') line.push(f.queue);
    return line.join(' · ');
  }
  if (plan.yard) {
    const { pace, hull } = plan.yard;
    return t.yardLine(hull && hullName(hull, lang), pace > 0 && pace < 0.01 ? t.tricklePace : routeValue(Math.round(pace * 100), lang) + (lang === 'fr' ? '\u202f%' : '%'));
  }
  if (plan.storage) {
    const { used, cap, free } = plan.storage;
    return used > cap ? t.excess(mass(lang, used - cap)) : t.free(mass(lang, free));
  }
  const count = (items: boolean) =>
    plan.objects.reduce((n, o) => n + (o.kind === 'bank' && (o.size === 'items') === items ? o.stored : 0), 0);
  return t.storeLine(count(false), count(true));
}

export interface Sign {
  id: string;
  x: number;
  y: number;
  width: number;
}
/** Signs stand above their object. When two of them meet, the further one steps
 * aside if less than half its width is enough. If not, it moves up. */
export function settleSigns(signs: readonly Sign[], height: number, top: number, width: number,
  corner?: { x: number; y: number }): Map<string, { x: number; y: number }> {
  const placed: Sign[] = [];
  for (const sign of [...signs].sort((a, b) => b.y - a.y || (a.id < b.id ? -1 : 1))) {
    const edge = Math.max(22, sign.width / 2 + 4);
    const at = { ...sign, x: Math.min(width - edge, Math.max(edge, sign.x)) };
    const hit = () => placed.find((p) => Math.abs(p.x - at.x) < (p.width + at.width) / 2 + 3 && Math.abs(p.y - at.y) < height + 3);
    const beside = hit();
    if (beside) {
      const from = at.x, room = (beside.width + at.width) / 2 + 4;
      at.x = beside.x + (at.x < beside.x ? -room : room);
      if (Math.abs(at.x - from) > at.width / 2 || at.x < at.width / 2 || at.x > width - at.width / 2 || hit()) at.x = from;
    }
    for (let other = hit(); other; other = hit()) at.y = other.y - height - 3;
    at.y = Math.max(top, at.y);
    // A desk behind the camera controls comes back with a slide or Tab.
    if (corner && at.x + edge > corner.x && at.y + 22 > corner.y) continue;
    placed.push(at);
  }
  return new Map(placed.map(({ id, x, y }) => [id, { x, y }]));
}
