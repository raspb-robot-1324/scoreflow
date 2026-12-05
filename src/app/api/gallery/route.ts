import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { canAccessEvent, isAdminRole, isStaffRole } from "@/lib/phase-access";

/** Public read-only gallery feed — hidden in draft/closed except for staff/admin. */
export async function GET() {
  const db = await readDb();
  const user = await getSessionUser();
  const event = db.events[0] ?? null;

  if (event) {
    const phase = event.phase;
    if (phase === "draft" || phase === "closed") {
      const allowed =
        isAdminRole(user?.role) ||
        (phase === "draft" && isStaffRole(user?.role)) ||
        (user && canAccessEvent(phase, user));
      if (!allowed) {
        return NextResponse.json(
          {
            error:
              phase === "closed"
                ? "Event is closed. Only organizers can access it."
                : "Event is in draft. Gallery opens when submissions start.",
            event: {
              id: event.id,
              name: event.name,
              slug: event.slug,
              phase: event.phase,
            },
            projects: [],
          },
          { status: 403 },
        );
      }
    }
  }

  const projects = (event
    ? db.projects.filter((p) => p.eventId === event.id)
    : db.projects
  )
    .filter((p) => !p.vetoed)
    .map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      tags: p.tags,
      builtWith: p.builtWith,
      imageUrl: p.imageUrl,
      imageUrls: p.imageUrls ?? [],
      boothNumber: p.boothNumber,
      websiteUrl: p.websiteUrl,
      githubUrl: p.githubUrl,
      memberNames: p.memberNames,
    }))
    .sort((a, b) => {
      const booth = (a.boothNumber || "ZZZ").localeCompare(
        b.boothNumber || "ZZZ",
      );
      return booth !== 0 ? booth : a.name.localeCompare(b.name);
    });

  return NextResponse.json({
    event: event
      ? {
          id: event.id,
          name: event.name,
          slug: event.slug,
          phase: event.phase,
          description: event.description,
        }
      : null,
    projects,
  });
}
