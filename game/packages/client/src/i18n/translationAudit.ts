/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/**
 * Build-time audit of user-facing literals that bypass localisation.
 *
 * Purely syntactic: it parses one module at a time, never resolves types, never
 * opens a file and never looks at the translation catalogues. A literal is
 * reported only when the syntax itself proves that it reaches the user.
 *
 * A reviewed exception is written `i18n-reviewed: <reason>` in a comment, either
 * on the line of the literal or alone on the line just above it.
 */
import ts from 'typescript';

export type Finding = {
  /** 1-based line of the first visible character of the literal. */
  line: number;
  /** 1-based column, in UTF-16 units, of that same character. */
  column: number;
  /** Decoded, single-line excerpt of at most `MAX_EXCERPT_LENGTH` characters. */
  text: string;
  kind: 'child' | 'attribute' | 'display';
};

export type AuditedModule = {
  readonly fileName: string;
  readonly source: string;
};

export const MAX_EXCERPT_LENGTH = 80;

type Candidate = {
  readonly kind: Finding['kind'];
  readonly text: string;
  readonly position: number;
};

type LiteralPiece =
  | ts.StringLiteral
  | ts.NoSubstitutionTemplateLiteral
  | ts.TemplateHead
  | ts.TemplateMiddle
  | ts.TemplateTail;

type SourceComment = {
  readonly start: number;
  readonly text: string;
};

const AUDITED_ATTRIBUTES: ReadonlySet<string> = new Set([
  'alt',
  'aria-label',
  'placeholder',
  'title',
]);

const NATIVE_DIALOGS: ReadonlySet<string> = new Set(['alert', 'confirm', 'prompt']);
const GLOBAL_OBJECTS: ReadonlySet<string> = new Set(['globalThis', 'self', 'window']);

/** Elements whose children are key names or code rather than prose. */
const VERBATIM_TAGS: ReadonlySet<string> = new Set(['kbd', 'script', 'style']);

const HTML_ISLAND_TAG = 'foreignObject';

/** Containers proving that markup is SVG, even in a fragment without `<svg>`. */
const SVG_BOUNDARY_TAGS: ReadonlySet<string> = new Set([
  HTML_ISLAND_TAG,
  'clipPath',
  'defs',
  'g',
  'marker',
  'mask',
  'pattern',
  'svg',
  'symbol',
  'text',
  'textPath',
  'tspan',
]);

// ---------------------------------------------------------------------------
// Public interface
// ---------------------------------------------------------------------------

/** Lists the unlocalised user-facing literals of one module, in source order. */
export function findUntranslated(source: string, fileName: string): Finding[] {
  const sourceFile = parseModule(source, fileName);
  const reviewedLines = collectReviewedLines(sourceFile);

  return collectCandidates(sourceFile)
    .map((candidate) => toFinding(candidate, sourceFile))
    .filter((finding) => isSpeech(finding.text) && !reviewedLines.has(finding.line))
    .map((finding) => ({ ...finding, text: toExcerpt(finding.text) }))
    .sort(compareFindings);
}

/** Renders one finding as a clickable, single-line diagnostic. */
export function formatFinding(finding: Finding, fileName: string): string {
  const { line, column, kind, text } = finding;
  return `${fileName}:${line}:${column} [${kind}] ${JSON.stringify(text)}`;
}

/**
 * Audits only the modules supplied by the caller, which is how a code base opts
 * in progressively. Diagnostics are sorted by file name, then by position.
 */
export function auditModules(modules: readonly AuditedModule[]): string[] {
  return [...modules]
    .sort((left, right) => compareText(left.fileName, right.fileName))
    .flatMap(({ source, fileName }) =>
      findUntranslated(source, fileName).map((finding) => formatFinding(finding, fileName)),
    );
}

// ---------------------------------------------------------------------------
// Parsing and traversal
// ---------------------------------------------------------------------------

function parseModule(source: string, fileName: string): ts.SourceFile {
  return ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.ES2022,
    /* setParentNodes */ true,
    scriptKindOf(fileName),
  );
}

