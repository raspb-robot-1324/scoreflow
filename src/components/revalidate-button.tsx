"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RevalidateButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/validate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Validation failed");
      setMessage("Checks refreshed.");
      router.refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Validation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <Button onClick={run} disabled={busy} className="bg-sky-700 text-white hover:bg-sky-800">
        {busy ? "Running checks…" : "Re-run ship checks"}
      </Button>
      {message && <p className="text-sm text-sky-800/70">{message}</p>}
    </div>
  );
}
