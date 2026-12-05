"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { LocaleToggle, useI18n } from "@/lib/i18n";
import type { Role, SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

type NavLink = {
  href: string;
  label: string;
  /** Roles that can see this link. Use "*" for any signed-in or guest visitor. */
  roles: Array<Role | "*">;
  /** Public browse page — hide once someone has joined a track (duplicates Projects). */
  publicOnly?: boolean;
};

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();

  const links: NavLink[] = [
    {
      href: "/gallery",
      label: t("nav.gallery"),
      roles: ["*", "unassigned"],
      publicOnly: true,
    },
    {
      href: "/dashboard",
      label: t("nav.projects"),
      roles: ["admin", "judge", "participant", "voter"],
    },
    { href: "/submit", label: t("nav.submit"), roles: ["participant", "admin"] },
    { href: "/vote", label: t("nav.vote"), roles: ["voter"] },
    { href: "/judge", label: t("nav.judge"), roles: ["judge", "admin"] },
    {
      href: "/leaderboard",
      label: t("nav.leaderboard"),
      roles: ["admin", "judge", "participant", "unassigned", "*"],
    },
    {
      href: "/join",
      label: t("nav.join"),
      roles: ["unassigned", "admin", "participant", "voter", "judge"],
    },
    { href: "/admin", label: t("nav.admin"), roles: ["admin"] },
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

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0369a1]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="shrink-0 text-white">
          <BrandMark />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            if (link.publicOnly && hasTrackRole) return null;

            const publicLink = link.roles.includes("*");
            if (user && !publicLink && !link.roles.includes(user.role)) {
              return null;
            }
            if (!user && !publicLink && link.href !== "/leaderboard") {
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
                <p className="text-xs capitalize text-sky-100/70">{user.role}</p>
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
  );
}