/** Plain `.ts` must not be read as TSX: `<T>value` is a type assertion there. */
function scriptKindOf(fileName: string): ts.ScriptKind {
  if (/\.[cm]?ts$/i.test(fileName)) return ts.ScriptKind.TS;
  if (/\.(?:[cm]?js|jsx)$/i.test(fileName)) return ts.ScriptKind.JSX;
  return ts.ScriptKind.TSX;
}

function visitNodes(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => {
    visitNodes(child, visit);
  });
}

function collectCandidates(sourceFile: ts.SourceFile): Candidate[] {
  const localNames = collectLocalNames(sourceFile);
  const candidates: Candidate[] = [];
  visitNodes(sourceFile, (node) => {
    candidates.push(...candidatesAt(node, sourceFile, localNames));
  });
  return candidates;
}

function candidatesAt(
  node: ts.Node,
  sourceFile: ts.SourceFile,
  localNames: ReadonlySet<string>,
): readonly Candidate[] {
  if (ts.isJsxText(node)) return textCandidates(node, sourceFile);
  if (ts.isJsxExpression(node)) return childExpressionCandidates(node, sourceFile);
  if (ts.isJsxAttribute(node)) return attributeCandidates(node, sourceFile);
  return displayedExpressions(node, localNames).flatMap((expression) =>
    expressionCandidates(expression, 'display', sourceFile),
  );
}

// ---------------------------------------------------------------------------
// JSX children and attributes
// ---------------------------------------------------------------------------

function textCandidates(node: ts.JsxText, sourceFile: ts.SourceFile): readonly Candidate[] {
  if (isMutedChild(node, sourceFile)) return [];
  return [
    {
      kind: 'child',
      text: decodeEntities(node.text),
      position: firstVisiblePosition(sourceFile.text, node.pos, node.end),
    },
  ];
}

function childExpressionCandidates(
  node: ts.JsxExpression,
  sourceFile: ts.SourceFile,
): readonly Candidate[] {
  const isChild = ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent);
  if (!isChild || node.expression === undefined || isMutedChild(node, sourceFile)) return [];
  return expressionCandidates(node.expression, 'child', sourceFile);
}

function attributeCandidates(
  node: ts.JsxAttribute,
  sourceFile: ts.SourceFile,
): readonly Candidate[] {
  const { initializer } = node;
  if (initializer === undefined) return [];
  if (!AUDITED_ATTRIBUTES.has(node.name.getText(sourceFile))) return [];
  if (isInsideSvg(node, sourceFile)) return [];

  if (ts.isStringLiteral(initializer)) {
    const candidate = pieceCandidate(initializer, 'attribute', sourceFile);
    return [{ ...candidate, text: decodeEntities(candidate.text) }];
  }
  if (ts.isJsxExpression(initializer) && initializer.expression !== undefined) {
    return expressionCandidates(initializer.expression, 'attribute', sourceFile);
  }
  return [];
}

function isMutedChild(node: ts.Node, sourceFile: ts.SourceFile): boolean {
  return (
    nearestTag(node, VERBATIM_TAGS, sourceFile) !== undefined || isInsideSvg(node, sourceFile)
  );
}

function isInsideSvg(node: ts.Node, sourceFile: ts.SourceFile): boolean {
  const boundary = nearestTag(node, SVG_BOUNDARY_TAGS, sourceFile);
  return boundary !== undefined && boundary !== HTML_ISLAND_TAG;
}

function nearestTag(
  node: ts.Node,
  tags: ReadonlySet<string>,
  sourceFile: ts.SourceFile,
): string | undefined {
  for (let current: ts.Node | undefined = node; current !== undefined; current = current.parent) {
    const tag = tagNameOf(current, sourceFile);
    if (tag !== undefined && tags.has(tag)) return tag;
  }
  return undefined;
}

function tagNameOf(node: ts.Node, sourceFile: ts.SourceFile): string | undefined {
  if (ts.isJsxElement(node)) return node.openingElement.tagName.getText(sourceFile);
  if (ts.isJsxSelfClosingElement(node)) return node.tagName.getText(sourceFile);
  return undefined;
}

// ---------------------------------------------------------------------------
// Direct display: native dialogs and the document title
// ---------------------------------------------------------------------------

