import { en } from "./en";
import { fr } from "./fr";

export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "bhx_locale";

export type MessageKey = keyof typeof en;
/** Messages that come as `key.one` and `key.other`. */
export type CountKey = MessageKey extends infer Key
  ? Key extends `${infer Base}.one`
    ? Base
    : never
  : never;
/** Messages with ordinal forms: 1st, 2nd, 3rd, 4th. */
export type NthKey = MessageKey extends infer Key
  ? Key extends `${infer Base}.few`
    ? Base
    : never
  : never;
export type Vars = Record<string, string | number>;

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { en, fr };

export interface Translator {
  (key: MessageKey, vars?: Vars): string;
  /** Picks singular or plural the way the language does ("0 projet", "0 projects"). */
  count: (key: CountKey, count: number, vars?: Vars) => string;
  /** "1st choice", "2e choix". */
  nth: (key: NthKey, n: number) => string;
}

export function createTranslator(locale: Locale): Translator {
  const fill = (message: string, vars: Vars = {}) =>
    message.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match,
    );
  const rules = new Intl.PluralRules(locale);
  const t = ((key, vars) =>
    fill(MESSAGES[locale][key] ?? key, vars)) as Translator;
  t.count = (key, count, vars) => {
    const form = rules.select(count) === "one" ? "one" : "other";
    return t(`${key}.${form}` as MessageKey, { n: count, ...vars });
  };
  const ordinals = new Intl.PluralRules(locale, { type: "ordinal" });
  t.nth = (key, n) => t(`${key}.${ordinals.select(n)}` as MessageKey, { n });
  return t;
}

/** The first language we speak in the browser's list. English if none. */
export function preferredLocale(acceptLanguage: string | null): Locale {
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag.toLowerCase().slice(0, 2), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  const match = wanted.find(({ tag }) => LOCALES.some((l) => l === tag));
  return (match?.tag as Locale) ?? "en";
}
