/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/**
 * Static guard: no player-facing copy may mention the global simulation clock setting.
 *
 * The checker parses one TS/JS/TSX/JSX source and rebuilds the text a player would read from
 * JSX children, attributes, templates, concatenations and catalogue strings. Dynamic values
 * become one-character markers, so a sentence split across spans or interpolations reads as
 * one line. Three rules then apply:
 *
 * - `clock-phrase`: wording that names the setting ("game speed", "horloge de simulation");
 * - `clock-factor`: a factor presented as the setting ("Development ×", "À ×60", `×{scale}`);
 * - `raw-clock-value`: a value such as `timeScale` or `clock.speed` shown as is.
 *
 * Known limits (all deliberate):
 * - names are the only evidence: there is no type, alias or cross-file resolution;
 * - derived arithmetic is never raw, so `hours / timeScale` and `timeScale * 24` pass;
 * - values given to component props or to catalogue functions are not followed;
 * - phrases split across conditional branches, `[...].join()` or HTML tags inside strings
 *   are not rebuilt;
 * - `console`, `logger`, assertions and built-in errors count as developer-facing;
 * - a bare `scale` or `speed` beside × is reported unless its name or nearby text says ship,
 *   zoom, replay, combat, price, etc.
 *
 * The traversal here is iterative; nesting depth is bounded only by TypeScript's own parser.
 */
import ts from 'typescript';

export type Reason = 'clock-phrase' | 'clock-factor' | 'raw-clock-value';

export interface Finding {
  /** 1-based line. */
  readonly line: number;
  /** 1-based column, in UTF-16 code units. */
  readonly column: number;
  readonly reason: Reason;
  /** Rebuilt copy around the match; dynamic values appear in braces. */
  readonly sample: string;
}

interface Visit {
  readonly node: ts.Node;
  /** True when the value of this node is known to reach the player. */
  readonly visible: boolean;
}

/* ------------------------------------------------------------------ markers */

const EDGE = '\uE000'; // boundary of an inline element
const STRONG = '\uE001'; // value whose name designates the clock setting
const WEAK = '\uE002'; // bare scale/speed: suspicious only beside ×
const OTHER = '\uE003'; // any other dynamic value

type RawKind = typeof STRONG | typeof WEAK;

/* --------------------------------------------------------------- vocabulary */

// Patterns run on folded text: lower case, no accents except "à", single spaces.
// "_" is a required word separator, "~" an optional one; both may cross inline elements.
const phrase = (pattern: string): RegExp =>
  new RegExp(
    `\\b(?:${pattern
      .replaceAll('_', '\\uE000{0,3}[ \\uE000-]\\uE000{0,3}')
      .replaceAll('~', '[ \\uE000-]{0,4}')})`,
    'g',
  );

const CLOCK_PHRASES: readonly RegExp[] = [
  '(?:clock|simulation|sim)_(?:speed|scale|rate|multiplier|factor|setting|acceleration)s?\\b',
  'simulation_clock\\b',
  'game_(?:speed|multiplier)s?\\b',
  'time_(?:multiplier|acceleration)s?\\b',
  'time~scale\\b(?!_of\\b)',
  '(?:speed|rate)_of_(?:the_)?(?:game|simulation|clock|time)\\b',
  '(?:requested|usable)_scale\\b',
  'accelerated_(?:clock|simulation)\\b',
  'horloges?_(?:de_(?:la_)?simulation|acceleree|de_developpement)\\b',
  "(?:vitesse|facteur|multiplicateur|acceleration|coefficient)s?_(?:[a-z]{1,16}_)?(?:du_|de_la_|de_l'|de_|d')(?:jeu|horloge|simulation|temps)\\b(?!_(?:en_temps|à_autre))",
  "echelles?_(?:[a-z]{1,16}_)?(?:du_|de_la_|de_l'|de_|d')(?:horloge|simulation|temps)\\b",
  'echelle_(?:demandee|utilisable|temporelle)\\b',
  "reglages?_de_l'horloge\\b",
  'temps_accelere\\b',
].map(phrase);

