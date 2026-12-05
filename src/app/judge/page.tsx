"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { CheckBadges } from "@/components/check-badges";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type {
  JudgeScore,
  Project,
  RubricCriterion,
  SessionUser,
} from "@/lib/types";

export default function JudgePage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [rubric, setRubric] = useState<RubricCriterion[]>([]);
  const [scores, setScores] = useState<JudgeScore[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    const session = await fetch("/api/session").then((r) => r.json());
    if (!session.user) {
      router.replace("/login");
      return;
    }
    if (session.user.role !== "judge" && session.user.role !== "admin") {
      setUser(session.user);
      setError("Switch to a judge or admin demo account to score projects.");
      setLoading(false);
      return;
    }
    setUser(session.user);
    const data = await fetch("/api/judge").then((r) => r.json());
    if (!data.projects) {
      setError(data.error || "Could not load assignments");
      setLoading(false);
      return;
    }
    setProjects(data.projects);
    setRubric(data.rubric ?? []);
    setScores(data.scores ?? []);
    const first = data.projects[0]?.id ?? null;
    setActiveId(first);
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => {
      setError("Failed to load judge workspace.");
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const active = useMemo(
    () => projects.find((p) => p.id === activeId) ?? null,
    [projects, activeId],
  );

  const progress = useMemo(() => {
    const scoredIds = new Set(
      scores
        .filter((s) => user?.role === "admin" || s.judgeId === user?.id)
        .map((s) => s.projectId),
    );
    const done = projects.filter((p) => scoredIds.has(p.id)).length;
    const total = projects.length;
    const nextUnscored =
      projects.find((p) => !scoredIds.has(p.id))?.id ?? null;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0, nextUnscored };
  }, [projects, scores, user?.id, user?.role]);

  useEffect(() => {
    if (!active) return;
    const existing = scores.find(
      (s) => s.projectId === active.id && s.judgeId === user?.id,
    );
    if (existing) {
      setForm({ ...existing.scores });
      setNotes(existing.notes || "");
    } else {
      const blank: Record<string, number> = {};
      for (const c of rubric) blank[c.id] = Math.round(c.maxScore / 2);
      setForm(blank);
      setNotes("");
    }
  }, [active, scores, rubric, user?.id]);

  async function save() {
    if (!active) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: active.id,
          scores: form,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save score");
      setMessage(`Score saved (normalized ${data.total.toFixed(1)} / 100).`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          Judge scoring
        </h1>
        <p className="mt-2 max-w-2xl text-sky-900/70">
          Score only the projects assigned to you using the organizer rubric.
          Peer votes are separate and always count for 1 point each.
        </p>

        {!loading && projects.length > 0 && (
          <div className="mt-6 rounded-2xl border border-sky-100 bg-white/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-sky-900">Judging progress</p>
                <p className="text-xs text-sky-800/65">
                  {progress.done} scored · {progress.total - progress.done} remaining
                </p>
              </div>
              {progress.nextUnscored && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveId(progress.nextUnscored)}
                >
                  Next unscored
                </Button>
              )}
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-sky-600 transition-all duration-500"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
          </div>
        )}

        {loading && <p className="mt-8 text-sky-800/70">Loading assignments…</p>}
        {error && (
          <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {message && (
          <p className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}

        {!loading && projects.length === 0 && !error && (
          <p className="mt-8 text-sky-800/70">
            No projects assigned yet. Ask an organizer to assign teams to you.
          </p>
        )}

        {projects.length > 0 && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
            <aside className="space-y-2">
              {projects.map((project) => {
                const done = scores.some(
                  (s) =>
                    s.projectId === project.id &&
                    (user?.role === "admin" || s.judgeId === user?.id),
                );
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setActiveId(project.id)}
                    className={`w-full rounded-xl border px-3 py-3 text-left ${
                      activeId === project.id
                        ? "border-sky-500 bg-white shadow"
                        : "border-sky-200 bg-white/60 hover:border-sky-300"
                    }`}
                  >
                    <p className="font-medium text-sky-950">{project.name}</p>
                    <p className="mt-1 text-xs text-sky-700/65">
                      {project.boothNumber ? `Booth ${project.boothNumber} · ` : ""}
                      {done ? "Scored" : "Needs score"}
                      {project.aiFlagged ? " · AI flagged" : ""}
                      {project.vetoed ? " · Vetoed" : ""}
                    </p>
                  </button>
                );
              })}
            </aside>

            {active && (
              <section className="bhx-panel p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-sky-950">
                      {active.name}
                    </h2>
                    <p className="mt-1 text-sm text-sky-800/75">{active.tagline}</p>
                  </div>
                  <div className="flex gap-2">
                    {active.vetoed && (
                      <Badge className="bg-rose-600 text-white">Vetoed</Badge>
                    )}
                    {active.aiFlagged && (
                      <Badge className="bg-amber-500 text-white">AI flagged</Badge>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <CheckBadges checks={active.checks} />
                </div>

                <p className="mt-3 text-sm text-sky-900/75">{active.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {active.tags?.map((tag) => (
                    <Badge
                      key={tag}
                      variant="outline"
                      className="border-sky-200 text-sky-800"
                    >
                      #{tag}
                    </Badge>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <a className="text-sky-700 hover:underline" href={active.githubUrl} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                  {active.websiteUrl && (
                    <a className="text-sky-700 hover:underline" href={active.websiteUrl} target="_blank" rel="noreferrer">
                      Website
                    </a>
                  )}
                  {active.videoUrl && (
                    <a className="text-sky-700 hover:underline" href={active.videoUrl} target="_blank" rel="noreferrer">
                      Video
                    </a>
                  )}
                  {active.devpostUrl && (
                    <a className="text-sky-700 hover:underline" href={active.devpostUrl} target="_blank" rel="noreferrer">
                      Devpost mirror
                    </a>
                  )}
                  <Link className="text-sky-700 hover:underline" href={`/projects/${active.id}`}>
                    Full write-up
                  </Link>
                </div>

                {active.vetoed ? (
                  <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                    This project was vetoed and cannot be scored.
                  </p>
                ) : (
                  <div className="mt-6 space-y-5">
                    {rubric.map((criterion) => (
                      <div key={criterion.id}>
                        <div className="mb-2 flex items-end justify-between gap-3">
                          <div>
                            <Label className="text-sky-950">{criterion.name}</Label>
                            <p className="text-xs text-sky-800/65">
                              {criterion.description} · weight {criterion.weight}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-sky-800">
                            {form[criterion.id] ?? 0}/{criterion.maxScore}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={criterion.maxScore}
                          step={1}
                          value={form[criterion.id] ?? 0}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              [criterion.id]: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-sky-600"
                        />
                      </div>
                    ))}

                    <div>
                      <Label htmlFor="notes">Judge notes</Label>
                      <Textarea
                        id="notes"
                        className="mt-2"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Strengths, concerns, demo notes…"
                      />
                    </div>

                    <Button
                      onClick={save}
                      disabled={saving}
                      className="bg-sky-700 text-white hover:bg-sky-800"
                    >
                      {saving ? "Saving…" : "Save rubric score"}
                    </Button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
