"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BoothBanner } from "@/components/booth-banner";
import { BrandMark } from "@/components/brand-mark";
import { ViewAsBar } from "@/components/view-as-bar";
import { Button } from "@/components/ui/button";
import { LocaleToggle, useI18n } from "@/lib/i18n";
import type { EventPhase, Role, SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";
import { canViewLeaderboard } from "@/lib/visibility";

type SessionProject = {
  id: string;
  name: string;
  boothNumber: string | null;
};

type NavLink = {
  href: string;
  label: string;
  /** Roles that can see this link. Use "*" for any signed-in or guest visitor. */
  roles: Array<Role | "*">;
  /** Public browse page — hide once someone has joined a track (duplicates Projects). */
  publicOnly?: boolean;
  /** Only real admins (not view-as previews). */
  trueAdminOnly?: boolean;
  /** Hide unless event phase is one of these (when known). */
  phases?: EventPhase[];
  /** Hide when the viewer cannot access the leaderboard. */
  requiresLeaderboardAccess?: boolean;
};

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const [phase, setPhase] = useState<EventPhase | null>(null);
  const [project, setProject] = useState<SessionProject | null>(null);
  /** Wait for session before sticky chrome — avoids a ghost header when booth mounts. */
  const [chromeReady, setChromeReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChromeReady(false);
    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.event?.phase) setPhase(data.event.phase);
        else setPhase(null);
        setProject(data.project ?? null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setChromeReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role, user?.projectId, pathname]);

  const links: NavLink[] = [
    {
      href: "/gallery",
      label: t("nav.gallery"),
      roles: ["*", "unassigned"],
      publicOnly: true,
      phases: ["submission", "voting", "judging"],
    },
    {
      href: "/dashboard",
      label: t("nav.projects"),
      roles: ["admin", "judge", "participant", "voter"],
    },
    {
      href: "/submit",
      label: t("nav.submit"),
      roles: ["participant"],
      phases: ["submission"],
    },
    {
      href: "/vote",
      label: t("nav.vote"),
      roles: ["voter"],
      phases: ["voting"],
    },
    {
      href: "/judge",
      label: t("nav.judge"),
      roles: ["judge", "admin"],
      phases: ["draft", "submission", "voting", "judging"],
    },
    {
      href: "/leaderboard",
      label: t("nav.leaderboard"),
      roles: ["admin", "judge", "unassigned", "*"],
      phases: ["submission", "voting", "judging"],
      /** Presenters/voters are blocked from rankings — hide the nav entry too. */
      requiresLeaderboardAccess: true,
    },
    {
      href: "/join",
      label: t("nav.join"),
      // Already-tracked presenters/voters/judges don't need Join in the top nav.
      roles: ["unassigned", "admin"],
    },
    {
      href: "/admin",
      label: t("nav.admin"),
      roles: ["admin"],
      trueAdminOnly: true,
    },
  ];

  async function logout() {
    await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/login");
    router.refresh();
  }

  const hasTrackRole =
    !!user &&
    (user.role === "admin" ||
      user.role === "judge" ||
      user.role === "participant" ||
      user.role === "voter");

  const isRealAdmin = user?.trueRole === "admin";
  const showBoothBanner =
    chromeReady &&
    !!user &&
    user.role === "participant" &&
    phase === "voting" &&
    !!project?.boothNumber;

  const nav = (
    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
      <Link href="/" className="shrink-0 text-white">
        <BrandMark />
      </Link>
      <nav className="hidden items-center gap-1 md:flex">
        {links.map((link) => {
          if (link.publicOnly && hasTrackRole) return null;
          if (link.trueAdminOnly && !isRealAdmin) return null;
          if (link.trueAdminOnly && user?.viewAs) return null;
          if (link.requiresLeaderboardAccess && !canViewLeaderboard(user)) {
            return null;
          }

          const publicLink = link.roles.includes("*");
          if (user && !publicLink && !link.roles.includes(user.role)) {
            return null;
          }
          if (!user && !publicLink) {
            return null;
          }
          // Admins keep admin console; phase filters apply to others.
          if (
            link.phases &&
            phase &&
            user?.role !== "admin" &&
            !link.trueAdminOnly &&
            !link.phases.includes(phase)
          ) {
            return null;
          }
          // Guests: hide gallery/leaderboard in draft/closed
          if (link.phases && phase && !user && !link.phases.includes(phase)) {
            return null;
          }
          const active = pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition",
                active
                  ? "bg-white/15 text-white"
                  : "text-sky-100/80 hover:bg-white/10 hover:text-white",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-2">
        <LocaleToggle />
        {user ? (
          <>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <p className="text-xs capitalize text-sky-100/70">
                {user.viewAs ? `${t("common.as")} ${user.viewAs}` : user.role}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="bg-white text-sky-800 hover:bg-sky-50"
              onClick={logout}
            >
              {t("nav.switchUser")}
            </Button>
          </>
        ) : (
          <Link
            href="/login"
            className="inline-flex h-7 items-center rounded-lg bg-white px-2.5 text-[0.8rem] font-medium text-sky-800 hover:bg-sky-50"
          >
            {t("nav.signIn")}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div
      // Remount sticky chrome once session is known so booth+nav share one layer.
      key={chromeReady ? `chrome-${showBoothBanner ? "booth" : "plain"}` : "boot"}
      className={cn(chromeReady && "sticky top-0 z-40")}
    >
      {user && isRealAdmin ? <ViewAsBar user={user} /> : null}
      {showBoothBanner ? (
        <BoothBanner
          boothNumber={project!.boothNumber!}
          projectId={project!.id}
          projectName={project!.name}
        />
      ) : null}
      <header className="border-b border-white/10 bg-[#0369a1]/80 backdrop-blur-xl">
        {nav}
      </header>
    </div>
  );
}