const NAMED_FACTOR = phrase(
  '(?:development|developpement|dev|clock|horloge)~[:·(]?~(?:(?:at|is)_|à_)?(?:×|x(?=[\\d\\uE001-\\uE003]))~[\\d\\uE001-\\uE003]?',
);
const AT_FACTOR = /(?<![\wà])(?:à|at)[ \uE000]{1,4}×[ \uE000]{0,4}[\d\uE001-\uE003]/g;

// Nearby words that give an ambiguous factor a legitimate meaning.
const MULTIPLIER_CONTEXT =
  /\b(?:zoom|magnif\w*|grossissement|replay|playback|rejeu|relecture|combat|battle|bataille|damage|degats?|weapons?|armes?|shields?|boucliers?|armou?r|blindage|crit\w*|salvos?|salves?|bonus|range|portee|yield|rendement|prices?|prix|cost|cout|units?|unites?|lots?|credits?)\b/;
const MOTION_CONTEXT =
  /\b(?:ships?|vaisseaux?|vessels?|navires?|fleets?|flottes?|hull|coque|engines?|moteurs?|thrust|poussee|warp|drones?|cruise|croisiere|orbit\w*)\b/;
const CLOCK_CONTEXT = /\b(?:clock|horloge|simulation|development|developpement)\b/;

const words = (list: string): ReadonlySet<string> => new Set(list.split(' '));

const AMBIGUOUS_HEADS = words('scale speed echelle vitesse');
const FACTOR_HEADS = words('multiplier factor rate multiplicateur facteur');
const CLOCK_WORDS = words('time clock game sim simulation usable horloge temps jeu');
const JOINED_CLOCK_NAME = /^(?:time|game|clock)(?:scale|speed)$/;
const NAME_SUFFIXES = words('value label text display raw now');
const LEGITIMATE_WORDS = words(
  'ship vessel craft fleet hull drone thrust engine warp cruise orbit orbital wind ' +
    'mesh vector vec object camera cam zoom view viewport map canvas render pixel css font ui icon ' +
    'sprite texture replay playback video audio sound animation anim combat battle weapon damage ' +
    'shield armor armour attack defense defence crit salvo price unit cost yield day daily jour ' +
    'vaisseau flotte coque rejeu degats arme bouclier prix',
);

/* ------------------------------------------------------------ code contexts */

const COPY_NAME =
  /^(?:aria-?(?:description|valuetext|valuenow|roledescription|placeholder)|alt|placeholder|caption|heading|hint|description|summary|message|textContent)$|(?:label|title|tooltip|(?<!con)text)$/i;
const INERT_ATTRIBUTE =
  /^(?:class|className|style|key|ref|id|href|src|srcSet|d|transform|viewBox|htmlFor|data-.*)$/i;
const DIAGNOSTIC_ROOT = /^(?:console|logger|debug|assert|invariant)$/;
const BUILT_IN_ERROR = /^(?:Aggregate|Eval|Range|Reference|Syntax|Type|URI)?Error$/;
const MACHINE_TAG = /^(?:css|sql|glsl|wgsl|gql|keyframes|styled|createGlobalStyle)$/;
const TEXT_SINK = /^(?:fillText|strokeText|alert|announce)$/;

const STRINGIFIER = /^(?:toFixed|toString|toLocaleString|toPrecision|valueOf)$/;
const FORMATTER =
  /^(?:(?:format|fmt|render)?(?:number|decimal|integer|factor|multiplier|scale|speed)|format|fmt|nf|string|round|floor|ceil|trunc|abs)$/i;
const TRANSLATOR = /^(?:t|tr|translate|formatMessage|interpolate)$/;

// Every other intrinsic element separates lines of copy; components are treated as inline.
const INLINE_TAGS = words(
  'a abbr b bdi bdo cite code data dd del dfn em i ins kbd label mark output q s samp small ' +
    'span strong sub sup td th time tspan u var',
);

