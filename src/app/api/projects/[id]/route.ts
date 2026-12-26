import { after } from "next/server";
import { requireWriter } from "@/lib/auth";
import { readBody, route } from "@/lib/http";
import { saveFieldsSchema } from "@/lib/schemas";
import { refreshChecks, saveFields } from "@/lib/services/projects";
import { editorProject } from "@/lib/views";

type Context = { params: Promise<{ id: string }> };

export const maxDuration = 60;

export const PATCH = route(async (request, { params }: Context) => {
  const user = await requireWriter();
  const { id } = await params;
  const { changes, base } = await readBody(request, saveFieldsSchema);
  const project = await saveFields(user, id, changes, base);

  if ("githubUrl" in changes || "websiteUrl" in changes) {
    after(() =>
      refreshChecks(id).catch((error) => {
        console.error(`[checks] ${id}`, error);
      }),
    );
  }
  return { project: editorProject(project) };
});
