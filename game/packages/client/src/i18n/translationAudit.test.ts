/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { describe, expect, it } from 'vitest';

import {
  MAX_EXCERPT_LENGTH,
  auditModules,
  findUntranslated,
  formatFinding,
} from './translationAudit.js';

const lines = (...content: readonly string[]): string => content.join('\n');

const textsIn = (source: string, fileName = 'Sample.tsx'): string[] =>
  findUntranslated(source, fileName).map((finding) => finding.text);

describe('JSX children', () => {
  it('reports the position of the first visible character', () => {
    expect(findUntranslated('const a = <p>Bonjour</p>;', 'Sample.tsx')).toEqual([
      { line: 1, column: 14, text: 'Bonjour', kind: 'child' },
    ]);
  });

  it('reports multiline text once, on the line where it starts', () => {
    const source = lines(
      'const a = (',
      '  <p>',
      '    Bonjour',
      '    capitaine',
      '  </p>',
      ');',
    );
    expect(findUntranslated(source, 'Sample.tsx')).toEqual([
      { line: 3, column: 5, text: 'Bonjour capitaine', kind: 'child' },
    ]);
  });

  it('counts lines correctly with Windows line endings', () => {
    const source = 'const a = (\r\n  <p>\r\n    Hello\r\n  </p>\r\n);';
    expect(findUntranslated(source, 'Sample.tsx')).toEqual([
      { line: 3, column: 5, text: 'Hello', kind: 'child' },
    ]);
  });

  it('reports ternary branches but not the comparison that selects them', () => {
    const source = '<p>{status === "open" ? "Ouvert" : "Fermé"}</p>;';
    expect(textsIn(source)).toEqual(['Ouvert', 'Fermé']);
  });

  it('reports each spoken piece of a template, including nested branches', () => {
    const source = '<p>{`Bonjour ${name}, encore ${n > 1 ? "des jours" : "un jour"} ici`}</p>;';
    expect(textsIn(source)).toEqual(['Bonjour', ', encore', 'des jours', 'un jour', 'ici']);
  });

  it('positions a template piece after its closing brace', () => {
    expect(findUntranslated('<p>{`${n} jours`}</p>;', 'Sample.tsx')).toEqual([
      { line: 1, column: 11, text: 'jours', kind: 'child' },
    ]);
  });

  it('follows logical operators, concatenation, arrays and type wrappers', () => {
    const source = lines(
      '<p>',
      '  {open && "Ouvert"}',
      '  {label ?? "Sans nom"}',
      '  {"Total : " + total}',
      '  {["Un", <b key="second">Deux</b>]}',
      '  {("Trois" as string)!}',
      '</p>;',
    );
    expect(textsIn(source)).toEqual(['Ouvert', 'Sans nom', 'Total :', 'Un', 'Deux', 'Trois']);
  });

  it('separates prose from the expressions mixed with it', () => {
    const source = '<p>Vous avez {count} {unit === "crate" ? icon : other} en soute</p>;';
    expect(textsIn(source)).toEqual(['Vous avez', 'en soute']);
  });

  it('reports text in fragments', () => {
    expect(textsIn('<>Hello</>;')).toEqual(['Hello']);
  });
});