/* -------------------------------------------------------------- AST helpers */

type Wrapper =
  | ts.ParenthesizedExpression
  | ts.AsExpression
  | ts.SatisfiesExpression
  | ts.NonNullExpression
  | ts.TypeAssertion;

const isWrapper = (node: ts.Node): node is Wrapper =>
  ts.isParenthesizedExpression(node) ||
  ts.isAsExpression(node) ||
  ts.isSatisfiesExpression(node) ||
  ts.isNonNullExpression(node) ||
  ts.isTypeAssertionExpression(node);

function unwrap(node: ts.Node): ts.Node {
  let current = node;
  while (isWrapper(current)) current = current.expression;
  return current;
}

const isStringLike = (node: ts.Node): boolean =>
  ts.isStringLiteralLike(node) || ts.isTemplateExpression(node);

const isJsxRoot = (node: ts.Node): boolean =>
  ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);

const isPlus = (node: ts.Node): node is ts.BinaryExpression =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;

/** Operands of a left-associative `a + b + c`, in source order. */
function plusOperands(node: ts.BinaryExpression): ts.Expression[] {
  const operands: ts.Expression[] = [];
  let current: ts.Expression = node;
  while (isPlus(current)) {
    operands.push(current.right);
    current = current.left;
  }
  operands.push(current);
  return operands.reverse();
}

const isConcatenation = (node: ts.Node): node is ts.BinaryExpression =>
  isPlus(node) && plusOperands(node).some((operand) => isStringLike(unwrap(operand)));

/** Names along an access chain, last first: `a.b().c` gives `['c', 'b', 'a']`. */
function chainNames(node: ts.Node): string[] {
  const names: string[] = [];
  for (let current = unwrap(node); ; current = unwrap(current)) {
    if (ts.isPropertyAccessExpression(current)) {
      names.push(current.name.text);
      current = current.expression;
    } else if (ts.isElementAccessExpression(current)) {
      const key = current.argumentExpression;
      names.push(ts.isStringLiteralLike(key) ? key.text : '');
      current = current.expression;
    } else if (ts.isCallExpression(current)) {
      current = current.expression;
    } else {
      if (ts.isIdentifier(current)) names.push(current.text);
      return names;
    }
  }
}

const isInert = (node: ts.Node): boolean =>
  ts.isTypeNode(node) ||
  ts.isImportDeclaration(node) ||
  ts.isImportEqualsDeclaration(node) ||
  ts.isExportDeclaration(node) ||
  ts.isInterfaceDeclaration(node) ||
  ts.isTypeAliasDeclaration(node) ||
  ts.isTypeParameterDeclaration(node);

const isMachineTag = (node: ts.TaggedTemplateExpression): boolean =>
  MACHINE_TAG.test(chainNames(node.tag).at(-1) ?? '');

/* --------------------------------------------------- raw value recognition */

const splitName = (name: string): string[] =>
  name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z\d]+/)
    .filter(Boolean);

function classifyName(own: string, owners: readonly string[]): RawKind | undefined {
  const ownWords = splitName(own);
  while (ownWords.length > 1 && NAME_SUFFIXES.has(ownWords.at(-1) ?? '')) ownWords.pop();
  const head = ownWords.at(-1) ?? '';
  const joined = JOINED_CLOCK_NAME.test(head);
  const ambiguous = AMBIGUOUS_HEADS.has(head);
  if (!joined && !ambiguous && !FACTOR_HEADS.has(head)) return undefined;

  const all = [...ownWords, ...owners.flatMap(splitName)];
  if (all.some((word) => LEGITIMATE_WORDS.has(word))) return undefined;
  if (joined || all.some((word) => CLOCK_WORDS.has(word))) return STRONG;
  return ambiguous ? WEAK : undefined;
}

