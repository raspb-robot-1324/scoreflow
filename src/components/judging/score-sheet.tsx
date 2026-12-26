"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { rubricText } from "@/lib/rubric-text";
import { computeJudgeScore, roundScore } from "@/lib/scoring";
import type { RubricCriterion } from "@/lib/types";
import { useAction } from "@/lib/use-action";
import { readScoreDraft, writeScoreDraft } from "@/lib/use-score-draft";
import { TextArea } from "../ui/field";

/** One tap per criterion up to here; beyond, typing is faster than hunting. */
const MOST_BUTTONS = 10;

export function ScoreSheet({
  judgeId,
  projectId,
  projectName,
  rubric,
  saved,
  nextId,
  readOnly,
}: {
  judgeId: string;
  projectId: string;
  projectName: string;
  rubric: RubricCriterion[];
  saved: { scores: Record<string, number>; notes: string } | null;
  /** Next project still to score, in booth order. */
  nextId: string | null;
  readOnly: boolean;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [scores, setScores] = useState<Record<string, number>>(saved?.scores ?? {});
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [touched, setTouched] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [pending, run] = useAction();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const draft = readScoreDraft(judgeId, projectId);
    if (!draft) return;
    setScores(draft.scores);
    setNotes(draft.notes);
    setTouched(true);
  }, [judgeId, projectId]);

  const missing = rubric.filter((c) => scores[c.id] === undefined);
  const total = roundScore(computeJudgeScore(scores, rubric));
  const number = new Intl.NumberFormat(`${locale}-CA`);

  function update(next: { scores?: Record<string, number>; notes?: string }) {
    const draft = { scores: next.scores ?? scores, notes: next.notes ?? notes };
    setScores(draft.scores);
    setNotes(draft.notes);
    setTouched(true);
    writeScoreDraft(judgeId, projectId, draft);
  }

  const setScore = (id: string, value: number | undefined) => {
    const next = { ...scores };
    if (value === undefined) delete next[id];
    else next[id] = value;
    update({ scores: next });
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (missing.length > 0) {
      setShowMissing(true);
      const first = form.current?.querySelector(`[data-criterion="${CSS.escape(missing[0].id)}"]`);
      first?.scrollIntoView({ block: "center" });
      first?.querySelector("input")?.focus({ preventScroll: true });
      return;
    }
    void run(async () => {
      const { total: result } = await api<{ total: number }>("PUT", "/api/scores", {
        projectId,
        scores,
        notes,
      });
      writeScoreDraft(judgeId, projectId, null);
      toast.success(t("judge.saved", { name: projectName, score: number.format(result) }));
      router.push(nextId ? `/judge/${nextId}` : "/judge");
      router.refresh();
    });
  }

  return (
    <form ref={form} onSubmit={submit} className="grid gap-5">
      {rubric.map((criterion) => {
        const { name, description } = rubricText(criterion, t);
        const value = scores[criterion.id];
        const isMissing = showMissing && value === undefined;
        return (
          <fieldset
            key={criterion.id}
            data-criterion={criterion.id}
            disabled={readOnly}
            className="border-0 p-0"
          >
            <legend className="mb-2 w-full p-0">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-px text-[31px] leading-none">{name}</span>
                <span className="font-px text-[31px] leading-none text-deep">
                  {value === undefined ? "" : number.format(value)}
                </span>
              </span>
              {description && <span className="mt-1 block leading-snug text-dim">{description}</span>}
            </legend>
            {criterion.maxScore <= MOST_BUTTONS ? (
              <div className="grid grid-cols-6 border-l-3 border-t-3 border-ink sm:grid-cols-[repeat(auto-fit,minmax(44px,1fr))]">
                {Array.from({ length: criterion.maxScore + 1 }, (_, score) => (
                  <label
                    key={score}
                    className={cx(
                      "relative grid h-[50px] cursor-pointer place-items-center border-b-3 border-r-3 border-ink font-px text-[27px] leading-none",
                      "focus-within:z-10 focus-within:outline focus-within:outline-3 focus-within:outline-ink",
                      value === score
                        ? "bg-deep text-white"
                        : "bg-white hover:bg-row",
                    )}
                  >
                    <input
                      type="radio"
                      name={criterion.id}
                      value={score}
                      checked={value === score}
                      onChange={() => setScore(criterion.id, score)}
                      className="sr-only"
                    />
                    {score}
                  </label>
                ))}
              </div>
            ) : (
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={criterion.maxScore}
                step="any"
                aria-label={t("judge.outOf", { name, max: criterion.maxScore })}
                placeholder={`0–${criterion.maxScore}`}
                className="field !w-[150px] !font-px !text-[27px] !leading-none"
                value={value ?? ""}
                onChange={(event) =>
                  setScore(criterion.id, event.target.value === "" ? undefined : event.target.valueAsNumber)
                }
              />
            )}
            {isMissing && (
              <p role="alert" className="mt-1.5 font-semibold text-stop">
                {t("judge.pickScore")}
              </p>
            )}
          </fieldset>
        );
      })}

      <TextArea
        label={t("judge.notes")}
        hint={t("judge.notesHint")}
        value={notes}
        maxLength={4000}
        readOnly={readOnly}
        onChange={(event) => update({ notes: event.target.value })}
      />

      <div className="sticky bottom-[calc(var(--task)+env(safe-area-inset-bottom)+8px)] z-20 flex items-center gap-3 border-3 border-ink bg-ui p-2.5 shadow-[inset_3px_3px_#fff,inset_-3px_-3px_var(--lo)] md:static md:border-0 md:p-0 md:shadow-none">
        <p className="min-w-[96px] font-px text-[40px] leading-none" aria-live="polite">
          {missing.length === 0 ? (
            <>
              {number.format(total)}
              <span className="text-[23px]">/100</span>
            </>
          ) : (
            <span className="block text-[23px]">{t.count("judge.left", missing.length)}</span>
          )}
        </p>
        <button type="submit" className="btn flex-1" disabled={pending || readOnly || (!touched && saved !== null)}>
          {pending
            ? t("common.working")
            : !touched && saved
              ? t("judge.isSaved")
              : nextId
                ? t("judge.saveNext")
                : t("judge.save")}
        </button>
      </div>
      {nextId && !touched && saved && (
        <Link href={`/judge/${nextId}`} className="btn btn-alt">
          {t("judge.goNext")}
        </Link>
      )}
    </form>
  );
}
