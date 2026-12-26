/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @verifies docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** What a transaction holds, and what a statement locks. No database here. */

export type Kind = 'body' | 'hull';
export type Rule = 'hull-before-world' | 'world-order' | 'hull-order' | 'unsorted' | 'implicit-world';
export interface Lock { kind: Kind; id: string }
export interface Fault { rule: Rule; id: string; held: string; statement: string; from: string[] }

const TABLES: Record<string, Kind> = { bodies: 'body', ships: 'hull' };

/** Columns of a hull that lock the world they name when they are written. */
const FOREIGN = ['docked_body_id', 'hover_body_id', 'dest_body_id', 'harvesting_star_id', 'settlers_origin_body_id', 'flight_origin_id'];

export interface Mark { kind: 'begin' | 'end' | 'event' | 'save' | 'back' | 'release'; name?: string }

interface Target { kind: Kind; probe: string }
export interface Statement {
  mark: Mark | null;
  targets: Target[];
  /** The statement with the identifiers of the rows it writes, when it writes. */
  written: string | null;
  returning: boolean;
  /** The statement creates its rows: nobody else can wait for them. */
  created: boolean;
  ordered: boolean;
  /** NOWAIT and SKIP LOCKED never wait: they cannot close a circle. */
  waits: boolean;
}

/** Position of a keyword outside every parenthesis and string, or -1. */
function topLevel(text: string, word: RegExp, from = 0): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i]!;
    if (c === "'") { i = text.indexOf("'", i + 1); if (i < 0) return -1; continue; }
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (!depth && !/\w/.test(text[i - 1] ?? ' ')) {
      word.lastIndex = i;
      if (word.test(text)) return i;
    }
  }
  return -1;
}

const nothing: Statement = { mark: null, targets: [], written: null, returning: false, created: false, ordered: true, waits: true };
const known = new Map<string, Statement>();

export function readStatement(text: string): Statement {
  let read = known.get(text);
  if (!read) known.set(text, read = parse(text.trim().replace(/;$/, '')));
  return read;
}