function classifyNode(node: ts.Node): RawKind | undefined {
  // `getTimeScale()` is a read; a call with arguments computes something else.
  if (ts.isCallExpression(node) && node.arguments.length > 0) return undefined;
  const [own, ...owners] = chainNames(node);
  return own === undefined ? undefined : classifyName(own, owners);
}

/** Values interpolated by a translator argument: `{ scale, rate: timeScale }` or a bare value. */
function interpolatedValues(argument: ts.Node): readonly ts.Node[] {
  const node = unwrap(argument);
  if (!ts.isObjectLiteralExpression(node)) return [node];
  return node.properties.flatMap((property): ts.Node[] => {
    if (ts.isPropertyAssignment(property)) return [property.initializer];
    return ts.isShorthandPropertyAssignment(property) ? [property.name] : [];
  });
}

/** Sub-expressions whose value passes through `node` unchanged, formatting aside. */
function passedThrough(node: ts.Node): readonly ts.Node[] {
  if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse];
  if (ts.isPrefixUnaryExpression(node)) {
    return node.operator === ts.SyntaxKind.PlusToken ? [node.operand] : [];
  }
  if (ts.isBinaryExpression(node)) {
    switch (node.operatorToken.kind) {
      case ts.SyntaxKind.AmpersandAmpersandToken:
        return [node.right];
      case ts.SyntaxKind.BarBarToken:
      case ts.SyntaxKind.QuestionQuestionToken:
        return [node.left, node.right];
      default:
        return [];
    }
  }
  if (!ts.isCallExpression(node)) return [];

  const callee = unwrap(node.expression);
  const name = chainNames(callee)[0] ?? '';
  if (ts.isPropertyAccessExpression(callee) && STRINGIFIER.test(name)) return [callee.expression];
  const first = node.arguments[0];
  if (first === undefined) return [];
  const formats = FORMATTER.test(name);
  if (TRANSLATOR.test(name) || (formats && isStringLike(unwrap(first)))) {
    return node.arguments.flatMap(interpolatedValues);
  }
  return formats ? [first] : [];
}

interface RawValue {
  readonly kind: RawKind;
  readonly node: ts.Node;
}

function findRawValue(root: ts.Node): RawValue | undefined {
  const queue: ts.Node[] = [root];
  let weak: RawValue | undefined;
  let budget = 64; // keeps long conditional chains linear overall
  for (const candidate of queue) {
    if (budget-- === 0) break;
    const node = unwrap(candidate);
    const kind = classifyNode(node);
    if (kind === STRONG) return { kind, node };
    if (kind === WEAK) weak ??= { kind, node };
    for (const source of passedThrough(node)) queue.push(source);
  }
  return weak;
}

/* ----------------------------------------------------------- copy rebuilding */

const ENTITIES: Readonly<Record<string, string>> = {
  times: '×',
  nbsp: ' ',
  amp: '&',
  apos: "'",
  rsquo: '’',
  middot: '·',
  agrave: 'à',
  Agrave: 'À',
  eacute: 'é',
  Eacute: 'É',
  egrave: 'è',
  ecirc: 'ê',
};

// An HTML entity, or a catalogue placeholder: {x}, {{x}}, ${x}, %{x}, {x, number}.
const TOKEN =
  /&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z]{2,8});|[$%]?\{\{?\s{0,8}([A-Za-z_$][\w$.]{0,80})\s{0,8}(?:,[^{}]{0,80})?\}\}?/g;

