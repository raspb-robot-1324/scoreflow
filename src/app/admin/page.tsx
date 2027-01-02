import type { Metadata } from "next";
import Link from "next/link";
import { CodesPanel, type CodeCard } from "@/components/admin/codes-panel";
import { EventPanel } from "@/components/admin/event-panel";
import { JudgesPanel } from "@/components/admin/judges-panel";
import { NowPanel } from "@/components/admin/now-panel";
import { PeoplePanel } from "@/components/admin/people-panel";
import { ProjectsPanel } from "@/components/admin/projects-panel";
import { RubricPanel } from "@/components/admin/rubric-panel";
import { Qr, siteOrigin } from "@/components/projects/qr";
import { TeamsPanel } from "@/components/admin/teams-panel";
import { AutoRefresh } from "@/components/shell/auto-refresh";
import { Page } from "@/components/shell/page";
import { compareBooths } from "@/lib/assign";
import { publicEvent } from "@/lib/events";
import { getTranslator } from "@/lib/i18n/server";
import { tally } from "@/lib/preflight";
import { countedScores } from "@/lib/scoring";
import { getStore } from "@/lib/store";
import { teamNameOf } from "@/lib/team";
import { drawView, pathId, themesStatus } from "@/lib/themes";
import type { EventSnapshot } from "@/lib/types";
import { isMainAdmin } from "@/lib/services/organizer";
import { requireViewer } from "@/lib/viewer";
import { moderation, projectSummary, teamNames } from "@/lib/views";

const TABS = ["now", "teams", "projects", "judges", "people", "codes", "rubric", "event"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("admin.title") };
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const [t, { user, event }, { tab: wanted }] = await Promise.all([
    getTranslator(),
    requireViewer(["admin"], "/admin"),
    searchParams,
  ]);
  const store = await getStore();
  const snapshot = event && (await store.getSnapshot(event.id));
  const tab: Tab = snapshot ? (TABS.find((name) => name === wanted) ?? "now") : "event";

  return (
    <Page title={t("admin.title")}>
      {snapshot && (
        <nav
          aria-label={t("admin.title")}
          className="win -mx-gutter flex overflow-x-auto !p-1.5 [scrollbar-width:none] sm:mx-0"
        >
          {TABS.map((name) => (
            <Link
              key={name}
              href={name === "now" ? "/admin" : `/admin?tab=${name}`}
              aria-current={name === tab ? "page" : undefined}
              className="nav-item flex-none !px-3.5 sm:flex-1"
            >
              {t(`tab.${name}`)}
            </Link>
          ))}
        </nav>
      )}
      <Panel tab={tab} snapshot={snapshot} userId={user.id} mainAdmin={isMainAdmin(user)} />
    </Page>
  );
}

async function Panel({
  tab,
  snapshot,
  userId,
  mainAdmin,
}: {
  tab: Tab;
  snapshot: EventSnapshot | null;
  userId: string;
  mainAdmin: boolean;
}) {
  if (!snapshot || tab === "event") {
    const events = (await (await getStore()).listEvents()).map(publicEvent);
    return (
      <EventPanel
        key={snapshot?.event.updatedAt}
        event={snapshot && { id: snapshot.event.id, name: snapshot.event.name }}
        peerVoteLimit={snapshot?.event.peerVoteLimit ?? 3}
        events={events}
      />
    );
  }

  const { event, users, assignments, judgeScores, peerBallots, prizePick } = snapshot;
  const projects = [...snapshot.projects].sort(compareBooths);
  const byName = [...users].sort((a, b) => a.name.localeCompare(b.name));

  switch (tab) {
    case "now":
      return (
        <>
          <AutoRefresh seconds={10} />
          <NowPanel
            phase={event.phase}
            phaseEndsAt={event.phaseEndsAt || undefined}
            now={tally(snapshot)}
          />
        </>
      );
    case "teams":
      return (
        <>
          <AutoRefresh seconds={10} />
          <TeamsPanel
            phase={event.phase}
            status={themesStatus(event)}
            themes={event.themes}
            teamless={tally(snapshot).withoutTeam}
            teams={snapshot.teams
              .map((team) => {
                const draw = snapshot.draws.find((d) => d.teamId === team.id);
                return {
                  id: team.id,
                  name: teamNameOf(team),
                  members: teamNames(team, users),
                  joinCode: team.joinCode,
                  project: team.started ? team.name : undefined,
                  theme: draw && drawView(event, draw) ? {
                    id: pathId(draw)!,
                    drawn: !draw.choiceId,
                    kept: draw.choiceId ? draw.themeId : undefined,
                    previousId: draw.choiceId ? undefined : draw.previousId,
                    carried: !draw.choiceId && draw.carried,
                    by: users.find((u) => u.id === draw.drawnBy)?.name,
                  } : undefined,
                };
              })
              .sort((a, b) => a.name.localeCompare(b.name))}
          />
        </>
      );
    case "projects":
      return (
        <ProjectsPanel
          projects={projects.map((project) => ({
            ...projectSummary(project, users),
            info: moderation(project),
            joinCode: project.joinCode,
            judges: assignments.filter((a) => a.projectId === project.id).length,
          }))}
        />
      );
    case "judges": {
      const scores = countedScores(snapshot);
      return (
        <JudgesPanel
          judges={byName
            .filter(
              (u) =>
                (u.role === "judge" && u.eventId === event.id) ||
                (u.role === "admin" && assignments.some((a) => a.judgeId === u.id)),
            )
            .map((judge) => ({
              id: judge.id,
              name: judge.name,
              organizer: judge.role === "admin",
              assigned: assignments.filter((a) => a.judgeId === judge.id).map((a) => a.projectId),
              done: scores.filter((s) => s.judgeId === judge.id).map((s) => s.projectId),
            }))}
          projects={projects
            .filter((p) => !p.vetoed)
            .map((p) => ({ id: p.id, name: p.name, booth: p.boothNumber }))}
        />
      );
    }
    case "people": {
      const names = new Map(snapshot.teams.map((team) => [team.id, team.name || teamNameOf(team)]));
      const voters = new Set(peerBallots.map((ballot) => ballot.voterId));
      return (
        <PeoplePanel
          me={userId}
          mainAdmin={mainAdmin}
          people={byName.map(({ id, name, email, role, projectId }) => ({
            id,
            name,
            email,
            role,
            project: projectId && names.get(projectId),
            teammates: projectId ? users.filter((u) => u.projectId === projectId).length - 1 : 0,
            scored: judgeScores.filter((score) => score.judgeId === id).length,
            assigned: assignments.filter((a) => a.judgeId === id).length,
            voted: voters.has(id),
            pickedPrize: prizePick?.pickedBy === id,
          }))}
        />
      );
    }
    case "codes": {
      const [t, origin] = await Promise.all([getTranslator(), siteOrigin()]);
      const codes = [
        ["participant", event.participantJoinCode],
        ["voter", event.voterJoinCode],
        ["judge", event.judgeInviteCode],
        ["entrepreneur", event.entrepreneurJoinCode],
        ["admin", event.organizerJoinCode],
      ] as const;
      return (
        <CodesPanel
          codes={codes
            .filter(([role, code]) => code && (role !== "admin" || mainAdmin))
            .map(([role, code]): CodeCard => {
              const link = `${origin}/join?code=${encodeURIComponent(code)}`;
              return {
                role,
                code,
                link,
                qr: <Qr value={link} label={t("codes.qr", { role: t(`role.${role}`) })} className="block w-full" />,
              };
            })}
        />
      );
    }
    case "rubric":
      return <RubricPanel key={event.updatedAt} rubric={event.rubric} />;
  }
}
