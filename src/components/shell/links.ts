import type { MessageKey } from "@/lib/i18n/translate";
import type { Role } from "@/lib/types";

export type NavLink = { href: string; label: MessageKey };

const PROJECTS: NavLink = { href: "/projects", label: "nav.projects" };
const RESULTS: NavLink = { href: "/leaderboard", label: "nav.results" };

export function linksFor(role: Role | undefined): NavLink[] {
  switch (role) {
    case "participant":
      return [{ href: "/submit", label: "nav.mine" }, PROJECTS];
    case "voter":
      return [{ href: "/vote", label: "nav.vote" }, PROJECTS];
    case "judge":
      return [{ href: "/judge", label: "nav.judge" }, PROJECTS, RESULTS];
    case "entrepreneur":
      return [{ href: "/prize", label: "nav.prize" }, PROJECTS];
    case "admin":
      return [{ href: "/admin", label: "nav.admin" }, PROJECTS, RESULTS];
    case "unassigned":
      return [{ href: "/join", label: "nav.code" }, PROJECTS];
    default:
      return [PROJECTS, { href: "/login", label: "nav.login" }];
  }
}

export const isCurrent = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);
