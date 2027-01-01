/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
/** @spec docs/BACKLOG.md#O1-128 | docs/DAT.md §§14.228, 14.240 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.239, 14.244 | docs/MANUAL_PLAN.md §10.218 */
/** @spec docs/BACKLOG.md#O1-66 | docs/DESIGN_SYSTEM_APP.md §14.114 */
/** @spec docs/BACKLOG.md#O1-49 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/DAT.md §14.65 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Auth + account lifecycle”; docs/GAME_BOOK.md §19; docs/DAT.md §5. */
import { FilmKey, useFilms } from '../film/FilmProvider';
import { useLanguage as usePanelLanguage } from '../i18n/session';
import { useText } from '../i18n/language';
import { signLabels } from '../i18n/signLabels';
import { type ComponentType, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Atom,
  BadgeDollarSign,
  Factory,
  Handshake,
  Landmark,
  LoaderCircle,
  ChevronRight,
  Eye, EyeOff,
  Rocket,
  Shield,
  type LucideIcon,
} from 'lucide-react';
import { ARCHETYPES, type Archetype } from '@atg/shared';
import { api, type ApiError } from '../api.js';
import { t } from '../i18n/en.js';
import { PictureControl } from '../components/PictureControl';
import { useAppState } from '../state.tsx';
import { FullScreenKey, InstallKey } from '../fullScreen/ScreenKeys';
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.8 | docs/DESIGN_SYSTEM_APP.md §14.131 */
import { CreditsKey } from '../credits/CreditsKey';
// Copies, like those of App.tsx: the bridge repeats these sheets in its own order.
import '../styles/station-windows.css?gate';
import '../credits/credits.css?gate';
import '../fullScreen/screen.css?gate';

/** The sky is decoration and brings three.js with it. It is fetched after the
 * form is on screen. A Suspense here would hold the form back with it, and a
 * failure leaves the painted background in place. */
