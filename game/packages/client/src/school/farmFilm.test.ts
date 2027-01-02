/** @verifies docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import { FARM_FILM_LOOP, farmFilm, farmPose } from './farmFilm';

/**
 * Contexte 2D enregistreur, sans jsdom. Il refuse tout membre hors liste : texte, images,
 * relecture de pixels et remplacement de la transformation de l'appelant lèvent une erreur.
 */
const METHODS: ReadonlySet<string> = new Set([
  'save',
  'restore',
  'scale',
  'translate',
  'beginPath',
  'closePath',
  'moveTo',
  'lineTo',
  'quadraticCurveTo',
  'arc',
  'rect',
  'clip',
  'fill',
  'stroke',
  'fillRect',
  'setLineDash',
  'createLinearGradient',
  'createRadialGradient',
]);
const PAINTS: ReadonlySet<string> = new Set(['fill', 'stroke', 'fillRect']);
const COLOR = /^(#[0-9a-f]{6}|rgba\(\d+,\d+,\d+,[\d.]+\))$/;

type State = Record<string, unknown>;
interface PaintCall {
  readonly method: string;
  readonly args: readonly unknown[];
  readonly state: State;
}

const DEFAULT_STATE: Readonly<State> = {
  fillStyle: '#000000',
  strokeStyle: '#000000',
  lineWidth: 1,
  lineCap: 'butt',
  lineJoin: 'miter',
  lineDashOffset: 0,
  globalAlpha: 1,
  globalCompositeOperation: 'source-over',
  filter: 'none',
  shadowBlur: 0,
  shadowColor: 'transparent',
  dash: '',
};

class FakeGradient {
  readonly offsets: number[] = [];
  readonly id: string;
  private readonly log: string[];

  constructor(id: string, log: string[]) {
    this.id = id;
    this.log = log;
  }

  addColorStop(offset: number, color: string): void {
    if (!(offset >= 0 && offset <= 1)) throw new Error(`Arrêt de dégradé invalide : ${offset}`);
    if (!COLOR.test(color)) throw new Error(`Couleur de dégradé invalide : ${color}`);
    this.offsets.push(offset);
    this.log.push(`${this.id}.stop(${offset},${color})`);
  }
}

function recorder(initial: State = {}) {
  let state: State = { ...DEFAULT_STATE, ...initial };
  const stack: State[] = [];
  const log: string[] = [];
  const paints: PaintCall[] = [];
  const gradients: FakeGradient[] = [];
  let deepest = 0;

  const show = (value: unknown): string => (value instanceof FakeGradient ? value.id : String(value));

  const requirePositive = (method: string, args: readonly unknown[], indexes: readonly number[]): void => {
    for (const index of indexes) {
      if (!(Number(args[index]) >= 0)) throw new Error(`${method} : rayon négatif`);
    }
  };

  const call = (method: string, args: readonly unknown[]): unknown => {
    for (const arg of args.flat()) {
      if (typeof arg !== 'number' || !Number.isFinite(arg))
        throw new Error(`${method} : argument non fini`);
    }
    log.push(`${method}(${args.map(show).join(',')})`);
    if (method === 'save') {
      stack.push({ ...state });
      deepest = Math.max(deepest, stack.length);
    } else if (method === 'restore') {
      const previous = stack.pop();
      if (previous === undefined) throw new Error('restore sans save');
      state = previous;
    } else if (method === 'setLineDash') {
      state['dash'] = String(args[0]);
    } else if (method === 'arc') {
      requirePositive(method, args, [2]);
    } else if (method.startsWith('create')) {
      if (method === 'createRadialGradient') requirePositive(method, args, [2, 5]);
      const gradient = new FakeGradient(`gradient${gradients.length}`, log);
      gradients.push(gradient);
      return gradient;
    }
    if (PAINTS.has(method)) paints.push({ method, args, state: { ...state } });
    return undefined;
  };

  const ctx = new Proxy(
    {},
    {
      get(_target, key) {
        const name = String(key);
        if (METHODS.has(name)) return (...args: unknown[]) => call(name, args);
        if (name in state) return state[name];
        throw new Error(`Membre canvas inattendu : ${name}`);
      },
      set(_target, key, value: unknown) {
        const name = String(key);
        if (!(name in state) || name === 'dash') throw new Error(`Propriété canvas inattendue : ${name}`);
        if (typeof value === 'number' && !Number.isFinite(value))
          throw new Error(`${name} : valeur non finie`);
        state[name] = value;
        log.push(`${name}=${show(value)}`);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;

  return {
    ctx,
    log,
    paints,
    gradients,
    get state() {
      return state;
    },
    get depth() {
      return stack.length;
    },
    get deepest() {
      return deepest;
    },
  };
}

interface Shot {
  w?: number;
  h?: number;
  progress?: number;
  t?: number;
  still?: boolean;
}

function shoot({ w = 280, h = 127, progress = 0.5, t = 4.25, still = false }: Shot = {}, initial?: State) {
  const film = recorder(initial);
  farmFilm(film.ctx, w, h, progress, t, still);
  return film;
}

const SIZES: readonly (readonly [number, number])[] = [
  [280, 127],
  [560, 254],
  [1920, 1080],
  [127, 280],
  [300, 300],
  [33, 7],
  [1, 1],
  [4000, 20],
  [20, 4000],
];
const SERVICE = FARM_FILM_LOOP / 6;
/** Instants régulièrement répartis sur toute la boucle. */
const samples = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => (i / count) * FARM_FILM_LOOP);

describe('farmFilm : temps et déterminisme', () => {
  it('produit exactement les mêmes ordres pour les mêmes arguments', () => {
    expect(shoot().log).toEqual(shoot().log);
  });

  // Instants dyadiques : t ± n x 18 est exact en virgule flottante, l'égalité stricte est donc légitime.
  it.each([0.5, 4.25, 11.75])('boucle sans couture à t=%s, y compris en temps négatif', (t) => {
    const reference = shoot({ t }).log;
    expect(shoot({ t: t + FARM_FILM_LOOP }).log).toEqual(reference);
    expect(shoot({ t: t + FARM_FILM_LOOP * 64 }).log).toEqual(reference);
    expect(shoot({ t: t - FARM_FILM_LOOP }).log).toEqual(reference);
  });

  it('reste animé quand progress vaut 1', () => {
    for (const t of samples(12)) {
      expect(shoot({ progress: 1, t }).log).not.toEqual(shoot({ progress: 1, t: t + 0.1 }).log);
    }
  });

  it('fige une image unique en mode still, quel que soit t', () => {
    const reference = shoot({ still: true, t: 0 }).log;
    for (const t of [3.3, 1e6, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(shoot({ still: true, t }).log).toEqual(reference);
    }
    expect(shoot({ t: 0 }).log).not.toEqual(reference);
  });

  it('traite un temps non fini comme le début du film', () => {
    expect(shoot({ t: Number.NaN }).log).toEqual(shoot({ t: 0 }).log);
  });
});

describe('farmFilm : progression', () => {
  it.each([false, true])('ne modifie que le liseré (still=%s)', (still) => {
    const low = shoot({ progress: 0.2, still }).log;
    const high = shoot({ progress: 0.9, still }).log;
    expect(high).toHaveLength(low.length);
    const changed = low.filter((entry, index) => entry !== high[index]);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatch(/^fillRect\(/);
  });

  it('borne les valeurs hors intervalle ou invalides', () => {
    const empty = shoot({ progress: 0 }).log;
    expect(shoot({ progress: -3 }).log).toEqual(empty);
    expect(shoot({ progress: Number.NaN }).log).toEqual(empty);
    expect(shoot({ progress: 7 }).log).toEqual(shoot({ progress: 1 }).log);
  });
});

describe('farmFilm : contrat canvas', () => {
  // L'enregistreur lève une erreur sur toute coordonnée non finie, tout rayon négatif,
  // tout restore en trop et tout membre interdit : terminer sans erreur fait partie du test.
  it.each(SIZES)('dessine proprement en %s x %s sur toute la boucle', (w, h) => {
    for (const t of samples(36)) {
      const film = shoot({ w, h, t });
      expect(film.depth).toBe(0);
      expect(film.deepest).toBeGreaterThan(0);
      expect(film.paints.length).toBeGreaterThan(100);
    }
  });

  it("rend à l'appelant son état d'origine", () => {
    const initial: State = {
      globalAlpha: 0.3,
      globalCompositeOperation: 'xor',
      lineWidth: 9,
      dash: '4,2',
      shadowBlur: 12,
    };
    expect(shoot({}, initial).state).toEqual({ ...DEFAULT_STATE, ...initial });
  });

  it.each(SIZES)("commence par un fond opaque couvrant %s x %s, malgré l'état reçu", (w, h) => {
    const film = shoot(
      { w, h },
      {
        globalAlpha: 0.1,
        globalCompositeOperation: 'destination-out',
        filter: 'blur(4px)',
        shadowBlur: 8,
      },
    );
    const first = film.paints[0];
    expect(first?.method).toBe('fillRect');
    expect(first?.args).toEqual([0, 0, w, h]);
    expect(first?.state).toMatchObject({
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      filter: 'none',
      shadowBlur: 0,
    });
    expect(first?.state['fillStyle']).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("n'emploie que des compositions qui préservent l'opacité du fond", () => {
    const modes = new Set(shoot().paints.map(({ state }) => String(state['globalCompositeOperation'])));
    expect([...modes].sort()).toEqual(['lighter', 'source-over']);
  });

  it('garde des alphas valides', () => {
    for (const t of samples(60)) {
      const alphas = shoot({ t }).paints.map(({ state }) => Number(state['globalAlpha']));
      expect(alphas.every((alpha) => alpha >= 0 && alpha <= 1)).toBe(true);
    }
  });

  it('donne à chaque dégradé des arrêts croissants de 0 à 1', () => {
    for (const { offsets } of shoot().gradients) {
      expect(offsets.length).toBeGreaterThanOrEqual(2);
      expect(offsets[0]).toBe(0);
      expect(offsets[offsets.length - 1]).toBe(1);
      expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
    }
  });

  it.each([
    [0, 127],
    [280, 0],
    [-10, 50],
    [Number.NaN, 10],
    [10, Number.POSITIVE_INFINITY],
  ])('ne touche pas au contexte pour une taille invalide (%s x %s)', (w, h) => {
    expect(shoot({ w, h }).log).toEqual([]);
  });

  it('garde un coût borné sur les ratios extrêmes', () => {
    const reference = shoot().log.length;
    expect(shoot({ w: 100_000, h: 10 }).log.length).toBeLessThan(reference * 1.5);
    expect(shoot({ w: 10, h: 100_000 }).log.length).toBeLessThan(reference * 1.5);
  });
});

describe('farmPose : mécanique de la ferme', () => {
  it('montre six stades de croissance distincts à tout instant', () => {
    for (const t of samples(180)) {
      const stages = [...farmPose(t).crops].sort((a, b) => a - b);
      expect(stages).toHaveLength(6);
      stages.slice(1).forEach((stage, index) => {
        expect(stage - (stages[index] ?? Number.NaN)).toBeGreaterThan(0.02);
      });
      expect((stages[5] ?? 0) - (stages[0] ?? 1)).toBeGreaterThan(0.6);
    }
  });

  it('coupe une seule travée mûre par service, sous le bras', () => {
    const harvested = new Set<number>();
    for (let k = 0; k < 6; k++) {
      const before = farmPose(k * SERVICE + 1.25);
      const after = farmPose(k * SERVICE + 1.27);
      const cut = before.crops.flatMap((stage, index) =>
        stage > (after.crops[index] ?? 1) ? [index] : [],
      );
      expect(cut).toHaveLength(1);
      const bay = cut[0] ?? -1;
      harvested.add(bay);
      expect(before.crops[bay]).toBeGreaterThan(0.99);
      expect(after.crops[bay]).toBeLessThan(0.01);
      expect(before.head.carrying).toBe(false);
      expect(after.head.carrying).toBe(true);
      expect(after.head.x).toBeCloseTo(64 + (bay % 3) * 40, 5);
      expect(after.head.y).toBeCloseTo(bay < 3 ? 54 : 84, 5);
    }
    expect(harvested.size).toBe(6);
  });

  it('déplace le bras sans saut, y compris au raccord de boucle', () => {
    const step = 1 / 240;
    for (let t = 0; t < FARM_FILM_LOOP; t += step) {
      const a = farmPose(t).head;
      const b = farmPose(t + step).head;
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(2);
      expect(Math.abs(b.reach - a.reach)).toBeLessThan(0.5);
    }
  });

  it('remplit la caisse seulement après la chute de la récolte', () => {
    expect(farmPose(SERVICE * 0.9).fall).not.toBeNull();
    expect(farmPose(SERVICE * 0.9).crates[0]?.loaded).toBe(false);
    expect(farmPose(SERVICE * 0.95).fall).toBeNull();
    expect(farmPose(SERVICE * 0.95).crates[0]?.loaded).toBe(true);
  });

  it("transmet chaque caisse au segment suivant d'un service à l'autre", () => {
    const end = farmPose(SERVICE - 1e-6).crates;
    const start = farmPose(SERVICE + 1e-6).crates;
    start.slice(1).forEach((crate, index) => {
      expect(crate.x).toBeCloseTo(end[index]?.x ?? Number.NaN, 3);
      expect(crate.y).toBeCloseTo(end[index]?.y ?? Number.NaN, 3);
      expect(crate.loaded).toBe(end[index]?.loaded);
    });
  });

  it('ne fait jamais se chevaucher deux caisses de 12 x 8', () => {
    for (const t of samples(720)) {
      const { crates } = farmPose(t);
      const overlaps = crates.some((a, index) =>
        crates
          .slice(index + 1)
          .some((b) => Math.abs(a.x - b.x) < 12 - 1e-9 && Math.abs(a.y - b.y) < 8 - 1e-9),
      );
      expect(overlaps).toBe(false);
    }
  });

  it('ouvre entièrement la trappe avant tout passage dans la cloison', () => {
    let crossings = 0;
    for (const t of samples(1440)) {
      const { crates, hatch } = farmPose(t);
      if (!crates.some(({ x }) => x + 6 > 206 && x - 6 < 212)) continue;
      crossings++;
      expect(hatch).toBeCloseTo(1, 9);
    }
    expect(crossings).toBeGreaterThan(0);
  });
});