function displayedExpressions(
  node: ts.Node,
  localNames: ReadonlySet<string>,
): readonly ts.Expression[] {
  if (ts.isCallExpression(node)) {
    return isNativeDialog(node.expression, localNames) ? node.arguments : [];
  }
  if (ts.isBinaryExpression(node)) {
    const isAssignment = node.operatorToken.kind === ts.SyntaxKind.EqualsToken;
    return isAssignment && isDocumentTitle(node.left, localNames) ? [node.right] : [];
  }
  return [];
}

function isNativeDialog(callee: ts.Expression, localNames: ReadonlySet<string>): boolean {
  if (ts.isIdentifier(callee)) {
    return NATIVE_DIALOGS.has(callee.text) && !localNames.has(callee.text);
  }
  return (
    ts.isPropertyAccessExpression(callee) &&
    isGlobalObject(callee.expression) &&
    NATIVE_DIALOGS.has(callee.name.text)
  );
}

function isDocumentTitle(target: ts.Expression, localNames: ReadonlySet<string>): boolean {
  return (
    ts.isPropertyAccessExpression(target) &&
    target.name.text === 'title' &&
    isGlobalDocument(target.expression, localNames)
  );
}

function isGlobalDocument(node: ts.Expression, localNames: ReadonlySet<string>): boolean {
  if (ts.isIdentifier(node)) return node.text === 'document' && !localNames.has('document');
  return (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === 'document' &&
    isGlobalObject(node.expression)
  );
}

function isGlobalObject(node: ts.Expression): boolean {
  return ts.isIdentifier(node) && GLOBAL_OBJECTS.has(node.text);
}

/**
 * Names bound anywhere in the module. A module declaring its own `confirm` is
 * assumed to call that one: missing a dialog beats flagging a domain function.
 */
function collectLocalNames(sourceFile: ts.SourceFile): ReadonlySet<string> {
  const names = new Set<string>();
  visitNodes(sourceFile, (node) => {
    const name = boundName(node);
    if (name !== undefined && ts.isIdentifier(name)) names.add(name.text);
  });
  return names;
}

function boundName(node: ts.Node): ts.Node | undefined {
  if (ts.isParameter(node)) return isSignatureOnly(node.parent) ? undefined : node.name;
  if (
    ts.isVariableDeclaration(node) ||
    ts.isBindingElement(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isImportClause(node) ||
    ts.isImportSpecifier(node) ||
    ts.isNamespaceImport(node)
  ) {
    return node.name;
  }
  return undefined;
}

/** Parameters of a type signature name nothing at runtime. */
function isSignatureOnly(node: ts.Node): boolean {
  return (
    ts.isFunctionTypeNode(node) ||
    ts.isMethodSignature(node) ||
    ts.isCallSignatureDeclaration(node)
  );
}

// ---------------------------------------------------------------------------
// Literals an expression can evaluate to
// ---------------------------------------------------------------------------

function expressionCandidates(
  expression: ts.Expression,
  kind: Finding['kind'],
  sourceFile: ts.SourceFile,
): readonly Candidate[] {
  return literalPieces(expression).map((piece) => pieceCandidate(piece, kind, sourceFile));
}

function pieceCandidate(
  piece: LiteralPiece,
  kind: Finding['kind'],
  sourceFile: ts.SourceFile,
): Candidate {
  // Every piece opens with a one-character delimiter: a quote, a backtick or `}`.
  const contentStart = piece.getStart(sourceFile) + 1;
  return {
    kind,
    text: piece.text,
    position: firstVisiblePosition(sourceFile.text, contentStart, piece.end),
  };
}

/**
 * Follows only the operands whose value is the value of the expression. Tests,
 * comparisons, call arguments and nested JSX are deliberately left out; the
 * main traversal reaches nested JSX by itself.
 */
function literalPieces(expression: ts.Expression): readonly LiteralPiece[] {
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
    return [expression];
  }
  if (ts.isTemplateExpression(expression)) return templatePieces(expression);
  if (ts.isConditionalExpression(expression)) {
    return [...literalPieces(expression.whenTrue), ...literalPieces(expression.whenFalse)];
  }
  if (ts.isBinaryExpression(expression)) return binaryPieces(expression);
  if (ts.isArrayLiteralExpression(expression)) return expression.elements.flatMap(literalPieces);
  if (isTransparentWrapper(expression)) return literalPieces(expression.expression);
  return [];
}

