import { defaultRubric, emptyChecks } from "./scoring";
import type {
  CheckCode,
  CheckStatus,
  EventConfig,
  EventSnapshot,
  PrizePick,
  Project,
  ProjectChecks,
  TeamDraw,
  Theme,
  User,
} from "./types";

/** The local store's file. Bump `version` to make old files start over. */
export interface LocalData {
  version: 5;
  events: EventConfig[];
  users: User[];
  projects: Project[];
  peerBallots: EventSnapshot["peerBallots"];
  assignments: EventSnapshot["assignments"];
  judgeScores: EventSnapshot["judgeScores"];
  prizePicks: PrizePick[];
  /** `teamId` is empty once the team is deleted. */
  draws: (TeamDraw & { id: string; eventId: string })[];
  /** User id to the last draw they were part of. */
  drawPeople: Record<string, string>;
  /** User id to salted hash. */
  passwords: Record<string, string>;
}

const EVENT_ID = "event-brebeufhx-10";

/**
 * One login per role, to try the real login page. They exist only in the local
 * test data (npm run dev:local) and do nothing on the live site.
 */
export const TEST_LOGINS = [
  { userId: "alex", role: "organizer", email: "organizer@example.com", password: "local-organizer" },
  { userId: "camille", role: "judge", email: "judge@example.com", password: "local-judge" },
  { userId: "maude", role: "entrepreneurship", email: "entrepreneur@example.com", password: "local-entrepreneur" },
  { userId: "riley", role: "public", email: "voter@example.com", password: "local-voter" },
  { userId: "team1-1", role: "presenter", email: "presenter@example.com", password: "local-presenter" },
];

function checks(
  github: [CheckStatus, CheckCode],
  website: [CheckStatus, CheckCode],
  ci: [CheckStatus, CheckCode],
): ProjectChecks {
  const checkedAt = new Date().toISOString();
  const result = ([status, code]: [CheckStatus, CheckCode]) => ({
    status,
    code,
    message: code,
    checkedAt,
  });
  return { github: result(github), website: result(website), ci: result(ci) };
}

const HEALTHY = checks(["pass", "githubOk"], ["pass", "siteOk"], ["pass", "ciOk"]);

type SeedTeam = Partial<Project> & { name: string; members: string[] };

