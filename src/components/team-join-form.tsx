"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TeamJoinForm() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/projects/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Join failed");
      router.push(`/projects/${data.project.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Join failed");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
      <Input
        value={joinCode}
        onChange={(e) => setJoinCode(e.target.value)}
        placeholder="TEAM… join code"
        className="font-mono uppercase sm:max-w-xs"
        required
      />
      <Button
        type="submit"
        disabled={busy}
        className="bg-sky-700 text-white hover:bg-sky-800"
      >
        {busy ? "Joining…" : "Join team"}
      </Button>
      {error && <p className="text-sm text-rose-700 sm:basis-full">{error}</p>}
    </form>
  );
}