function decodeEntity(entity: string): string | undefined {
  const body = entity.slice(1, -1);
  if (!body.startsWith('#')) return Object.hasOwn(ENTITIES, body) ? ENTITIES[body] : undefined;
  const hexadecimal = /^#x/i.test(body);
  const code = Number.parseInt(body.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : undefined;
}

function fold(character: string): string {
  if (/[\s\uE000-\uE003]/.test(character)) return ' ';
  if (/[‘’ʼ]/.test(character)) return "'";
  if (/[\u2010\u2011]/.test(character)) return '-';
  if (character === '\u2A2F') return '×';
  // "à" stays distinct from the English article in "a ×2 bonus".
  if (character === 'à' || character === 'À') return 'à';
  return character.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** One line of copy: folded text with, for each unit, its original form and source offset. */
class Line {
  text = '';
  readonly shown: string[] = [];
  readonly offsets: number[] = [];
  private last = '';

  put(folded: string, shown: string, offset: number): void {
    if (folded === '') {
      const index = this.shown.length - 1;
      if (index >= 0) this.shown[index] = `${this.shown[index] ?? ''}${shown}`;
      return;
    }
    if (folded === ' ' && this.last === ' ') return;
    for (let index = 0; index < folded.length; index += 1) {
      this.last = folded.charAt(index);
      this.text += this.last;
      this.shown.push(index === 0 ? shown : '');
      this.offsets.push(offset);
    }
  }

  write(text: string, offsetOf: (index: number) => number): void {
    const plain = (from: number, to: number): void => {
      for (let index = from; index < to; index += 1) {
        const character = text.charAt(index);
        this.put(fold(character), character, offsetOf(index));
      }
    };
    let cursor = 0;
    for (const token of text.matchAll(TOKEN)) {
      const start = token.index ?? 0;
      const end = start + token[0].length;
      plain(cursor, start);
      const placeholder = token[1];
      if (placeholder !== undefined) {
        const [own = '', ...owners] = placeholder.split('.').reverse();
        this.put(classifyName(own, owners) ?? OTHER, `{${placeholder}}`, offsetOf(start));
      } else {
        const decoded = decodeEntity(token[0]);
        if (decoded === undefined) plain(start, end);
        else this.put(fold(decoded), decoded, offsetOf(start));
      }
      cursor = end;
    }
    plain(cursor, text.length);
  }

  /** JSX drops leading and trailing whitespace that contains a line break. */
  writeJsxText(node: ts.JsxText): void {
    const { text } = node;
    const lead = text.length - text.trimStart().length;
    const tail = text.trimEnd().length;
    const from = text.slice(0, lead).includes('\n') ? lead : 0;
    const to = text.slice(tail).includes('\n') ? tail : text.length;
    if (from < to) this.write(text.slice(from, to), (index) => node.pos + from + index);
  }

  writeLiteral(node: ts.LiteralLikeNode): void {
    const start = node.getStart() + 1;
    const closing = ts.isTemplateHead(node) || ts.isTemplateMiddle(node) ? 2 : 1;
    // Escapes change the length; the literal's start is then the best honest location.
    const exact = node.end - closing - start === node.text.length;
    this.write(node.text, (index) => (exact ? start + index : start));
  }

  writeValue(raw: RawValue | undefined, fallback: ts.Node): void {
    const shown = raw ? raw.node.getText().replace(/\s+/g, ' ').slice(0, 60) : '…';
    this.put(raw?.kind ?? OTHER, `{${shown}}`, (raw?.node ?? fallback).getStart());
  }
}

type Task = ts.Node | 'break' | 'edge';

/** Raw value handed to a self-closing component through `value`, e.g. `×<Num value={scale} />`. */
function componentValue(node: ts.JsxSelfClosingElement): RawValue | undefined {
  for (const attribute of node.attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== 'value') continue;
    const { initializer } = attribute;
    if (!initializer || !ts.isJsxExpression(initializer) || !initializer.expression) continue;
    const raw = findRawValue(initializer.expression);
    // A prop alone is legitimate: only an adjacent × makes it a displayed factor.
    return raw && { kind: WEAK, node: raw.node };
  }
  return undefined;
}

/** Rebuilds the lines rooted at `root`; code met on the way is handed back through `defer`. */
function rebuildLines(root: ts.Node, visible: boolean, defer: (visit: Visit) => void): Line[] {
  let line = new Line();
  const lines = [line];
  const tasks: Task[] = [root];
  const schedule = (items: readonly Task[]): void => {
    for (let index = items.length - 1; index >= 0; index -= 1) {
      const item = items[index];
      if (item !== undefined) tasks.push(item);
    }
  };

  for (let task = tasks.pop(); task !== undefined; task = tasks.pop()) {
    if (task === 'break') {
      line = new Line();
      lines.push(line);
      continue;
    }
    if (task === 'edge') {
      line.put(EDGE, '', 0);
      continue;
    }
    const node = unwrap(task);
    if (ts.isJsxText(node)) {
      line.writeJsxText(node);
    } else if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
    ) {
      line.writeLiteral(node);
    } else if (ts.isTemplateExpression(node)) {
      schedule([node.head, ...node.templateSpans.flatMap((span) => [span.expression, span.literal])]);
    } else if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText();
      if (tag === 'style' || tag === 'script') continue;
      defer({ node: node.openingElement.attributes, visible: false });
      const inline = INLINE_TAGS.has(tag) || !/^[a-z][^.]*$/.test(tag);
      // A term opens a new line but stays attached to the definition that follows it.
      const before: Task = inline ? 'edge' : 'break';
      const after: Task = inline || tag === 'dt' ? 'edge' : 'break';
      schedule([before, ...node.children, after]);
    } else if (ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      defer({ node: node.attributes, visible: false });
      if (tag === 'br') line.put(' ', ' ', node.getStart());
      else if (/^[a-z][^.]*$/.test(tag)) schedule(['break']);
      else line.writeValue(componentValue(node), node);
    } else if (ts.isJsxFragment(node)) {
      schedule(node.children);
    } else if (ts.isJsxExpression(node)) {
      if (node.expression) schedule([node.expression]);
    } else if (isConcatenation(node)) {
      schedule(plusOperands(node));
    } else if (ts.isTaggedTemplateExpression(node) && !isMachineTag(node)) {
      schedule([node.template]);
    } else {
      line.writeValue(findRawValue(node), node);
      for (const visit of childVisits(node, visible)) defer(visit);
    }
  }
  return lines;
}