describe('attributes', () => {
  it.each(['title', 'alt', 'aria-label', 'placeholder'])('reports %s', (name) => {
    expect(findUntranslated(`<input ${name}="Quantité" />;`, 'Sample.tsx')).toEqual([
      { line: 1, column: 10 + name.length, text: 'Quantité', kind: 'attribute' },
    ]);
  });

  it('locates each branch of a multiline title', () => {
    const source = lines(
      'const a = (',
      '  <button',
      '    title={',
      '      busy',
      '        ? "Patientez"',
      '        : "Vendre"',
      '    }',
      '    aria-label="Vendre le lot"',
      '  />',
      ');',
    );
    expect(findUntranslated(source, 'Sample.tsx')).toEqual([
      { line: 5, column: 12, text: 'Patientez', kind: 'attribute' },
      { line: 6, column: 12, text: 'Vendre', kind: 'attribute' },
      { line: 8, column: 17, text: 'Vendre le lot', kind: 'attribute' },
    ]);
  });

  it('flattens a title that spans several lines', () => {
    expect(textsIn('<p title="Première\n    ligne" />;')).toEqual(['Première ligne']);
  });

  it('ignores technical attributes, empty values and variables', () => {
    const source = lines(
      '<input',
      '  id="order-form"',
      '  className="panel wide"',
      '  data-title="Internal label"',
      '  data-testid="sell button"',
      '  type="text"',
      '  name="quantity"',
      '  aria-labelledby="order heading"',
      '  alt=""',
      '  title={label}',
      '  placeholder={t("bourse.quantity")}',
      '/>;',
    );
    expect(textsIn(source)).toEqual([]);
  });
});

describe('escaped text', () => {
  it.each([
    ['<p>&Eacute;quipage</p>;', 'Équipage'],
    ['<p>&#201;tage</p>;', 'Étage'],
    ['<p>&#xC9;tage</p>;', 'Étage'],
    ['<p>{"\\u00c9quipage"}</p>;', 'Équipage'],
    ["<p>{'L\\'or'}</p>;", "L'or"],
    ['<p title="Fin&nbsp;: &quot;Zemi&quot;" />;', 'Fin : "Zemi"'],
    ['<p>E\u0301quipage</p>;', 'Équipage'],
  ])('decodes %s', (source, expected) => {
    expect(textsIn(source)).toEqual([expected]);
  });

  it('does not mistake an entity name for a word', () => {
    expect(textsIn('<p title="&times;">&nbsp;&rarr;&hellip;&alpha;</p>;')).toEqual([]);
  });

  it('keeps an entity written in a JavaScript string, where it is displayed raw', () => {
    expect(textsIn('<p>{"&nbsp;"}</p>;')).toEqual(['&nbsp;']);
  });

  it('tolerates a reference outside the Unicode range', () => {
    expect(textsIn('<p>&#x110000;</p>;')).toEqual([]);
  });
});

describe('non-speech text', () => {
  it.each([
    '42',
    '1 234,50 %',
    '×2',
    '12 h 30',
    '★',
    '→',
    '—',
    '🚀',
    '1️⃣',
    'ℹ️',
    'A',
    'W / A / S / D',
    'Esc',
    'Ctrl + S',
    'Shift+Tab',
    'Alt+F4',
  ])('ignores %s', (text) => {
    expect(textsIn(`<p title="${text}">${text}</p>;`)).toEqual([]);
  });

  it.each(['Delete', 'Enter', 'OK', 'à', "I'm", '🚀 Décoller', 'Cargo + Équipage'])(
    'still reports %s',
    (text) => {
      expect(textsIn(`<p>${text}</p>;`)).toEqual([text]);
    },
  );

  it('ignores the content of kbd but not its accessible description', () => {
    expect(textsIn('<kbd title="Valider">{mac ? "Return" : "Enter"}</kbd>;')).toEqual(['Valider']);
  });
});

