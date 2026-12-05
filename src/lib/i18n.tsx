"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Locale = "en" | "fr";

const messages = {
  en: {
    "nav.projects": "Projects",
    "nav.submit": "Submit",
    "nav.vote": "Peer vote",
    "nav.judge": "Judge",
    "nav.leaderboard": "Leaderboard",
    "nav.join": "Join code",
    "nav.admin": "Admin",
    "nav.gallery": "Gallery",
    "nav.signIn": "Sign in",
    "nav.switchUser": "Switch user",
    "home.eyebrow": "Adapted from Hack Club Podium",
    "home.cta": "Create account / sign in",
    "home.continue": "Continue",
    "home.open": "Open app",
    "home.leaderboard": "View leaderboard",
    "home.gallery": "Public gallery",
    "home.blurb":
      "Presenters ship write-ups here. A separate voting track casts top-3 peer votes. Designated judges score with your rubric.",
    "gallery.title": "Project gallery",
    "gallery.subtitle":
      "Browse every BrébeufHx submission. Scan a booth QR to jump straight to a team.",
    "gallery.empty": "No projects yet — check back once submissions open.",
    "gallery.booth": "Booth",
    "judge.progress": "Judging progress",
    "judge.done": "scored",
    "judge.remaining": "remaining",
    "judge.next": "Next unscored",
    "common.loading": "Loading…",
    "common.error": "Something went wrong.",
  },
  fr: {
    "nav.projects": "Projets",
    "nav.submit": "Soumettre",
    "nav.vote": "Votes pairs",
    "nav.judge": "Juger",
    "nav.leaderboard": "Classement",
    "nav.join": "Code d'accès",
    "nav.admin": "Admin",
    "nav.gallery": "Galerie",
    "nav.signIn": "Connexion",
    "nav.switchUser": "Changer",
    "home.eyebrow": "Adapté de Hack Club Podium",
    "home.cta": "Créer un compte / se connecter",
    "home.continue": "Continuer",
    "home.open": "Ouvrir l'app",
    "home.leaderboard": "Voir le classement",
    "home.gallery": "Galerie publique",
    "home.blurb":
      "Les présentateurs publient ici. Une piste de vote séparée attribue 3 votes. Les juges notent avec votre grille.",
    "gallery.title": "Galerie des projets",
    "gallery.subtitle":
      "Parcourez les soumissions BrébeufHx. Scannez le QR du kiosque pour ouvrir une équipe.",
    "gallery.empty": "Aucun projet pour l'instant — revenez quand les soumissions ouvrent.",
    "gallery.booth": "Kiosque",
    "judge.progress": "Progression",
    "judge.done": "notés",
    "judge.remaining": "restants",
    "judge.next": "Prochain non noté",
    "common.loading": "Chargement…",
    "common.error": "Une erreur est survenue.",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "bhx_locale";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved === "en" || saved === "fr") setLocaleState(saved);
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useCallback(
    (key: MessageKey) => messages[locale][key] ?? messages.en[key] ?? key,
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

export function LocaleToggle({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setLocale(locale === "en" ? "fr" : "en")}
        className="rounded-lg border border-white/30 bg-white/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white backdrop-blur transition hover:bg-white/20"
        aria-label="Toggle language"
      >
        {locale === "en" ? "FR" : "EN"}
      </button>
    </div>
  );
}
