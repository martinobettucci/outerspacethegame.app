/** @verifies docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { describe, expect, it } from 'vitest';
import { inspectTimeCopy } from './timeCopyAudit';

const reasons = (source: string, fileName = 'Panel.tsx'): string[] =>
  inspectTimeCopy(fileName, source).map((finding) => finding.reason);

describe('clock phrases', () => {
  it.each([
    'Runs at current clock speed',
    'Clock multiplier',
    'Valid at any game speed',
    'Timescale',
    'The speed of the simulation',
    'Horloge de simulation',
    'Échelle demandée',
    'Quelle que soit la vitesse du jeu',
    'Vitesse actuelle de l’horloge',
    'Multiplicateur de temps',
  ])('reports the catalogue string "%s"', (copy) => {
    expect(reasons(`export const copy = { entry: ${JSON.stringify(copy)} };`, 'copy.ts')).toEqual([
      'clock-phrase',
    ]);
  });

  it.each([
    ['JSX text', '<p>At any game speed</p>'],
    ['text wrapped over lines', '<p>\n  Horloge\n  de simulation\n</p>'],
    ['text split by inline elements', '<p>At <b>any</b> game <em>speed</em></p>'],
    ['a string child beside an element', "<p>{'Horloge'} <em>de simulation</em></p>"],
    ['a line break element', '<p>Horloge<br />de simulation</p>'],
    ['HTML entities', '<p>&Eacute;chelle&nbsp;demand&eacute;e</p>'],
    ['an accessible name', '<button aria-label="Horloge de simulation" />'],
    ['a title with entities', '<i title="&#201;chelle demand&#xE9;e" />'],
    ['a component copy prop', '<Panel label="Clock multiplier" />'],
    ['a conditional child', "<p>{ready ? 'At any game speed' : null}</p>"],
    ['a mapped child', '<ul>{rows.map((row) => <li key={row.id}>Game speed</li>)}</ul>'],
    ['a concatenation', "const a = 'Horloge ' + 'de simulation';"],
    ['a localized tagged template', 'const a = fr`Quelle que soit la vitesse du jeu`;'],
    ['a status label', "const status = { statusLabel: 'Game speed' };"],
    ['a catalogue function', 'const c = { eta: (h: number) => `${h} h at any game speed` };'],
    ['a gettext-style key', "const c = { 'At any game speed': 'Toujours' };"],
    ['a custom refusal', "throw new Refusal('Clock multiplier too high');"],
  ])('reports %s', (_name, source) => {
    expect(reasons(source)).toEqual(['clock-phrase']);
  });
});

describe('clock factors', () => {
  it.each([
    ['a named literal factor', "const a = 'Development ×4';"],
    ['a named factor without value', "const a = 'Development ×';"],
    ['a named factor split by an element', '<p>Development <strong>×{number(scale)}</strong></p>'],
    ['a named factor with ASCII x', '<p>Horloge : x{n}</p>'],
    ['a French literal factor', "const a = 'À ×60, un jour dure 24 min';"],
    ['a French factor about a ship', '<p>Votre vaisseau arrive à ×{n}</p>'],
    ['any interpolated value after "À ×"', 'const a = (n: number) => `À ×${n}`;'],
    ['a catalogue placeholder after "À ×"', "const a = 'À ×{factor}';"],
    ['a prefix sign', '<p>×{scale}</p>'],
    ['a suffix sign', '<p>{speed}×</p>'],
    ['an entity sign', '<p>&times;{props.scale}</p>'],
    ['an escaped sign', 'const a = `\\u00d7${scale}`;'],
    ['an ASCII sign in prose', 'const a = `Vitesse x${scale}`;'],
    ['adjacent spans', '<p><span>×</span><span>{scale}</span></p>'],
    ['adjacent spans after a dynamic label', '<p>{name}<b>×</b><b>{scale}</b></p>'],
    ['an explicit space', "<p>×{' '}{number(scale)}</p>"],
    ['a fragment', '<>×{(scale as number)!}</>'],
    ['a formatter component', '<p>×<Num value={scale} /></p>'],
    ['a fallback value', '<p>×{scale ?? 1}</p>'],
    ['a concatenation', "const a = '×' + scale;"],
    ['a formatted template', 'const a = `×${format(speed)}`;'],
    ['a named placeholder', "const a = '×{scale}';"],
    ['an ICU placeholder', "const a = '×{scale, number}';"],
    ['a label variable', 'const scaleLabel = `${scale}x`;'],
    [
      'a definition following a combat one',
      '<dl><dt>Dégâts</dt><dd>×2</dd><dt>Vitesse</dt><dd>×{scale}</dd></dl>',
    ],
  ])('reports %s', (_name, source) => {
    expect(reasons(source)).toEqual(['clock-factor']);
  });
});

describe('raw clock values', () => {
  it.each([
    ['a JSX child', '<b>{timeScale}</b>'],
    ['a number() wrapper', '<b>{number(gameSpeed)}</b>'],
    ['a format() wrapper', '<b>{format(usableScale)}</b>'],
    ['a formatter method', '<b>{formatter.format(timeScale)}</b>'],
    ['a member chain', '<b>{world?.clock.timeScale.toFixed(1)}</b>'],
    ['a clock-owned scale', '<b>{clock.scale}</b>'],
    ['an element access', "<b>{settings['gameSpeed']}</b>"],
    ['a getter', '<b>{getTimeScale()}</b>'],
    ['a conditional value, once', '<b>{ready ? timeScale : 1}</b>'],
    ['a guarded value, once', '<b>{ready && timeScale}</b>'],
    ['a title', '<b title={timeScale} />'],
    ['an accessible template', '<b aria-label={`Vitesse ${gameSpeed}`} />'],
    ['an accessible value', '<div role="meter" aria-valuenow={timeScale} />'],
    ['a prose template', 'const a = `Vitesse ${timeScale}`;'],
    ['a localized tagged template', 'const a = fr`Vitesse ${timeScale}`;'],
    ['a translator parameter', "<b>{t('clock.rate', { rate: timeScale })}</b>"],
    ['a prose concatenation', "const a = 'Vitesse ' + timeScale;"],
    ['a catalogue placeholder', "const a = 'Vitesse {{timeScale}}';"],
    ['a copy property', 'const a = { label: String(timeScale) };'],
    ['a document title', 'document.title = String(timeScale);'],
    ['a DOM attribute', "node.setAttribute('aria-label', String(timeScale));"],
    ['canvas text', 'context.fillText(String(timeScale), 0, 0);'],
    ['a product shown to the player', '<b>{hours} × {timeScale}</b>'],
  ])('reports %s', (_name, source) => {
    expect(reasons(source)).toEqual(['raw-clock-value']);
  });
});

describe('legitimate copy and code', () => {
  it.each([
    ['derived wall time', '<p>{formatWallTime(hours * 3600000 / scale)}</p>'],
    ['derived wall time from a named scale', '<p>{formatWallTime(hours, timeScale)}</p>'],
    ['paired durations', '<p>10 h de jeu ≈ 10 min réelles</p>'],
    ['English paired durations', '<p>In 3 game hours (about 3 min of real time)</p>'],
    ['dynamic paired durations', '<p>{gameHours} h de jeu, {wallTime} réelles</p>'],
    ['component props', '<GameClock timeScale={timeScale} speed={speed} />'],
    ['a component value without a sign', '<Stat value={timeScale} />'],
    ['a 3D vector', '<mesh scale={[1, 2, timeScale]} />'],
    ['a vector component', '<p>×{mesh.scale.x}</p>'],
    ['ship speed', '<p>{ship.speed} km/s</p>'],
    ['a bare speed without a sign', '<p>{speed} km/s</p>'],
    ['a ship speed factor', '<p>Ship speed ×{speed}</p>'],
    ['a zoom level', '<p>Zoom ×{scale}</p>'],
    ['a replay speed by name', '<p>×{replay.speed}</p>'],
    ['a replay time scale', '<p>{replayTimeScale}</p>'],
    ['a replay speed by table label', '<table><tr><td>Replay</td><td>×{speed}</td></tr></table>'],
    ['a combat multiplier', '<p>×{multiplier}</p>'],
    ['a combat factor', '<p>Tir critique à ×2</p>'],
    ['the English article', "const a = 'A ×2 damage bonus';"],
    ['a unit price', '<p>{quantity} × {unitPrice} cr</p>'],
    ['a day total', '<p>{days} × {dailyRate}</p>'],
    ['a dimension product', '<p>{width} × {scale}</p>'],
    ['a product with a unit', '<p>{hours} h × {scale}</p>'],
    ['game settings', "const a = 'Réglages du jeu';"],
    ['a game-wide idiom', "const a = 'À l’échelle du jeu';"],
    ['an adverbial "temps"', "const a = 'Une vitesse gagnée de temps en temps';"],
    ['geological time scales', "const a = 'Over geological time scales';"],
    ['the vessel in French', "const a = 'Vitesse du vaisseau';"],
  ])('accepts %s', (_name, source) => {
    expect(reasons(source)).toEqual([]);
  });

  it.each([
    ['imports', "import { timeScale } from './game speed';"],
    ['re-exports', "export * from './clock speed';"],
    ['comments', '// at any game speed\n/** Clock multiplier. */\nconst a = 1;'],
    ['JSX comments', '<p>{/* at any game speed */}</p>'],
    ['types', "type Mode = 'game speed'; interface Row { mode: 'clock speed' }"],
    ['identifiers', 'const gameSpeed = settings.timeScale * 2;'],
    ['key strings', "pick(world, 'timeScale'); read('clock-speed');"],
    ['comparisons', "if (mode === 'game speed') run();"],
    ['case labels', "switch (mode) { case 'game speed': run(); }"],
    ['developer logs', 'console.warn(`Vitesse ${timeScale}`);'],
    ['built-in errors', "throw new RangeError('clock multiplier must be positive');"],
    ['request URLs', 'fetch(`/api/clock-speed?scale=${timeScale}`);'],
    ['cache keys', 'const key = `clock:${timeScale}`;'],
    ['SQL', 'const q = `UPDATE world SET time_scale = ${timeScale}`;'],
    ['CSS values', 'const a = `translate(0, 0) scale(${timeScale})`;'],
    ['styling tags', 'const a = css`animation-duration: calc(1s / ${timeScale});`;'],
    ['class names', '<p className={`tick ${timeScale}`} />'],
    ['inline styles', '<p style={{ transform: `scale(${scale}) rotate(1deg)` }} />'],
    ['style elements', '<style>{`.a { zoom: ${timeScale}; }`}</style>'],
    ['image densities', 'const a = `${source} ${scale}x`;'],
  ])('ignores %s', (_name, source) => {
    expect(reasons(source)).toEqual([]);
  });
});