describe('code that is not user-facing', () => {
  it('ignores identifiers, comparisons, keys and translation calls', () => {
    const source = lines(
      'const mode = "advanced mode";',
      'type Side = "buy side" | "sell side";',
      'const a = (',
      '  <p key="first row" className={side === "buy side" ? "is green" : "is red"}>',
      '    {mode}',
      '    {side !== "sell side"}',
      '    {t("bourse.title")}',
      '    {t(side === "buy side" ? "bourse.buy" : "bourse.sell")}',
      '    {labels["sell side"]}',
      '    {msg`Bonjour`}',
      '  </p>',
      ');',
    );
    expect(textsIn(source)).toEqual([]);
  });

  it('ignores words in comments', () => {
    const source = lines(
      '// Bonjour capitaine',
      '<p /* Bonjour */ title={/* Vendre */ label}>',
      '  {/* Bonjour capitaine */}',
      '</p>;',
    );
    expect(textsIn(source)).toEqual([]);
  });

  it('ignores style sheets', () => {
    expect(textsIn('<style>{`.panel { color: red; }`}</style>;')).toEqual([]);
  });

  it('ignores SVG without muting its neighbours', () => {
    const source = lines(
      '<button>',
      '  <svg viewBox="0 0 8 8" aria-label="Carte">',
      '    <title>Carte</title>',
      '    <path d="M0 0h8" />',
      '  </svg>',
      '  Vendre',
      '</button>;',
    );
    expect(textsIn(source)).toEqual(['Vendre']);
  });

  it('recognises an SVG group extracted into its own component', () => {
    expect(textsIn('const Mark = () => <g><text>Nord</text></g>;')).toEqual([]);
  });

  it('audits HTML embedded in SVG', () => {
    const source = '<svg><foreignObject><p>Texte</p></foreignObject></svg>;';
    expect(textsIn(source)).toEqual(['Texte']);
  });
});

describe('component composition', () => {
  it('reaches JSX in props, render functions and callbacks', () => {
    const source = lines(
      '<Panel',
      '  tone="warning tone"',
      '  header={<h2>Cours</h2>}',
      '  footer={() => <Note title="Aide" />}',
      '>',
      '  {rows.map((row) => (',
      '    <Row key={row.id}>Lot {row.id}</Row>',
      '  ))}',
      '</Panel>;',
    );
    expect(textsIn(source)).toEqual(['Cours', 'Aide', 'Lot']);
  });

  it('reports nested JSX exactly once', () => {
    expect(textsIn('<p>{open ? <b>Ouvert</b> : "Fermé"}</p>;')).toEqual(['Ouvert', 'Fermé']);
  });
});

describe('direct display', () => {
  it('reports native dialogs and the document title in plain modules', () => {
    const source = lines(
      'alert("Vente refusée");',
      'window.confirm(sell ? "Vendre ?" : "Garder ?");',
      'prompt("Quantité", "une caisse");',
      'document.title = "Bourse";',
    );
    const findings = findUntranslated(source, 'dialogs.ts');
    expect(findings.map((finding) => finding.text)).toEqual([
      'Vente refusée',
      'Vendre ?',
      'Garder ?',
      'Quantité',
      'une caisse',
      'Bourse',
    ]);
    expect(findings.every((finding) => finding.kind === 'display')).toBe(true);
  });

  it('reports a dialog opened from an event handler', () => {
    expect(findUntranslated('<b onClick={() => alert("Vendu")} />;', 'Sample.tsx')).toEqual([
      { line: 1, column: 26, text: 'Vendu', kind: 'display' },
    ]);
  });

  it('ignores logs, errors, comparisons and translated messages', () => {
    const source = lines(
      'console.warn("Order book is empty");',
      'if (state === "sold out") throw new Error("Unexpected state");',
      'alert(t("bourse.refused"));',
      'alert(state === "sold out");',
      'service.alert("internal channel");',
    );
    expect(textsIn(source, 'dialogs.ts')).toEqual([]);
  });

  it('leaves a module-defined confirm alone, but not the native one', () => {
    const source = lines(
      'import { confirm } from "./orders";',
      'confirm("buy order");',
      'window.confirm("Vendre ?");',
    );
    expect(textsIn(source, 'dialogs.ts')).toEqual(['Vendre ?']);
  });

  it('is not misled by a parameter name in a type', () => {
    const source = 'type Ask = (confirm: string) => void;\nconfirm("Vendre ?");';
    expect(textsIn(source, 'dialogs.ts')).toEqual(['Vendre ?']);
  });

  it('parses angle-bracket assertions in .ts modules', () => {
    expect(textsIn('alert(<string>"Vendu");', 'dialogs.ts')).toEqual(['Vendu']);
  });
});

