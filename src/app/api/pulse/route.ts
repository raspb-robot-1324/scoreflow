import { NextResponse } from "next/server";
import { publicEvent } from "@/lib/events";
import { route } from "@/lib/http";
import { getStore } from "@/lib/store";

/**
 * Which phase each event is in. Every open page asks every few seconds, so the
 * CDN answers and the database sees about one read per few seconds in total.
 */
export const GET = route(async () => {
  const events = await (await getStore()).listEvents();
  return NextResponse.json(
    { events: events.map(publicEvent) },
    {
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=4, stale-while-revalidate=10",
      },
    },
  );
});
