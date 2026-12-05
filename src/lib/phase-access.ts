import type { EventPhase, Role, SessionUser } from "./types";

export type PhaseDenial = {
  ok: false;
  status: 403 | 400;
  error: string;
};

export type PhaseAllow = { ok: true };

function roleOf(user: SessionUser | { role: Role } | null | undefined): Role | null {
  return user?.role ?? null;
}

/** Organizers always retain control. */
export function isAdminRole(role: Role | null | undefined): boolean {
  return role === "admin";
}

export function isStaffRole(role: Role | null | undefined): boolean {
  return role === "admin" || role === "judge";
}

/**
 * Who may use the event surfaces (dashboard, project list, gallery, etc.).
 * - draft: admin + judges only
 * - closed: admin only
 * - submission / voting / judging: presenters, voters, judges, admin
 */
export function canAccessEvent(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  const role = roleOf(user);
  if (!phase || !role || role === "unassigned") return false;
  if (role === "admin") return true;
  if (phase === "closed") return false;
  if (phase === "draft") return role === "judge";
  return role === "participant" || role === "voter" || role === "judge";
}

/** Create or edit project write-ups / join teams. Admins can always edit. */
export function canMutateSubmission(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  const role = roleOf(user);
  if (role === "admin") return true;
  if (role !== "participant") return false;
  return phase === "submission";
}

/** Peer ballots — voting phase only. */
export function canCastVotes(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  const role = roleOf(user);
  if (role !== "voter") return false;
  return phase === "voting";
}

/** Rubric scoring — open in voting + judging (admin/judge). */
export function canScoreProjects(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): boolean {
  const role = roleOf(user);
  if (role !== "judge" && role !== "admin") return false;
  return phase === "voting" || phase === "judging";
}

export function denyEventAccess(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): PhaseDenial | PhaseAllow {
  if (canAccessEvent(phase, user)) return { ok: true };
  const role = roleOf(user);
  if (!role || role === "unassigned") {
    return { ok: false, status: 403, error: "Join an event track first." };
  }
  if (phase === "draft") {
    return {
      ok: false,
      status: 403,
      error:
        "Event is in draft. Only organizers and judges can access it right now.",
    };
  }
  if (phase === "closed") {
    return {
      ok: false,
      status: 403,
      error: "Event is closed. Only organizers can access it.",
    };
  }
  return { ok: false, status: 403, error: "You cannot access this event." };
}

export function denySubmissionMutation(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): PhaseDenial | PhaseAllow {
  if (canMutateSubmission(phase, user)) return { ok: true };
  if (phase === "voting" || phase === "judging") {
    return {
      ok: false,
      status: 400,
      error: "Submissions are locked during voting and judging.",
    };
  }
  if (phase === "closed") {
    return {
      ok: false,
      status: 403,
      error: "Event is closed. Only organizers can change submissions.",
    };
  }
  if (phase === "draft") {
    return {
      ok: false,
      status: 403,
      error: "Submissions are not open while the event is in draft.",
    };
  }
  return {
    ok: false,
    status: 400,
    error: "Submissions are not open in this phase.",
  };
}

export function denyVoting(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): PhaseDenial | PhaseAllow {
  if (canCastVotes(phase, user)) return { ok: true };
  const role = roleOf(user);
  if (role !== "voter") {
    return {
      ok: false,
      status: 403,
      error:
        "Only the voting track can cast peer votes. Presenters submit projects; they do not vote.",
    };
  }
  if (phase === "judging") {
    return {
      ok: false,
      status: 400,
      error: "Voting is closed. The event is in the judging phase.",
    };
  }
  return {
    ok: false,
    status: 400,
    error: "Peer voting is only open during the voting phase.",
  };
}

export function denyJudging(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): PhaseDenial | PhaseAllow {
  if (canScoreProjects(phase, user)) return { ok: true };
  const role = roleOf(user);
  if (role !== "judge" && role !== "admin") {
    return { ok: false, status: 403, error: "Judges only" };
  }
  if (phase === "closed") {
    return {
      ok: false,
      status: 403,
      error: "Event is closed. Judging is finished.",
    };
  }
  return {
    ok: false,
    status: 400,
    error: "Judging is not open in this phase.",
  };
}

/** Short copy for locked pages. */
export function phaseLockMessage(
  phase: EventPhase | null | undefined,
  user: SessionUser | { role: Role } | null | undefined,
): string {
  const denial = denyEventAccess(phase, user);
  if (denial.ok) return "";
  return denial.error;
}
