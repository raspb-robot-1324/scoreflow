import { randomUUID } from "crypto";
import { defaultRubric, emptyChecks } from "./scoring";
import type { AppDatabase, CheckResult, Project, User } from "./types";

function pass(message: string): CheckResult {
  return { status: "pass", message, checkedAt: new Date().toISOString() };
}
function warn(message: string): CheckResult {
  return { status: "warn", message, checkedAt: new Date().toISOString() };
}
function fail(message: string): CheckResult {
  return { status: "fail", message, checkedAt: new Date().toISOString() };
}
function skipped(message: string): CheckResult {
  return { status: "skipped", message, checkedAt: new Date().toISOString() };
}

export function createSeedDatabase(): AppDatabase {
  const admin: User = {
    id: "user-admin",
    name: "Organizer Alex",
    email: "organizer@brebeufhackathon.com",
    role: "admin",
  };
  const judgeA: User = {
    id: "user-judge-a",
    name: "Judge Camille",
    email: "camille@brebeufhackathon.com",
    role: "judge",
  };
  const judgeB: User = {
    id: "user-judge-b",
    name: "Judge Sam",
    email: "sam@brebeufhackathon.com",
    role: "judge",
  };

  const teams = [
    {
      name: "FrostByte Health",
      tagline: "AI triage for rural clinics",
      description:
        "A bilingual assistant that helps CEGEP volunteers triage patient questions before nurse review.",
      githubUrl: "https://github.com/vercel/next.js",
      devpostUrl: "https://devpost.com/software/example",
      websiteUrl: "https://nextjs.org",
      members: [
        { name: "Maya Chen", email: "maya@example.com" },
        { name: "Leo Tremblay", email: "leo@example.com" },
      ],
    },
    {
      name: "Aurora Transit",
      tagline: "Smarter STM wait predictions",
      description:
        "Crowdsourced bus arrival accuracy with accessibility-first alerts for Montreal students.",
      githubUrl: "https://github.com/facebook/react",
      devpostUrl: "https://devpost.com/software/example",
      websiteUrl: "https://react.dev",
      members: [
        { name: "Noah Gagnon", email: "noah@example.com" },
        { name: "Priya Singh", email: "priya@example.com" },
      ],
    },
    {
      name: "Snowline Mentors",
      tagline: "Peer tutoring matchmaker",
      description:
        "Matches high-school mentees with CEGEP mentors by course, language, and schedule.",
      githubUrl: "https://github.com/tailwindlabs/tailwindcss",
      devpostUrl: "https://devpost.com/software/example",
      websiteUrl: undefined,
      members: [
        { name: "Jade Roy", email: "jade@example.com" },
        { name: "Omar Haddad", email: "omar@example.com" },
      ],
    },
    {
      name: "Iceberg Finance",
      tagline: "Budget coach for first apartments",
      description:
        "Gamified budgeting for students moving out, with bilingual tips and bill reminders.",
      githubUrl: "https://github.com/hackclub/podium",
      devpostUrl: "https://devpost.com/software/example",
      websiteUrl: "https://podium.hackclub.com",
      members: [
        { name: "Sophie Lavoie", email: "sophie@example.com" },
        { name: "Ethan Park", email: "ethan@example.com" },
      ],
    },
    {
      name: "Polar Assist",
      tagline: "Accessibility overlay toolkit",
      description:
        "One-click accessibility overlays for student club websites built during the weekend.",
      githubUrl: "https://github.com/shadcn-ui/ui",
      devpostUrl: "https://devpost.com/software/example",
      websiteUrl: "https://ui.shadcn.com",
      members: [
        { name: "Ava Martin", email: "ava@example.com" },
        { name: "Chris Nguyen", email: "chris@example.com" },
      ],
    },
    {
      name: "Nordic Notes",
      tagline: "Shared lecture notes, bilingual",
      description:
        "Collaborative note graph with FR/EN translation helpers for Brébeuf courses.",
      githubUrl: "https://github.com/this-repo-does-not-exist-xyz/demo",
      devpostUrl: "https://not-a-real-devpost.example/software/x",
      websiteUrl: "http://localhost:3000",
      members: [
        { name: "Liam Coté", email: "liam@example.com" },
        { name: "Emma Dubois", email: "emma@example.com" },
      ],
    },
  ];

  const users: User[] = [admin, judgeA, judgeB];
  const projects: Project[] = [];

  const checkProfiles: import("./types").ProjectChecks[] = [
    {
      github: pass("GitHub repo vercel/next.js is public and reachable."),
      devpost: warn("Devpost URL loaded with soft verification (demo seed)."),
      website: pass("Website is publicly reachable."),
      ci: pass("CI/lint signals look healthy (demo)."),
    },
    {
      github: pass("GitHub repo facebook/react is public and reachable."),
      devpost: warn("Devpost URL loaded with soft verification (demo seed)."),
      website: pass("Website is publicly reachable."),
      ci: warn("No Actions runs found, but lint config detected."),
    },
    {
      github: pass("GitHub repo tailwindlabs/tailwindcss is public."),
      devpost: warn("Devpost URL loaded with soft verification (demo seed)."),
      website: skipped("No website URL provided — skipped deploy check."),
      ci: pass("CI workflows detected."),
    },
    {
      github: pass("GitHub repo hackclub/podium is public and reachable."),
      devpost: warn("Devpost URL loaded with soft verification (demo seed)."),
      website: pass("Website is publicly reachable."),
      ci: warn("Encourage teams to add lint/tests."),
    },
    {
      github: pass("GitHub repo shadcn-ui/ui is public and reachable."),
      devpost: warn("Devpost URL loaded with soft verification (demo seed)."),
      website: pass("Website is publicly reachable."),
      ci: pass("CI/lint signals look healthy."),
    },
    {
      github: fail("Repository was not found. Make sure it is public."),
      devpost: fail("URL must be a Devpost software page."),
      website: fail("Website URL points to localhost."),
      ci: fail("Invalid GitHub URL for CI check."),
    },
  ];

  teams.forEach((team, index) => {
    const projectId = `project-${index + 1}`;
    const memberIds: string[] = [];
    team.members.forEach((member, mIndex) => {
      const id = `user-p${index + 1}-m${mIndex + 1}`;
      memberIds.push(id);
      users.push({
        id,
        name: member.name,
        email: member.email,
        role: "participant",
        projectId,
      });
    });

    projects.push({
      id: projectId,
      name: team.name,
      tagline: team.tagline,
      description: team.description,
      githubUrl: team.githubUrl,
      devpostUrl: team.devpostUrl,
      websiteUrl: team.websiteUrl,
      memberIds,
      joinCode: `BHX${index + 1}${randomUUID().slice(0, 2).toUpperCase()}`,
      checks: checkProfiles[index] ?? emptyChecks(),
      vetoed: false,
      aiFlagged: index === 5,
      aiFlagNote:
        index === 5
          ? "Seed flag: submission reads as heavily AI-generated with no human edits noted."
          : undefined,
      createdAt: new Date(Date.now() - index * 3600_000).toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  return {
    event: {
      id: "event-brebeufhx-10",
      name: "BrébeufHx 10.0",
      slug: "brebeufhx-10",
      phase: "judging",
      peerVoteLimit: 3,
      peerVotePoints: 1,
      rubric: defaultRubric(),
    },
    users,
    projects,
    peerBallots: [
      {
        voterId: "user-p1-m1",
        projectIds: ["project-2", "project-3", "project-5"],
        submittedAt: new Date().toISOString(),
      },
      {
        voterId: "user-p2-m1",
        projectIds: ["project-1", "project-4", "project-5"],
        submittedAt: new Date().toISOString(),
      },
      {
        voterId: "user-p3-m1",
        projectIds: ["project-1", "project-2", "project-4"],
        submittedAt: new Date().toISOString(),
      },
    ],
    assignments: [
      { judgeId: "user-judge-a", projectId: "project-1" },
      { judgeId: "user-judge-a", projectId: "project-2" },
      { judgeId: "user-judge-a", projectId: "project-3" },
      { judgeId: "user-judge-b", projectId: "project-3" },
      { judgeId: "user-judge-b", projectId: "project-4" },
      { judgeId: "user-judge-b", projectId: "project-5" },
    ],
    judgeScores: [
      {
        judgeId: "user-judge-a",
        projectId: "project-1",
        scores: {
          impact: 9,
          innovation: 8,
          technical: 8,
          design: 7,
          presentation: 9,
        },
        notes: "Strong problem framing and bilingual UX.",
        submittedAt: new Date().toISOString(),
      },
      {
        judgeId: "user-judge-a",
        projectId: "project-2",
        scores: {
          impact: 8,
          innovation: 7,
          technical: 9,
          design: 8,
          presentation: 7,
        },
        notes: "Solid transit data work; demo was clear.",
        submittedAt: new Date().toISOString(),
      },
    ],
  };
}