/* ---------------------------------------------------------------- traversal */

function visibleArgument(call: ts.CallExpression | ts.NewExpression): number {
  const name = chainNames(call.expression)[0] ?? '';
  if (TEXT_SINK.test(name)) return 0;
  const first = call.arguments?.[0];
  const setsCopy =
    name === 'setAttribute' &&
    first !== undefined &&
    ts.isStringLiteralLike(first) &&
    COPY_NAME.test(first.text);
  return setsCopy ? 1 : -1;
}

/** Children worth visiting, each with whether its value reaches the player. */
function childVisits(node: ts.Node, visible: boolean): readonly Visit[] {
  const visits: Visit[] = [];
  const add = (child: ts.Node | undefined, shown = false): void => {
    if (child) visits.push({ node: child, visible: shown });
  };
  const addUnlessString = (child: ts.Node): void => {
    if (!ts.isStringLiteralLike(unwrap(child))) add(child);
  };

  if (isPlus(node)) {
    for (const operand of plusOperands(node)) add(operand);
  } else if (ts.isBinaryExpression(node)) {
    const { left, right } = node;
    switch (node.operatorToken.kind) {
      case ts.SyntaxKind.AmpersandAmpersandToken:
      case ts.SyntaxKind.CommaToken:
        add(left);
        add(right, visible);
        break;
      case ts.SyntaxKind.BarBarToken:
      case ts.SyntaxKind.QuestionQuestionToken:
        add(left, visible);
        add(right, visible);
        break;
      case ts.SyntaxKind.EqualsEqualsToken:
      case ts.SyntaxKind.EqualsEqualsEqualsToken:
      case ts.SyntaxKind.ExclamationEqualsToken:
      case ts.SyntaxKind.ExclamationEqualsEqualsToken:
        addUnlessString(left);
        addUnlessString(right);
        break;
      case ts.SyntaxKind.EqualsToken:
      case ts.SyntaxKind.PlusEqualsToken:
        add(left);
        add(right, ts.isPropertyAccessExpression(left) && COPY_NAME.test(left.name.text));
        break;
      default:
        add(left);
        add(right);
    }
  } else if (ts.isConditionalExpression(node)) {
    add(node.condition);
    add(node.whenTrue, visible);
    add(node.whenFalse, visible);
  } else if (isWrapper(node)) {
    add(node.expression, visible);
  } else if (ts.isArrowFunction(node)) {
    for (const parameter of node.parameters) add(parameter);
    add(node.body, visible && !ts.isBlock(node.body));
  } else if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
    const names = chainNames(node.expression);
    if (DIAGNOSTIC_ROOT.test(names.at(-1) ?? '') || BUILT_IN_ERROR.test(names[0] ?? '')) return [];
    const shownIndex = visibleArgument(node);
    add(node.expression);
    node.arguments?.forEach((argument, index) => add(argument, index === shownIndex));
  } else if (ts.isPropertyAssignment(node)) {
    const { name } = node;
    add(name);
    const named = ts.isIdentifier(name) || ts.isStringLiteralLike(name);
    add(node.initializer, named && COPY_NAME.test(name.text));
  } else if (ts.isVariableDeclaration(node)) {
    add(node.name);
    add(node.initializer, ts.isIdentifier(node.name) && COPY_NAME.test(node.name.text));
  } else if (ts.isJsxAttribute(node)) {
    const name = node.name.getText();
    const copy = COPY_NAME.test(name);
    if (copy || !INERT_ATTRIBUTE.test(name)) add(node.initializer, copy);
  } else if (ts.isCaseClause(node)) {
    addUnlessString(node.expression);
    for (const statement of node.statements) add(statement);
  } else if (ts.isTaggedTemplateExpression(node)) {
    if (!isMachineTag(node)) add(node.template);
  } else {
    ts.forEachChild(node, (child) => add(child));
  }
  return visits;
}

