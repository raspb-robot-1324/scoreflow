import { cookies, headers } from "next/headers";
import { cache } from "react";
import {
  createTranslator,
  LOCALE_COOKIE,
  LOCALES,
  preferredLocale,
  type Locale,
} from "./translate";

export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return (
    LOCALES.find((locale) => locale === chosen) ??
    preferredLocale((await headers()).get("accept-language"))
  );
});

export async function getTranslator() {
  return createTranslator(await getLocale());
}
