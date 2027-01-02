import { z } from "zod";
import { PHASES } from "./types";
import { normalizeUrl } from "./url";

const line = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max));
const required = (max: number) => line(max).pipe(z.string().min(1));
const prose = z.string().max(6000).transform((value) => value.trim());
const tags = z
  .array(line(40))
  .max(20)
  .transform((values) => [...new Set(values.filter(Boolean))]);

const link = z
  .string()
  .max(500)
  .transform((value, context) => {
    const url = normalizeUrl(value);
    if (url === null) {
      context.addIssue({ code: "custom", message: "not a link" });
      return z.NEVER;
    }
    return url;
  });

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
/** Not trimmed: spaces are legal in passwords, and must match at sign-in. */
const password = z.string().min(1).max(72);
const code = z.string().trim().min(1).max(60);
const id = z.string().min(1).max(100);

export const loginSchema = z.object({
  email,
  password,
  code: code.optional(),
});
export const registerSchema = z.object({
  name: required(80),
  email,
  password: password.min(8),
  code: code.optional(),
});
export const codeSchema = z.object({ code });

export const teamSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name: required(80) }),
  z.object({ action: z.literal("join"), code }),
  z.object({ action: z.literal("leave"), alone: z.boolean() }),
  z.object({ action: z.literal("project"), name: required(80) }),
  z.object({ action: z.literal("delete"), projectId: id, teamSize: z.number().int() }),
]);

const editable = z.strictObject({
  name: required(80).optional(),
  tagline: line(140).optional(),
  description: prose.optional(),
  inspiration: prose.optional(),
  howWeBuilt: prose.optional(),
  challenges: prose.optional(),
  accomplishments: prose.optional(),
  whatsNext: prose.optional(),
  tags: tags.optional(),
  builtWith: tags.optional(),
  githubUrl: link.optional(),
  websiteUrl: link.optional(),
  videoUrl: link.optional(),
  memberNames: tags.optional(),
});
export const saveFieldsSchema = z.object({
  changes: editable,
  /** What the editor started from, as the server sent it: compared, never saved. */
  base: z.record(z.string(), z.unknown()),
});
export const imageActionSchema = z.object({
  action: z.enum(["remove", "cover"]),
  url: z.string().min(1),
});

export const ballotSchema = z.object({ projectIds: z.array(id).max(50) });
/** Takes a theme, or draws a constraint. */
export const drawSchema = z.union([z.object({ themeId: id }), z.object({ again: z.boolean() })]);
export const prizeSchema = z.object({ projectId: id });
export const scoreSchema = z.object({
  projectId: id,
  scores: z.record(z.string(), z.number()),
  notes: z.string().max(4000).optional(),
});
export const previewSchema = z.object({
  role: z.enum(["participant", "voter", "judge", "entrepreneur"]).nullable(),
});

const endsAt = z.iso.datetime({ offset: true }).nullable();
const criterion = z.object({
  id: z.string().max(60),
  name: required(80),
  description: line(300),
  maxScore: z.number().int().min(1).max(100),
  weight: z.number().positive().max(100),
});

const theme = z.object({
  id: z.string().max(60),
  kind: z.enum(["theme", "constraint"]),
  nameFr: required(60),
  nameEn: required(60),
  textFr: line(200),
  textEn: line(200),
});

export const adminSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("createEvent"), name: required(80) }),
  z.object({ action: z.literal("switchEvent"), eventId: id }),
  z.object({
    action: z.literal("updateEvent"),
    name: required(80),
    peerVoteLimit: z.number().int().min(1).max(20),
  }),
  z.object({ action: z.literal("regenerateCodes") }),
  z.object({
    action: z.literal("setPhase"),
    phase: z.enum(PHASES as [string, ...string[]]),
    endsAt: endsAt.optional(),
  }),
  z.object({ action: z.literal("setTimer"), endsAt }),
  z.object({
    action: z.literal("setRubric"),
    rubric: z.array(criterion).min(1).max(20),
    evenWithScores: z.boolean().optional(),
  }),
  z.object({ action: z.literal("setThemes"), before: z.array(theme).max(40), themes: z.array(theme).max(40) }),
  z.object({ action: z.literal("releaseThemes"), released: z.boolean() }),
  z.object({ action: z.literal("clearDraw"), teamId: id }),
  z.object({ action: z.literal("deleteTeam"), teamId: id }),
  z.object({ action: z.literal("assignJudge"), judgeId: id, projectId: id }),
  z.object({ action: z.literal("unassignJudge"), judgeId: id, projectId: id }),
  z.object({
    action: z.literal("distributeJudges"),
    perProject: z.number().int().min(1).max(20),
  }),
  z.object({ action: z.literal("setBooth"), projectId: id, booth: line(12) }),
  z.object({ action: z.literal("numberBooths") }),
  z.object({
    action: z.literal("setVeto"),
    projectId: id,
    vetoed: z.boolean(),
    reason: line(300).optional(),
  }),
  z.object({
    action: z.literal("setAiFlag"),
    projectId: id,
    flagged: z.boolean(),
    note: line(300).optional(),
  }),
  z.object({ action: z.literal("deleteProject"), projectId: id }),
  z.object({
    action: z.literal("setRole"),
    userId: id,
    role: z.enum(["unassigned", "participant", "voter", "judge", "entrepreneur", "admin"]),
  }),
  z.object({ action: z.literal("removeFromTeam"), userId: id }),
  z.object({ action: z.literal("resetPassword"), userId: id }),
  z.object({ action: z.literal("removePerson"), userId: id }),
  // No password here: the server picks it.
  z.strictObject({
    action: z.literal("createAccount"),
    role: z.enum(["judge", "admin"]),
    name: required(80),
    email,
  }),
]);
export type AdminAction = z.input<typeof adminSchema>;
