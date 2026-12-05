"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Role, SessionUser } from "@/lib/types";

type DemoUser = SessionUser;

const roleCopy: Record<Role, string> = {
  admin: "Create rubrics, assign judges, veto, and flag AI usage.",
  judge: "Score assigned teams with the official rubric.",
  participant: "Browse projects and cast your top-3 peer votes.",
};

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          router.replace("/dashboard");
          return;
        }
        setUsers(data.demoUsers ?? []);
      })
      .catch(() => setError("Could not load demo users."))
      .finally(() => setLoading(false));
  }, [router]);

  const grouped = useMemo(() => {
    const order: Role[] = ["admin", "judge", "participant"];
    return order.map((role) => ({
      role,
      users: users.filter((u) => u.role === role),
    }));
  }, [users]);

  async function signIn(userId: string) {
    setBusy(userId);
    setError(null);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action: "login" }),
      });
      if (!res.ok) throw new Error("Login failed");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Could not sign in. Try again.");
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-10 md:px-6">
      <div className="mb-10 text-sky-900">
        <BrandMark tone="dark" />
      </div>

      <div className="bhx-panel p-6 md:p-8">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          Demo sign-in
        </h1>
        <p className="mt-2 max-w-2xl text-sky-900/70">
          Magic-link auth from Podium is replaced with a local role switcher so
          you can try participant voting, judge scoring, and organizer tools
          without email credentials.
        </p>

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="mt-8 text-sky-800/70">Loading demo roster…</p>
        ) : (
          <div className="mt-8 space-y-8">
            {grouped.map((group) => (
              <section key={group.role}>
                <div className="mb-3 flex items-center gap-3">
                  <Badge className="capitalize bg-sky-700 text-white">
                    {group.role}
                  </Badge>
                  <p className="text-sm text-sky-900/65">{roleCopy[group.role]}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.users.slice(0, group.role === "participant" ? 6 : 8).map(
                    (user) => (
                      <button
                        key={user.id}
                        type="button"
                        disabled={busy === user.id}
                        onClick={() => signIn(user.id)}
                        className="rounded-xl border border-sky-200 bg-white/80 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md disabled:opacity-60"
                      >
                        <p className="font-semibold text-sky-950">{user.name}</p>
                        <p className="mt-1 text-xs text-sky-800/60">{user.email}</p>
                        {busy === user.id && (
                          <p className="mt-2 text-xs text-sky-600">Signing in…</p>
                        )}
                      </button>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={async () => {
              await fetch("/api/session", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "reset" }),
              });
              window.location.reload();
            }}
          >
            Reset demo data
          </Button>
        </div>
      </div>
    </main>
  );
}
