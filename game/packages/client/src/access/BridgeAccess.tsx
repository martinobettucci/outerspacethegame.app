/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import type { AccessProfile } from './accessProfile';
import './BridgeAccess.css';

export type BridgeAccessLang = 'en' | 'fr';

export interface BridgeAccessProps {
  readonly lang: BridgeAccessLang;
  readonly value: AccessProfile;
  readonly onChange: (value: AccessProfile) => void;
  readonly onClose: () => void;
}

/** Profile emitted by "Restore defaults". */
export const BRIDGE_ACCESS_DEFAULTS: Readonly<AccessProfile> = Object.freeze({
  contrast: 'standard',
  motion: 'system',
  hotkeys: true,
  focus: 'normal',
  text: 100,
} satisfies AccessProfile);

export interface AccessActions {
  readonly setHighContrast: (on: boolean) => void;
  readonly setHotkeys: (on: boolean) => void;
  readonly setMotion: (motion: AccessProfile['motion']) => void;
  readonly setFocus: (focus: AccessProfile['focus']) => void;
  readonly setText: (text: AccessProfile['text']) => void;
  readonly reset: () => void;
}

/** Turns each control into one complete, new profile. Never mutates `value`. */
export function createAccessActions(
  value: AccessProfile,
  emit: (value: AccessProfile) => void,
): AccessActions {
  return {
    setHighContrast: (on) => emit({ ...value, contrast: on ? 'high' : 'standard' }),
    setHotkeys: (hotkeys) => emit({ ...value, hotkeys }),
    setMotion: (motion) => emit({ ...value, motion }),
    setFocus: (focus) => emit({ ...value, focus }),
    setText: (text) => emit({ ...value, text }),
    reset: () => emit({ ...BRIDGE_ACCESS_DEFAULTS }),
  };
}

interface ChoiceOption<T extends string | number> {
  readonly value: T;
  readonly label: string;
}

interface ManualEntry {
  readonly term: string;
  readonly text: string;
}

interface AccessCopy {
  readonly title: string;
  readonly close: string;
  readonly on: string;
  readonly off: string;
  readonly contrast: { readonly label: string; readonly help: string };
  readonly hotkeys: { readonly label: string; readonly help: string };
  readonly motion: {
    readonly legend: string;
    readonly options: readonly ChoiceOption<AccessProfile['motion']>[];
  };
  readonly focus: {
    readonly legend: string;
    readonly options: readonly ChoiceOption<AccessProfile['focus']>[];
  };
  readonly text: {
    readonly legend: string;
    readonly options: readonly ChoiceOption<AccessProfile['text']>[];
  };
  readonly preview: {
    readonly caption: string;
    readonly warning: string;
    readonly message: string;
    readonly reading: string;
    readonly focus: string;
  };
  readonly reset: string;
  readonly resetDone: string;
  readonly manualTitle: string;
  readonly manual: readonly ManualEntry[];
}

