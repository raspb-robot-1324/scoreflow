import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  DevpostImportError,
  importFromDevpost,
} from "@/lib/validators/devpost-import";
import { isDevpostUrl } from "@/lib/validators/devpost";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await request.json()) as { url?: string };
  const url = body.url?.trim() || "";
  if (!url) {
    return NextResponse.json({ error: "url required" }, { status: 400 });
  }

  try {
    const payload = await importFromDevpost(url);
    return NextResponse.json({ import: payload });
  } catch (err) {
    if (err instanceof DevpostImportError) {
      const mirror =
        err.url || (isDevpostUrl(url) ? (url.startsWith("http") ? url : `https://${url}`) : undefined);

      // Soft success for bot-blocks: keep the mirror URL, skip scrape.
      if (err.code === "blocked" || err.code === "fetch_failed") {
        return NextResponse.json({
          blocked: true,
          message: err.message,
          import: {
            devpostUrl: mirror,
            tags: [],
            builtWith: [],
            memberNames: [],
            warnings: [err.message],
          },
        });
      }

      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          url: mirror,
        },
        { status: err.code === "invalid_url" ? 400 : 422 },
      );
    }

    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not import from Devpost",
      },
      { status: 400 },
    );
  }
}
