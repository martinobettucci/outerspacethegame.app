/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  EMPTY_DRAFT,
  PledgeEditor,
  RULES,
  checkPledge,
  describeChoiceProblem,
  describeNumericProblem,
  formatScaled,
  formatTonnes,
  readDecimal,
  swapTotal,
} from './PledgeEditor';
import type {
  ChoiceProblem,
  NumericField,
  NumericProblem,
  PledgeDraft,
  PledgeEditorProps,
  PledgeOptions,
} from './PledgeEditor';

const NAMES: Readonly<Record<string, string>> = { iron: 'Fer', water: 'Eau', fuel: 'Carburant' };

const options: PledgeOptions = {
  lang: 'fr',
  resources: ['iron', 'water', 'fuel'],
  days: [1, 7, 30],
  depots: [
    { id: 'luna', label: 'Luna' },
    { id: 'ceres', label: 'Cérès' },
  ],
};

const draft: PledgeDraft = {
  kind: 'call',
  amount: '12,5',
  strike: '2.25',
  premium: '0,001',
  premiumResource: 'fuel',
  days: 7,
  depot: 'ceres',
};

const props = (patch: Partial<PledgeEditorProps> = {}): PledgeEditorProps => ({
  ...options,
  base: 'iron',
  quote: 'water',
  label: (id) => NAMES[id] ?? id,
  busy: false,
  onReview: () => undefined,
  ...patch,
});

const render = (patch: Partial<PledgeEditorProps> = {}): string =>
  renderToStaticMarkup(<PledgeEditor {...props(patch)} />);

describe('readDecimal', () => {
  it.each([
    ['12.345', 12_345n],
    ['12,345', 12_345n],
    [' 0,1 ', 100n],
    [',5', 500n],
    ['7.', 7_000n],
    ['0007', 7_000n],
    ['1000000', 1_000_000_000n],
  ])('lit %j en français', (text, value) => {
    expect(readDecimal(text, 'fr', RULES.amount)).toEqual({ ok: true, value });
  });

  it('refuse la virgule en anglais plutôt que de deviner', () => {
    expect(readDecimal('1,500', 'en', RULES.amount)).toEqual({ ok: false, problem: 'comma' });
    expect(readDecimal('1.500', 'en', RULES.amount)).toEqual({ ok: true, value: 1_500n });
  });

  it.each(['-1', '+1', '1e3', '0x10', '1 000', '1.2.3', '1,2.3', '.', ',', '１', 'NaN'])(
    'refuse le format %j',
    (text) => {
      expect(readDecimal(text, 'fr', RULES.amount)).toEqual({ ok: false, problem: 'format' });
    },
  );

  it.each(['', '   '])('distingue le champ vide %j', (text) => {
    expect(readDecimal(text, 'fr', RULES.amount)).toEqual({ ok: false, problem: 'empty' });
  });

  it('refuse les décimales de trop au lieu de les couper', () => {
    expect(readDecimal('1.2345', 'fr', RULES.amount)).toEqual({ ok: false, problem: 'precision' });
    expect(readDecimal('1.0000001', 'fr', RULES.strike)).toEqual({
      ok: false,
      problem: 'precision',
    });
  });

  it('garde chaque chiffre jusqu’au plus grand entier sûr', () => {
    expect(readDecimal('9007199254.740991', 'en', RULES.strike)).toEqual({
      ok: true,
      value: 9_007_199_254_740_991n,
    });
    expect(readDecimal('9007199254.740992', 'en', RULES.strike)).toEqual({
      ok: false,
      problem: 'range',
    });
    expect(readDecimal('9'.repeat(5_000), 'en', RULES.strike)).toEqual({
      ok: false,
      problem: 'range',
    });
  });

  it.each<[NumericField, string, boolean]>([
    ['amount', '0.099', false],
    ['amount', '0.1', true],
    ['amount', '1000000', true],
    ['amount', '1000000.001', false],
    ['strike', '0', false],
    ['strike', '0.000001', true],
    ['premium', '0', false],
    ['premium', '0.001', true],
    ['premium', '1000000', true],
    ['premium', '1000000.001', false],
  ])('borne %s à %s : %s', (field, text, ok) => {
    expect(readDecimal(text, 'en', RULES[field]).ok).toBe(ok);
  });
});

describe('swapTotal', () => {
  it('arrondit au plus proche, moitié vers le haut', () => {
    expect(swapTotal(100n, 1_004_999n)).toEqual({ mT: 100n, exact: false });
    expect(swapTotal(100n, 1_005_000n)).toEqual({ mT: 101n, exact: false });
    expect(swapTotal(12_500n, 2_250_000n)).toEqual({ mT: 28_125n, exact: true });
  });

  it('reste exact au-delà des entiers sûrs', () => {
    expect(swapTotal(1_000_000_000n, 9_007_199_254_740_991n)).toEqual({
      mT: 9_007_199_254_740_991_000n,
      exact: true,
    });
  });
});

