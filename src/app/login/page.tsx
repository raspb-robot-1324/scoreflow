"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocaleToggle, useI18n } from "@/lib/i18n";
import type { Role, SessionUser } from "@/lib/types";

type DemoUser = SessionUser;

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [backend, setBackend] = useState<"local" | "supabase">("local");
  const [demo, setDemo] = useState(false);

  const roleCopy: Record<Role, string> = {
    unassigned: t("login.blurb"),
    admin: "Create events, share codes, assign judges, veto, export.",
    judge: "Score assigned presenting teams with the rubric.",
    participant: "Presenting track — submit a project. You do not peer-vote.",
    voter: "Separate voting track — cast top-3 votes. You do not present.",
  };

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          if (data.user.role === "unassigned") router.replace("/join");
          else if (data.user.role === "admin") router.replace("/admin");
          else router.replace("/dashboard");
          return;
        }
        setDemo(Boolean(data.demo));
        setUsers(data.demoUsers ?? []);
        setBackend(data.backend === "supabase" ? "supabase" : "local");
      })
      .catch(() => setError(t("common.error")))
      .finally(() => setLoading(false));
  }, [router, t]);

  const grouped = useMemo(() => {
    const order: Role[] = ["admin", "judge", "participant", "voter"];
    return order.map((role) => ({
      role,
      users: users.filter((u) => u.role === role),
    }));
  }, [users]);

  async function demoSignIn(userId: string) {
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
      setError(t("common.error"));
      setBusy(null);
    }
  }

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy("form");
    setError(null);
    try {
      const res = await fetch(
        mode === "register" ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "register"
              ? { name, email, password: password || undefined }
              : { email, password: password || undefined },
          ),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auth failed");
      if (data.user?.role === "admin") router.push("/admin");
      else if (data.user?.role === "unassigned") router.push("/join");
      else router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auth failed");
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-10 md:px-6">
      <div className="mb-10 flex items-start justify-between gap-3">
        <BrandMark tone="dark" />
        <LocaleToggle tone="dark" />
      </div>

      <div className="bhx-panel p-6 md:p-8">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          {t("login.title")}
        </h1>
        <p className="mt-2 max-w-2xl text-sky-900/70">{t("login.blurb")}</p>

        <form onSubmit={submitAccount} className="mt-6 grid gap-3 md:max-w-md">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === "register" ? "default" : "outline"}
              className={mode === "register" ? "bg-sky-700 text-white" : ""}
              onClick={() => setMode("register")}
            >
              {t("login.create")}
            </Button>
            <Button
              type="button"
              variant={mode === "signin" ? "default" : "outline"}
              className={mode === "signin" ? "bg-sky-700 text-white" : ""}
              onClick={() => setMode("signin")}
            >
              {t("login.signin")}
            </Button>
          </div>
          {mode === "register" && (
            <div>
              <Label htmlFor="name">{t("login.name")}</Label>
              <Input
                id="name"
                className="mt-1"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}
          <div>
            <Label htmlFor="email">{t("login.email")}</Label>
            <Input
              id="email"
              type="email"
              className="mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="password">{t("login.password")}</Label>
            <Input
              id="password"
              type="password"
              className="mt-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={backend === "supabase" || !demo}
              minLength={6}
              placeholder={t("login.passwordHint")}
            />
          </div>
          <Button
            type="submit"
            disabled={busy === "form"}
            className="bg-sky-700 text-white hover:bg-sky-800"
          >
            {busy === "form"
              ? t("login.working")
              : mode === "register"
                ? t("login.submitCreate")
                : t("login.submitSignin")}
          </Button>
          <p className="text-xs text-sky-800/60">{t("login.after")}</p>
        </form>

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="mt-8">
          <Link
            href="/join"
            className="inline-flex h-8 items-center rounded-lg border border-sky-200 bg-white px-3 text-sm font-medium text-sky-900 hover:bg-sky-50"
          >
            {t("login.haveCode")}
          </Link>
        </div>

        {demo ? (
          <div className="mt-10 border-t border-sky-100 pt-8">
            <h2 className="font-display text-xl font-semibold text-sky-950">
              Quick demo personas
            </h2>
            <p className="mt-1 text-sm text-sky-800/70">
              Local testing only. Disabled for the live event.
            </p>
            {loading ? (
              <p className="mt-4 text-sky-800/70">{t("common.loading")}</p>
            ) : (
              <div className="mt-6 space-y-8">
                {grouped.map((group) => (
                  <section key={group.role}>
                    <div className="mb-3 flex items-center gap-3">
                      <Badge className="capitalize bg-sky-700 text-white">
                        {group.role}
                      </Badge>
                      <p className="text-sm text-sky-900/65">
                        {roleCopy[group.role]}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {group.users.slice(0, 6).map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          disabled={busy === user.id}
                          onClick={() => demoSignIn(user.id)}
                          className="rounded-xl border border-sky-200 bg-white/80 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md disabled:opacity-60"
                        >
                          <p className="font-semibold text-sky-950">
                            {user.name}
                          </p>
                          <p className="mt-1 text-xs text-sky-800/60">
                            {user.email}
                          </p>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
            <Button
              variant="outline"
              className="mt-6"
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
        ) : null}
      </div>
    </main>
  );
}