function parse(text: string): Statement {
  // The worker ends each event here. It never waits long for a lock and gives the
  // others back when it has to (sim/events.ts): each event has an order of its own.
  if (/^UPDATE events SET processed_at/.test(text)) return { ...nothing, mark: { kind: 'event' } };
  if (/^BEGIN\b/i.test(text)) return { ...nothing, mark: { kind: 'begin' } };
  const back = /^ROLLBACK\s+TO\s+(?:SAVEPOINT\s+)?(\w+)/i.exec(text);
  if (back) return { ...nothing, mark: { kind: 'back', name: back[1]! } };
  if (/^(COMMIT|ROLLBACK|END)\b/i.test(text)) return { ...nothing, mark: { kind: 'end' } };
  const save = /^(SAVEPOINT|RELEASE)\s+(?:SAVEPOINT\s+)?(\w+)/i.exec(text);
  if (save) return { ...nothing, mark: { kind: /^S/i.test(save[1]!) ? 'save' : 'release', name: save[2]! } };

  // A migration sends several statements at once. No game path does.
  if (/;\s*\S/.test(text.replace(/'[^']*'/g, ''))) return nothing;

  const made = /^INSERT\s+INTO\s+(bodies|ships)\b(?:\s+AS\s+(\w+))?/i.exec(text);
  if (made && !/\bON\s+CONFLICT\b/i.test(text)) {
    const returning = topLevel(text, /RETURNING\b/iy) >= 0;
    return { ...nothing, targets: [{ kind: TABLES[made[1]!.toLowerCase()]!, probe: '' }], created: true, returning,
      written: `${text}${returning ? ',' : ' RETURNING'} ${made[2] ?? made[1]}.id AS locked_row` };
  }
  const write = /^(?:WITH\b[\s\S]*?\)\s*)?(?:UPDATE\s+(?:ONLY\s+)?|DELETE\s+FROM\s+)(bodies|ships)\b(?:\s+(?:AS\s+)?(?!SET\b|WHERE\b|USING\b|RETURNING\b)(\w+))?/i.exec(text);
  if (write) {
    const returning = topLevel(text, /RETURNING\b/iy) >= 0;
    const row = `${write[2] ?? write[1]}.id AS locked_row`;
    const links = FOREIGN.filter((column) => write[1]!.toLowerCase() === 'ships' && /^\W*UPDATE/i.test(text)
      && new RegExp(`\\b${column}\\s*=`, 'i').test(text.slice(0, Math.max(topLevel(text, /WHERE\b/iy), 0) || undefined)));
    const linked = links.length ? `, ARRAY[${links.map((c) => `${write[2] ?? write[1]}.${c}`).join(',')}] AS locked_links` : '';
    return { ...nothing, targets: [{ kind: TABLES[write[1]!.toLowerCase()]!, probe: '' }], ordered: false,
      written: `${text}${returning ? ',' : ' RETURNING'} ${row}${linked}`, returning };
  }

  const at = topLevel(text, /FOR\s+(?:NO\s+KEY\s+)?UPDATE\b|FOR\s+(?:KEY\s+)?SHARE\b/iy);
  if (at < 0) return nothing;
  const main = topLevel(text, /SELECT\b/iy);
  const source = topLevel(text, /FROM\b/iy, main);
  if (main < 0 || source < 0) return nothing;
  const named = /^FOR\s+(?:NO\s+KEY\s+)?\w+(?:\s+SHARE)?\s+OF\s+([\w\s,]+?)(?:\s+(?:NOWAIT|SKIP)\b.*)?$/i.exec(text.slice(at));
  const wanted = named?.[1]!.split(',').map((name) => name.trim().toLowerCase());
  const body = text.slice(source, at);
  const targets: Target[] = [];
  for (const found of body.matchAll(/(?:\bFROM\b|\bJOIN\b|,)\s*(?:LATERAL\s+)?(bodies|ships)\b(?:\s+(?:AS\s+)?(?!WHERE\b|JOIN\b|LEFT\b|CROSS\b|ON\b|ORDER\b|LIMIT\b|INNER\b)(\w+))?/gi)) {
    // A sub-query locks nothing of the outer statement.
    const before = body.slice(0, found.index);
    if ((before.match(/\(/g)?.length ?? 0) !== (before.match(/\)/g)?.length ?? 0)) continue;
    const alias = found[2] ?? found[1]!;
    if (wanted && !wanted.includes(alias.toLowerCase())) continue;
    targets.push({ kind: TABLES[found[1]!.toLowerCase()]!,
      probe: `${text.slice(0, main)}SELECT ${alias}.id AS locked_row ${body}` });
  }
  return { ...nothing, targets, returning: true, ordered: /ORDER\s+BY\b/i.test(body),
    waits: !/\b(?:NOWAIT|SKIP\s+LOCKED)$/i.test(text) };
}

/** The rows that one transaction holds, with its savepoints. */
export class LockBook {
  open = false;
  private held: Lock[] = [];
  private own = new Set<string>();
  private saves: { name?: string; held: Lock[] }[] = [];

  mark(mark: Mark) {
    if (mark.kind === 'begin' || mark.kind === 'end') {
      this.open = mark.kind === 'begin';
      this.held = [];
      this.own.clear();
      this.saves = [];
    } else if (mark.kind === 'event') {
      this.held = [];
      this.saves = [];
    } else if (mark.kind === 'save') this.saves.push({ name: mark.name, held: [...this.held] });
    else {
      const at = this.saves.findLastIndex((save) => save.name === mark.name);
      if (at < 0) return;
      if (mark.kind === 'back') { this.held = [...this.saves[at]!.held]; this.saves.length = at + 1; }
      else this.saves.length = at;
    }
  }

  /** Rows created here: no other transaction sees them, so they are never waited for. */
  create(rows: Lock[]) { for (const row of rows) this.own.add(row.id); }

  /** Worlds that a foreign key locks after the hulls, and that nobody took before. */
  linked(ids: string[]): { rule: Rule; id: string; held: string }[] {
    const hull = this.held.find((h) => h.kind === 'hull')?.id;
    return hull ? ids.filter((id) => !this.own.has(id) && !this.held.some((h) => h.id === id))
      .map((id) => ({ rule: 'implicit-world' as const, id, held: hull })) : [];
  }

  /** Rows taken without waiting. */
  hold(rows: Lock[]) { for (const row of rows) if (!this.held.some((h) => h.id === row.id)) this.held.push(row); }

  /** Adds the rows of one statement and answers with what breaks the order. Each class is
   * taken by one statement: a second one may follow the first by luck of the identifiers,
   * and break the order at the next draw. */
  take(rows: Lock[], ordered: boolean): { rule: Rule; id: string; held: string }[] {
    const fresh = rows.filter((row, i) => !this.own.has(row.id) && !this.held.some((h) => h.id === row.id)
      && rows.findIndex((other) => other.id === row.id) === i);
    const faults: { rule: Rule; id: string; held: string }[] = [];
    const top = (kind: Kind) => this.held.filter((h) => h.kind === kind).map((h) => h.id).sort().at(-1);
    const [body, hull] = [top('body'), top('hull')];
    for (const kind of ['body', 'hull'] as const) {
      const low = fresh.filter((row) => row.kind === kind).map((row) => row.id).sort()[0];
      if (!low) continue;
      if (kind === 'body' && hull) faults.push({ rule: 'hull-before-world', id: low, held: hull });
      else if (kind === 'body' && body) faults.push({ rule: 'world-order', id: low, held: body });
      else if (kind === 'hull' && hull) faults.push({ rule: 'hull-order', id: low, held: hull });
      if (!ordered && fresh.filter((row) => row.kind === kind).length > 1) {
        faults.push({ rule: 'unsorted', id: low, held: low });
      }
    }
    this.held.push(...fresh);
    return faults;
  }
}

/** Paths known out of order and left as they are. Each one says why. */
const TOLERATED: { file: RegExp; why: string }[] = [
  { file: /services\/(fuelPayment|exchange|exchangeManual)\.ts/,
    why: 'sales, bids and manual offers of the Exchange: another unit owns them (DAT §14.134)' },
];

export function toleratedPath(fault: Fault): boolean {
  return TOLERATED.some(({ file }) => fault.from.some((frame) => file.test(frame)));
}
