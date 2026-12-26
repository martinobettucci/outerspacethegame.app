/** @spec docs/BACKLOG.md#O1-58 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import type { Language } from '../i18n/terms';
import { combatText } from '../combat/copy';
import { slotName, titleTerm } from '../i18n/catalogue';
import { interiorLabels } from '../i18n/interiorLabels';
import type { RoomObject, RoomPlan } from './roomPlan';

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
    case 'bank':
      return o.size === 'items' ? t.itemBank(o.stored, o.capacity) : t.bank(o.size.toUpperCase(), o.stored, o.capacity);
    case 'vehicle':
      if (o.ship) return `${o.ship.name} · ${o.size.toUpperCase()} · ${t.stored}`;
      if (o.unit) return `${combatText(lang).format.variant(o.unit.key, o.unit.level)} · #${o.unit.id.slice(0, 6)} · ${t.stored}`;
      return t.covered(o.size.toUpperCase());
    case 'rack':
      return t.rack(slotName(lang, o.family), o.total, o.items.length);
    case 'item':
      return `${titleTerm(lang, o.itemKey)} × ${o.count}`;
    case 'arrivals':
      return t.arrivals(o.waiting.length);
  }
}

/** Text of a permanent sign. An object without one is named when aimed at. */
export function signText(o: RoomObject, lang: Language): string | null {
  if (o.kind === 'berth') return `${o.n} · ${o.size.toUpperCase()}`;
  if (o.kind === 'bank')
    return `${o.size === 'items' ? interiorLabels[lang].itemsShort : o.size.toUpperCase()} ${o.stored}/${o.capacity}`;
  if (o.kind === 'arrivals') return o.waiting.length ? String(o.waiting.length) : null;
  return o.kind === 'desk' ? '' : null;
}

/** One line under the name of the room. */
export function roomLine(plan: RoomPlan, lang: Language) {
  const t = interiorLabels[lang];
  if (plan.key === 'spaceport') {
    const berths = plan.objects.filter((o) => o.kind === 'berth');
    return t.berthsTaken(berths.filter((o) => o.kind === 'berth' && o.hull).length, berths.length);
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
export function settleSigns(signs: readonly Sign[], height: number, top: number, width: number): Map<string, { x: number; y: number }> {
  const placed: Sign[] = [];
  for (const sign of [...signs].sort((a, b) => b.y - a.y || (a.id < b.id ? -1 : 1))) {
    const at = { ...sign, x: Math.min(width - sign.width / 2 - 4, Math.max(sign.width / 2 + 4, sign.x)) };
    const hit = () => placed.find((p) => Math.abs(p.x - at.x) < (p.width + at.width) / 2 + 3 && Math.abs(p.y - at.y) < height + 3);
    const beside = hit();
    if (beside) {
      const from = at.x, room = (beside.width + at.width) / 2 + 4;
      at.x = beside.x + (at.x < beside.x ? -room : room);
      if (Math.abs(at.x - from) > at.width / 2 || at.x < at.width / 2 || at.x > width - at.width / 2 || hit()) at.x = from;
    }
    for (let other = hit(); other; other = hit()) at.y = other.y - height - 3;
    at.y = Math.max(top, at.y);
    placed.push(at);
  }
  return new Map(placed.map(({ id, x, y }) => [id, { x, y }]));
}
