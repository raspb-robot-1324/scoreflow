import { ApiError } from "./api";
import {
  FIELD_NAMES,
  fieldProblem,
  pickFields,
  sameField,
  type EditableFields,
  type FieldName,
} from "./project-fields";
import type { EditorProject } from "./views";

export type SaveStatus = "saved" | "saving" | "offline" | "closed" | "gone" | "failed";
export type Values = Partial<EditableFields>;
/** The changed fields, and what the server had when this person changed them. */
export type Save = { changes: Values; base: Values };
type Snapshot = { values: EditableFields; conflicts: Values; status: SaveStatus };
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

const TYPING_PAUSE_MS = 900;
const RETRY_MS = 5000;

const pick = (from: Values, fields: readonly FieldName[]): Values =>
  Object.fromEntries(fields.map((field) => [field, from[field]])) as Values;

const versionOf = (project: EditorProject) => Date.parse(project.updatedAt) || 0;

/**
 * A team's page while someone writes it. Saves as they type.
 *
 * Each save sends only the changed fields with the version they were based on,
 * so teammates can write in different fields at once. If two people change the
 * same field, it waits in `conflicts` until someone picks a version.
 *
 * Three things must never look like a teammate's change:
 * - Text typed while a save is on its way. The answer moves `base` forward for
 *   the fields that were sent, whatever has been typed since.
 * - A save whose answer got lost. It may have arrived, so the same save is
 *   repeated until there is an answer, before anything newer is sent.
 * - A page that was loaded before the last save. Older versions are ignored.
 */
export class ProjectDraft {
  private base: EditableFields;
  private version: number;
  private unanswered: Save | null = null;
  private sending = false;
  private closed = false;
  private gone = false;
  private open = false;
  private restored = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private listeners = new Set<() => void>();
  private snapshot: Snapshot;
  private readonly key: string;

