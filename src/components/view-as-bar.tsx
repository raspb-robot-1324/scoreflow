"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { Role, SessionUser } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ViewAsBar({ user }: { user: SessionUser }) {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  if (user.trueRole !== "admin") return null;

  const OPTIONS: { role: Role | null; label: string; href: string }[] = [
    { role: null, label: t("viewAs.admin"), href: "/admin" },
    { role: "participant", label: t("viewAs.presenter"), href: "/dashboard" },
    { role: "voter", label: t("viewAs.voter"), href: "/vote" },
    { role: "judge", label: t("viewAs.judge"), href: "/judge" },
  ];

  async function setView(role: Role | null, href: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "viewAs", role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not switch view");
      }
      router.push(href);
      router.refresh();
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-amber-300/60 bg-amber-400 text-amber-950">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 md:px-6">
        <p className="text-sm font-medium">
          {user.viewAs
            ? t("viewAs.viewing", { role: user.viewAs })
            : t("viewAs.organizer")}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {OPTIONS.map((opt) => {
            const active = (user.viewAs ?? null) === opt.role;
            return (
              <button
                key={opt.label}
                type="button"
                disabled={busy || active}
                onClick={() => setView(opt.role, opt.href)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-semibold transition",
                  active
                    ? "bg-amber-950 text-amber-50"
                    : "bg-amber-200/80 text-amber-950 hover:bg-amber-100 disabled:opacity-60",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