const COPY: Readonly<Record<BridgeAccessLang, AccessCopy>> = {
  en: {
    title: 'Display and keyboard',
    close: 'Close',
    on: 'On',
    off: 'Off',
    contrast: { label: 'High contrast', help: 'Darker panels, brighter text and lines.' },
    hotkeys: { label: 'Keyboard shortcuts', help: 'Lets keys trigger bridge commands.' },
    motion: {
      legend: 'Motion',
      options: [
        { value: 'system', label: 'Follow system' },
        { value: 'reduce', label: 'Reduce' },
      ],
    },
    focus: {
      legend: 'Focus outline',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'strong', label: 'Strong' },
      ],
    },
    text: {
      legend: 'Text size',
      options: [
        { value: 100, label: '100%' },
        { value: 110, label: '110%' },
        { value: 120, label: '120%' },
      ],
    },
    preview: {
      caption: 'Example only, not ship data',
      warning: 'Warning',
      message: 'Coolant pressure low',
      reading: 'Pressure',
      focus: 'Focused button',
    },
    reset: 'Restore defaults',
    resetDone: 'Defaults restored.',
    manualTitle: 'Access manual',
    manual: [
      {
        term: 'High contrast',
        text: 'Removes panel texture and strengthens text, borders and warnings.',
      },
      {
        term: 'Keyboard shortcuts',
        text: 'Turn this off if keys trigger commands by accident. Tab, arrows, Space and Enter still work.',
      },
      {
        term: 'Motion',
        text: 'Follow system uses your device setting. Reduce always limits animation and holds the example reading still.',
      },
      {
        term: 'Focus outline',
        text: 'Strong draws a thicker outline around the control you have reached with the keyboard.',
      },
      {
        term: 'Text size',
        text: 'Enlarges text. If the panel no longer fits, scroll to reach every control.',
      },
    ],
  },
  fr: {
    title: 'Affichage et clavier',
    close: 'Fermer',
    on: 'Activé',
    off: 'Désactivé',
    contrast: {
      label: 'Contraste élevé',
      help: 'Panneaux plus sombres, textes et traits plus clairs.',
    },
    hotkeys: {
      label: 'Raccourcis clavier',
      help: 'Permet de lancer des commandes au clavier.',
    },
    motion: {
      legend: 'Animations',
      options: [
        { value: 'system', label: 'Selon le système' },
        { value: 'reduce', label: 'Réduire' },
      ],
    },
    focus: {
      legend: 'Contour de focus',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'strong', label: 'Renforcé' },
      ],
    },
    text: {
      legend: 'Taille du texte',
      options: [
        { value: 100, label: '100\u00a0%' },
        { value: 110, label: '110\u00a0%' },
        { value: 120, label: '120\u00a0%' },
      ],
    },
    preview: {
      caption: 'Exemple seulement, sans données du vaisseau',
      warning: 'Attention',
      message: 'Pression de refroidissement basse',
      reading: 'Pression',
      focus: 'Bouton ciblé',
    },
    reset: 'Rétablir les réglages par défaut',
    resetDone: 'Réglages rétablis.',
    manualTitle: 'Manuel d’accessibilité',
    manual: [
      {
        term: 'Contraste élevé',
        text: 'Retire la texture des panneaux et renforce les textes, les bordures et les alertes.',
      },
      {
        term: 'Raccourcis clavier',
        text: 'Désactivez-les si des touches lancent des commandes par erreur. Tab, les flèches, Espace et Entrée restent utilisables.',
      },
      {
        term: 'Animations',
        text: '«\u00a0Selon le système\u00a0» suit le réglage de votre appareil. «\u00a0Réduire\u00a0» limite toujours les animations et fige la mesure de l’exemple.',
      },
      {
        term: 'Contour de focus',
        text: '«\u00a0Renforcé\u00a0» épaissit le contour de la commande atteinte au clavier.',
      },
      {
        term: 'Taille du texte',
        text: 'Agrandit le texte. Si le panneau ne tient plus à l’écran, faites-le défiler pour atteindre toutes les commandes.',
      },
    ],
  },
};

const SAMPLE_READINGS = [41.8, 41.6, 41.3, 41.5, 41.9, 42.1] as const;
const SAMPLE_INTERVAL_MS = 1400;

const READING_FORMAT: Readonly<Record<BridgeAccessLang, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  fr: new Intl.NumberFormat('fr', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
};

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(notify: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

function systemReducesMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** The server cannot know the device setting, so it renders a still example. */
function serverReducesMotion(): boolean {
  return true;
}

function useSampleReading(motion: AccessProfile['motion']): number {
  const systemReduced = useSyncExternalStore(
    subscribeToReducedMotion,
    systemReducesMotion,
    serverReducesMotion,
  );
  const running = motion === 'system' && !systemReduced;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SAMPLE_READINGS.length);
    }, SAMPLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [running]);

  return SAMPLE_READINGS[index] ?? SAMPLE_READINGS[0];
}

interface AccessPreviewProps {
  readonly lang: BridgeAccessLang;
  readonly motion: AccessProfile['motion'];
  readonly copy: AccessCopy['preview'];
}

/**
 * Deliberately has no alert role or live region: a fictional warning must not
 * interrupt a screen reader, and neither must its changing number.
 */
function AccessPreview({ lang, motion, copy }: AccessPreviewProps) {
  const captionId = useId();
  const reading = useSampleReading(motion);

  return (
    <figure className="iris-preview" aria-labelledby={captionId}>
      <figcaption id={captionId} className="iris-preview-caption">
        {copy.caption}
      </figcaption>
      <p className="iris-preview-warning">
        <svg className="iris-preview-icon" viewBox="0 0 20 18" aria-hidden="true" focusable="false">
          <path d="M10 1.5 18.5 16.5H1.5Z" />
          <path d="M10 6.5V11M10 13.2V14.2" />
        </svg>
        <span>
          <strong>{copy.warning}</strong> {copy.message}
        </span>
      </p>
      <div className="iris-preview-row">
        <p className="iris-preview-reading">
          <span className="iris-preview-reading-name">{copy.reading}</span>{' '}
          <span className="iris-preview-number">{READING_FORMAT[lang].format(reading)}</span>{' '}
          <span>bar</span>
        </p>
        <span className="iris-preview-focus">{copy.focus}</span>
      </div>
    </figure>
  );
}

