"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import type {
  EventConfig,
  EventPhase,
  JudgeAssignment,
  LeaderboardEntry,
  OrganizerChecklist,
  Project,
  RubricCriterion,
  SessionUser,
  User,
} from "@/lib/types";

const phases: EventPhase[] = [
  "draft",
  "submission",
  "voting",
  "judging",
  "closed",
];

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [event, setEvent] = useState<EventConfig | null>(null);
  const [events, setEvents] = useState<EventConfig[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<JudgeAssignment[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [checklist, setChecklist] = useState<OrganizerChecklist | null>(null);
  const [rubric, setRubric] = useState<RubricCriterion[]>([]);
  const [judgeId, setJudgeId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [vetoReason, setVetoReason] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [boothNumber, setBoothNumber] = useState("");
  const [newEventName, setNewEventName] = useState("");
  const [newEventDescription, setNewEventDescription] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    const session = await fetch("/api/session").then((r) => r.json());
    if (!session.user) {
      router.replace("/login");
      return;
    }
    setUser(session.user);
    if (session.user.trueRole === "admin" && session.user.viewAs) {
      setError(
        "You're previewing another role. Click Admin in the amber bar to return.",
      );
      setLoading(false);
      return;
    }
    if (session.user.role !== "admin") {
      setError("Organizer tools require an admin account.");
      setLoading(false);
      return;
    }
    const data = await fetch("/api/admin").then((r) => r.json());
    if (data.error) {
      setError(data.error);
      setLoading(false);
      return;
    }
    setEvent(data.event);
    setEvents(data.events ?? []);
    setProjects(data.projects ?? []);
    setUsers(data.users ?? []);
    setAssignments(data.assignments ?? []);
    setLeaderboard(data.leaderboard ?? []);
    setChecklist(data.checklist);
    setRubric(data.event?.rubric ?? []);
    const projectList: Project[] = data.projects ?? [];
    const nextProjectId =
      projectId && projectList.some((p) => p.id === projectId)
        ? projectId
        : projectList[0]?.id || "";
    const judgesList: User[] = (data.users ?? []).filter(
      (u: User) => u.role === "judge" || u.role === "admin",
    );
    setJudgeId(
      judgeId && judgesList.some((u) => u.id === judgeId)
        ? judgeId
        : judgesList[0]?.id || "",
    );
    setProjectId(nextProjectId);
    setBoothNumber(
      projectList.find((p) => p.id === nextProjectId)?.boothNumber || "",
    );
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => {
      setError("Failed to load admin console.");
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function adminAction(payload: Record<string, unknown>) {
    setMessage(null);
    setError(null);
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: event?.id,
        ...payload,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Action failed");
    await load();
    setMessage("Saved.");
  }

  async function createEvent() {
    setError(null);
    setMessage(null);
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newEventName,
        description: newEventDescription,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create event");
      return;
    }
    setNewEventName("");
    setNewEventDescription("");
    setMessage(`Created ${data.event.name}. Share the track codes below.`);
    await load();
  }

  async function patchEvent(payload: Record<string, unknown>) {
    if (!event) return;
    setError(null);
    const res = await fetch("/api/events", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: event.id, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }
    setMessage("Event updated.");
    await load();
  }

  const judges = users.filter((u) => u.role === "judge" || u.role === "admin");

  return (
    <div className="min-h-screen">
      <SiteHeader user={user} />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-sky-950 md:text-4xl">
            Organizer console
          </h1>
          <p className="mt-2 max-w-2xl text-sky-900/70">
            Create the event, share three codes (presenters / voters / judges),
            run phases, assign judges, and export results. Voters are a separate
            track from presenters.
          </p>
        </div>

        {loading && <p className="text-sky-800/70">Loading…</p>}
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}

        <section className="bhx-panel p-5 md:p-6">
          <h2 className="font-display text-xl font-semibold text-sky-950">
            Create event
          </h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <Label>Name</Label>
              <Input
                className="mt-1"
                value={newEventName}
                onChange={(e) => setNewEventName(e.target.value)}
                placeholder="BrébeufHx 10.0"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Input
                className="mt-1"
                value={newEventDescription}
                onChange={(e) => setNewEventDescription(e.target.value)}
                placeholder="Presenting track + separate voting track"
              />
            </div>
          </div>
          <Button
            className="mt-3 bg-sky-700 text-white hover:bg-sky-800"
            onClick={createEvent}
            disabled={!newEventName.trim()}
          >
            Create event
          </Button>
          {events.length > 1 && (
            <div className="mt-4">
              <Label>Active event</Label>
              <select
                className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm md:max-w-md"
                value={event?.id || ""}
                onChange={(e) =>
                  adminAction({
                    action: "switchEvent",
                    eventId: e.target.value,
                  }).catch((err) => setError(err.message))
                }
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.phase})
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        {checklist && (
          <section className="bhx-panel p-5 md:p-6">
            <h2 className="font-display text-xl font-semibold text-sky-950">
              Setup checklist
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["hasEvent", "Event created"],
                  ["eventNamed", "Event named"],
                  ["codesReady", "Track codes ready"],
                  ["hasParticipants", "Presenters joined"],
                  ["hasVoters", "Voters joined"],
                  ["hasJudges", "Judges joined"],
                  ["hasProjects", "Projects submitted"],
                  ["hasAssignments", "Judges assigned"],
                  ["rubricReady", "Rubric configured"],
                  ["phaseOpen", "Phase is open (not draft/closed)"],
                ] as const
              ).map(([key, label]) => {
                const ok = checklist[key];
                return (
                  <li
                    key={key}
                    className={`rounded-lg border px-3 py-2 text-sm ${
                      ok
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-amber-200 bg-amber-50 text-amber-900"
                    }`}
                  >
                    {ok ? "✓" : "○"} {label}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {event && (
          <>
            <section className="bhx-panel p-5 md:p-6">
              <h2 className="font-display text-xl font-semibold text-sky-950">
                Track codes — share carefully
              </h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <CodeCard
                  title="Presenters"
                  hint="Hackers who submit projects (no peer voting)"
                  code={event.participantJoinCode}
                />
                <CodeCard
                  title="Voters"
                  hint="Unrelated track — top-3 peer votes only"
                  code={event.voterJoinCode}
                />
                <CodeCard
                  title="Judges"
                  hint="Designated rubric scorers"
                  code={event.judgeInviteCode}
                />
                <CodeCard
                  title="Organizers"
                  hint="Co-admins — keep this private"
                  code={event.organizerJoinCode}
                />
              </div>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => patchEvent({ regenerateCodes: true })}
              >
                Regenerate codes
              </Button>
            </section>

            <section className="bhx-panel p-5 md:p-6">
              <h2 className="font-display text-xl font-semibold text-sky-950">
                Event phase
              </h2>
              <p className="mt-1 text-sm text-sky-800/65">
                Current:{" "}
                <span className="font-semibold capitalize">{event.phase}</span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {phases.map((phase) => (
                  <Button
                    key={phase}
                    variant={event.phase === phase ? "default" : "outline"}
                    className={
                      event.phase === phase
                        ? "bg-sky-700 text-white capitalize"
                        : "capitalize"
                    }
                    onClick={() =>
                      adminAction({ action: "setPhase", phase }).catch((e) =>
                        setError(e.message),
                      )
                    }
                  >
                    {phase}
                  </Button>
                ))}
              </div>
            </section>

            <section className="bhx-panel p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-sky-950">
                  Score rubric
                </h2>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      adminAction({ action: "resetRubric" }).catch((e) =>
                        setError(e.message),
                      )
                    }
                  >
                    Reset defaults
                  </Button>
                  {event && (
                    <a
                      href={`/api/export/leaderboard?eventId=${event.id}`}
                      className="inline-flex h-8 items-center rounded-lg border border-sky-200 bg-white px-3 text-sm font-medium text-sky-900 hover:bg-sky-50"
                    >
                      Export CSV
                    </a>
                  )}
                </div>
              </div>
              <div className="mt-4 space-y-4">
                {rubric.map((criterion, index) => (
                  <div
                    key={criterion.id}
                    className="grid gap-3 rounded-xl border border-sky-100 bg-white/70 p-4 md:grid-cols-4"
                  >
                    <div className="md:col-span-2">
                      <Label>Name</Label>
                      <Input
                        className="mt-1"
                        value={criterion.name}
                        onChange={(e) => {
                          const next = [...rubric];
                          next[index] = { ...criterion, name: e.target.value };
                          setRubric(next);
                        }}
                      />
                    </div>
                    <div>
                      <Label>Max score</Label>
                      <Input
                        className="mt-1"
                        type="number"
                        value={criterion.maxScore}
                        onChange={(e) => {
                          const next = [...rubric];
                          next[index] = {
                            ...criterion,
                            maxScore: Number(e.target.value),
                          };
                          setRubric(next);
                        }}
                      />
                    </div>
                    <div>
                      <Label>Weight</Label>
                      <Input
                        className="mt-1"
                        type="number"
                        step="0.25"
                        value={criterion.weight}
                        onChange={(e) => {
                          const next = [...rubric];
                          next[index] = {
                            ...criterion,
                            weight: Number(e.target.value),
                          };
                          setRubric(next);
                        }}
                      />
                    </div>
                    <div className="md:col-span-4">
                      <Label>Description</Label>
                      <Textarea
                        className="mt-1"
                        value={criterion.description}
                        onChange={(e) => {
                          const next = [...rubric];
                          next[index] = {
                            ...criterion,
                            description: e.target.value,
                          };
                          setRubric(next);
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    setRubric((prev) => [
                      ...prev,
                      {
                        id: `crit-${Date.now()}`,
                        name: "New criterion",
                        description: "",
                        maxScore: 10,
                        weight: 1,
                      },
                    ])
                  }
                >
                  Add criterion
                </Button>
                <Button
                  className="bg-sky-700 text-white hover:bg-sky-800"
                  onClick={() =>
                    adminAction({ action: "setRubric", rubric }).catch((e) =>
                      setError(e.message),
                    )
                  }
                >
                  Save rubric
                </Button>
              </div>
            </section>

            <section className="bhx-panel p-5 md:p-6">
              <h2 className="font-display text-xl font-semibold text-sky-950">
                Assign judges
              </h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div>
                  <Label>Judge</Label>
                  <select
                    className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    value={judgeId}
                    onChange={(e) => setJudgeId(e.target.value)}
                  >
                    {judges.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Project</Label>
                  <select
                    className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <Button
                    className="bg-sky-700 text-white hover:bg-sky-800"
                    onClick={() =>
                      adminAction({
                        action: "assignJudge",
                        judgeId,
                        projectId,
                      }).catch((e) => setError(e.message))
                    }
                  >
                    Assign
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      adminAction({
                        action: "unassignJudge",
                        judgeId,
                        projectId,
                      }).catch((e) => setError(e.message))
                    }
                  >
                    Unassign
                  </Button>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-sky-900/75">
                {assignments.map((a) => {
                  const judge = users.find((u) => u.id === a.judgeId);
                  const project = projects.find((p) => p.id === a.projectId);
                  return (
                    <li key={`${a.judgeId}-${a.projectId}`}>
                      {judge?.name} → {project?.name}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="bhx-panel p-5 md:p-6">
              <h2 className="font-display text-xl font-semibold text-sky-950">
                Assign booths
              </h2>
              <p className="mt-1 text-sm text-sky-800/70">
                Organizers assign a floor booth to each team. Teams cannot set their
                own booth. Assigned booths show on the project page and public gallery.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div>
                  <Label>Project</Label>
                  <select
                    className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                    value={projectId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setProjectId(id);
                      const selected = projects.find((p) => p.id === id);
                      setBoothNumber(selected?.boothNumber || "");
                    }}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.boothNumber ? ` · Booth ${p.boothNumber}` : ""}
                      </option>
                    ))}
                  </select>
                  {projects.find((p) => p.id === projectId)?.boothNumber ? (
                    <p className="mt-2 text-sm font-medium text-sky-900">
                      Currently assigned:{" "}
                      <Badge className="bg-sky-700 text-white">
                        Booth{" "}
                        {projects.find((p) => p.id === projectId)?.boothNumber}
                      </Badge>
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-sky-800/60">
                      No booth assigned yet.
                    </p>
                  )}
                </div>
                <div>
                  <Label>Booth number</Label>
                  <Input
                    className="mt-1"
                    value={boothNumber}
                    onChange={(e) => setBoothNumber(e.target.value)}
                    placeholder="A12"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button
                    className="bg-sky-700 text-white hover:bg-sky-800"
                    onClick={() =>
                      adminAction({
                        action: "setBooth",
                        projectId,
                        boothNumber,
                      })
                        .then(() =>
                          setMessage(
                            boothNumber.trim()
                              ? `Assigned booth ${boothNumber.trim()} to the selected project.`
                              : "Cleared booth for the selected project.",
                          ),
                        )
                        .catch((e) => setError(e.message))
                    }
                  >
                    Assign booth
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      adminAction({
                        action: "setBooth",
                        projectId,
                        boothNumber: "",
                      })
                        .then(() => {
                          setBoothNumber("");
                          setMessage("Cleared booth for the selected project.");
                        })
                        .catch((e) => setError(e.message))
                    }
                  >
                    Clear
                  </Button>
                </div>
              </div>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {[...projects]
                  .sort((a, b) =>
                    (a.boothNumber || "ZZZ").localeCompare(
                      b.boothNumber || "ZZZ",
                      undefined,
                      { numeric: true },
                    ),
                  )
                  .map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-3 rounded-lg border border-sky-100 bg-sky-50/50 px-3 py-2 text-left text-sm hover:border-sky-300 hover:bg-sky-50"
                        onClick={() => {
                          setProjectId(p.id);
                          setBoothNumber(p.boothNumber || "");
                        }}
                      >
                        <span className="min-w-0 truncate font-medium text-sky-950">
                          {p.name}
                        </span>
                        {p.boothNumber ? (
                          <Badge className="shrink-0 bg-sky-700 text-white">
                            Booth {p.boothNumber}
                          </Badge>
                        ) : (
                          <span className="shrink-0 text-sky-800/50">
                            Unassigned
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
              </ul>
            </section>

            <section className="bhx-panel p-5 md:p-6">
              <h2 className="font-display text-xl font-semibold text-sky-950">
                Veto & AI flags
              </h2>
              <p className="mt-1 text-sm text-sky-800/70">
                Pick a project, then veto it (disqualify from scoring) or flag
                heavy AI use. Flags show on Projects, Judge, and Leaderboard.
              </p>
              <div className="mt-4">
                <Label>Project to flag</Label>
                <select
                  className="mt-1 w-full max-w-md rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.vetoed ? " · vetoed" : ""}
                      {p.aiFlagged ? " · AI flagged" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Veto reason</Label>
                  <Input
                    className="mt-1"
                    value={vetoReason}
                    onChange={(e) => setVetoReason(e.target.value)}
                    placeholder="Rule break, incomplete demo…"
                  />
                  <div className="mt-2 flex gap-2">
                    <Button
                      className="bg-rose-600 text-white hover:bg-rose-700"
                      onClick={() =>
                        adminAction({
                          action: "veto",
                          projectId,
                          reason: vetoReason,
                        })
                          .then(() =>
                            setMessage(
                              "Project vetoed — it is disqualified from peer + judge scoring.",
                            ),
                          )
                          .catch((e) => setError(e.message))
                      }
                    >
                      Veto selected
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        adminAction({
                          action: "clearVeto",
                          projectId,
                        })
                          .then(() => setMessage("Veto cleared."))
                          .catch((e) => setError(e.message))
                      }
                    >
                      Clear veto
                    </Button>
                  </div>
                </div>
                <div>
                  <Label>AI usage note</Label>
                  <Input
                    className="mt-1"
                    value={aiNote}
                    onChange={(e) => setAiNote(e.target.value)}
                    placeholder="Mostly AI-generated write-up…"
                  />
                  <div className="mt-2 flex gap-2">
                    <Button
                      className="bg-amber-500 text-white hover:bg-amber-600"
                      onClick={() =>
                        adminAction({
                          action: "flagAi",
                          projectId,
                          note: aiNote,
                        })
                          .then(() =>
                            setMessage(
                              "AI flag added — judges will see it on the project.",
                            ),
                          )
                          .catch((e) => setError(e.message))
                      }
                    >
                      Flag AI
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        adminAction({
                          action: "clearAiFlag",
                          projectId,
                        })
                          .then(() => setMessage("AI flag cleared."))
                          .catch((e) => setError(e.message))
                      }
                    >
                      Clear flag
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="text-sky-800/70">
                    <tr>
                      <th className="py-2">Project</th>
                      <th>Checks</th>
                      <th>Flags</th>
                      <th>Judge avg</th>
                      <th>Public&apos;s Choice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row) => (
                      <tr
                        key={row.project.id}
                        className="border-t border-sky-100"
                      >
                        <td className="py-3 font-medium text-sky-950">
                          {row.project.name}
                        </td>
                        <td className="text-xs text-sky-800/70">
                          G:{row.project.checks.github.status} W-up:
                          {row.project.checks.submission.status} W:
                          {row.project.checks.website.status}
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {row.project.vetoed && (
                              <Badge className="bg-rose-600 text-white">
                                Veto
                              </Badge>
                            )}
                            {row.project.aiFlagged && (
                              <Badge className="bg-amber-500 text-white">
                                AI
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="font-semibold">
                          {row.judgeScore.toFixed(1)}
                        </td>
                        <td>
                          {row.peerPoints}{" "}
                          <span className="text-xs text-sky-800/60">
                            ({row.peerVotes})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function CodeCard({
  title,
  hint,
  code,
}: {
  title: string;
  hint: string;
  code: string;
}) {
  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
      <p className="font-semibold text-sky-950">{title}</p>
      <p className="mt-1 text-xs text-sky-800/70">{hint}</p>
      <p className="mt-3 font-mono text-lg font-bold tracking-wide text-sky-900">
        {code}
      </p>
    </div>
  );
}
