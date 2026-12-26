"use client";

import Link from "next/link";
import {
  isFilled,
  REQUIRED_ITEMS,
  SUGGESTED_ITEMS,
  type CompletenessItem,
} from "@/lib/completeness";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import type { SaveStatus } from "@/lib/project-draft";
import { FIELD_NAMES, fieldProblem, isLink, type FieldName } from "@/lib/project-fields";
import { normalizeUrl } from "@/lib/url";
import { useAutosave } from "@/lib/use-autosave";
import { parseGitHubUrl } from "@/lib/validators/github-url";
import type { EditorProject } from "@/lib/views";
import { TextArea, TextField } from "../ui/field";
import { PixelIcon } from "../ui/pixel-icon";
import { TagInput } from "../ui/tag-input";
import { Window } from "../ui/window";
import { PhotoEditor } from "./photo-editor";

const STORY = ["inspiration", "howWeBuilt", "challenges", "accomplishments", "whatsNext"] as const;
const OPTIONAL = new Set<FieldName>(["challenges", "accomplishments", "whatsNext", "websiteUrl", "videoUrl", "memberNames"]);

type Status = SaveStatus | "conflict" | "invalid";

/** `side` holds the windows that depend on who is editing. */
export function ProjectEditor({
  project,
  side,
  sideFirst,
}: {
  project: EditorProject;
  side?: React.ReactNode;
  sideFirst?: boolean;
}) {
  const { t } = useI18n();
  const { values, change, conflicts, resolve, status: saving, saveNow } = useAutosave(project);
  // "Saved" would be a lie while a field waits for someone to sort it out.
  const settled = saving === "saved";
  const status: Status =
    settled && Object.keys(conflicts).length > 0
      ? "conflict"
      : settled && FIELD_NAMES.some((field) => fieldProblem(field, values[field]))
        ? "invalid"
        : saving;

  const label = (field: FieldName) => (
    <>
      {t(`field.${field}`)}
      {OPTIONAL.has(field) && <span className="font-normal text-dim"> {t("common.optional")}</span>}
    </>
  );

  /** What every text field shares: value, saving, errors, and conflicts below. */
  function bind(field: Exclude<FieldName, "tags" | "builtWith" | "memberNames">) {
    const problem = fieldProblem(field, values[field]);
    const theirs = conflicts[field];
    return {
      id: `field-${field}`,
      label: label(field),
      value: values[field],
      error:
        theirs !== undefined ? (
          <span className="block border-3 border-ink bg-white p-3 font-normal text-ink">
            <b>{t("conflict.title")}</b>
            <span className="mt-1 block whitespace-pre-line border-l-0 bg-row p-2">
              {String(theirs) || t("conflict.empty")}
            </span>
            <span className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm" onClick={() => resolve(field, "mine")}>
                {t("conflict.mine")}
              </button>
              <button type="button" className="btn btn-alt btn-sm" onClick={() => resolve(field, "theirs")}>
                {t("conflict.theirs")}
              </button>
            </span>
          </span>
        ) : problem ? (
          t(`editor.${problem}`)
        ) : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change(field, event.target.value),
      onBlur: () => {
        if (isLink(field)) {
          const url = normalizeUrl(values[field]);
          if (url && url !== values[field]) change(field, url);
        }
        void saveNow();
      },
    };
  }

  const checklist = { ...values, imageUrls: project.imageUrls };
  const missing = REQUIRED_ITEMS.filter((item) => !isFilled(checklist, item));
  const notGitHub =
    values.githubUrl.trim() && normalizeUrl(values.githubUrl) && !parseGitHubUrl(values.githubUrl);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
      <Window
        className="order-2"
        title={values.name || t("field.name")}
        aside={<SaveLight status={status} />}
        bodyClassName="grid gap-10 md:!p-7"
      >
        <section className="grid gap-5">
          <h3 className="text-[34px] text-deep">{t("editor.basics")}</h3>
          <TextField {...bind("name")} maxLength={80} />
          <TextField {...bind("tagline")} maxLength={140} hint={t("editor.taglineHint")} />
          <TextArea {...bind("description")} maxLength={6000} hint={t("editor.descriptionHint")} />
          <PhotoEditor projectId={project.id} initial={project.imageUrls} />
        </section>

        <section className="grid gap-5">
          <h3 className="text-[34px] text-deep">{t("editor.links")}</h3>
          <TextField
            {...bind("githubUrl")}
            {...(notGitHub && { error: t("editor.notGitHub") })}
            hint={t("editor.githubHint")}
            type="url"
            inputMode="url"
            placeholder="github.com/…"
            autoCapitalize="none"
            maxLength={500}
          />
          <TextField {...bind("websiteUrl")} hint={t("editor.websiteHint")} type="url" inputMode="url" autoCapitalize="none" maxLength={500} />
          <TextField {...bind("videoUrl")} type="url" inputMode="url" autoCapitalize="none" maxLength={500} />
        </section>

        <section className="grid gap-5">
          <h3 className="text-[34px] text-deep">{t("editor.story")}</h3>
          {STORY.map((field) => (
            <TextArea key={field} {...bind(field)} maxLength={6000} />
          ))}
        </section>

        <section className="grid gap-5">
          <h3 className="text-[34px] text-deep">{t("editor.details")}</h3>
          {(["builtWith", "tags", "memberNames"] as const).map((field) => (
            <div key={field}>
              <TagInput
                id={`field-${field}`}
                label={t(`field.${field}`)}
                hint={t(`editor.${field}Hint`)}
                values={values[field]}
                onChange={(next) => change(field, next)}
              />
              {conflicts[field] !== undefined && (
                <div className="sheet mt-2 p-3">
                  <b>{t("conflict.title")}</b>
                  <p className="mt-1 bg-row p-2">{(conflicts[field] ?? []).join(", ") || t("conflict.empty")}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-sm" onClick={() => resolve(field, "mine")}>
                      {t("conflict.mine")}
                    </button>
                    <button type="button" className="btn btn-alt btn-sm" onClick={() => resolve(field, "theirs")}>
                      {t("conflict.theirs")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>
      </Window>

      {/* On phones: checklist, form, then the team. On a computer, one side column. */}
      <div className="contents lg:order-3 lg:sticky lg:top-[calc(var(--nav)+20px)] lg:grid lg:gap-6">
        <Window title={missing.length === 0 ? t("ready.yes") : t("ready.no")} className="order-1">
          <p className="leading-snug">
            {missing.length === 0 ? t("ready.yesText") : t.count("ready.left", missing.length)}
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-x-3 lg:grid-cols-1">
            {[...REQUIRED_ITEMS, ...SUGGESTED_ITEMS].map((item) => (
              <CheckItem key={item} item={item} done={isFilled(checklist, item)} />
            ))}
          </ul>
          <SaveStatusLine status={status} />
          <Link href={`/projects/${project.id}`} className="btn btn-alt btn-sm mt-3 w-full">
            {t("editor.preview")}
          </Link>
        </Window>
        <div className={sideFirst ? "order-none" : "order-3"}>{side}</div>
      </div>
    </div>
  );
}

function CheckItem({ item, done }: { item: CompletenessItem; done: boolean }) {
  const { t } = useI18n();
  const suggested = (SUGGESTED_ITEMS as readonly string[]).includes(item);
  return (
    <li>
      <a
        href={`#field-${item}`}
        onClick={(event) => {
          const target = document.getElementById(`field-${item}`);
          if (!target) return;
          event.preventDefault();
          target.scrollIntoView({ block: "center" });
          target.focus({ preventScroll: true });
        }}
        className="flex min-h-[36px] items-center gap-2.5 py-1 leading-tight no-underline hover:underline"
      >
        <span className="grid h-[22px] w-[22px] flex-none place-items-center border-2 border-ink bg-white">
          {done && <PixelIcon name="check" size={1.5} className="text-go" />}
        </span>
        <span>
          {t(`field.${item}` as MessageKey)}
          {suggested && <span className="text-[15px] text-dim"> {t("common.optional")}</span>}
        </span>
        <span className="sr-only">{done ? t("ready.done") : t("ready.missing")}</span>
      </a>
    </li>
  );
}

function SaveLight({ status }: { status: Status }) {
  const { t } = useI18n();
  return <span className="flex-none pr-1.5 text-[15px]">{t(`save.${status}`)}</span>;
}

function SaveStatusLine({ status }: { status: Status }) {
  const { t } = useI18n();
  const trouble = status !== "saved" && status !== "saving";
  return (
    <p
      role="status"
      className={cx("mt-3 text-[16px] leading-snug", trouble ? "sheet px-3 py-2 font-semibold" : "text-dim")}
    >
      {t(`save.${status}.long`)}
    </p>
  );
}