/* -------------------------------------------------------------------- rules */

/** True when × belongs to the value itself (`×{v}`, `{v}×`) and not to a product (`{a} × {v}`). */
function isFactor(before: string, after: string): boolean {
  const lead = /(?:×([ \uE000]*)|(?<![\w@])x\uE000*)$/.exec(before);
  if (lead) {
    const outer = before.slice(0, lead.index);
    const product = lead[1]?.includes(' ')
      ? /[\d)\uE001-\uE003](?: ?[a-z%]{1,3})? $/
      : /[\d)\uE001-\uE003]$/;
    if (!product.test(outer)) return true;
  }
  const trail = /^(?:([ \uE000]*)×|\uE000*x(?!\w|\.\w))/.exec(after);
  if (!trail) return false;
  const outer = after.slice(trail[0].length);
  const product = trail[1]?.includes(' ') ? /^ [\d(\uE001-\uE003]/ : /^[\d(\uE001-\uE003]/;
  return !product.test(outer);
}

/** True when the words of the same clause give the factor at [from, to) another meaning. */
function hasOtherMeaning(text: string, from: number, to: number, allowMotion: boolean): boolean {
  const before = text.slice(Math.max(0, from - 48), from).split(/[;!?]|[.,] /).at(-1) ?? '';
  const after = text.slice(to, to + 32).split(/[;:!?]|[.,] |\uE000{2}/)[0] ?? '';
  const clause = `${before} | ${after}`;
  return (
    !CLOCK_CONTEXT.test(before) &&
    (MULTIPLIER_CONTEXT.test(clause) || (allowMotion && MOTION_CONTEXT.test(clause)))
  );
}

/** Keys, routes and slugs; a lone capitalised word is still copy. */
const isSlug = (shown: string): boolean =>
  /^[\w$.:/#@{}…?=&%+~-]+$/.test(shown) && !/^[A-Z][a-z]+(?:-[a-z]+)?$/.test(shown);

const isMachineText = (shown: string): boolean =>
  /=|\w\(|:\/\/|@\{|\b(?:SELECT|INSERT|UPDATE|DELETE)\b/.test(shown) || shown.endsWith(';');

type Report = (from: number, to: number, reason: Reason) => void;

function inspectLine(line: Line, rendered: boolean, report: Report): void {
  const { text } = line;
  const shown = line.shown.join('').trim();
  if (shown === '' || (!rendered && isSlug(shown))) return;

  for (const pattern of CLOCK_PHRASES) {
    for (const match of text.matchAll(pattern)) {
      const from = match.index ?? 0;
      report(from, from + match[0].length, 'clock-phrase');
    }
  }

  const claimed = new Set<number>(); // last unit of each reported factor, usually its value
  for (const match of text.matchAll(NAMED_FACTOR)) {
    const from = match.index ?? 0;
    const to = from + match[0].length;
    claimed.add(to - 1);
    report(from, to, 'clock-factor');
  }
  for (const match of text.matchAll(AT_FACTOR)) {
    const from = match.index ?? 0;
    const to = from + match[0].length;
    if (claimed.has(to - 1) || hasOtherMeaning(text, from, to, false)) continue;
    claimed.add(to - 1);
    report(from, to, 'clock-factor');
  }

  // Outside known copy slots, a template must read like prose before its values matter.
  const prose = text.includes(' ') && /[a-z]{2}|à/.test(text) && !isMachineText(shown);
  if (!rendered && !prose && !text.includes('×')) return;
  for (const match of text.matchAll(/[\uE001\uE002]/g)) {
    const at = match.index ?? 0;
    if (claimed.has(at)) continue;
    if (match[0] === STRONG) {
      report(at, at + 1, 'raw-clock-value');
    } else if (
      isFactor(text.slice(Math.max(0, at - 64), at), text.slice(at + 1, at + 65)) &&
      !hasOtherMeaning(text, at, at + 1, true)
    ) {
      report(at, at + 1, 'clock-factor');
    }
  }
}

/* -------------------------------------------------------------- entry point */

function parse(fileName: string, source: string): ts.SourceFile {
  const extension = /\.(?:[cm]?([jt])s|([jt])sx)$/i.exec(fileName);
  if (!extension) throw new RangeError(`Unsupported file type: ${fileName}`);
  const typed = (extension[1] ?? extension[2])?.toLowerCase() === 't';
  let kind = ts.ScriptKind.JSX;
  if (typed) kind = extension[2] === undefined ? ts.ScriptKind.TS : ts.ScriptKind.TSX;
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.ES2022, true, kind);
}

/**
 * Reports player-facing mentions of the simulation clock setting in one source file.
 * Pure and deterministic: findings are sorted by position, at most one per position.
 * @throws RangeError when `fileName` has no JavaScript or TypeScript extension, so that an
 *   unsupported file cannot pass as clean.
 */
export function inspectTimeCopy(fileName: string, source: string): readonly Finding[] {
  const file = parse(fileName, source);
  const findings = new Map<number, Finding>();
  const pending: Visit[] = [{ node: file, visible: false }];
  const defer = (visit: Visit): void => {
    pending.push(visit);
  };

  for (let visit = pending.pop(); visit !== undefined; visit = pending.pop()) {
    const { node, visible } = visit;
    if (isInert(node)) continue;
    const rendered = visible || isJsxRoot(node);
    if (!rendered && !isStringLike(node) && !isConcatenation(node)) {
      for (const child of childVisits(node, false)) defer(child);
      continue;
    }
    for (const line of rebuildLines(node, rendered, defer)) {
      inspectLine(line, rendered, (from, to, reason) => {
        const offset = line.offsets[from];
        if (offset === undefined || findings.has(offset)) return;
        const position = file.getLineAndCharacterOfPosition(offset);
        findings.set(offset, {
          line: position.line + 1,
          column: position.character + 1,
          reason,
          sample: line.shown.slice(Math.max(0, from - 24), to + 24).join('').trim(),
        });
      });
    }
  }

  return [...findings].sort(([left], [right]) => left - right).map(([, finding]) => finding);
}
