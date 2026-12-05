"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SessionUser } from "@/lib/types";

export default function JoinPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [seedHints, setSeedHints] = useState<{
    participantJoinCode?: string;
    voterJoinCode?: string;
    judgeInviteCode?: string;
    organizerJoinCode?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/session")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setUser(data.user);
        setDemo(Boolean(data.demo));
        if (data.user.role === "admin") {
          router.replace("/admin");
          return;
        }
        if (data.demo && data.event) {
          setSeedHints({
            participantJoinCode: data.event.participantJoinCode,
            voterJoinCode: data.event.voterJoinCode,
            judgeInviteCode: data.event.judgeInviteCode,
            organizerJoinCode: data.event.organizerJoinCode,
          });
        }
      });
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Join failed");
      setMessage(data.message);
      setUser(data.user);
      setTimeout(() => {
        router.push(data.user?.role === "admin" ? "/admin" : "/dashboard");
        router.refresh();
      }, 700);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Join failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-10">
      <BrandMark tone="dark" />
      <div className="bhx-panel mt-8 p-6 md:p-8">
        <h1 className="font-display text-3xl font-bold text-sky-950">
          Join an event track
        </h1>
        <p className="mt-2 text-sky-900/70">
          Signed in as {user?.name ?? "…"}. Enter the organizer code for your
          track:
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-sky-900/75">
          <li>
            <strong>Presenter code</strong> — you build & submit a project (no
            peer voting)
          </li>
          <li>
            <strong>Voter code</strong> — unrelated track; you cast top-3 votes
            only
          </li>
          <li>
            <strong>Judge code</strong> — designated rubric scoring
          </li>
          <li>
            <strong>Organizer code</strong> — co-admins (private)
          </li>
        </ul>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <div>
            <Label htmlFor="code">Event track code</Label>
            <Input
              id="code"
              className="mt-1 font-mono uppercase"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ask your organizer"
              required
            />
          </div>
          <Button
            type="submit"
            disabled={busy}
            className="bg-sky-700 text-white hover:bg-sky-800"
          >
            {busy ? "Joining…" : "Join track"}
          </Button>
        </form>

        {demo && seedHints ? (
          <p className="mt-4 rounded-lg border border-sky-100 bg-sky-50 px-3 py-2 text-xs text-sky-800/80">
            Demo codes — presenters:{" "}
            <span className="font-mono">{seedHints.participantJoinCode}</span>
            {" · "}voters:{" "}
            <span className="font-mono">{seedHints.voterJoinCode}</span>
            {" · "}judges:{" "}
            <span className="font-mono">{seedHints.judgeInviteCode}</span>
          </p>
        ) : null}

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