function templatePieces(expression: ts.TemplateExpression): readonly LiteralPiece[] {
  return [
    expression.head,
    ...expression.templateSpans.flatMap((span) => [
      ...literalPieces(span.expression),
      span.literal,
    ]),
  ];
}

function binaryPieces(expression: ts.BinaryExpression): readonly LiteralPiece[] {
  switch (expression.operatorToken.kind) {
    case ts.SyntaxKind.PlusToken:
    case ts.SyntaxKind.BarBarToken:
    case ts.SyntaxKind.QuestionQuestionToken:
      return [...literalPieces(expression.left), ...literalPieces(expression.right)];
    case ts.SyntaxKind.AmpersandAmpersandToken:
    case ts.SyntaxKind.CommaToken:
      return literalPieces(expression.right);
    default:
      return [];
  }
}

function isTransparentWrapper(
  expression: ts.Expression,
): expression is
  | ts.ParenthesizedExpression
  | ts.AsExpression
  | ts.SatisfiesExpression
  | ts.NonNullExpression
  | ts.TypeAssertion {
  return (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isNonNullExpression(expression) ||
    ts.isTypeAssertionExpression(expression)
  );
}

// ---------------------------------------------------------------------------
// Speech versus symbols, numbers and key names
// ---------------------------------------------------------------------------

/** Latin letters only: emoji, arrows, Greek symbols and `ℹ` are not words. */
const WORDS = /(?:(?=\p{L})\p{Script=Latin})+(?:['’](?:(?=\p{L})\p{Script=Latin})+)*/gu;

const MODIFIER_KEY = /^(?:altgr|alt|cmd|ctrl|fn|maj|meta|shift)$/iu;

/** Key names that cannot be mistaken for a label such as "Delete" or "Home". */
const UNAMBIGUOUS_KEY =
  /^(?:altgr|alt|cmd|ctrl|échap|esc|fn|f(?:[1-9]|1\d|2[0-4])|pgdn|pgup|suppr|wasd|zqsd)$/iu;

/** Names accepted as keys only next to a modifier, as in "Ctrl + Enter". */
const COMBINED_KEY =
  /^(?:.|backspace|del|delete|down|end|enter|entrée|escape|espace|home|insert|left|pagedown|pageup|return|right|space|tab|up)$/iu;

function isSpeech(text: string): boolean {
  return wordsOf(text).some(isSpokenWord) && !isKeycap(text);
}

function wordsOf(text: string): readonly string[] {
  return text.match(WORDS) ?? [];
}

/** A lone letter is a key, a unit or an initial, except the French word "à". */
function isSpokenWord(word: string): boolean {
  return word.length > 1 || /^[àÀ]$/u.test(word);
}

function isKeycap(text: string): boolean {
  const keys = text.split('+').map((key) => key.trim());
  if (keys.length === 1) return UNAMBIGUOUS_KEY.test(text);
  return keys.some((key) => MODIFIER_KEY.test(key)) && keys.every(isCombinableKey);
}

function isCombinableKey(key: string): boolean {
  return MODIFIER_KEY.test(key) || UNAMBIGUOUS_KEY.test(key) || COMBINED_KEY.test(key);
}

// ---------------------------------------------------------------------------
// Reviewed exceptions
// ---------------------------------------------------------------------------

const REVIEW_MARKER = 'i18n-reviewed:';
const REVIEW_COMMENT = /^\s*\**\s*i18n-reviewed:([\s\S]*)$/;
const MIN_REASON_WORDS = 2;
const COMMENTS = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g;

function collectReviewedLines(sourceFile: ts.SourceFile): ReadonlySet<number> {
  const lines = new Set<number>();
  if (!sourceFile.text.includes(REVIEW_MARKER)) return lines;

  visitTokens(sourceFile, sourceFile, (token) => {
    for (const comment of commentsBefore(token, sourceFile)) {
      if (hasReviewReason(comment)) lines.add(coveredLine(comment, sourceFile));
    }
  });
  return lines;
}

function visitTokens(
  node: ts.Node,
  sourceFile: ts.SourceFile,
  visit: (token: ts.Node) => void,
): void {
  // JSDoc nodes repeat text already present in the trivia of the next token.
  const children = node.getChildren(sourceFile).filter((child) => !ts.isJSDoc(child));
  if (children.length === 0) {
    visit(node);
    return;
  }
  for (const child of children) visitTokens(child, sourceFile, visit);
}

/**
 * Reads comments from the trivia preceding a token, so that a marker quoted in a
 * string or displayed as JSX text can never silence a finding.
 */
function commentsBefore(token: ts.Node, sourceFile: ts.SourceFile): readonly SourceComment[] {
  if (ts.isJsxText(token)) return [];
  const trivia = sourceFile.text.slice(token.pos, token.getStart(sourceFile));
  return Array.from(trivia.matchAll(COMMENTS), (match) => ({
    start: token.pos + (match.index ?? 0),
    text: match[0],
  }));
}

function hasReviewReason(comment: SourceComment): boolean {
  const body = comment.text.startsWith('/*')
    ? comment.text.slice(2, -2)
    : comment.text.slice(2);
  const reason = REVIEW_COMMENT.exec(body)?.[1] ?? '';
  return wordsOf(reason).length >= MIN_REASON_WORDS;
}

/** A comment alone on its line covers the next one; otherwise it covers its own. */
function coveredLine(comment: SourceComment, sourceFile: ts.SourceFile): number {
  const { text } = sourceFile;
  const end = comment.start + comment.text.length;
  const startLine = lineAndColumn(comment.start, sourceFile).line;
  const endLine = lineAndColumn(end, sourceFile).line;

  const lineStart = sourceFile.getPositionOfLineAndCharacter(startLine - 1, 0);
  const newline = text.indexOf('\n', end);
  const lineEnd = newline === -1 ? text.length : newline;

  // The braces of `{/* … */}` belong to the comment, not to the code around it.
  const hasCodeBefore = !/^\s*\{?\s*$/.test(text.slice(lineStart, comment.start));
  const hasCodeAfter = !/^\s*\}?\s*$/.test(text.slice(end, lineEnd));

  if (hasCodeBefore) return startLine;
  return hasCodeAfter ? endLine : endLine + 1;
}

// ---------------------------------------------------------------------------
// Positions, excerpts and ordering
// ---------------------------------------------------------------------------

function toFinding(candidate: Candidate, sourceFile: ts.SourceFile): Finding {
  return {
    ...lineAndColumn(candidate.position, sourceFile),
    text: toSingleLine(candidate.text),
    kind: candidate.kind,
  };
}

function lineAndColumn(
  position: number,
  sourceFile: ts.SourceFile,
): Pick<Finding, 'line' | 'column'> {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(position);
  return { line: line + 1, column: character + 1 };
}

function firstVisiblePosition(source: string, start: number, end: number): number {
  let position = start;
  while (position < end && /\s/.test(source.charAt(position))) position += 1;
  return position;
}

function toSingleLine(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\s\p{Cc}]+/gu, ' ')
    .trim();
}

