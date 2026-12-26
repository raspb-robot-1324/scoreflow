"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import { LOCALE_COOKIE } from "@/lib/i18n/translate";

export function LanguageToggle() {
  const router = useRouter();
  const { locale } = useI18n();
  const next = locale === "fr" ? "en" : "fr";
  return (
    <button
      type="button"
      lang={next}
      aria-label={next === "fr" ? "Passer au français" : "Switch to English"}
      className="nav-item"
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
    >
      {next.toUpperCase()}
    </button>
  );
}
