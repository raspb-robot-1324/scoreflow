import Link from "next/link";
import Image from "next/image";
import { BrandMark } from "@/components/brand-mark";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export default async function HomePage() {
  const [user, db] = await Promise.all([getSessionUser(), readDb()]);
  const href = user
    ? user.role === "unassigned"
      ? "/join"
      : "/dashboard"
    : "/login";
  const event = db.events[0];

  return (
    <main className="min-h-screen">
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
          <div className="flex items-center justify-between">
            <BrandMark size={42} />
            <Link
              href={href}
              className="rounded-full border border-white/40 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur transition hover:bg-white/20"
            >
              {user ? "Open app" : "Enter judging"}
            </Link>
          </div>

          <div className="my-auto max-w-3xl py-16">
            <p className="rise-in mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-sm text-sky-50">
              <Image src="/logo.svg" alt="" width={18} height={18} />
              Adapted from Hack Club Podium
            </p>
            <h1 className="rise-in-delay-1 font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
              BrébeufHx 10.0
            </h1>
            <p className="rise-in-delay-2 mt-5 max-w-xl text-lg text-sky-50/90 md:text-xl">
              Presenters ship write-ups here. A separate voting track casts top-3
              peer votes. Designated judges score with your rubric.
            </p>
            <div className="rise-in-delay-2 mt-8 flex flex-wrap gap-3">
              <Link
                href={href}
                className="rounded-full bg-white px-6 py-3 text-base font-semibold text-sky-800 shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
              >
                {user ? "Continue" : "Create account / sign in"}
              </Link>
              <Link
                href="/leaderboard"
                className="rounded-full border-2 border-white px-6 py-3 text-base font-semibold text-white transition hover:bg-white/10"
              >
                View leaderboard
              </Link>
            </div>
            <p className="mt-6 text-sm text-sky-100/80">
              {event ? (
                <>
                  {event.name} · phase{" "}
                  <span className="font-semibold capitalize">{event.phase}</span>
                  {" · "}demo codes HACK / VOTE / JUDGE on /join
                </>
              ) : (
                "Organizers create the event from the admin console."
              )}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
