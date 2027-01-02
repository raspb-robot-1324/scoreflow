/**
 * Plays a whole event against the production build: 40 teams, 120 voters,
 * 8 judges and the entrepreneurship team, all pressing buttons at the same time. Starts its own server on a
 * throwaway file, so it can never touch the live database.
 *
 *   npm run build && npm run rehearsal
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const PORT = Number(process.env.PORT ?? 4399);
const BASE = `http://127.0.0.1:${PORT}`;
const TEAMS = 40;
const VOTERS = 120;
const JUDGES = 8;
const PASSWORD = "rehearsal-only";

const problems = [];
const timings = new Map();
let checks = 0;

function check(what, ok, detail = "") {
  checks += 1;
  if (!ok) problems.push(`${what}${detail === "" ? "" : `: ${detail}`}`);
}
const step = (text) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(5)}s  ${text}`);
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** One person with their own cookies and their own address. */
class Person {
  cookies = new Map();
  constructor(name, address = "10.0.0.1") {
    this.name = name;
    this.address = address;
  }
  async send(method, url, body) {
    const at = performance.now();
    const raw = body instanceof Uint8Array;
    const response = await fetch(BASE + url, {
      method,
      redirect: "manual",
      headers: {
        ...(body !== undefined && { "content-type": raw ? "image/png" : "application/json" }),
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        "x-forwarded-for": this.address,
      },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
    for (const line of response.headers.getSetCookie()) {
      const [, key, value] = /^([^=]+)=([^;]*)/.exec(line);
      if (value) this.cookies.set(key, value);
      else this.cookies.delete(key);
    }
    const text = await response.text();
    const kind = `${method} ${url.split("?")[0].replace(/\/(project-)?[0-9a-f-]{8,}/g, "/…")}`;
    timings.set(kind, [...(timings.get(kind) ?? []), performance.now() - at]);
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: response.status, text, json, code: json?.error?.code, headers: response.headers };
  }
  /** Expects success. */
  async do(method, url, body) {
    const result = await this.send(method, url, body);
    check(`${this.name} ${method} ${url} ${JSON.stringify(body)?.slice(0, 90) ?? ""}`, result.status === 200, `${result.status} ${result.code ?? ""}`);
    return result;
  }
  /** Expects to be refused, for this reason. */
  async refused(code, method, url, body) {
    const result = await this.send(method, url, body);
    check(`${this.name} ${method} ${url} should be refused (${code})`, result.code === code, `${result.status} ${result.code ?? ""}`);
  }
  async page(url) {
    const result = await this.do("GET", url);
    // A raw key on screen means a missing translation.
    const visible = result.text.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]*>/g, "\n");
    const leaked = visible.match(/^(nav|phase|error|field|vote|judge|prize|codes|results|team|teams|draw|path|jury|themes|release|start|role|admin|common|warn|check)\.[\w.]+$/m);
    check(`${this.name} ${url} shows an untranslated text`, !leaked, leaked?.[0]);
    return { ...result, visible };
  }
}

const signUp = async (name, code, i) => {
  const person = new Person(name, `10.0.${1 + Math.floor(i / 200)}.${i % 200}`);
  await person.do("POST", "/api/auth/register", {
    name,
    email: `${name.toLowerCase().replace(/\W+/g, "-")}@example.com`,
    password: PASSWORD,
    code,
  });
  return person;
};

