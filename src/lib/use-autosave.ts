"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { api } from "./api";
import { useI18n } from "./i18n/client";
import { ProjectDraft } from "./project-draft";
import type { EditorProject } from "./views";

/**
 * Drafts outlive the editor. Going back to the page can show it as it was first
 * loaded, before anything was typed; the draft knows better.
 */
const drafts = new Map<string, ProjectDraft>();

function draftOf(project: EditorProject): ProjectDraft {
  const known = drafts.get(project.id);
  if (known) return known;
  const draft = new ProjectDraft(
    project,
    async (save) =>
      (await api<{ project: EditorProject }>("PATCH", `/api/projects/${project.id}`, save)).project,
    () => window.localStorage,
  );
  // The server renders for everyone, so it must not remember anyone's draft.
  if (typeof window !== "undefined") drafts.set(project.id, draft);
  return draft;
}

/** After deleting the project, so the editor doesn't try to save it on its way out. */
export function forgetDraft(projectId: string) {
  drafts.get(projectId)?.discard();
  drafts.delete(projectId);
}

/** Connects the editor on screen to the project's draft. */
export function useAutosave(project: EditorProject) {
  const router = useRouter();
  const { t } = useI18n();
  const [returning] = useState(() => drafts.has(project.id));
  const [draft] = useState(() => draftOf(project));
  const { values, conflicts, status } = useSyncExternalStore(
    draft.subscribe,
    draft.getSnapshot,
    draft.getSnapshot,
  );

  useEffect(() => {
    draft.attach();
    const flush = () => {
      if (document.hidden) void draft.save();
    };
    const online = () => void draft.save();
    const leaving = (event: BeforeUnloadEvent) => {
      if (!draft.hasUnsaved()) return;
      void draft.save();
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", leaving);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", leaving);
      draft.detach();
    };
  }, [draft]);

  // The page was refreshed in the background: a teammate may have saved.
  useEffect(() => draft.receive(project), [draft, project]);

  // Someone else deleted it while this person was writing.
  useEffect(() => {
    if (status !== "gone") return;
    toast.info(t("save.gone.long"));
    router.refresh();
  }, [status, router, t]);

  // Back from another page: photos and teammates' text may be out of date.
  useEffect(() => {
    if (returning) router.refresh();
  }, [returning, router]);

  return {
    values,
    conflicts,
    status,
    change: draft.edit.bind(draft) as ProjectDraft["edit"],
    resolve: draft.resolve.bind(draft) as ProjectDraft["resolve"],
    saveNow: draft.save,
  };
}