/** Cuts on code points so that a truncated emoji never leaves half a character. */
function toExcerpt(text: string): string {
  const characters = Array.from(text);
  if (characters.length <= MAX_EXCERPT_LENGTH) return text;
  return `${characters
    .slice(0, MAX_EXCERPT_LENGTH - 1)
    .join('')
    .trimEnd()}…`;
}

function compareFindings(left: Finding, right: Finding): number {
  return left.line - right.line || left.column - right.column;
}

/** Locale-independent, so that diagnostics are identical on every machine. */
function compareText(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

// ---------------------------------------------------------------------------
// JSX character references
// ---------------------------------------------------------------------------

/**
 * The parser keeps `&eacute;` undecoded and exposes no public decoder. Each run
 * lists the names of consecutive code points, starting at the given one.
 */
const ENTITY_RUNS: readonly (readonly [start: number, names: string])[] = [
  [0x22, 'quot'],
  [0x26, 'amp apos'],
  [0x3c, 'lt'],
  [0x3e, 'gt'],
  [0xa0, 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr'],
  [0xb0, 'deg plusmn sup2 sup3 acute micro para middot'],
  [0xb8, 'cedil sup1 ordm raquo frac14 frac12 frac34 iquest'],
  [0xc0, 'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil'],
  [0xc8, 'Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml'],
  [0xd0, 'ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times'],
  [0xd8, 'Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig'],
  [0xe0, 'agrave aacute acirc atilde auml aring aelig ccedil'],
  [0xe8, 'egrave eacute ecirc euml igrave iacute icirc iuml'],
  [0xf0, 'eth ntilde ograve oacute ocirc otilde ouml divide'],
  [0xf8, 'oslash ugrave uacute ucirc uuml yacute thorn yuml'],
  [0x152, 'OElig oelig'],
  [0x160, 'Scaron scaron'],
  [0x178, 'Yuml'],
  [0x192, 'fnof'],
  [0x2c6, 'circ'],
  [0x2dc, 'tilde'],
  [0x391, 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho'],
  [0x3a3, 'Sigma Tau Upsilon Phi Chi Psi Omega'],
  [0x3b1, 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho'],
  [0x3c2, 'sigmaf sigma tau upsilon phi chi psi omega'],
  [0x3d1, 'thetasym upsih'],
  [0x3d6, 'piv'],
  [0x2002, 'ensp emsp'],
  [0x2009, 'thinsp'],
  [0x200c, 'zwnj zwj lrm rlm'],
  [0x2013, 'ndash mdash'],
  [0x2018, 'lsquo rsquo sbquo'],
  [0x201c, 'ldquo rdquo bdquo'],
  [0x2020, 'dagger Dagger bull'],
  [0x2026, 'hellip'],
  [0x2030, 'permil'],
  [0x2032, 'prime Prime'],
  [0x2039, 'lsaquo rsaquo'],
  [0x203e, 'oline'],
  [0x2044, 'frasl'],
  [0x20ac, 'euro'],
  [0x2111, 'image'],
  [0x2118, 'weierp'],
  [0x211c, 'real'],
  [0x2122, 'trade'],
  [0x2135, 'alefsym'],
  [0x2190, 'larr uarr rarr darr harr'],
  [0x21b5, 'crarr'],
  [0x21d0, 'lArr uArr rArr dArr hArr'],
  [0x2200, 'forall'],
  [0x2202, 'part exist'],
  [0x2205, 'empty'],
  [0x2207, 'nabla isin notin'],
  [0x220b, 'ni'],
  [0x220f, 'prod'],
  [0x2211, 'sum minus'],
  [0x2217, 'lowast'],
  [0x221a, 'radic'],
  [0x221d, 'prop infin'],
  [0x2220, 'ang'],
  [0x2227, 'and or cap cup int'],
  [0x2234, 'there4'],
  [0x223c, 'sim'],
  [0x2245, 'cong'],
  [0x2248, 'asymp'],
  [0x2260, 'ne equiv'],
  [0x2264, 'le ge'],
  [0x2282, 'sub sup nsub'],
  [0x2286, 'sube supe'],
  [0x2295, 'oplus'],
  [0x2297, 'otimes'],
  [0x22a5, 'perp'],
  [0x22c5, 'sdot'],
  [0x2308, 'lceil rceil lfloor rfloor'],
  [0x2329, 'lang rang'],
  [0x25ca, 'loz'],
  [0x2660, 'spades'],
  [0x2663, 'clubs'],
  [0x2665, 'hearts diams'],
];

const ENTITY_CODE_POINTS: ReadonlyMap<string, number> = new Map(
  ENTITY_RUNS.flatMap(([start, names]) =>
    names.split(' ').map((name, offset): [string, number] => [name, start + offset]),
  ),
);

const MAX_CODE_POINT = 0x10ffff;

/** Decodes as JSX does; an unknown reference is displayed as written, so kept. */
function decodeEntities(text: string): string {
  return text.replace(
    /&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi,
    (reference: string, decimal?: string, hexadecimal?: string, name?: string): string => {
      const codePoint = referencedCodePoint(decimal, hexadecimal, name);
      return codePoint === undefined || codePoint > MAX_CODE_POINT
        ? reference
        : String.fromCodePoint(codePoint);
    },
  );
}

function referencedCodePoint(
  decimal: string | undefined,
  hexadecimal: string | undefined,
  name: string | undefined,
): number | undefined {
  if (decimal !== undefined) return Number.parseInt(decimal, 10);
  if (hexadecimal !== undefined) return Number.parseInt(hexadecimal, 16);
  return name === undefined ? undefined : ENTITY_CODE_POINTS.get(name);
}