async function rehearse() {
  const alex = new Person("Organizer");
  await alex.do("POST", "/api/auth/register", { name: "Alex", email: "rehearsal@example.com", password: PASSWORD });
  const { eventId } = (await alex.do("POST", "/api/admin", { action: "createEvent", name: "Rehearsal" })).json;
  await alex.do("POST", "/api/admin", { action: "switchEvent", eventId });
  const admin = (body) => alex.do("POST", "/api/admin", body);

  // Everything organizers need comes from the screens they'll use.
  const codesPage = await alex.page("/admin?tab=codes");
  const codes = Object.fromEntries(
    [...codesPage.text.matchAll(/\\"role\\":\\"(\w+)\\",\\"code\\":\\"([^\\]+)\\"/g)].map((m) => [m[1], m[2]]),
  );
  check("the codes page shows all five codes", Object.keys(codes).length === 5, JSON.stringify(Object.keys(codes)));

  const anyone = new Person("Visitor");
  await anyone.refused("CODE_INVALID", "POST", "/api/codes", { code: "BHX-NOPE" });
  for (const role of ["participant", "voter", "judge", "entrepreneur", "admin"]) {
    const { json } = await anyone.do("POST", "/api/codes", { code: ` ${codes[role].toLowerCase()} ` });
    check(`the ${role} code gives the ${role} role`, json.role === role, json.role);
  }

  step(`${TEAMS * 4 + VOTERS + JUDGES + 3} people sign up`);
  const [presenters, voters, judges, late, ...business] = await Promise.all([
    Promise.all(range(TEAMS * 4).map((i) => signUp(`Presenter ${i}`, codes.participant, i))),
    Promise.all(range(VOTERS).map((i) => signUp(`Voter ${i}`, codes.voter, 200 + i))),
    Promise.all(range(JUDGES).map((i) => signUp(`Judge ${i}`, codes.judge, 400 + i))),
    signUp("Latecomer", codes.participant, 450),
    ...range(2).map((i) => signUp(`Entrepreneur ${i}`, codes.entrepreneur, 451 + i)),
  ]);
  await new Person("Twice").refused("EMAIL_TAKEN", "POST", "/api/auth/register", {
    name: "Twice", email: "voter-0@example.com", password: PASSWORD, code: codes.voter,
  });
  const again = new Person("Voter 0, second phone");
  await again.refused("BAD_CREDENTIALS", "POST", "/api/auth/login", { email: "voter-0@example.com", password: "wrong-password" });
  await again.do("POST", "/api/auth/login", { email: "voter-0@example.com", password: PASSWORD });

  await presenters[0].refused("TEAMS_CLOSED", "POST", "/api/team", { action: "create", name: "Too early" });
  await presenters[0].refused("ORGANIZERS_ONLY", "POST", "/api/admin", { action: "setPhase", phase: "submission" });
  await admin({ action: "setPhase", phase: "teams" });
  check("people without a team are sent to make one", (await presenters[1].page("/projects")).visible.includes("Create or join one"));

  step(`${TEAMS} teams form, everyone joining at once`);
  const projects = await Promise.all(
    range(TEAMS).map(async (t) => (await presenters[t * 4].do("POST", "/api/team", { action: "create", name: `Team ${t}` })).json.projectId),
  );
  await Promise.all(
    range(TEAMS).map(async (t) => {
      const { text } = await presenters[t * 4].page("/submit");
      const code = /TEAM-[A-Z0-9]+/.exec(text)[0];
      const rush = [1, 2, 3].map((s) => presenters[t * 4 + s].do("POST", "/api/team", { action: "join", code }));
      await Promise.all(rush);
      if (t === 0) await late.refused("TEAM_FULL", "POST", "/api/team", { action: "join", code });
    }),
  );

  step("Themes stay secret, then every team chooses or draws at once");
  const entry = (kind, name) => ({ id: "", kind, nameFr: `Secret-${name}`, nameEn: `Secret-${name}`, textFr: "", textEn: "" });
  const themeList = [entry("theme", "X"), entry("theme", "Y"), ...["A", "B", "C", "D"].map((name) => entry("constraint", name))];
  await admin({ action: "setThemes", before: [], themes: themeList });
  const locked = await Promise.all([presenters[0].page("/submit"), presenters[0].do("GET", "/api/draw"), anyone.do("GET", "/api/pulse")]);
  check("nobody can read the themes before they're released", !locked.some((r) => r.text.includes("Secret-")));
  check("teams know something is coming", locked[0].visible.includes("out yet"));
  await presenters[0].refused("DRAW_CLOSED", "POST", "/api/draw", { again: false });
  await admin({ action: "releaseThemes", released: true });
  check("the pulse unlocks the choice", (await anyone.do("GET", "/api/pulse")).json.events.find((e) => e.id === eventId).themes === "open");
  const choices = (await presenters[0].page("/submit")).text;
  check("teams see the themes, not the constraints", choices.includes("Secret-X") && choices.includes("Secret-Y") && !/Secret-[ABCD]/.test(choices));
  await late.refused("NOT_ON_TEAM", "POST", "/api/draw", { again: false });
  await voters[0].refused("PRESENTERS_ONLY", "POST", "/api/draw", { again: false });
  const offered = (await presenters[0].do("GET", "/api/draw")).json.options.themes;
  // All 160 presenters press together. The last 4 teams take a theme: 36 draws, not 144.
  const DRAWING = TEAMS - 4;
  const pressed = await Promise.all(
    presenters.map((p, i) => p.do("POST", "/api/draw", i < DRAWING * 4 ? { again: false } : { themeId: offered[Math.floor(i / 4) % 2].id })),
  );
  const themeOf = (results, t) => new Set(results.slice(t * 4, t * 4 + 4).map((r) => r.json.draw.theme.nameEn));
  check("teammates all get the same one", range(TEAMS).every((t) => themeOf(pressed, t).size === 1));
  const counts = ["A", "B", "C", "D"].map((name) => range(DRAWING).filter((t) => themeOf(pressed, t).has(`Secret-${name}`)).length);
  check("constraints are spread evenly", counts.every((n) => n === DRAWING / 4), counts.join(" "));
  const second = await Promise.all(range(4).map((s) => presenters[s].do("POST", "/api/draw", { again: true })));
  check("one second draw per team, never the same constraint", themeOf(second, 0).size === 1 && ![...themeOf(second, 0)].some((name) => themeOf(pressed, 0).has(name)) && second.every((r) => r.json.draw.final));
  const theme0 = [...themeOf(second, 0)][0];
  check("a third changes nothing", (await presenters[2].do("POST", "/api/draw", { again: true })).json.draw.theme.nameEn === theme0);
  const away = (await presenters[1].do("POST", "/api/draw", { themeId: offered[0].id })).json;
  check("a team can leave its constraint for a theme", away.draw.theme.nameEn === offered[0].nameEn && away.kept.nameEn === theme0);
  check("and finds the same one when it comes back", (await presenters[2].do("POST", "/api/draw", { again: false })).json.draw.theme.nameEn === theme0);
  check("teammates see it", (await presenters[3].page("/submit")).visible.includes(theme0));

  step("An organizer changes the list while teams have it");
  const inForce = async () => JSON.parse(await readFile(path.join(folder, "store.json"), "utf8")).events.find((e) => e.id === eventId).themes;
  const before = await inForce();
  const reworded = before.filter((theme) => theme.nameEn !== "Secret-X").map((theme) => (theme.nameEn === "Secret-Y" ? { ...theme, nameFr: "Secret-Z", nameEn: "Secret-Z" } : theme));
  await admin({ action: "setThemes", before, themes: [...reworded, entry("theme", "W")] });
  await alex.refused("THEMES_CHANGED", "POST", "/api/admin", { eventId, action: "setThemes", before, themes: before });
  const teamsNow = await Promise.all(range(4).map((k) => presenters[(DRAWING + k) * 4].do("GET", "/api/draw")));
  check("new wording reaches teams, and a removed theme is taken back", teamsNow.every(({ json }, k) => (k % 2 === DRAWING % 2 ? json.removed && !json.draw : json.draw.theme.nameEn === "Secret-Z")));
  check("they're told why", (await presenters[(DRAWING + (DRAWING % 2)) * 4].page("/submit")).visible.includes("took what you had off the list"));
  const replacement = teamsNow[0].json.options.themes.find((theme) => theme.nameEn === "Secret-W");
  await Promise.all(teamsNow.map(({ json }, k) => json.removed && presenters[(DRAWING + k) * 4].do("POST", "/api/draw", { themeId: replacement.id })));
  const finalOf = async (t) => (await presenters[t * 4].do("GET", "/api/draw")).json.draw;
  await alex.page("/admin?tab=teams");

  step("Submissions open and every team creates its project");
  await presenters[0].refused("SUBMISSIONS_CLOSED", "POST", "/api/team", { action: "project", name: "Too early" });
  check("teams aren't projects yet", (await alex.page("/admin?tab=projects")).visible.includes("created anything yet"));
  await admin({ action: "setPhase", phase: "submission", endsAt: new Date(Date.now() + 3_600_000).toISOString() });
  // Two teammates at the same moment: one project.
  await Promise.all(range(TEAMS * 2).map((i) => presenters[Math.floor(i / 2) * 4 + (i % 2)].do("POST", "/api/team", { action: "project", name: `Project ${Math.floor(i / 2)}` })));

  step("Teammates write in different fields at the same moment");
  const fields = ["tagline", "description", "inspiration", "howWeBuilt"];
  const written = (t, s) => `Team ${t} wrote this ${fields[s]} text together, on time and with accents: é à ç.`;
  await Promise.all(
    range(TEAMS * 4).map((i) => {
      const [t, s] = [Math.floor(i / 4), i % 4];
      return presenters[i].do("PATCH", `/api/projects/${projects[t]}`, { changes: { [fields[s]]: written(t, s) }, base: { [fields[s]]: "" } });
    }),
  );
  await Promise.all(
    range(TEAMS).map((t) =>
      presenters[t * 4].do("PATCH", `/api/projects/${projects[t]}`, {
        changes: { tags: ["test"], builtWith: ["paper"], videoUrl: "example.com/video" },
        base: { tags: [], builtWith: [], videoUrl: "" },
      }),
    ),
  );
  await Promise.all(
    range(TEAMS).map(async (t) => {
      const { visible } = await anyone.page(`/projects/${projects[t]}`);
      const lost = fields.filter((_, s) => !visible.includes(written(t, s)));
      check(`project ${t} keeps what all four teammates wrote`, lost.length === 0, lost.join(", "));
      check(`project ${t} hides emails from the public`, !visible.includes("@example.com"));
    }),
  );
  await presenters[1].refused("EDIT_CONFLICT", "PATCH", `/api/projects/${projects[0]}`, { changes: { tagline: "Mine" }, base: { tagline: "" } });
  await presenters[1].refused("OWNER_ONLY", "POST", "/api/team", { action: "delete", projectId: projects[0], teamSize: 4 });
  await presenters[0].refused("TEAM_CHANGED", "POST", "/api/team", { action: "delete", projectId: projects[0], teamSize: 3 });
  const { projectId: mistake } = (await late.do("POST", "/api/team", { action: "create", name: "Late team" })).json;
  await late.do("POST", "/api/team", { action: "project", name: "Oops" });
  check("the owner sees the delete button", (await late.page("/submit")).visible.includes("Delete this project"));
  check("a teammate doesn't", !(await presenters[1].page("/submit")).visible.includes("Delete this project"));
  await late.do("POST", "/api/team", { action: "delete", projectId: mistake, teamSize: 1 });
  check("a deleted project is gone", (await late.page("/submit")).visible.includes("Create your project") && !(await alex.page("/admin?tab=projects")).text.includes(mistake));
  check("but not its team", (await late.page("/submit")).visible.includes("Late team"));
  await late.refused("TEAM_CHANGED", "POST", "/api/team", { action: "leave", alone: false });
  await late.do("POST", "/api/team", { action: "leave", alone: true });
  check("leaving alone removes the team", !(await alex.page("/admin?tab=teams")).visible.includes("Late team"));
  await presenters[4].refused("FORBIDDEN", "PATCH", `/api/projects/${projects[0]}`, { changes: { tagline: "Hijack" }, base: { tagline: "" } });
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  const images = await Promise.all(range(4).map((s) => presenters[s].do("POST", `/api/projects/${projects[0]}/images`, png)));
  check("four photos sent at once are all kept", Math.max(...images.map((r) => r.json.imageUrls.length)) === 4);
  await presenters[0].refused("IMAGE_TYPE", "POST", `/api/projects/${projects[0]}/images`, new TextEncoder().encode("<svg/>"));

  step("Organizers number the tables, share out judges and open voting");
  await admin({ action: "numberBooths" });
  // A judge's project can be taken away and given back by hand.
  {
    const total = async () => [...(await alex.page("/admin?tab=judges")).text.matchAll(/\\"assigned\\":\[([^\]]*)\]/g)].flatMap((m) => m[1].split(",").filter(Boolean)).length;
    await admin({ action: "distributeJudges", perProject: 1 });
    const judgesTab = (await alex.page("/admin?tab=judges")).text;
    const [, judgeId, projectId] = /\\"id\\":\\"([^\\]+)\\",\\"name\\":\\"[^\\]*\\",\\"organizer\\":false,\\"assigned\\":\[\\"([^\\]+)\\"/.exec(judgesTab);
    await admin({ action: "unassignJudge", judgeId, projectId });
    check("a project can be taken off a judge", (await total()) === TEAMS - 1, await total());
    await admin({ action: "assignJudge", judgeId, projectId });
    check("and given back", (await total()) === TEAMS, await total());
  }
  // Organizers change their mind: the number they pick last is the one that counts.
  for (const perProject of [4, 1, 3]) {
    const { json } = await admin({ action: "distributeJudges", perProject });
    const assigned = [...(await alex.page("/admin?tab=judges")).text.matchAll(/\\"assigned\\":\[([^\]]*)\]/g)].map((m) => m[1].split(",").filter(Boolean).length);
    check(`${perProject} judges per project`, json.perProject === perProject && json.above === 0 && assigned.reduce((a, b) => a + b, 0) === TEAMS * perProject, JSON.stringify({ json, assigned }));
    check("the work is even", Math.max(...assigned) - Math.min(...assigned) <= 1, assigned.join(" "));
  }
  await voters[0].refused("VOTING_CLOSED", "PUT", "/api/votes", { projectIds: projects.slice(0, 3) });
  await business[0].refused("PRIZE_CLOSED", "PUT", "/api/prize", { projectId: projects[0] });
  await admin({ action: "setPhase", phase: "voting" });
  await presenters[0].refused("SUBMISSIONS_CLOSED", "POST", "/api/team", { action: "delete", projectId: projects[0], teamSize: 4 });
  await presenters[0].refused("SUBMISSIONS_CLOSED", "PATCH", `/api/projects/${projects[0]}`, { changes: { tagline: "Too late" }, base: { tagline: written(0, 0) } });
  check("presenters see their table", /\n\s*1\s*\n/.test((await presenters[0].page("/submit")).visible));

  step(`${VOTERS} ballots and ${TEAMS * 3} score sheets at the same moment`);
  const ballotOf = (v) => [0, 1, 2].map((k) => projects[(v + k * 7) % TEAMS]);
  const rubric = ["impact", "innovation", "technical", "design", "presentation"];
  const score = (judge, project) =>
    judge.do("PUT", "/api/scores", { projectId: project, scores: Object.fromEntries(rubric.map((id) => [id, 8])), notes: "Clear demo." });
  const routes = await Promise.all(
    judges.map(async (judge) => {
      const { text } = await judge.page("/judge");
      return [...new Set([...text.matchAll(/href="\/judge\/([^"]+)"/g)].map((m) => m[1]))];
    }),
  );
  const assigned = routes.flat().length;
  check("every project gets three judges", assigned === TEAMS * 3, assigned);
  check("work is split evenly", Math.max(...routes.map((r) => r.length)) - Math.min(...routes.map((r) => r.length)) <= 1);
  {
    const stop = routes[0].find((id) => id === projects[0]) ?? routes[0][0];
    const { visible } = await judges[0].page(`/judge/${stop}`);
    const { theme, drawn } = await finalOf(projects.indexOf(stop));
    check("judges see what to judge against", visible.includes(drawn ? "Path: mystery constraint" : "Path: a theme") && visible.includes(theme.nameEn));
    check("the public doesn't", !(await anyone.page(`/projects/${stop}`)).text.includes("Secret-"));
  }
  await Promise.all([
    ...voters.map((voter, v) => voter.do("PUT", "/api/votes", { projectIds: ballotOf(v) })),
    ...judges.flatMap((judge, j) => routes[j].map((project) => score(judge, project))),
  ]);
  // Same ballot twice, as when the wifi drops the answer.
  await voters[0].do("PUT", "/api/votes", { projectIds: ballotOf(0) });
  await voters[1].refused("BALLOT_WRONG_COUNT", "PUT", "/api/votes", { projectIds: projects.slice(0, 2) });
  await voters[1].refused("JUDGES_ONLY", "PUT", "/api/scores", { projectId: projects[0], scores: {}, notes: "" });
  await presenters[0].refused("VOTERS_ONLY", "PUT", "/api/votes", { projectIds: projects.slice(0, 3) });

  const table = async () => {
    const { text } = await alex.do("GET", "/api/export/leaderboard");
    const [head, ...rows] = text.replace("\uFEFF", "").split("\r\n").map((line) => line.split(","));
    return rows.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i]])));
  };
  const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key]), 0);
  let rows = await table();
  check("no ballot is lost", sum(rows, "public_choice_votes") === VOTERS * 3, sum(rows, "public_choice_votes"));
  const pointsFrom = (ballots) => {
    const total = Object.fromEntries(projects.map((id) => [id, 0]));
    for (const ballot of ballots) ballot.forEach((id, place) => (total[id] += 3 - place));
    return total;
  };
  const wrongPoints = (rows, ballots) => {
    const expected = pointsFrom(ballots);
    return rows.filter((row) => row.disqualified === "no" && Number(row.public_choice_points) !== expected[projects[Number(row.project.split(" ")[1])]]).map((row) => `${row.project}: ${row.public_choice_points}`);
  };
  const cast = voters.map((_, v) => ballotOf(v));
  check("every project has exactly its 3, 2 and 1 points", wrongPoints(rows, cast).length === 0, wrongPoints(rows, cast).join(", "));
  check("no score is lost", sum(rows, "judges_done") === TEAMS * 3, sum(rows, "judges_done"));
  check("8 out of 10 everywhere is 80", rows.every((row) => Number(row.judge_average) === 80));

  step("The entrepreneurship team chooses its winner");
  const prized = async () => (await table()).filter((row) => row.entrepreneurship_prize === "yes").map((row) => row.project).join();
  const rankings = async () => JSON.stringify((await table()).map(({ entrepreneurship_prize: _, ...row }) => row));
  const ranked = await rankings();
  check("organizers see that nothing is chosen yet", (await alex.page("/leaderboard")).visible.includes("No project chosen yet"));
  await Promise.all(business.map((person) => person.do("PUT", "/api/prize", { projectId: projects[2] })));
  check("their choice is in the results", (await prized()) === "Project 2", await prized());
  await business[1].do("PUT", "/api/prize", { projectId: projects[0] });
  check("the last choice replaces it", (await prized()) === "Project 0", await prized());
  check("a teammate sees it, and who chose", /Project 0\s+Chosen by Entrepreneur 1/.test((await business[0].page("/prize")).visible.replace(/\n+/g, " ")));
  check("neither ranking moved", (await rankings()) === ranked);
  for (const person of [voters[1], judges[0], presenters[0], alex]) {
    await person.refused("ENTREPRENEURS_ONLY", "PUT", "/api/prize", { projectId: projects[1] });
  }
  await business[0].refused("VOTERS_ONLY", "PUT", "/api/votes", { projectIds: projects.slice(0, 3) });
  await business[0].refused("JUDGES_ONLY", "PUT", "/api/scores", { projectId: projects[1], scores: {}, notes: "" });
  check("the public can't see the choice", !(await anyone.page(`/projects/${projects[0]}`)).visible.includes("Chosen"));

  step("A project is flagged as possibly made by AI");
  await admin({ action: "setAiFlag", projectId: projects[1], flagged: true, note: "One huge commit" });
  check("organizers see the flag in the results", (await alex.page("/leaderboard")).visible.includes("One huge commit"));
  check("judges don't", !(await judges[0].page("/leaderboard")).text.includes("One huge commit"));

  step("One project is disqualified, and its voters pick a replacement");
  const out = projects[0];
  const affected = voters.filter((_, v) => ballotOf(v).includes(out));
  await admin({ action: "setVeto", projectId: out, vetoed: true, reason: "Rehearsal" });
  check("voters are told their pick is gone", (await affected[0].page("/vote")).visible.includes("One of your picks is no longer in the running"));
  check("so is the entrepreneurship team", (await business[0].page("/prize")).visible.includes("no longer in the running"));
  check("a disqualified project wins nothing", (await prized()) === "", await prized());
  await business[0].refused("PROJECT_DISQUALIFIED", "PUT", "/api/prize", { projectId: out });
  await business[0].do("PUT", "/api/prize", { projectId: projects[3] });
  check("presenters aren't told in public", !(await anyone.page(`/projects/${out}`)).visible.includes("Rehearsal"));
  await affected[0].refused("BALLOT_PROJECT_GONE", "PUT", "/api/votes", { projectIds: [out, projects[1], projects[2]] });
  rows = await table();
  // Nobody loses their other picks because one team was disqualified.
  const inTheRunning = rows.filter((row) => row.disqualified === "no");
  check("the other picks on those ballots still count", sum(inTheRunning, "public_choice_votes") === VOTERS * 3 - affected.length, sum(inTheRunning, "public_choice_votes"));
  const without = cast.map((ballot) => ballot.filter((id) => id !== out));
  check("the picks after it moved up", wrongPoints(rows, without).length === 0, wrongPoints(rows, without).join(", "));
  check("the disqualified project has no Public's Choice rank", rows.find((row) => row.disqualified === "yes").public_choice_rank === "");
  await Promise.all(affected.map((voter) => voter.do("PUT", "/api/votes", { projectIds: projects.slice(1, 4) })));
  rows = await table();
  check("every ballot is full again", sum(rows, "public_choice_votes") === VOTERS * 3, sum(rows, "public_choice_votes"));

  step("A wrong role and a forgotten password get fixed");
  const people = (await alex.page("/admin?tab=people")).text;
  const idOf = (email, list = people) => new RegExp(`\\\\"id\\\\":\\\\"([^\\\\]+)\\\\",\\\\"name\\\\":\\\\"[^\\\\]+\\\\",\\\\"email\\\\":\\\\"${email}`).exec(list)?.[1];
  const lateId = idOf("latecomer@example.com");
  await admin({ action: "setRole", userId: lateId, role: "voter" });
  await late.do("PUT", "/api/votes", { projectIds: projects.slice(5, 8) });
  const { password } = (await admin({ action: "resetPassword", userId: lateId })).json;
  await new Person("Latecomer, new password").do("POST", "/api/auth/login", { email: "latecomer@example.com", password });

  step("Organizers create accounts for organizers and judges, and nobody else can");
  const newcomer = { action: "createAccount", role: "admin", name: "New Organizer", email: "new-organizer@example.com" };
  const signedIn = [presenters[4], voters[0], judges[0], business[0]];
  for (const person of signedIn) await person.refused("ORGANIZERS_ONLY", "POST", "/api/admin", newcomer);
  await new Person("Stranger").refused("SIGN_IN_REQUIRED", "POST", "/api/admin", newcomer);
  await alex.refused("INVALID_INPUT", "POST", "/api/admin", { ...newcomer, role: "voter" });
  await new Person("Self-made").do("POST", "/api/auth/register", { name: "Self Made", email: "self-made@example.com", password: PASSWORD, role: "admin" });
  const selfMade = new Person("Self-made");
  await selfMade.do("POST", "/api/auth/login", { email: "self-made@example.com", password: PASSWORD });
  await selfMade.refused("ORGANIZERS_ONLY", "POST", "/api/admin", newcomer);
  const login = (await admin(newcomer)).json;
  await alex.refused("EMAIL_TAKEN", "POST", "/api/admin", newcomer);
  const colleague = new Person("New organizer");
  const { role: newRole } = (await colleague.do("POST", "/api/auth/login", { email: login.email, password: login.password })).json;
  check("the new account is an organizer", newRole === "admin", newRole);
  const team = (await colleague.page("/admin?tab=people")).text;
  const bossId = idOf("rehearsal@example.com", team);
  const ownId = idOf("new-organizer@example.com", team);
  const another = { ...newcomer, email: "another@example.com" };
  await colleague.refused("MAIN_ADMIN_ONLY", "POST", "/api/admin", another);
  await colleague.refused("MAIN_ADMIN_ONLY", "POST", "/api/admin", { action: "setRole", userId: lateId, role: "admin" });
  await colleague.refused("MAIN_ADMIN_ONLY", "POST", "/api/admin", { action: "setRole", userId: bossId, role: "voter" });
  await colleague.refused("MAIN_ADMIN_ONLY", "POST", "/api/admin", { action: "resetPassword", userId: bossId });
  await colleague.refused("MAIN_ADMIN_ONLY", "POST", "/api/admin", { action: "removePerson", userId: bossId });
  await colleague.do("POST", "/api/admin", { action: "resetPassword", userId: ownId });
  const newJudge = { ...newcomer, role: "judge", email: "new-judge@example.com" };
  for (const person of signedIn) await person.refused("ORGANIZERS_ONLY", "POST", "/api/admin", newJudge);
  const judgeLogin = (await colleague.do("POST", "/api/admin", newJudge)).json;
  const madeJudge = new Person("New judge");
  const { role: judgeRole } = (await madeJudge.do("POST", "/api/auth/login", { email: judgeLogin.email, password: judgeLogin.password })).json;
  check("the new account is a judge", judgeRole === "judge", judgeRole);
  await madeJudge.page("/judge");
  await madeJudge.refused("ORGANIZERS_ONLY", "POST", "/api/admin", newJudge);
  const theirCodes = (await colleague.page("/admin?tab=codes")).text;
  check("other organizers see the group codes, not the organizer one", theirCodes.includes(codes.judge) && !theirCodes.includes(codes.admin));

  step("People get removed from the website");
  const removed = ["voter", "judge", "admin"];
  const gone = await Promise.all(removed.map((role) => signUp(`Removed ${role}`, codes[role], 460)));
  const listed = (await alex.page("/admin?tab=people")).text;
  const ids = removed.map((role) => idOf(`removed-${role}@example.com`, listed));
  const judged = async () => (await table()).find((row) => row.project === "Project 1");
  const scoreBefore = JSON.stringify(await judged());
  await admin({ action: "assignJudge", judgeId: ids[1], projectId: projects[1] });
  await gone[1].do("PUT", "/api/scores", { projectId: projects[1], scores: Object.fromEntries(rubric.map((id) => [id, 1])), notes: "" });
  check("their score counted", JSON.stringify(await judged()) !== scoreBefore);
  await gone[0].do("PUT", "/api/votes", { projectIds: projects.slice(1, 4) });
  await gone[0].refused("ORGANIZERS_ONLY", "POST", "/api/admin", { action: "removePerson", userId: ids[1] });
  for (const [i, role] of removed.entries()) {
    await admin({ action: "removePerson", userId: ids[i] });
    await gone[i].refused("SIGN_IN_REQUIRED", "PUT", "/api/votes", { projectIds: projects.slice(1, 4) });
    await new Person(role).refused("BAD_CREDENTIALS", "POST", "/api/auth/login", { email: `removed-${role}@example.com`, password: PASSWORD });
  }
  check("their vote and score are gone", JSON.stringify(await judged()) === scoreBefore, JSON.stringify(await judged()));
  check("they're off the list", !(await alex.page("/admin?tab=people")).text.includes("removed-"));

  step("Every page opens for everyone, in both languages");
  const visits = [
    [anyone, ["/", "/projects", "/login", "/join", `/join?code=${codes.voter}`]],
    [presenters[4], ["/submit", "/projects", `/projects/${projects[1]}`]],
    [voters[2], ["/vote", "/projects", `/projects/${projects[2]}`]],
    [business[0], ["/prize", "/projects", `/projects/${projects[3]}`, `/projects/${projects[4]}`]],
    [judges[0], ["/judge", `/judge/${routes[0].find((id) => id !== out)}`, "/leaderboard", `/projects/${projects[3]}`]],
    [alex, ["now", "teams", "projects", "judges", "people", "codes", "rubric", "event"].map((tab) => `/admin?tab=${tab}`).concat("/admin/signs", "/leaderboard", `/projects/${projects[1]}/edit`)],
  ];
  for (const locale of ["fr", "en"]) {
    await Promise.all(
      visits.flatMap(([person, urls]) => {
        person.cookies.set("bhx_locale", locale);
        return urls.map((url) => person.page(url));
      }),
    );
  }

  step("The code page sends people on once their code is used");
  for (const [person, code, home] of [[presenters[4], codes.participant, "/submit"], [voters[2], codes.voter, "/vote"], [judges[0], codes.judge, "/judge"], [business[0], codes.entrepreneur, "/prize"], [alex, codes.admin, "/admin"]]) {
    const { status, headers } = await person.send("GET", `/join?code=${code}`);
    const location = headers.get("location");
    check(`${person.name} lands on ${home}`, status === 307 && location === home, `${status} ${location}`);
  }
  check("another role's code still shows the form", (await voters[2].page(`/join?code=${codes.judge}`)).status === 200);

  step("Nobody sees what isn't theirs");
  for (const [person, url] of [[anyone, "/leaderboard"], [anyone, "/admin"], [presenters[4], "/leaderboard"], [voters[2], "/leaderboard"], [voters[2], "/admin?tab=codes"], [business[0], "/leaderboard"], [business[0], "/admin"], [business[0], "/judge"], [voters[2], "/prize"], [judges[0], "/prize"], [judges[0], "/admin"], [presenters[4], `/projects/${projects[2]}/edit`]]) {
    const { status } = await person.send("GET", url);
    check(`${person.name} can't open ${url}`, status === 307 || status === 303, status);
  }
  const forged = new Person("Forger");
  for (const [name, value] of alex.cookies) forged.cookies.set(name, value.replace(/.$/, (c) => (c === "A" ? "B" : "A")));
  await forged.refused("SIGN_IN_REQUIRED", "POST", "/api/admin", { action: "regenerateCodes" });
  await anyone.refused("SIGN_IN_REQUIRED", "GET", "/api/export/leaderboard");
  await business[0].refused("FORBIDDEN", "GET", "/api/export/leaderboard");
  await presenters[4].refused("FORBIDDEN", "GET", "/api/export/leaderboard");
  await anyone.refused("FORBIDDEN", "POST", "/api/demo", { userId: "alex" });
  const publicText = (await Promise.all(["/api/pulse", "/projects", "/"].map((url) => anyone.do("GET", url)))).map((r) => r.text).join("");
  check("codes and emails never reach the public", ![...Object.values(codes), "@example.com"].some((secret) => publicText.includes(secret)));

  step("Everyone reloads at once when the phase changes");
  await admin({ action: "setPhase", phase: "judging" });
  await Promise.all([
    ...voters.map((voter) => voter.page("/vote")),
    ...presenters.map((presenter) => presenter.page("/submit")),
    ...judges.map((judge) => judge.page("/judge")),
  ]);
  await voters[0].refused("VOTING_CLOSED", "PUT", "/api/votes", { projectIds: ballotOf(1) });
  await score(judges[0], routes[0].find((id) => id !== out));
  await business[1].do("PUT", "/api/prize", { projectId: projects[4] });

  await admin({ action: "setPhase", phase: "closed" });
  await judges[0].refused("JUDGING_CLOSED", "PUT", "/api/scores", { projectId: routes[0].find((id) => id !== out), scores: Object.fromEntries(rubric.map((id) => [id, 1])), notes: "" });
  await business[0].refused("PRIZE_CLOSED", "PUT", "/api/prize", { projectId: projects[1] });
  check("the prize winner is kept", (await prized()) === "Project 4", await prized());
  check("the site says goodbye", (await voters[0].page("/vote")).visible.includes("safe to turn off your computer"));
  await judges[0].page("/leaderboard");
  rows = await table();
  check("final count is right", sum(rows, "public_choice_votes") === (VOTERS + 1) * 3, sum(rows, "public_choice_votes"));
  check("the disqualified project has no rank", rows.find((row) => row.project === "Project 0").judge_rank === "");
}

