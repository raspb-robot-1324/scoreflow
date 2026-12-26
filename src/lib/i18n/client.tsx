"use client";

import { createContext, useContext, useMemo } from "react";
import { createTranslator, type Locale, type Translator } from "./translate";

const Context = createContext<{ locale: Locale; t: Translator } | null>(null);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ locale, t: createTranslator(locale) }), [locale]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n needs an I18nProvider");
  return value;
}
