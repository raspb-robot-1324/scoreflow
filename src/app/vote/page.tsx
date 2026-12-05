"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { CheckBadges } from "@/components/check-badges";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import type { EventConfig, Project, SessionUser } from "@/lib/types";

export default function VotePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [event, setEvent] = useState<EventConfig | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [existing, setExisting] = useState<string[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      const session = await fetch("/api/session").then((r) => r.json());
      if (!session.user) {
        router.replace("/login");
        return;
      }
      setUser(session.user);
      if (session.user.role !== "voter") {
        setError(t("vote.wrongTrack"));
        setLoading(false);
        return;
      }
      const [projRes, votesRes] = await Promise.all([
        fetch("/api/projects"),
        fetch("/api/votes"),
      ]);
      const proj = await projRes.json();
      const votes = await votesRes.json();
      if (!projRes.ok) {
        setError(proj.error || t("vote.loadFailed"));
        setEvent(proj.event ?? null);
        setLoading(false);
        return;
      }
      setProjects(proj.projects ?? []);
      setEvent(proj.event);
      if (proj.event?.phase && proj.event.phase !== "voting") {
        setError(
          proj.event.phase === "judging"
            ? "Voting is closed. The event is in the judging phase."
            : "Peer voting is only open during the voting phase.",
        );
      }
      if (votes.ballot?.projectIds) {
        setSelected(votes.ballot.projectIds);
        setExisting(votes.ballot.projectIds);
      }
      setLoading(false);
    }
    load().catch(() => {
      setError(t("vote.loadFailed"));
      setLoading(false);
    });
  }, [router, t]);

  const limit = event?.peerVoteLimit ?? 3;
  const points = String(event?.peerVotePoints ?? 1);

  function toggle(id: string) {
    setMessage(null);
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= limit) return prev;
      return [...prev, id];
    });
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectIds: selected }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit votes");
      setExisting(selected);
      setMessage(
        t("vote.saved", { limit: String(limit), points }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  const votable = projects.filter((p) => !p.vetoed);
  const votingOpen = event?.phase === "voting";

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
          {t("vote.title", { limit: String(limit) })}
        </h1>
        <p className="mt-2 max-w-2xl text-sky-900/70">
          {t("vote.blurb", { limit: String(limit), points })}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Badge className="bg-sky-700 text-white">
            {t("vote.selected", {
              count: String(selected.length),
              limit: String(limit),
            })}
          </Badge>
          {existing && (
            <Badge variant="outline" className="border-emerald-300 text-emerald-800">
              {t("vote.ballotOnFile")}
            </Badge>
          )}
          {event && (
            <Badge variant="outline" className="capitalize">
              {event.phase}
            </Badge>
          )}
        </div>

        {loading && (
          <p className="mt-8 text-sky-800/70">{t("vote.loading")}</p>
        )}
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

        {!loading && user?.role === "voter" && votingOpen && (
          <>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {votable.map((project) => {
                const active = selected.includes(project.id);
                const full = selected.length >= limit && !active;
                return (
                  <button
                    key={project.id}
                    type="button"
                    disabled={full}
                    onClick={() => toggle(project.id)}
                    className={`bhx-panel p-5 text-left transition ${
                      active
                        ? "ring-2 ring-sky-500"
                        : full
                          ? "opacity-50"
                          : "hover:-translate-y-0.5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-xl font-semibold text-sky-950">
                          {project.name}
                        </h2>
                        <p className="mt-1 text-sm text-sky-800/75">
                          {project.tagline}
                        </p>
                      </div>
                      {active && (
                        <Badge className="bg-sky-600 text-white">
                          {t("vote.topPick")}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-4">
                      <CheckBadges checks={project.checks} compact />
                    </div>
                    <Link
                      href={`/projects/${project.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-4 inline-block text-sm text-sky-700 hover:underline"
                    >
                      {t("vote.openWriteup")}
                    </Link>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                onClick={submit}
                disabled={submitting || selected.length !== limit}
                className="bg-sky-700 text-white hover:bg-sky-800"
              >
                {submitting
                  ? t("vote.saving")
                  : t("vote.submit", { limit: String(limit) })}
              </Button>
              <Button
                variant="outline"
                onClick={() => setSelected([])}
                disabled={!selected.length}
              >
                {t("vote.clear")}
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