describe('findings', () => {
  it('locates a phrase inside multi-line JSX text, 1-based', () => {
    const line = "  Voici l'Horloge de simulation";
    expect(inspectTimeCopy('Panel.tsx', `const a = (\n<p>\n${line}\n</p>);`)).toEqual([
      {
        line: 3,
        column: line.indexOf('Horloge') + 1,
        reason: 'clock-phrase',
        sample: "Voici l'Horloge de simulation",
      },
    ]);
  });

  it('locates the raw value inside its formatter and names it in the sample', () => {
    const source = '<b>Allure {number(timeScale)}</b>';
    expect(inspectTimeCopy('Panel.tsx', source)).toEqual([
      {
        line: 1,
        column: source.indexOf('timeScale') + 1,
        reason: 'raw-clock-value',
        sample: 'Allure {timeScale}',
      },
    ]);
  });

  it('sorts by position and is repeatable', () => {
    const source = "const a = 'Game speed';\nconst b = <p title=\"Clock speed\">{timeScale}</p>;";
    const first = inspectTimeCopy('Panel.tsx', source);
    expect(first.map(({ line, reason }) => [line, reason])).toEqual([
      [1, 'clock-phrase'],
      [2, 'clock-phrase'],
      [2, 'raw-clock-value'],
    ]);
    expect(inspectTimeCopy('Panel.tsx', source)).toEqual(first);
  });

  it('reads type assertions in .ts and JSX in .js', () => {
    expect(reasons('const label = String(<number>timeScale);', 'copy.ts')).toEqual([
      'raw-clock-value',
    ]);
    expect(reasons('const a = <p>Game speed</p>;', 'Panel.js')).toEqual(['clock-phrase']);
  });

  it('refuses files it cannot parse instead of calling them clean', () => {
    expect(() => inspectTimeCopy('index.html', '<p>Game speed</p>')).toThrow(RangeError);
  });

  it('handles empty, very long and deeply chained input', () => {
    expect(reasons('')).toEqual([]);
    expect(reasons(`const a = 'clock${' '.repeat(50_000)}speed';`)).toEqual(['clock-phrase']);
    expect(reasons(`const a = '${'{'.repeat(50_000)}';`)).toEqual([]);
    expect(reasons(`const a = ${'part + '.repeat(2_000)}' game speed';`)).toEqual([
      'clock-phrase',
    ]);
  });
});
