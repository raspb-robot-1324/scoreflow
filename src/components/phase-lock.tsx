import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import type { EventPhase, SessionUser } from "@/lib/types";

export function PhaseLockScreen({
  user,
  phase,
  title,
  message,
  homeHref = "/",
}: {
  user: SessionUser | null;
  phase?: EventPhase | null;
  title: string;
  message: string;
  homeHref?: string;
}) {
  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        <div className="bhx-panel p-6 md:p-8">
          <p className="text-sm font-medium uppercase tracking-wide text-sky-700/70">
            Phase · <span className="capitalize">{phase ?? "—"}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-sky-950">
            {title}
          </h1>
          <p className="mt-3 text-sky-900/70">{message}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {user?.trueRole === "admin" || user?.role === "admin" ? (
              <Link
                href="/admin"
                className="inline-flex rounded-full bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800"
              >
                Open admin
              </Link>
            ) : null}
            <Link
              href={homeHref}
              className="inline-flex rounded-full border border-sky-300 bg-white px-5 py-2.5 text-sm font-semibold text-sky-800 hover:bg-sky-50"
            >
              Back home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
