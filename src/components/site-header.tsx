"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { ViewAsBar } from "@/components/view-as-bar";
import { Button } from "@/components/ui/button";
import { LocaleToggle, useI18n } from "@/lib/i18n";
import type { EventPhase, Role, SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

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
};

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const [phase, setPhase] = useState<EventPhase | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.event?.phase) setPhase(data.event.phase);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role, pathname]);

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
      roles: ["admin", "judge", "participant", "unassigned", "*"],
      phases: ["submission", "voting", "judging"],
    },
    {
      href: "/join",
      label: t("nav.join"),
      roles: ["unassigned", "admin", "participant", "voter", "judge"],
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

  return (
    <>
      {user && isRealAdmin ? <ViewAsBar user={user} /> : null}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0369a1]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <Link href="/" className="shrink-0 text-white">
            <BrandMark />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              if (link.publicOnly && hasTrackRole) return null;
              if (link.trueAdminOnly && !isRealAdmin) return null;
              if (link.trueAdminOnly && user?.viewAs) return null;

              const publicLink = link.roles.includes("*");
              if (user && !publicLink && !link.roles.includes(user.role)) {
                return null;
              }
              if (!user && !publicLink && link.href !== "/leaderboard") {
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
              if (
                link.phases &&
                phase &&
                !user &&
                !link.phases.includes(phase)
              ) {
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
                    {user.viewAs
                      ? `${t("common.as")} ${user.viewAs}`
                      : user.role}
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
      </header>
    </>
  );
}