describe('reviewed exceptions', () => {
  it.each([
    ['a trailing comment', 'const a = <b>Zemi</b>; // i18n-reviewed: character proper noun'],
    ['a comment above', '// i18n-reviewed: character proper noun\nconst a = <b>Zemi</b>;'],
    ['a JSDoc comment above', '/** i18n-reviewed: nom propre */\nconst a = <b>Zemi</b>;'],
    ['an inline attribute comment', '<img /* i18n-reviewed: nom propre */ alt="Zemi" />;'],
  ])('accepts %s', (_label, source) => {
    expect(textsIn(source)).toEqual([]);
  });

  it('covers only the line that follows a JSX comment', () => {
    const source = lines(
      '<p>',
      '  {/* i18n-reviewed: character proper noun */}',
      '  <b>Zemi</b>',
      '  <i>Vendre</i>',
      '</p>;',
    );
    expect(textsIn(source)).toEqual(['Vendre']);
  });

  it('does not extend a trailing comment to the next line', () => {
    const source = lines(
      'const a = <b>Zemi</b>; // i18n-reviewed: character proper noun',
      'const b = <i>Vendre</i>;',
    );
    expect(textsIn(source)).toEqual(['Vendre']);
  });

  it.each(['i18n-reviewed', 'i18n-reviewed:', 'i18n-reviewed: ok', 'reviewed: proper noun'])(
    'rejects the unjustified comment "%s"',
    (comment) => {
      expect(textsIn(`const a = <b>Zemi</b>; // ${comment}`)).toEqual(['Zemi']);
    },
  );

  it('rejects a marker that is not in a comment', () => {
    const quoted = 'const m = "// i18n-reviewed: proper noun"; const a = <b>Zemi</b>;';
    const displayed = '<b>// i18n-reviewed: proper noun</b>;';
    expect(textsIn(quoted)).toEqual(['Zemi']);
    expect(textsIn(displayed)).toEqual(['// i18n-reviewed: proper noun']);
  });
});

describe('diagnostics', () => {
  it('bounds the excerpt of a very long line', () => {
    const [text = ''] = textsIn(`<p>${'mot '.repeat(500)}</p>;`);
    expect(Array.from(text).length).toBeLessThanOrEqual(MAX_EXCERPT_LENGTH);
    expect(text.endsWith('…')).toBe(true);
  });

  it('never cuts an emoji in half', () => {
    const [text = ''] = textsIn(`<p>${'mot🚀'.repeat(100)}</p>;`);
    expect(text.endsWith('…')).toBe(true);
    expect(text).not.toMatch(/\p{Cs}/u);
  });

  it('formats a finding on a single line', () => {
    const finding = { line: 3, column: 7, text: 'Dire "oui"', kind: 'child' } as const;
    expect(formatFinding(finding, 'Book.tsx')).toBe('Book.tsx:3:7 [child] "Dire \\"oui\\""');
  });

  it('audits only the supplied modules, sorted by file then position', () => {
    const diagnostics = auditModules([
      { fileName: 'Ledger.tsx', source: '<p title="Aide">Solde</p>;' },
      { fileName: 'Empty.tsx', source: '' },
      { fileName: 'Book.tsx', source: '<p>Cours</p>;' },
    ]);
    expect(diagnostics).toEqual([
      'Book.tsx:1:4 [child] "Cours"',
      'Ledger.tsx:1:11 [attribute] "Aide"',
      'Ledger.tsx:1:17 [child] "Solde"',
    ]);
  });

  it('returns the same result when called again', () => {
    const source = '<p title="Aide">Solde</p>;';
    expect(findUntranslated(source, 'Sample.tsx')).toEqual(findUntranslated(source, 'Sample.tsx'));
  });
});
