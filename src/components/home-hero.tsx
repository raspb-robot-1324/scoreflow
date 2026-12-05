"use client";

import Link from "next/link";
import Image from "next/image";
import { BrandMark } from "@/components/brand-mark";
import { LocaleToggle, useI18n } from "@/lib/i18n";

export function HomeHero({
  href,
  eventName,
  phase,
  signedIn,
  showLeaderboard = true,
  showGallery = true,
}: {
  href: string;
  eventName?: string;
  phase?: string;
  signedIn: boolean;
  showLeaderboard?: boolean;
  /** Public browse page — hide for people who already have Projects. */
  showGallery?: boolean;
}) {
  const { t } = useI18n();

  return (
    <section className="relative min-h-[100svh] overflow-hidden bhx-hero-surface text-white">
      <div className="pointer-events-none absolute inset-0">
        {[10, 20, 30, 40, 55, 70, 82, 92].map((left, i) => (
          <span
            key={left}
            className="snowflake absolute text-2xl text-white"
            style={{
              left: `${left}%`,
              animationDelay: `${i * 0.8}s`,
              animationDuration: `${8 + (i % 4)}s`,
            }}
          >
            {i % 2 === 0 ? "❄" : "❅"}
          </span>
        ))}
      </div>

      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-5xl flex-col px-6 py-8">
        <div className="flex items-center justify-between gap-3">
          <BrandMark size={42} />
          <div className="flex items-center gap-2">
            <LocaleToggle />
            <Link
              href={href}
              className="rounded-full border border-white/40 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur transition hover:bg-white/20"
            >
              {signedIn ? t("home.open") : t("nav.signIn")}
            </Link>
          </div>
        </div>

        <div className="my-auto max-w-3xl py-16">
          <div className="rise-in mb-6 inline-flex items-center rounded-2xl bg-white/95 p-3 shadow-lg ring-1 ring-white/50">
            <Image
              src="/logo.png"
              alt="BrébeufHx"
              width={220}
              height={220}
              className="h-auto w-[min(52vw,220px)] object-contain"
              priority
            />
          </div>
          <p className="rise-in mb-4 text-sm font-medium uppercase tracking-[0.2em] text-sky-50/90">
            {t("home.eyebrow")}
          </p>
          <h1 className="rise-in-delay-1 font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">
            10.0 Judging
          </h1>
          <p className="rise-in-delay-2 mt-5 max-w-xl text-lg text-sky-50/90 md:text-xl">
            {t("home.blurb")}
          </p>
          <div className="rise-in-delay-2 mt-8 flex flex-wrap gap-3">
            <Link
              href={href}
              className="rounded-full bg-white px-6 py-3 text-base font-semibold text-sky-800 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              {signedIn ? t("home.continue") : t("home.cta")}
            </Link>
            {showGallery ? (
              <Link
                href="/gallery"
                className="rounded-full border-2 border-white px-6 py-3 text-base font-semibold text-white transition hover:bg-white/10"
              >
                {t("home.gallery")}
              </Link>
            ) : null}
            {showLeaderboard ? (
              <Link
                href="/leaderboard"
                className="rounded-full border-2 border-white/50 px-6 py-3 text-base font-semibold text-white/90 transition hover:bg-white/10"
              >
                {t("home.leaderboard")}
              </Link>
            ) : null}
          </div>
          <p className="mt-6 text-sm text-sky-100/80">
            {eventName ? (
              <>
                {eventName} · {t("home.phase")}{" "}
                <span className="font-semibold capitalize">{phase}</span>
                {" · "}
                {t("home.joinHint")}
              </>
            ) : (
              t("home.noEvent")
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
