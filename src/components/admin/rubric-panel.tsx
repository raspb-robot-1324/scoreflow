"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import type { RubricCriterion } from "@/lib/types";
import { useAction } from "@/lib/use-action";
import { TextField } from "../ui/field";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";

type Draft = Omit<RubricCriterion, "maxScore" | "weight"> & { key: string; maxScore: string; weight: string };

const toDraft = (rubric: RubricCriterion[]): Draft[] =>
  rubric.map((c) => ({ ...c, key: c.id, maxScore: String(c.maxScore), weight: String(c.weight) }));
const toNumber = (text: string) => Number(text.replace(",", "."));

export function RubricPanel({ rubric }: { rubric: RubricCriterion[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [drafts, setDrafts] = useState(() => toDraft(rubric));
  const [scoresAtRisk, setScoresAtRisk] = useState<number>();
  const [pending, run] = useAction();
  const changed = JSON.stringify(drafts) !== JSON.stringify(toDraft(rubric));

  const parsed = drafts.map(({ id, name, description, maxScore, weight }) => ({
    id,
    name,
    description,
    maxScore: toNumber(maxScore),
    weight: toNumber(weight),
  }));
  const valid =
    parsed.length > 0 &&
    parsed.every(
      (c) =>
        c.name.trim() &&
        Number.isInteger(c.maxScore) &&
        c.maxScore >= 1 &&
        c.maxScore <= 100 &&
        c.weight > 0 &&
        c.weight <= 100,
    );
  const totalWeight = parsed.reduce((sum, c) => sum + (c.weight > 0 ? c.weight : 0), 0);

  const edit = (key: string, change: Partial<Draft>) => {
    setScoresAtRisk(undefined);
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...change } : d)));
  };

  const save = (evenWithScores: boolean) =>
    run(async () => {
      try {
        await api("POST", "/api/admin", { action: "setRubric", rubric: parsed, evenWithScores });
        setScoresAtRisk(undefined);
        toast.success(t("rubric.saved"));
        router.refresh();
      } catch (error) {
        if (error instanceof ApiError && error.code === "RUBRIC_HAS_SCORES") {
          setScoresAtRisk(Number(error.details.count));
          return;
        }
        throw error;
      }
    });

  return (
    <Window title={t("rubric.title")} className="max-w-[900px]">
      <p className="mb-5 max-w-[68ch] leading-snug">{t("rubric.text")}</p>
      <ul className="grid gap-4">
        {drafts.map((draft, index) => (
          <li key={draft.key} className="sheet grid gap-3.5 p-4 sm:grid-cols-[minmax(0,1fr)_110px_110px]">
            <TextField
              label={t("rubric.name")}
              value={draft.name}
              maxLength={80}
              onChange={(event) => edit(draft.key, { name: event.target.value })}
            />
            <TextField
              label={t("rubric.max")}
              inputMode="numeric"
              value={draft.maxScore}
              onChange={(event) => edit(draft.key, { maxScore: event.target.value })}
            />
            <TextField
              label={t("rubric.weight")}
              inputMode="decimal"
              value={draft.weight}
              hint={
                parsed[index].weight > 0 && totalWeight > 0
                  ? t("rubric.share", { n: Math.round((parsed[index].weight / totalWeight) * 100) })
                  : undefined
              }
              onChange={(event) => edit(draft.key, { weight: event.target.value })}
            />
            <TextField
              label={t("rubric.description")}
              value={draft.description}
              maxLength={300}
              className="sm:col-span-2"
              onChange={(event) => edit(draft.key, { description: event.target.value })}
            />
            {drafts.length > 1 && (
              <button
                type="button"
                className="btn btn-alt btn-sm self-end"
                aria-label={t("rubric.removeName", { name: draft.name })}
                onClick={() => setDrafts((list) => list.filter((d) => d.key !== draft.key))}
              >
                {t("rubric.remove")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {scoresAtRisk !== undefined && (
        <div role="alert" className="sheet mt-4 p-4">
          <p className="leading-snug">{t.count("rubric.risk", scoresAtRisk)}</p>
          <button type="button" className="btn btn-stop btn-sm mt-3" disabled={pending} onClick={() => save(true)}>
            {t("rubric.anyway")}
          </button>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button type="button" className="btn" disabled={!valid || !changed || pending} onClick={() => save(false)}>
          {pending ? t("common.working") : t("common.save")}
        </button>
        <button
          type="button"
          className="btn btn-alt"
          onClick={() =>
            setDrafts((list) => [
              ...list,
              { id: "", key: `new-${Date.now()}`, name: "", description: "", maxScore: "10", weight: "1" },
            ])
          }
        >
          <PixelIcon name="plus" />
          {t("rubric.add")}
        </button>
        {changed && (
          <button type="button" className="px-2 underline" onClick={() => setDrafts(toDraft(rubric))}>
            {t("rubric.undo")}
          </button>
        )}
      </div>
    </Window>
  );
}