describe('checkPledge', () => {
  it.each(['call', 'put'] as const)('produit les termes entiers pour %s', (kind) => {
    const result = checkPledge({ ...draft, kind }, options);
    expect(result.errors).toEqual({});
    expect(result.swap).toEqual({ mT: 28_125n, exact: true });
    expect(result.terms).toEqual({
      kind,
      mT: 12_500,
      strike: 2_250_000,
      premium: { resource: 'fuel', mT: 1 },
      days: 7,
      depot: 'ceres',
    });
  });

  it('ne choisit rien à la place du joueur', () => {
    const result = checkPledge(EMPTY_DRAFT, options);
    expect(result.terms).toBeNull();
    expect(result.swap).toBeNull();
    expect(result.errors).toEqual({
      kind: 'choose',
      amount: 'empty',
      strike: 'empty',
      premium: 'empty',
      premiumResource: 'choose',
      days: 'choose',
      depot: 'choose',
    });
  });

  it.each([
    ['0.1', '0.994999', false],
    ['0.1', '0.995', true],
    ['1000000', '1', true],
    ['1000000', '1.000001', false],
    ['0.1', '9007199254.740991', false],
  ])('borne le total de l’échange : %s T au taux %s', (amount, strike, accepted) => {
    const result = checkPledge({ ...draft, amount, strike }, options);
    expect(result.terms !== null).toBe(accepted);
    expect(result.errors.strike).toBe(accepted ? undefined : 'swap');
  });

  it('accepte une prime dans une des deux ressources échangées', () => {
    expect(checkPledge({ ...draft, premiumResource: 'iron' }, options).terms).not.toBeNull();
  });
});

describe('invalidation', () => {
  it('invalide un choix retiré des listes', () => {
    const result = checkPledge(draft, {
      ...options,
      resources: ['iron'],
      days: [1],
      depots: [{ id: 'luna', label: 'Luna' }],
    });
    expect(result.terms).toBeNull();
    expect(result.errors).toEqual({ premiumResource: 'gone', days: 'gone', depot: 'gone' });
  });

  it('signale les listes vides', () => {
    const result = checkPledge(draft, { ...options, resources: [], days: [], depots: [] });
    expect(result.errors).toEqual({ premiumResource: 'none', days: 'none', depot: 'none' });
  });

  it('ne réinterprète pas une virgule après un passage à l’anglais', () => {
    const result = checkPledge(draft, { ...options, lang: 'en' });
    expect(result.terms).toBeNull();
    expect(result.errors).toEqual({ amount: 'comma', premium: 'comma' });
  });

  it('repart d’une saisie vide quand la paire change, pas autrement', () => {
    const { key } = PledgeEditor(props());
    expect(PledgeEditor(props({ lang: 'en', busy: true, days: [1] })).key).toBe(key);
    expect(PledgeEditor(props({ quote: 'fuel' })).key).not.toBe(key);
    expect(PledgeEditor(props({ base: 'water', quote: 'iron' })).key).not.toBe(key);
  });
});

describe('langues', () => {
  it('écrit les nombres sans perte dans chaque langue', () => {
    expect(formatScaled(9_007_199_254_740_991n, 6, 'en')).toBe('9,007,199,254.740991');
    expect(formatScaled(1_234_567n, 3, 'fr')).toBe('1\u202f234,567');
    expect(formatScaled(1n, 6, 'en')).toBe('0.000001');
    expect(formatScaled(0n, 3, 'en')).toBe('0');
    expect(formatTonnes(100n, 'fr')).toBe('0,1\u00a0T');
  });

  it('traduit chaque problème', () => {
    const numeric: NumericProblem[] = ['empty', 'comma', 'format', 'precision', 'range', 'swap'];
    const choice: ChoiceProblem[] = ['choose', 'gone', 'none'];
    for (const problem of numeric) {
      const french = describeNumericProblem(problem, 'strike', 'fr');
      expect(french).not.toBe('');
      expect(french).not.toBe(describeNumericProblem(problem, 'strike', 'en'));
    }
    for (const problem of choice) {
      expect(describeChoiceProblem(problem, 'fr')).not.toBe(describeChoiceProblem(problem, 'en'));
    }
  });

  it('cite les limites du champ concerné', () => {
    expect(describeNumericProblem('range', 'premium', 'en')).toContain('0.001 to 1,000,000');
    expect(describeNumericProblem('precision', 'amount', 'fr')).toContain('3 décimales');
    expect(describeNumericProblem('precision', 'strike', 'en')).toContain('6 decimals');
  });
});

describe('rendu serveur', () => {
  it('rend le formulaire en français', () => {
    const html = render();
    expect(html).toContain('lang="fr"');
    expect(html).toContain('Rédiger un accord');
    expect(html).toContain('Fer ⇄ Eau');
    expect(html).toContain('Vous donnez : Fer. Vous recevez : Eau.');
    expect(html).toContain('Vous donnez : Eau. Vous recevez : Fer.');
    expect(html).toContain('1 jour<');
    expect(html).toContain('30 jours<');
    expect(html).toContain('Cérès');
  });

  it('rend le formulaire en anglais', () => {
    const html = render({ lang: 'en' });
    expect(html).toContain('lang="en"');
    expect(html).toContain('Write an agreement');
    expect(html).toContain('1 day<');
    expect(html).toContain('Review the agreement');
    expect(html).not.toContain('Relire');
  });

  it('ne préremplit et ne présélectionne rien', () => {
    const html = render({ days: [7], depots: [{ id: 'luna', label: 'Luna' }] });
    const entries = html.match(/<input[^>]*type="text"[^>]*>/g) ?? [];
    expect(entries).toHaveLength(3);
    for (const entry of entries) expect(entry).toContain('value=""');
    expect(html).not.toContain('checked=""');
    expect(html).not.toContain('aria-invalid="true"');
  });

  it('annonce l’attente sans retirer le bouton du parcours clavier', () => {
    const html = render({ busy: true });
    const button = /<button[^>]*>/.exec(html)?.[0] ?? '';
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('Un instant…');
    expect(button).toContain('aria-disabled="true"');
    expect(button).not.toContain(' disabled');
  });

  it('signale d’emblée une liste vide', () => {
    expect(render({ depots: [] })).toContain(describeChoiceProblem('none', 'fr'));
  });

  it('échappe les libellés et n’envoie rien au rendu', () => {
    const onReview = vi.fn();
    const html = render({ label: (id) => `<b>${id}</b>`, onReview });
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;iron');
    expect(onReview).not.toHaveBeenCalled();
  });
});
