/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { refusalText, type RefusalDetail } from '@atg/shared';
import type { Language } from './terms';

/** BridgeLanguage owns the document. No pilot preference on the server or in module state. */
export function replyLanguage(): Language {
  return typeof document !== 'undefined' && document.documentElement?.lang === 'fr' ? 'fr' : 'en';
}

export function languageHeader(): Record<string, string> {
  return replyLanguage() === 'fr' ? { 'X-ATG-Language': 'fr' } : {};
}

const fallback = {
  en: {
    session: 'Session ended. Sign in again.',
    connection: 'The connection failed. Check the latest reading.',
    uncertain:
      'Order unconfirmed. Check the latest balance, positions or receipts before sending it again.',
    forbidden: 'Access denied. Check your current permissions.',
    missing: 'No current reading. Refresh the list.',
    unavailable: 'This order is not available. Check the current conditions.',
    stock: 'Insufficient resources. Check available stock.',
    invalid: 'Check the order details.',
    limit: 'Too many requests. Wait before trying again.',
    other: 'Order refused. Check the current conditions.',
  },
  fr: {
    session: 'Session terminée. Reconnectez-vous.',
    connection: 'Connexion interrompue. Vérifiez le dernier relevé.',
    uncertain: 'Ordre non confirmé. Vérifiez le solde, les positions ou les reçus avant de le renvoyer.',
    forbidden: 'Accès refusé. Vérifiez vos autorisations actuelles.',
    missing: 'Aucun relevé actuel. Actualisez la liste.',
    unavailable: 'Cet ordre est indisponible. Vérifiez les conditions actuelles.',
    stock: 'Ressources insuffisantes. Vérifiez le stock disponible.',
    invalid: 'Vérifiez les détails de l’ordre.',
    limit: 'Trop de demandes. Patientez avant de réessayer.',
    other: 'Ordre refusé. Vérifiez les conditions actuelles.',
  },
} as const;

export type ReceivedDetail = RefusalDetail & { en?: string };

/**
 * Write a refusal from its key and arguments. A page loaded before a server update does not
 * know a new key: in English the sentence of the server still answers.
 */
export function detailText(detail: ReceivedDetail | null | undefined, lang: Language): string | null {
  const written = refusalText(detail, lang);
  if (written !== null) return written;
  return lang === 'en' && typeof detail?.en === 'string' && detail.en.trim() ? detail.en : null;
}

export interface BridgeProblem {
  status: number;
  error: string;
  message?: string;
  language?: Language;
  /** Key and arguments of the refusal. The sentence is written from them in the active language. */
  detail?: ReceivedDetail;
}

export function problemText(error: unknown, lang: Language, write = false) {
  const t = fallback[lang];
  const problem = error && typeof error === 'object' ? (error as Partial<BridgeProblem>) : {};
  const status = problem.status ?? 0;
  if (status === 0 || status >= 500 || status === 408) return write ? t.uncertain : t.connection;
  if (status === 401) return t.session;
  if (status === 429) return t.limit;
  const written = detailText(problem.detail, lang);
  if (written) return written;
  if (typeof problem.message === 'string' && problem.message.trim() && (problem.language ?? 'en') === lang)
    return problem.message;
  if (status === 403 || problem.error === 'forbidden') return t.forbidden;
  if (status === 404 || problem.error === 'not_found') return t.missing;
  if (problem.error === 'insufficient_resources') return t.stock;
  if (problem.error === 'not_available') return t.unavailable;
  if (status === 400 || problem.error === 'invalid_input') return t.invalid;
  return t.other;
}

/** Never present an opaque proxy failure or stale-language echo as the result of a command. */
export function readProblem(
  status: number,
  payload: unknown,
  language: string | null | undefined,
  lang: Language,
  write: boolean,
): BridgeProblem {
  const raw = payload && typeof payload === 'object' ? (payload as Partial<BridgeProblem>) : {};
  const problem: BridgeProblem = {
    status,
    error: typeof raw.error === 'string' ? raw.error : 'http_' + status,
    message:
      typeof raw.message === 'string' && (!language || language === 'fr' || language === 'en')
        ? raw.message
        : undefined,
    language: language === 'fr' ? 'fr' : 'en',
    ...(raw.detail && typeof raw.detail === 'object' && { detail: raw.detail }),
  };
  return { ...problem, message: problemText(problem, lang, write), language: lang };
}
