import { NextResponse } from "next/server";
import { readDb } from "@/lib/db";

/** Public read-only gallery feed. */
export async function GET() {
  const db = await readDb();
  const event = db.events[0] ?? null;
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
      checks: p.checks,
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