/** Written to stress the layouts too: long names, French, gaps, a solo team. */
const TEAMS: SeedTeam[] = [
  {
    name: "Tuque",
    tagline: "Finds the warm route between two buildings",
    description:
      "Tuque plans walking routes across downtown Montréal that stay indoors as long as possible. It knows which métro corridors, malls and lobbies connect, and when each one locks its doors.",
    inspiration:
      "It was -27 °C and one of us walked fifteen minutes outside along a building that had a tunnel under it the whole time.",
    howWeBuilt:
      "We traced 31 km of indoor corridors by hand into a graph, then run Dijkstra with a cost that goes up as the temperature goes down. The map is MapLibre with our own tiles.",
    challenges:
      "Opening hours. Half of the doors have no published schedule, so on Friday night we went and checked.",
    accomplishments: "It got two of us from Berri to Peel without putting a coat on.",
    whatsNext: "Elevators and ramps, so the route also works in a wheelchair.",
    tags: ["transit", "maps", "winter"],
    builtWith: ["TypeScript", "MapLibre", "PostGIS"],
    githubUrl: "https://github.com/maplibre/maplibre-gl-js",
    websiteUrl: "https://maplibre.org/",
    videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    members: ["Maya Chen", "Léo Tremblay", "Inès Benali"],
    checks: HEALTHY,
  },
  {
    name: "Ordonnance",
    tagline: "Lit une prescription à voix haute, en langage clair",
    description:
      "On prend en photo l'étiquette d'un médicament. Ordonnance la lit à voix haute, explique quand le prendre et avertit si deux boîtes ne vont pas ensemble.",
    inspiration:
      "Mon grand-père prend sept médicaments et garde un schéma collé sur le frigo.",
    howWeBuilt:
      "Reconnaissance de texte sur l'appareil, puis une base de 400 médicaments montée à partir des données ouvertes de Santé Canada.",
    challenges: "Les étiquettes rondes. Le texte se déforme sur les bords.",
    accomplishments: "Dix étiquettes sur dix lues correctement pendant la démo.",
    whatsNext: "Le tester avec une pharmacienne.",
    tags: ["santé", "accessibilité"],
    builtWith: ["Swift", "Vision", "SQLite"],
    githubUrl: "https://github.com/apple/swift",
    members: ["Jade Roy", "Omar Haddad"],
    checks: checks(["pass", "githubOk"], ["skipped", "noUrl"], ["pass", "ciOk"]),
  },
  {
    name: "Second Shift",
    tagline: "Swap a work shift without the group chat",
    description:
      "Students post a shift they can't make. Only coworkers who are free, trained and under their weekly hours get asked, one at a time, until someone says yes.",
    inspiration: "Forty unread messages to cover one Saturday morning.",
    howWeBuilt: "A small Django app that sends text messages. No account, no app to install.",
    challenges: "Two people answering yes in the same second.",
    accomplishments: "A bakery on Côte-des-Neiges tried it on Saturday and filled two shifts.",
    whatsNext: "A page for the manager.",
    tags: ["work", "sms"],
    builtWith: ["Python", "Django", "Twilio"],
    githubUrl: "https://github.com/django/django",
    websiteUrl: "https://www.djangoproject.com/",
    members: ["Sophie Lavoie", "Ethan Park", "Rayan Mansouri", "Alice Fortin"],
    checks: checks(["pass", "githubOk"], ["pass", "siteOk"], ["warn", "ciConfigOnly"]),
  },
  {
    name: "Marginalia",
    tagline: "Turns a stack of handwritten notes into something you can search",
    description:
      "Drop in photos of a notebook and Marginalia finds the page where you wrote about the Krebs cycle, even if you spelled it wrong and drew it sideways.",
    inspiration: "Open-notebook exams.",
    howWeBuilt: "A fine-tuned handwriting model, plus a search index that tolerates typos.",
    tags: ["school", "search"],
    builtWith: ["Python", "PyTorch", "Svelte"],
    githubUrl: "https://github.com/sveltejs/svelte",
    websiteUrl: "https://svelte.dev/",
    members: ["Ava Martin", "Chris Nguyen"],
    checks: checks(["pass", "githubOk"], ["pass", "siteOk"], ["warn", "ciNone"]),
  },
  {
    name: "Compost Club",
    tagline: "Which bin? Point your phone at it.",
    description:
      "Every borough sorts waste differently. Compost Club recognises the object, checks the rules for your address and tells you the bin and the pickup day.",
    inspiration: "The cafeteria has five bins and nobody agrees.",
    howWeBuilt: "MobileNet running in the browser, with the city's open data for the rules.",
    challenges: "Coffee cups. They go in three different bins depending on the lid.",
    accomplishments: "Works offline once loaded.",
    whatsNext: "Laval and Longueuil.",
    tags: ["environment", "montréal", "computer vision"],
    builtWith: ["TensorFlow.js", "React"],
    githubUrl: "https://github.com/tensorflow/tfjs",
    websiteUrl: "https://www.tensorflow.org/js",
    members: ["Noah Gagnon", "Priya Singh", "Victor Osei"],
    checks: HEALTHY,
  },
  {
    name: "Le grand orchestre des téléphones oubliés dans la cafétéria",
    tagline: "Forty phones in one room play one song together",
    description:
      "Everyone opens the same link and becomes one instrument. Your seat decides what you play, and the conductor on the big screen sets the tempo by moving their hands.",
    inspiration: "A dead piano in the music room, and a lot of people with phones.",
    howWeBuilt:
      "WebRTC for the clock, Web Audio for the sound, and a hand-tracking model for the conductor.",
    challenges: "Keeping 40 phones within 15 milliseconds of each other.",
    accomplishments: "We played Gens du pays in the cafeteria at 3 a.m. with 22 people.",
    whatsNext: "A real concert.",
    tags: ["music", "webrtc", "fun"],
    builtWith: ["Web Audio", "WebRTC", "Go"],
    githubUrl: "https://github.com/pion/webrtc",
    websiteUrl: "https://pion.ly/",
    members: ["Émile Côté-Desjardins", "Hana Suzuki", "Gabriel Ouellet", "Mbali Dlamini"],
    checks: checks(["pass", "githubOk"], ["fail", "siteDown"], ["pass", "ciOk"]),
  },
  {
    name: "Quorum",
    tagline: "Student council votes that people actually answer",
    description:
      "One question a week, sent to every student, answered in one tap. Results are public the second the vote closes, and nobody can see who voted for what.",
    inspiration: "Last year 61 people out of 1,700 voted.",
    howWeBuilt: "Elixir and Phoenix, with blind signatures so ballots stay secret.",
    challenges: "Explaining blind signatures to a principal.",
    accomplishments: "Our proof of secrecy fits on one page.",
    whatsNext: "Run the February election.",
    tags: ["democracy", "privacy"],
    builtWith: ["Elixir", "Phoenix"],
    githubUrl: "https://github.com/phoenixframework/phoenix",
    websiteUrl: "https://www.phoenixframework.org/",
    members: ["Zoé Pelletier"],
    checks: HEALTHY,
    aiFlagged: true,
    aiFlagNote: "Most of the code landed in a single commit at 4 a.m. Ask how it works.",
  },
  {
    name: "Frostbite",
    tagline: "A tiny game about shovelling the same driveway forever",
    description:
      "You shovel. The plow comes back. A 13-kilobyte browser game with a real snow simulation and a neighbour who judges you.",
    inspiration: "Living here.",
    howWeBuilt: "Plain JavaScript, a cellular automaton for the snow, no libraries at all.",
    challenges: "Making the snow pile up in a way that feels heavy.",
    accomplishments: "It fits in a QR code. Almost.",
    whatsNext: "A roof level.",
    tags: ["game", "simulation"],
    builtWith: ["JavaScript", "Canvas"],
    githubUrl: "https://github.com/mdn/content",
    websiteUrl: "https://developer.mozilla.org/",
    members: ["Liam Coté", "Emma Dubois"],
    checks: checks(["pass", "githubOk"], ["pass", "siteOk"], ["warn", "ciNone"]),
  },
  {
    name: "projet-sans-nom-final-v2-VRAIMENT-final",
    description: "On verra.",
    githubUrl: "https://github.com/this-repo-does-not-exist-xyz/demo",
    websiteUrl: "http://localhost:3000/",
    members: ["Thomas Bélanger", "Wei Zhang"],
    checks: checks(["fail", "githubNotFound"], ["fail", "siteLocalhost"], ["skipped", "noUrl"]),
  },
];

