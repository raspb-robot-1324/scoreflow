import { requireWriter } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { readBody, route } from "@/lib/http";
import { imageActionSchema } from "@/lib/schemas";
import { addImage, makeCover, removeImage } from "@/lib/services/projects";

type Context = { params: Promise<{ id: string }> };

/** The host rejects bodies over 4.5 MB; the browser shrinks photos well below. */
const MAX_BYTES = 4 * 1024 * 1024;

/** The body is the image itself. */
export const POST = route(async (request, { params }: Context) => {
  const user = await requireWriter();
  const { id } = await params;
  if (Number(request.headers.get("content-length")) > MAX_BYTES) {
    throw new AppError("IMAGE_TOO_LARGE");
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new AppError("IMAGE_TOO_LARGE");
  const project = await addImage(user, id, bytes);
  return { imageUrls: project.imageUrls };
});

export const PATCH = route(async (request, { params }: Context) => {
  const user = await requireWriter();
  const { id } = await params;
  const { action, url } = await readBody(request, imageActionSchema);
  const change = action === "remove" ? removeImage : makeCover;
  const project = await change(user, id, url);
  return { imageUrls: project.imageUrls };
});
