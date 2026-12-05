"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import type { SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Projects" },
  { href: "/submit", label: "Submit" },
  { href: "/vote", label: "Peer vote" },
  { href: "/judge", label: "Judge" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/admin", label: "Admin" },
];

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0369a1]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="shrink-0 text-white">
          <BrandMark />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            if (link.href === "/admin" && user?.role !== "admin") return null;
            if (link.href === "/judge" && user && user.role === "participant")
              return null;
            if (link.href === "/vote" && user && user.role !== "participant")
              return null;
            if (
              link.href === "/submit" &&
              user &&
              user.role !== "participant" &&
              user.role !== "admin"
            )
              return null;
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
                Switch user
              </Button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-7 items-center rounded-lg bg-white px-2.5 text-[0.8rem] font-medium text-sky-800 hover:bg-sky-50"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