interface AccessSwitchProps {
  readonly label: string;
  readonly help: string;
  readonly stateLabel: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => void;
}

function AccessSwitch({ label, help, stateLabel, checked, onToggle }: AccessSwitchProps) {
  const id = useId();
  const helpId = `${id}-help`;

  return (
    <div className="iris-switch">
      <span className="iris-toggle">
        <input
          id={id}
          className="iris-toggle-input"
          type="checkbox"
          role="switch"
          aria-describedby={helpId}
          checked={checked}
          onChange={(event) => onToggle(event.currentTarget.checked)}
        />
        <span className="iris-toggle-plate" aria-hidden="true">
          <span className="iris-toggle-bat" />
        </span>
      </span>
      <div className="iris-switch-text">
        <label className="iris-switch-label" htmlFor={id}>
          {label}
        </label>
        <p id={helpId} className="iris-help">
          {help}
        </p>
      </div>
      {/* The native checked state already announces this word. */}
      <span className="iris-switch-state" data-iris-on={checked} aria-hidden="true">
        {stateLabel}
      </span>
    </div>
  );
}

interface AccessChoicesProps<T extends string | number> {
  readonly legend: string;
  readonly options: readonly ChoiceOption<T>[];
  readonly value: T;
  readonly onSelect: (value: T) => void;
}

function AccessChoices<T extends string | number>({
  legend,
  options,
  value,
  onSelect,
}: AccessChoicesProps<T>) {
  const name = useId();

  return (
    <fieldset className="iris-choices">
      <legend className="iris-choices-legend">{legend}</legend>
      <div className="iris-choices-track">
        {options.map((option) => (
          <label key={option.value} className="iris-option">
            <input
              className="iris-option-input"
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onSelect(option.value)}
            />
            <span className="iris-option-face">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Interior of the bridge access popover. The host owns the popover itself:
 * positioning, Escape, initial focus and returning focus to the opener.
 */
export function BridgeAccess({ lang, value, onChange, onClose }: BridgeAccessProps) {
  const titleId = useId();
  const [restored, setRestored] = useState(false);
  const copy = COPY[lang];

  const actions = createAccessActions(value, (next) => {
    setRestored(false);
    onChange(next);
  });

  const handleReset = () => {
    actions.reset();
    setRestored(true);
  };

  return (
    <section
      className="iris-access"
      lang={lang}
      aria-labelledby={titleId}
      data-iris-contrast={value.contrast}
      data-iris-motion={value.motion}
      data-iris-focus={value.focus}
      data-iris-text={value.text}
    >
      <header className="iris-header">
        <h2 id={titleId} className="iris-title">
          {copy.title}
        </h2>
        <button type="button" className="iris-button iris-close" onClick={() => onClose()}>
          {copy.close}
          <span className="iris-close-mark" aria-hidden="true">
            ×
          </span>
        </button>
      </header>

      <div className="iris-body">
        <AccessPreview lang={lang} motion={value.motion} copy={copy.preview} />

        <div className="iris-switches">
          <AccessSwitch
            label={copy.contrast.label}
            help={copy.contrast.help}
            stateLabel={value.contrast === 'high' ? copy.on : copy.off}
            checked={value.contrast === 'high'}
            onToggle={actions.setHighContrast}
          />
          <AccessSwitch
            label={copy.hotkeys.label}
            help={copy.hotkeys.help}
            stateLabel={value.hotkeys ? copy.on : copy.off}
            checked={value.hotkeys}
            onToggle={actions.setHotkeys}
          />
        </div>

        <div className="iris-choice-grid">
          <AccessChoices
            legend={copy.motion.legend}
            options={copy.motion.options}
            value={value.motion}
            onSelect={actions.setMotion}
          />
          <AccessChoices
            legend={copy.focus.legend}
            options={copy.focus.options}
            value={value.focus}
            onSelect={actions.setFocus}
          />
        </div>

        <AccessChoices
          legend={copy.text.legend}
          options={copy.text.options}
          value={value.text}
          onSelect={actions.setText}
        />

        <details className="iris-manual">
          <summary className="iris-manual-title">{copy.manualTitle}</summary>
          <dl className="iris-manual-list">
            {copy.manual.map((entry) => (
              <div key={entry.term} className="iris-manual-entry">
                <dt>{entry.term}</dt>
                <dd>{entry.text}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>

      <footer className="iris-footer">
        <button type="button" className="iris-button" onClick={handleReset}>
          {copy.reset}
        </button>
        <p className="iris-status" role="status">
          {restored ? copy.resetDone : ''}
        </p>
      </footer>
    </section>
  );
}
