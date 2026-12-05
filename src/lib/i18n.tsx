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
import { useRouter } from "next/navigation";
import {
  messages,
  translate,
  type Locale,
  type MessageKey,
} from "./i18n-messages";

export type { Locale, MessageKey };
export { messages, translate };

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Record<string, string>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "bhx_locale";
const COOKIE_KEY = "bhx_locale";

function persistLocale(next: Locale) {
  window.localStorage.setItem(STORAGE_KEY, next);
  document.cookie = `${COOKIE_KEY}=${next};path=/;max-age=31536000;samesite=lax`;
  document.documentElement.lang = next;
}

export function I18nProvider({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved === "en" || saved === "fr") {
      setLocaleState(saved);
      persistLocale(saved);
      if (saved !== initialLocale) router.refresh();
    } else {
      persistLocale(initialLocale);
    }
    // Only hydrate from storage on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      persistLocale(next);
      router.refresh();
    },
    [router],
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string>) =>
      translate(locale, key, vars),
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

export function LocaleToggle({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const { locale, setLocale } = useI18n();
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setLocale(locale === "en" ? "fr" : "en")}
        className={
          tone === "light"
            ? "rounded-lg border border-white/30 bg-white/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-white backdrop-blur transition hover:bg-white/20"
            : "rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-sky-900 transition hover:bg-sky-50"
        }
        aria-label="Toggle language"
      >
        {locale === "en" ? "FR" : "EN"}
      </button>
    </div>
  );
}