function DistantSky() {
  const [Sky, setSky] = useState<ComponentType | null>(null);
  useEffect(() => {
    let live = true;
    import('../scenes/three/WakeSky').then(
      ({ WakeSky }) => live && setSky(() => WakeSky),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);
  return Sky && <Sky />;
}

const ARCHETYPE_ICONS: Record<Archetype, LucideIcon> = {
  militarist: Shield,
  industrialist: Factory,
  mercantile: BadgeDollarSign,
  scientific: Atom,
  civic: Landmark,
  diplomatic: Handshake,
};

/** The refusal in memory is a key of the sign-in dictionary. */
type SignInProblem = 'badCredentials' | 'emailTaken' | 'saturated' | 'invalidInput' | 'genericError';

export function LoginScreen() {
  const lang = usePanelLanguage();
  const legends = signLabels[lang];
  const address = useRef<HTMLInputElement>(null);
  const { registered, showing } = useFilms();
  const { refreshMe } = useAppState();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [visible, setVisible]=useState(false);
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [politics, setPolitics] = useState<Archetype>('industrialist');
  // Role hovered/focused for preview; falls back to the committed selection.
  const [previewPolitics, setPreviewPolitics] = useState<Archetype | null>(null);
  const [error, setError] = useState<SignInProblem | null>(null);
  const problems = useText().auth;
  const [busy, setBusy] = useState(false);

  const shownPolitics = previewPolitics ?? politics;
  const shownDetail = t.archetypeDescriptions[shownPolitics];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if(busy)return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        await api.login({ email, password });
      } else {
        const { starterPlanetId } = await api.register({ email, password, displayName, politics });
        registered(politics, starterPlanetId);
      }
      await refreshMe();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.error === 'bad_credentials') setError('badCredentials');
      else if (apiErr.error === 'email_taken') setError('emailTaken');
      /** @spec docs/BACKLOG.md#O6-26 | docs/DESIGN_GUIDE.md §2.2 */
      else if (apiErr.error === 'universe_saturated') setError('saturated');
      else if (apiErr.error === 'invalid_input' || apiErr.status === 400)
        setError('invalidInput');
      else setError('genericError');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={`ls-auth ls-auth--${mode}`}>
      <div className="ls-auth__ambience" aria-hidden="true">
        {!showing && <DistantSky />}
      </div>
      <div className="wake-broadcast">
        <span><img src="/atg.svg" width="46" height="46" alt="" /> ATG</span>
        <span aria-hidden="true" className="wake-rule" />
        <PictureControl />
        <FullScreenKey lang={lang} />
        <CreditsKey lang={lang} />
        <InstallKey lang={lang} />
      </div>
      <section className="ls-auth__story" aria-label="Across the Galaxies">
        <p className="wake-episode"><i /> {legends.theLuminousSilence}</p>
        <h1>Across the <span>Galaxies</span></h1>
        <FilmKey id="silence" awaken={() => {
          setMode('register');
          setError(null);
          setVisible(false);
          window.requestAnimationFrame(() => address.current?.focus());
        }} />
        <p className="wake-line">{legends.oneWorldASilentSky}</p>
      </section>
      <section className="ls-auth__deck">
        <form
          className={`ls-auth-form ls-auth-form--${mode}`}
          onSubmit={submit}
          aria-label={mode === 'login' ? t.auth.login : t.auth.register}
          aria-busy={busy}
        >
          <header className="ls-auth-form__header">
            <span className="wake-frequency" aria-hidden="true">
              {Array.from({length:18},(_,i)=><i key={i} style={{height:5+Math.round(Math.abs(Math.cos(i*1.173)*Math.sin(i*.39))*19)}}/>)}
            </span>
            <h2>{mode === 'login' ? legends.welcomeBack : t.auth.register}</h2>
            <p>{mode==='login'?legends.logInToResumeCommand:legends.yourFirstWorldAndCrew}</p>
          </header>
          <div className="ls-auth-form__fields">
            <label className="ls-auth-field">
              <span>{t.auth.email}</span>
              <input
                ref={address}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label className="ls-auth-field">
              <span>{t.auth.password}</span>
              <input
                type={visible?'text':'password'}
                aria-label={t.auth.password}
                placeholder={mode==='register'?legends.value10CharactersMinimum:undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'register' ? 10 : 1}
                required
              />
              <button type="button" className="wake-eye"
                onClick={()=>setVisible(v=>!v)} aria-label={visible?legends.hidePassword:legends.showPassword}>
                {visible?<EyeOff size={17} />:<Eye size={17} />}
              </button>
            </label>

            {mode === 'register' && (
              <label className="ls-auth-field ls-auth-field--wide">
                <span>{t.auth.displayName}</span>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  minLength={2}
                  required
                />
              </label>
            )}
          </div>

          {mode === 'register' && (
            <fieldset className="ls-archetypes">
              <legend>{t.auth.politics}</legend>
              <div className="ls-archetypes__grid">
                {ARCHETYPES.map((a) => {
                  const ArchetypeIcon = ARCHETYPE_ICONS[a];
                  return (
                    <label
                      key={a}
                      className="ls-archetype"
                      data-archetype={a}
                      onMouseEnter={() => setPreviewPolitics(a)}
                      onMouseLeave={() => setPreviewPolitics(null)}
                    >
                      <input
                        type="radio"
                        name="politics"
                        value={a}
                        checked={politics === a}
                        onChange={() => setPolitics(a)}
                        onFocus={() => setPreviewPolitics(a)}
                        onBlur={() => setPreviewPolitics(null)}
                      />
                      <span className="ls-archetype__surface">
                        <span className="ls-archetype__icon" aria-hidden="true">
                          <ArchetypeIcon size={19} strokeWidth={1.6} />
                        </span>
                        <span>{t.archetypes[a]}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p
                className="ls-archetype-detail"
                data-archetype={shownPolitics}
                aria-live="polite"
              >
                <span className="ls-archetype-detail__name">
                  {t.archetypes[shownPolitics]}
                  <span className="ls-archetype-detail__motto">{shownDetail.motto}</span>
                </span>
                <span className="ls-archetype-detail__body">{shownDetail.body}</span>
              </p>
            </fieldset>
          )}

          {error && (
            <p className="ls-auth-form__error" role="alert">
              {problems[error]}
            </p>
          )}

          <div className="ls-auth-form__actions">
            <button className="ls-auth-form__submit" type="submit" disabled={busy}>
              {busy ? (
                <LoaderCircle className="ls-spin" size={17} aria-hidden="true" />
              ) : mode === 'login' ? (
                <ChevronRight size={17} aria-hidden="true" />
              ) : (
                <Rocket size={17} aria-hidden="true" />
              )}
              <span>{mode === 'login' ? t.auth.submitLogin : t.auth.submitRegister}</span>
            </button>

            <button
              className="ls-auth-form__switch"
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
                setVisible(false);
              }}
            >
              {mode === 'login' ? t.auth.switchToRegister : t.auth.switchToLogin}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
