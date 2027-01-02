"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EDITION } from "@/lib/edition";
import { useI18n } from "@/lib/i18n/client";
import type { SessionUser } from "@/lib/types";
import { AccountMenu } from "./account-menu";
import { LanguageToggle } from "./language-toggle";
import { isCurrent, linksFor } from "./links";
import { useLiveEvent } from "./live-event";
import { PhaseStatus } from "./phase-status";
import { Clock } from "./clock";

type NavUser = Pick<SessionUser, "name" | "email" | "role" | "trueRole" | "viewAs">;

/** "My project" is "My team" until projects open. */
function useLinks(user: NavUser | null) {
  const phase = useLiveEvent()?.phase;
  const early = phase === "draft" || phase === "teams";
  return linksFor(user?.role).map((link) =>
    early && link.href === "/submit" ? { ...link, label: "nav.team" as const } : link,
  );
}

export function TopNav({ user }: { user: NavUser | null }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const links = useLinks(user);
  return (
    <nav
      aria-label={t("nav.main")}
      className="no-print sticky top-0 z-50 flex h-[var(--nav)] items-center justify-between gap-3 border-b-3 border-ink bg-ui px-gutter"
    >
      <Link href="/" className="font-px text-[32px] leading-none no-underline">
        {EDITION.brand}
      </Link>
      <div className="min-w-0 flex-1 pl-1 md:hidden">
        <PhaseStatus className="text-[21px]" />
      </div>
      <div className="flex flex-none items-center gap-1 md:gap-2">
        <div className="hidden items-center gap-1 md:flex lg:gap-3">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="nav-item"
              aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
            >
              {t(link.label)}
            </Link>
          ))}
        </div>
        <LanguageToggle />
        {user && <AccountMenu user={user} />}
      </div>
    </nav>
  );
}

/** Status bar on a computer, thumb-reach navigation on a phone. */
export function Taskbar({ user }: { user: NavUser | null }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const links = useLinks(user);
  return (
    <div className="safe-task no-print fixed inset-x-0 bottom-0 z-40 border-t-3 border-ink bg-ui shadow-[inset_0_3px_#fff]">
      <div className="hidden h-[53px] items-center justify-between gap-6 px-gutter pt-[3px] md:flex">
        <PhaseStatus />
        <Clock />
      </div>
      <nav aria-label={t("nav.main")} className="flex gap-1.5 px-1.5 pb-1 pt-[7px] md:hidden">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isCurrent(pathname, link.href) ? "page" : undefined}
            className="btn btn-alt min-h-[46px] flex-1 px-1.5 py-1 text-[16px] leading-tight"
          >
            {t(link.label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