const folder = await mkdtemp(path.join(tmpdir(), "bhx-rehearsal-"));
let started = Date.now();
const log = [];
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", String(PORT)], {
  env: {
    ...process.env,
    BHX_STORE: "local",
    BHX_STORE_FILE: path.join(folder, "store.json"),
    SESSION_SECRET: "rehearsal",
    ORGANIZER_EMAIL: "rehearsal@example.com",
    NEXT_PUBLIC_ENABLE_DEMO: "false",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => log.push(String(chunk)));

try {
  for (let tries = 0; ; tries += 1) {
    if (server.exitCode !== null || tries > 150) throw new Error(`The server didn't start.\n${log.join("")}`);
    // A page first, not the API: errors must stay readable whichever comes first.
    if (await fetch(`${BASE}/projects`).then((r) => r.ok, () => false)) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  started = Date.now();
  await rehearse();
} catch (error) {
  problems.push(`Stopped early: ${error.stack}`);
} finally {
  server.kill();
  await rm(folder, { recursive: true, force: true });
}

console.log("\nSlowest kinds of request (ms)      count   median      95%      max");
[...timings]
  .map(([kind, all]) => ({ kind, all: all.sort((a, b) => a - b) }))
  .sort((a, b) => b.all.at(-1) - a.all.at(-1))
  .slice(0, 8)
  .forEach(({ kind, all }) => {
    const at = (q) => String(Math.round(all[Math.min(all.length - 1, Math.floor(all.length * q))])).padStart(9);
    console.log(kind.padEnd(34), String(all.length).padStart(5), at(0.5), at(0.95), at(1));
  });

const serverErrors = log.join("").split("\n").filter((line) => /error|⨯|\[api\]/i.test(line));
if (serverErrors.length) problems.push(`The server logged errors:\n  ${serverErrors.slice(0, 8).join("\n  ")}`);
console.log(`\n${checks} checks, ${problems.length} problems`);
for (const problem of problems.slice(0, 25)) console.log(`- ${problem}`);
process.exitCode = problems.length ? 1 : 0;
