import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser, isTrueAdmin } from "@/lib/auth";
import { makeCode, slugify } from "@/lib/codes";
import { getEvent, readDb, updateDb } from "@/lib/db";
import { defaultRubric } from "@/lib/scoring";
import type { EventConfig, EventPhase } from "@/lib/types";

export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  return NextResponse.json({
    events: db.events,
    me: user,
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (!isTrueAdmin(user) || user.viewAs) {
    return NextResponse.json(
      { error: "Only organizers can create events (exit View as first)." },
      { status: 403 },
    );
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string;
    peerVoteLimit?: number;
    peerVotePoints?: number;
  };

  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Event name required" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const event: EventConfig = {
    id: `event-${randomUUID().slice(0, 8)}`,
    name,
    slug: slugify(name),
    description:
      body.description?.trim() ||
      "Presenting track ships projects. A separate voting track casts peer votes.",
    phase: "draft",
    participantJoinCode: makeCode("HACK"),
    voterJoinCode: makeCode("VOTE"),
    judgeInviteCode: makeCode("JUDGE"),
    organizerJoinCode: makeCode("ORG"),
    peerVoteLimit: body.peerVoteLimit && body.peerVoteLimit > 0 ? body.peerVoteLimit : 3,
    peerVotePoints:
      body.peerVotePoints && body.peerVotePoints > 0 ? body.peerVotePoints : 1,
    rubric: defaultRubric(),
    ownerId: user.id,
    createdAt: now,
    updatedAt: now,
  };

  const updated = await updateDb((draft) => {
    draft.events.push(event);
    const u = draft.users.find((x) => x.id === user.id);
    if (u) u.eventId = event.id;
  });

  return NextResponse.json({ event: getEvent(updated, event.id) });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user || !isTrueAdmin(user) || user.viewAs) {
    return NextResponse.json(
      { error: "Admins only (exit View as first)." },
      { status: 403 },
    );
  }

  const body = (await request.json()) as {
    eventId?: string;
    name?: string;
    description?: string;
    phase?: EventPhase;
    peerVoteLimit?: number;
    peerVotePoints?: number;
    regenerateCodes?: boolean;
  };

  if (!body.eventId) {
    return NextResponse.json({ error: "eventId required" }, { status: 400 });
  }

  const db = await readDb();
  if (!getEvent(db, body.eventId)) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const updated = await updateDb((draft) => {
    const event = draft.events.find((e) => e.id === body.eventId);
    if (!event) return;
    if (body.name !== undefined) {
      event.name = body.name.trim();
      event.slug = slugify(event.name);
    }
    if (body.description !== undefined) {
      event.description = body.description.trim();
    }
    if (body.phase) event.phase = body.phase;
    if (body.peerVoteLimit && body.peerVoteLimit > 0) {
      event.peerVoteLimit = body.peerVoteLimit;
    }
    if (body.peerVotePoints && body.peerVotePoints > 0) {
      event.peerVotePoints = body.peerVotePoints;
    }
    if (body.regenerateCodes) {
      event.participantJoinCode = makeCode("HACK");
      event.voterJoinCode = makeCode("VOTE");
      event.judgeInviteCode = makeCode("JUDGE");
      event.organizerJoinCode = makeCode("ORG");
    }
    event.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({ event: getEvent(updated, body.eventId) });
}