  constructor(
    project: EditorProject,
    private readonly send: (save: Save) => Promise<EditorProject>,
    /** Unsaved text is kept here too, in case the tab or the wifi dies. */
    private readonly storage: () => Storage,
  ) {
    this.key = `bhx-draft:${project.id}`;
    this.base = pickFields(project);
    this.version = versionOf(project);
    this.snapshot = { values: this.base, conflicts: {}, status: "saved" };
  }

  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private show(next: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) listener();
  }

  private changedFields(): FieldName[] {
    const { values } = this.snapshot;
    return FIELD_NAMES.filter((field) => !sameField(field, values[field], this.base[field]));
  }

  /** Whether closing the tab now would leave something behind. */
  hasUnsaved(): boolean {
    if (this.closed || this.gone) return false;
    const { values } = this.snapshot;
    return (
      this.unanswered !== null ||
      this.changedFields().some((field) => !fieldProblem(field, values[field]))
    );
  }

  /** The editor is on screen. */
  attach() {
    this.open = true;
    this.closed = false;
    if (!this.restored) this.restore();
    void this.save();
  }

  /** The editor left the screen: save what the typing pause was holding back. */
  detach() {
    this.open = false;
    void this.save();
  }

  edit<F extends FieldName>(field: F, value: EditableFields[F]) {
    const { values, status } = this.snapshot;
    this.show({
      values: { ...values, [field]: value },
      status: this.closed || this.gone || status === "offline" ? status : "saving",
    });
    this.keep();
    if (!this.closed) this.saveIn(TYPING_PAUSE_MS);
  }

  /** The project was deleted: there is nothing left to save, or to keep here. */
  discard() {
    this.gone = true;
    clearTimeout(this.timer);
    this.keep();
  }

  resolve(field: FieldName, choice: "mine" | "theirs") {
    const { [field]: theirs, ...conflicts } = this.snapshot.conflicts;
    if (theirs === undefined) return;
    this.base = { ...this.base, [field]: theirs };
    const { values } = this.snapshot;
    this.show({
      conflicts,
      ...(choice === "theirs" && { values: { ...values, [field]: theirs } }),
    });
    void this.save();
  }

  /** Takes in the server's version without touching what this person changed. */
  receive(project: EditorProject) {
    if (versionOf(project) < this.version) return;
    this.version = versionOf(project);
    const server = pickFields(project);
    const values = { ...this.snapshot.values };
    const conflicts = { ...this.snapshot.conflicts };
    const base = { ...this.base };
    const take = (target: Values, field: FieldName) =>
      Object.assign(target, { [field]: server[field] });

    for (const field of FIELD_NAMES) {
      // Its answer is still to come, and will say what this field is based on.
      if (this.unanswered && field in this.unanswered.changes) continue;
      if (sameField(field, values[field], server[field])) {
        take(base, field);
        delete conflicts[field];
      } else if (sameField(field, values[field], base[field])) {
        take(base, field);
        take(values, field);
      } else if (field in conflicts) {
        take(conflicts, field);
      }
    }
    this.base = base;
    this.show({ values, conflicts });
  }

  save = async (): Promise<void> => {
    clearTimeout(this.timer);
    if (this.sending || this.closed || this.gone) return;
    const save = this.unanswered ?? this.nextSave();
    if (!save) {
      this.show({ status: "saved" });
      return;
    }

    this.sending = true;
    this.unanswered = save;
    this.show({ status: "saving" });
    this.keep();
    let again: number | null = null;
    try {
      const saved = await this.send(save);
      this.unanswered = null;
      const sent = Object.keys(save.changes) as FieldName[];
      this.base = { ...this.base, ...pick(pickFields(saved), sent) };
      this.receive(saved);
      again = 0;
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "UNEXPECTED";
      if (code === "OFFLINE" || code === "UNAVAILABLE") {
        this.show({ status: "offline" });
        again = RETRY_MS;
      } else {
        this.unanswered = null;
        if (code === "EDIT_CONFLICT" && error instanceof ApiError) {
          const theirs = error.details.current as Values;
          this.show({ conflicts: { ...this.snapshot.conflicts, ...theirs } });
          again = 0;
        } else if (code === "SUBMISSIONS_CLOSED") {
          this.closed = true;
          this.show({ status: "closed" });
        } else if (code === "PROJECT_NOT_FOUND") {
          this.discard();
          this.show({ status: "gone" });
        } else {
          this.show({ status: "failed" });
        }
      }
    } finally {
      this.sending = false;
      this.keep();
    }
    // Pick up anything typed meanwhile, or try again once the network is back.
    if (again === 0 || (again !== null && this.open)) this.saveIn(again);
  };

  private saveIn(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), ms);
  }

  private nextSave(): Save | null {
    const { values, conflicts } = this.snapshot;
    const fields = this.changedFields().filter(
      (field) => !(field in conflicts) && !fieldProblem(field, values[field]),
    );
    return fields.length === 0
      ? null
      : { changes: pick(values, fields), base: pick(this.base, fields) };
  }

  private keep() {
    const changed = this.changedFields();
    try {
      if (this.gone || (changed.length === 0 && !this.unanswered)) this.storage().removeItem(this.key);
      else {
        this.storage().setItem(
          this.key,
          JSON.stringify({
            changes: pick(this.snapshot.values, changed),
            base: pick(this.base, changed),
            unanswered: this.unanswered,
          }),
        );
      }
    } catch {
      // No storage: the page still saves to the server.
    }
  }

  /** Brings back text that never reached the server before the page closed. */
  private restore() {
    this.restored = true;
    try {
      const raw = this.storage().getItem(this.key);
      if (!raw) return;
      const draft = JSON.parse(raw) as Save & { unanswered?: Save | null };
      this.base = { ...this.base, ...draft.base };
      this.unanswered = draft.unanswered ?? null;
      this.show({ values: { ...this.snapshot.values, ...draft.changes } });
    } catch {
      // No storage, or a draft that can't be read: start from the server's version.
    }
  }
}
