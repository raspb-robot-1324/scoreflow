import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { importFromDevpost } from "@/lib/validators/devpost-import";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await request.json()) as { url?: string };
  if (!body.url?.trim()) {
    return NextResponse.json({ error: "url required" }, { status: 400 });
  }

  try {
    const payload = await importFromDevpost(body.url);
    return NextResponse.json({ import: payload });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not import from Devpost",
      },
      { status: 400 },
    );
  }
}
