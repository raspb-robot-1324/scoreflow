import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSessionUser } from "@/lib/auth";
import { getUserEvent, usingSupabase, readDb } from "@/lib/db";
import { denySubmissionMutation } from "@/lib/phase-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createDataSupabase } from "@/lib/supabase/server";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  if (!["participant", "admin"].includes(user.role)) {
    return NextResponse.json(
      { error: "Only presenters and admins can upload images" },
      { status: 403 },
    );
  }

  const db = await readDb();
  const event = getUserEvent(db, user);
  const mutation = denySubmissionMutation(event?.phase, user);
  if (!mutation.ok) {
    return NextResponse.json(
      { error: mutation.error },
      { status: mutation.status },
    );
  }

  if (!isSupabaseConfigured() || !usingSupabase()) {
    return NextResponse.json(
      {
        error:
          "Image uploads require Supabase Storage. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      },
      { status: 503 },
    );
  }

  const form = await request.formData();
  const file = form.get("file");
  const projectId = String(form.get("projectId") || "misc");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }
  if (!ALLOWED.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP, or GIF images are allowed" },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be 5 MB or smaller" },
      { status: 400 },
    );
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : file.type === "image/gif"
          ? "gif"
          : "jpg";
  const path = `${projectId}/${user.id}-${randomUUID().slice(0, 8)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const sb = createDataSupabase();
  const { error } = await sb.storage
    .from("project-images")
    .upload(path, buffer, { contentType: file.type, upsert: false });

  if (error) {
    return NextResponse.json(
      { error: `Upload failed: ${error.message}` },
      { status: 500 },
    );
  }

  const { data } = sb.storage.from("project-images").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, path });
}
