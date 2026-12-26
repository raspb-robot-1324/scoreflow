"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import {
  FIELD_NAMES,
  fieldProblem,
  pickFields,
  sameField,
  type EditableFields,
  type FieldName,
} from "./project-fields";
import type { EditorProject } from "./views";

export type SaveStatus = "saved" | "saving" | "offline" | "closed" | "failed";
type Values = Partial<EditableFields>;
type AnyValue = EditableFields[FieldName];

const TYPING_PAUSE_MS = 900;
const RETRY_MS = 5000;

const pick = (from: Values, fields: FieldName[]): Values =>
  Object.fromEntries(fields.map((f) => [f, from[f]])) as Values;

/**
 * Saves a team's page as they type.
 *
 * Each save sends only the changed fields with the version they were based on,
 * so teammates can write in different fields at once. If two people change the
 * same field, that field waits in `conflicts` until someone picks a version.
 * Unsaved text is also kept on the device, in case the tab or the wifi dies.
 */
export function useAutosave(project: EditorProject) {
  const draftKey = `bhx-draft:${project.id}`;
  const [values, setValues] = useState<EditableFields>(() => pickFields(project));
  const [conflicts, setConflicts] = useState<Values>({});
  const [status, setStatus] = useState<SaveStatus>("saved");

  // Refs hold what the async save loop needs; state is for drawing.
  const current = useRef(values);
  const base = useRef(values);
  const waiting = useRef<Values>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef(false);
  const closed = useRef(false);
  const mounted = useRef(true);

  const show = useCallback((next: EditableFields) => {
    current.current = next;
    setValues(next);
  }, []);

  const changedFields = useCallback(
    () =>
      FIELD_NAMES.filter(
        (field) => !sameField(field, current.current[field], base.current[field]),
      ),
    [],
  );

  const keepDraft = useCallback(() => {
    const changed = changedFields();
    try {
      if (changed.length === 0) localStorage.removeItem(draftKey);
      else {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            changes: pick(current.current, changed),
            base: pick(base.current, changed),
          }),
        );
      }
    } catch {
      // No storage: the page still saves to the server.
    }
  }, [changedFields, draftKey]);

  /** Takes in the server's version without touching what this person changed. */
  const absorb = useCallback(
    (server: EditableFields) => {
      const next = { ...current.current };
      const nextBase = { ...base.current };
      const set = (target: EditableFields, field: FieldName) =>
        Object.assign(target, { [field]: server[field] });
      for (const field of FIELD_NAMES) {
        const untouched = sameField(field, current.current[field], base.current[field]);
        const agrees = sameField(field, current.current[field], server[field]);
        if (agrees) set(nextBase, field);
        else if (untouched) {
          set(next, field);
          set(nextBase, field);
        }
      }
      base.current = nextBase;
      show(next);
    },
    [show],
  );

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current || closed.current) return;
    const fields = changedFields().filter(
      (field) => !(field in waiting.current) && !fieldProblem(field, current.current[field]),
    );
    if (fields.length === 0) {
      setStatus("saved");
      return;
    }

    inFlight.current = true;
    setStatus("saving");
    let again: number | null = null;
    try {
      const { project: saved } = await api<{ project: EditorProject }>(
        "PATCH",
        `/api/projects/${project.id}`,
        { changes: pick(current.current, fields), base: pick(base.current, fields) },
      );
      absorb(pickFields(saved));
      again = 0;
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "UNEXPECTED";
      if (code === "EDIT_CONFLICT" && error instanceof ApiError) {
        waiting.current = { ...waiting.current, ...(error.details.current as Values) };
        setConflicts(waiting.current);
        again = 0;
      } else if (code === "OFFLINE" || code === "UNAVAILABLE") {
        setStatus("offline");
        again = RETRY_MS;
      } else if (code === "SUBMISSIONS_CLOSED") {
        closed.current = true;
        setStatus("closed");
      } else {
        setStatus("failed");
      }
    } finally {
      inFlight.current = false;
      keepDraft();
    }
    // Pick up anything typed meanwhile, or try again once the network is back.
    if (again !== null && mounted.current) timer.current = setTimeout(() => void saveRef.current(), again);
  }, [absorb, changedFields, keepDraft, project.id]);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const change = useCallback(
    (field: FieldName, value: AnyValue) => {
      show({ ...current.current, [field]: value });
      keepDraft();
      if (closed.current) return;
      setStatus((now) => (now === "offline" ? now : "saving"));
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveRef.current(), TYPING_PAUSE_MS);
    },
    [keepDraft, show],
  );

  const resolve = useCallback(
    (field: FieldName, choice: "mine" | "theirs") => {
      const theirs = waiting.current[field] as AnyValue;
      const rest = { ...waiting.current };
      delete rest[field];
      waiting.current = rest;
      setConflicts(rest);
      base.current = { ...base.current, [field]: theirs };
      if (choice === "theirs") show({ ...current.current, [field]: theirs });
      void saveRef.current();
    },
    [show],
  );

  // Bring back text that never reached the server.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as { changes: Values; base: Values };
      base.current = { ...base.current, ...draft.base };
      show({ ...current.current, ...draft.changes });
      void saveRef.current();
    } catch {
      localStorage.removeItem(draftKey);
    }
  }, [draftKey, show]);

  // The page was refreshed in the background: a teammate may have saved.
  useEffect(() => {
    absorb(pickFields(project));
  }, [absorb, project]);

  useEffect(() => {
    mounted.current = true;
    const flush = () => {
      if (document.hidden) void saveRef.current();
    };
    const online = () => void saveRef.current();
    const leaving = (event: BeforeUnloadEvent) => {
      const unsaved = changedFields().some((f) => !fieldProblem(f, current.current[f]));
      if (!unsaved || closed.current) return;
      void saveRef.current();
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", leaving);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", leaving);
      // Leaving for another page of the app: save what the pause was holding back.
      mounted.current = false;
      void saveRef.current();
      clearTimeout(timer.current);
    };
  }, [changedFields]);

  return { values, change, conflicts, resolve, status, saveNow: save };
}
