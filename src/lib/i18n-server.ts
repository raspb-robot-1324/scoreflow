import { cookies } from "next/headers";
import { translate, type Locale, type MessageKey } from "./i18n-messages";

export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  const value = jar.get("bhx_locale")?.value;
  return value === "fr" ? "fr" : "en";
}

export async function getTranslator() {
  const locale = await getLocale();
  return {
    locale,
    t: (key: MessageKey, vars?: Record<string, string>) =>
      translate(locale, key, vars),
  };
}
