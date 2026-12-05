import { randomUUID } from "crypto";
import { defaultRubric, emptyChecks } from "./scoring";
import type {
  AppDatabase,
  CheckResult,
  EventConfig,
  Project,
  ProjectChecks,
  User,
} from "./types";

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
  const eventId = "event-brebeufhx-10";
  const admin: User = {
    id: "user-admin",
    name: "Organizer Alex",
    email: "organizer@brebeufhackathon.com",
    role: "admin",
    eventId,
  };
  const judgeA: User = {
    id: "user-judge-a",
    name: "Judge Camille",
    email: "camille@brebeufhackathon.com",
    role: "judge",
    eventId,
  };
  const judgeB: User = {
    id: "user-judge-b",
    name: "Judge Sam",
    email: "sam@brebeufhackathon.com",
    role: "judge",
    eventId,
  };

  // Unrelated track — these people vote, they do NOT present.
  const voters: User[] = [
    {
      id: "user-voter-1",
      name: "Voter Riley",
      email: "riley.voter@example.com",
      role: "voter",
      eventId,
    },
    {
      id: "user-voter-2",
      name: "Voter Jordan",
      email: "jordan.voter@example.com",
      role: "voter",
      eventId,
    },
    {
      id: "user-voter-3",
      name: "Voter Quinn",
      email: "quinn.voter@example.com",
      role: "voter",
      eventId,
    },
  ];

  const teams = [
    {
      name: "FrostByte Health",
      tagline: "AI triage for rural clinics",
      description:
        "A bilingual assistant that helps CEGEP volunteers triage patient questions before nurse review, reducing wait anxiety for remote communities.",
      inspiration:
        "Family members in the regions often wait hours for basic guidance. We wanted something students can staff during community clinics.",
      howWeBuilt:
        "Next.js front end, structured prompt flows for FR/EN triage, and a simple nurse handoff queue.",
      challenges:
        "Keeping medical advice cautious while still feeling helpful — lots of guardrails and escalation paths.",
      accomplishments:
        "Working bilingual demo with three triage pathways and a clean nurse dashboard.",
      whatsNext: "Partner with a student clinic for a supervised pilot.",
      tags: ["health", "social-good", "bilingual"],
      builtWith: ["Next.js", "TypeScript", "Tailwind"],
      githubUrl: "https://github.com/vercel/next.js",
      websiteUrl: "https://nextjs.org",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      members: [
        { name: "Maya Chen", email: "maya@example.com" },
        { name: "Leo Tremblay", email: "leo@example.com" },
      ],
    },
    {
      name: "Aurora Transit",
      tagline: "Smarter STM wait predictions",
      description:
        "Crowdsourced bus arrival accuracy with accessibility-first alerts for Montreal students hopping between campuses.",
      inspiration:
        "Missed transfers between metro and bus made group meetups miserable in winter.",
      howWeBuilt:
        "React client + open transit feeds + a reliability score per stop.",
      challenges: "Noisy GPS reports and bilingual stop naming.",
      accomplishments: "Live map demo with alert preferences for screen readers.",
      whatsNext: "Add wheelchair boarding notes from riders.",
      tags: ["transit", "accessibility", "montreal"],
      builtWith: ["React", "Node", "MapLibre"],
      githubUrl: "https://github.com/facebook/react",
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
      inspiration: "Brébeuf tutoring spreadsheets were hard to keep current.",
      howWeBuilt: "Matching algorithm over availability + subject tags.",
      challenges: "Balancing mentor load without overbooking popular subjects.",
      accomplishments: "Matching flow with FR/EN profiles.",
      whatsNext: "Calendar sync.",
      tags: ["education", "mentorship"],
      builtWith: ["Tailwind", "Svelte", "SQLite"],
      githubUrl: "https://github.com/tailwindlabs/tailwindcss",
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
      inspiration: "First rent + groceries + tuition is a shock.",
      howWeBuilt: "Podium-inspired checklist UX plus envelope budgeting.",
      challenges: "Making finance feel encouraging, not shame-y.",
      accomplishments: "Demo with streak rewards and bill calendar.",
      whatsNext: "Bank CSV import.",
      tags: ["fintech", "students"],
      builtWith: ["Python", "FastAPI", "SvelteKit"],
      githubUrl: "https://github.com/hackclub/podium",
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
      inspiration: "Club sites rarely ship WCAG basics.",
      howWeBuilt: "Widget injected via snippet with contrast/font/focus helpers.",
      challenges: "Avoiding overlay anti-patterns while still helping beginners.",
      accomplishments: "Installable snippet + audit checklist.",
      whatsNext: "CMS plugins.",
      tags: ["accessibility", "web"],
      builtWith: ["React", "shadcn/ui"],
      githubUrl: "https://github.com/shadcn-ui/ui",
      websiteUrl: "https://ui.shadcn.com",
      members: [
        { name: "Ava Martin", email: "ava@example.com" },
        { name: "Chris Nguyen", email: "chris@example.com" },
      ],
    },
    {
      name: "Nordic Notes",
      tagline: "Shared lecture notes, bilingual",
      description: "Short draft.",
      inspiration: "",
      howWeBuilt: "",
      challenges: "",
      accomplishments: "",
      whatsNext: "",
      tags: [] as string[],
      builtWith: [] as string[],
      githubUrl: "https://github.com/this-repo-does-not-exist-xyz/demo",
      websiteUrl: "http://localhost:3000",
      members: [
        { name: "Liam Coté", email: "liam@example.com" },
        { name: "Emma Dubois", email: "emma@example.com" },
      ],
    },
  ];

  const users: User[] = [admin, judgeA, judgeB, ...voters];
  const projects: Project[] = [];

  const checkProfiles: ProjectChecks[] = [
    {
      github: pass("GitHub repo vercel/next.js is public and reachable."),
      submission: pass("On-platform submission looks complete."),
      website: pass("Website is publicly reachable."),
      ci: pass("CI/lint signals look healthy (demo)."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
    },
    {
      github: pass("GitHub repo facebook/react is public and reachable."),
      submission: pass("On-platform submission looks complete."),
      website: pass("Website is publicly reachable."),
      ci: warn("No Actions runs found, but lint config detected."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
    },
    {
      github: pass("GitHub repo tailwindlabs/tailwindcss is public."),
      submission: pass("On-platform submission looks complete."),
      website: skipped("No website URL provided — skipped deploy check."),
      ci: pass("CI workflows detected."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
    },
    {
      github: pass("GitHub repo hackclub/podium is public and reachable."),
      submission: pass("On-platform submission looks complete."),
      website: pass("Website is publicly reachable."),
      ci: warn("Encourage teams to add lint/tests."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
    },
    {
      github: pass("GitHub repo shadcn-ui/ui is public and reachable."),
      submission: pass("On-platform submission looks complete."),
      website: pass("Website is publicly reachable."),
      ci: pass("CI/lint signals look healthy."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
    },
    {
      github: fail("Repository was not found. Make sure it is public."),
      submission: fail(
        "Submission incomplete — missing: about/description, inspiration, how we built it, tags, built-with technologies.",
      ),
      website: fail("Website URL points to localhost."),
      ci: fail("Invalid GitHub URL for CI check."),
      devpost: skipped("No Devpost URL — on-platform submission is the source of truth."),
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
        eventId,
        projectId,
      });
    });

    const boothLetters = ["A", "A", "B", "B", "C", "C"];
    const boothNums = ["1", "2", "1", "2", "1", "2"];
    projects.push({
      id: projectId,
      eventId,
      name: team.name,
      tagline: team.tagline,
      description: team.description,
      inspiration: team.inspiration,
      howWeBuilt: team.howWeBuilt,
      challenges: team.challenges,
      accomplishments: team.accomplishments,
      whatsNext: team.whatsNext,
      tags: team.tags,
      builtWith: team.builtWith,
      githubUrl: team.githubUrl,
      websiteUrl: team.websiteUrl,
      videoUrl: "videoUrl" in team ? (team as { videoUrl?: string }).videoUrl : undefined,
      imageUrls: [],
      boothNumber: `${boothLetters[index] ?? "D"}${boothNums[index] ?? index + 1}`,
      memberNames: [],
      memberIds,
      joinCode: `TEAM${index + 1}${randomUUID().slice(0, 2).toUpperCase()}`,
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

  const event: EventConfig = {
    id: eventId,
    name: "BrébeufHx 10.0",
    slug: "brebeufhx-10",
    description:
      "Presenting track builds & ships. A separate voting track casts top-3 peer votes. Designated judges use the rubric.",
    phase: "voting",
    participantJoinCode: "BHX-HACK",
    voterJoinCode: "BHX-VOTE",
    judgeInviteCode: "BHX-JUDGE",
    organizerJoinCode: "BHX-ORG",
    peerVoteLimit: 3,
    peerVotePoints: 1,
    rubric: defaultRubric(),
    ownerId: admin.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    events: [event],
    users,
    projects,
    peerBallots: [
      {
        voterId: "user-voter-1",
        eventId,
        projectIds: ["project-2", "project-3", "project-5"],
        submittedAt: new Date().toISOString(),
      },
      {
        voterId: "user-voter-2",
        eventId,
        projectIds: ["project-1", "project-4", "project-5"],
        submittedAt: new Date().toISOString(),
      },
      {
        voterId: "user-voter-3",
        eventId,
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