/** Only to try them. Organizers write the event's own in the control panel. */
const EXAMPLE_THEMES: Theme[] = [
  ["theme", "Le trajet du matin", "The morning commute", "Tout ce qui se passe entre le lit et le premier cours.", "Everything between bed and first period."],
  ["theme", "La boîte à lunch", "The lunch box", "", ""],
  ["constraint", "Deux couleurs, pas une de plus", "Two colours, not one more", "Le noir et le blanc comptent.", "Black and white count."],
  ["constraint", "Sans un seul mot à l'écran", "Not a single word on screen", "Pictogrammes, formes et sons seulement.", "Icons, shapes and sounds only."],
  ["constraint", "Tout se passe au clavier", "Keyboard only", "", ""],
  ["constraint", "Comme en 1995", "Like it's 1995", "Le style, pas la vitesse.", "The style, not the speed."],
].map(([kind, nameFr, nameEn, textFr, textEn], index) => ({
  id: `example-${index + 1}`,
  kind: kind as Theme["kind"],
  nameFr,
  nameEn,
  textFr,
  textEn,
}));

export function createSeedData(): LocalData {
  const now = Date.now();
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const person = (
    id: string,
    name: string,
    role: User["role"],
    projectId?: string,
  ): User => ({ id, name, email: `${id}@example.com`, role, eventId: EVENT_ID, projectId });

  const staff = [
    person("alex", "Alex Morin", "admin"),
    person("camille", "Camille Rousseau", "judge"),
    person("sam", "Sam Okafor", "judge"),
    person("dina", "Dina Karam", "judge"),
    person("maude", "Maude Gervais", "entrepreneur"),
  ];
  const voters = [
    person("riley", "Riley Bouchard", "voter"),
    person("jordan", "Jordan Petit", "voter"),
    person("quinn", "Quinn Abadi", "voter"),
  ];
  const newcomer: User = {
    id: "noor",
    name: "Noor Hassan",
    email: "noor@example.com",
    role: "unassigned",
  };

  const presenters: User[] = [];
  const projects = TEAMS.map(({ members, ...fields }, index): Project => {
    const id = `project-${index + 1}`;
    members.forEach((name, seat) => {
      presenters.push(person(`team${index + 1}-${seat + 1}`, name, "participant", id));
    });
    return {
      id,
      eventId: EVENT_ID,
      teamName: "",
      started: true,
      ownerId: members.length > 0 ? `team${index + 1}-1` : undefined,
      tagline: "",
      description: "",
      inspiration: "",
      howWeBuilt: "",
      challenges: "",
      accomplishments: "",
      whatsNext: "",
      tags: [],
      builtWith: [],
      githubUrl: "",
      websiteUrl: "",
      videoUrl: "",
      imageUrls: [],
      memberNames: [],
      checks: emptyChecks(),
      vetoed: false,
      aiFlagged: false,
      joinCode: `TEAM-DEMO${index + 1}`,
      boothNumber: index < 8 ? String(index + 1) : undefined,
      createdAt: ago(1200 - index * 20),
      updatedAt: ago(90 - index),
      ...fields,
    };
  });

  const event: EventConfig = {
    id: EVENT_ID,
    name: "BrébeufHx 10.0",
    slug: "brebeufhx-10-0",
    description: "",
    phase: "voting",
    phaseEndsAt: new Date(now + 95 * 60_000).toISOString(),
    participantJoinCode: "BHX-HACK",
    voterJoinCode: "BHX-VOTE",
    judgeInviteCode: "BHX-JUDGE",
    entrepreneurJoinCode: "BHX-ENTRE",
    organizerJoinCode: "BHX-ORG",
    peerVoteLimit: 3,
    peerVotePoints: 1,
    rubric: defaultRubric(),
    themes: EXAMPLE_THEMES,
    themesReleased: false,
    ownerId: "alex",
    createdAt: ago(3000),
    updatedAt: ago(3000),
  };

  const score = (
    judgeId: string,
    project: number,
    [impact, innovation, technical, design, presentation]: number[],
    notes?: string,
  ) => ({
    judgeId,
    projectId: `project-${project}`,
    scores: { impact, innovation, technical, design, presentation },
    notes,
    submittedAt: ago(30),
  });

  const users = [...staff, ...voters, newcomer, ...presenters].map((user) => {
    const login = TEST_LOGINS.find((l) => l.userId === user.id);
    return login ? { ...user, email: login.email } : user;
  });

  return {
    version: 5,
    events: [event],
    users,
    projects,
    peerBallots: [
      ["jordan", 1, 6, 8],
      ["quinn", 6, 3, 5],
    ].map(([voterId, ...picks]) => ({
      voterId: String(voterId),
      eventId: EVENT_ID,
      projectIds: picks.map((n) => `project-${n}`),
      submittedAt: ago(12),
    })),
    assignments: [
      ...[1, 2, 3, 4, 5, 6].map((n) => ({ judgeId: "camille", projectId: `project-${n}` })),
      ...[4, 5, 6, 7, 8, 9].map((n) => ({ judgeId: "sam", projectId: `project-${n}` })),
      ...[1, 2, 3, 7, 8].map((n) => ({ judgeId: "dina", projectId: `project-${n}` })),
    ],
    judgeScores: [
      score("camille", 1, [9, 8, 9, 8, 9], "Checked the doors in person. Great demo."),
      score("camille", 2, [9, 7, 8, 7, 8]),
      score("dina", 1, [8, 8, 9, 8, 9]),
      score("dina", 3, [8, 7, 7, 6, 8], "Ask about the double yes."),
      score("sam", 6, [6, 10, 9, 8, 10]),
      score("sam", 7, [8, 8, 9, 7, 7]),
    ],
    prizePicks: [],
    draws: [],
    drawPeople: {},
    passwords: {},
  };
}
