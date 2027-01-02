"use client";

import Link from "next/link";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";
import { warningsFor, type Tally } from "@/lib/preflight";
import { PHASES, type EventPhase } from "@/lib/types";
import { Confirm } from "../ui/confirm";
import { TextField } from "../ui/field";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";
import { useAdmin } from "./use-admin";

const TIMED = new Set<EventPhase>(["teams", "submission", "voting", "judging"]);

/** For <input type="datetime-local">, in this computer's time zone. */
function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function NowPanel({
  phase,
  phaseEndsAt,
  now,
}: {
  phase: EventPhase;
  phaseEndsAt?: string;
  now: Tally;
}) {
  const { t } = useI18n();
  const at = PHASES.indexOf(phase);
  const numbers = [
    { label: t("now.teams"), value: String(now.teams) },
    { label: t("now.projects"), value: String(now.projects) },
    { label: t("now.ballots"), value: `${now.ballots}/${now.voters}` },
    { label: t("now.scores"), value: `${now.scoresDone}/${now.scoresExpected}` },
  ];
  const upcoming = PHASES[at + 1];
  const warnings = upcoming ? warningsFor(upcoming, now) : [];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <Window title={t("now.phases")}>
        <ol className="sheet rows">
          {PHASES.map((step, index) => {
            const current = step === phase;
            return (
              <li
                key={step}
                aria-current={current ? "step" : undefined}
                className={cx(
                  "flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5",
                  current && "!bg-deep text-white",
                )}
              >
                <div className="flex-1 basis-[260px]">
                  <h3 className="text-[31px]">{t(`phase.${step}.name`)}</h3>
                  <p className={cx("mt-1 leading-snug", current ? "text-white" : "text-dim")}>
                    {t(`phase.${step}.what`)}
                  </p>
                </div>
                {current ? (
                  <span className="font-px text-[25px] leading-none">{t("now.current")}</span>
                ) : (
                  <PhaseButton step={step} next={index === at + 1} back={index < at} now={now} />
                )}
              </li>
            );
          })}
        </ol>
      </Window>

      <div className="grid gap-6">
        {TIMED.has(phase) && <TimerWindow endsAt={phaseEndsAt} />}
        <Window title={t("now.numbers")}>
          <dl className="grid grid-cols-2 gap-2">
            {numbers.map(({ label, value }) => (
              <div key={label} className="sheet flex flex-col-reverse justify-end px-3 pb-2.5 pt-3">
                <dt className="text-[15px] leading-tight">{label}</dt>
                <dd className="mb-1 whitespace-nowrap font-px text-[clamp(34px,4vw,46px)] leading-[0.85] text-deep">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Window>
        {upcoming && (
          <Window title={t("now.before", { phase: t(`phase.${upcoming}.name`) })}>
            {warnings.length === 0 ? (
              <p className="flex items-center gap-3">
                <PixelIcon name="check" className="text-go" />
                {t("now.ready")}
              </p>
            ) : (
              <WarningList warnings={warnings} linked />
            )}
          </Window>
        )}
      </div>
    </div>
  );
}

const WHERE = {
  noProjects: null,
  withoutTeam: "people",
  withoutTheme: "teams",
  withoutProject: "teams",
  incomplete: "projects",
  withoutBooth: "projects",
  withoutJudge: "judges",
  noVoters: "codes",
  missingScores: "judges",
  missingBallots: null,
  noPrize: null,
} as const;

function WarningList({
  warnings,
  linked,
}: {
  warnings: ReturnType<typeof warningsFor>;
  linked?: boolean;
}) {
  const { t } = useI18n();
  return (
    <ul className="grid gap-2">
      {warnings.map(({ id, count }) => {
        const tab = WHERE[id];
        const text = t.count(`warn.${id}`, count);
        return (
          <li key={id} className="flex gap-3 leading-snug">
            <PixelIcon name="warn" className="mt-1 text-blue" />
            {linked && tab ? (
              <Link href={`/admin?tab=${tab}`} className="underline">
                {text}
              </Link>
            ) : (
              <span>{text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PhaseButton({
  step,
  next,
  back,
  now,
}: {
  step: EventPhase;
  next: boolean;
  back: boolean;
  now: Tally;
}) {
  const { t } = useI18n();
  const { act } = useAdmin();
  const [endsAt, setEndsAt] = useState("");
  const warnings = warningsFor(step, now);
  return (
    <Confirm
      trigger={
        <button type="button" className={next ? "btn" : "btn btn-alt btn-sm"}>
          {back ? t("now.goBack") : t(`phase.${step}.start`)}
        </button>
      }
      title={t(`phase.${step}.start`)}
      action={t(`phase.${step}.start`)}
      onOpen={() => setEndsAt("")}
      onConfirm={() =>
        act({
          action: "setPhase",
          phase: step,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        })
      }
    >
      <p>{t(`phase.${step}.effect`)}</p>
      {warnings.length > 0 && <WarningList warnings={warnings} />}
      {TIMED.has(step) && (
        <TextField
          label={t("timer.ends")}
          hint={t("timer.hint")}
          type="datetime-local"
          value={endsAt}
          onChange={(event) => setEndsAt(event.target.value)}
          className="pt-2"
        />
      )}
    </Confirm>
  );
}

function TimerWindow({ endsAt }: { endsAt?: string }) {
  const { t, locale } = useI18n();
  const { act, pending } = useAdmin();
  const [value, setValue] = useState("");
  const set = (date: Date | null) =>
    act({ action: "setTimer", endsAt: date?.toISOString() ?? null }, t("timer.saved"));
  const extend = (minutes: number) =>
    set(new Date(Math.max(Date.now(), endsAt ? Date.parse(endsAt) : 0) + minutes * 60_000));

  return (
    <Window title={t("timer.title")}>
      <p className="font-px text-[34px] leading-none" suppressHydrationWarning>
        {endsAt
          ? new Intl.DateTimeFormat(`${locale}-CA`, {
              weekday: "long",
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(new Date(endsAt))
          : t("timer.none")}
      </p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {[5, 15, 30].map((minutes) => (
          <button
            key={minutes}
            type="button"
            className="btn btn-alt btn-sm"
            disabled={pending}
            onClick={() => extend(minutes)}
          >
            {t("timer.extend", { n: minutes })}
          </button>
        ))}
        {endsAt && (
          <button type="button" className="px-1.5 text-[16px] underline" disabled={pending} onClick={() => set(null)}>
            {t("timer.remove")}
          </button>
        )}
      </div>
      <form
        className="mt-4 flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (value) void set(new Date(value)).then((ok) => ok && setValue(""));
        }}
      >
        <TextField
          label={t("timer.exact")}
          type="datetime-local"
          value={value}
          onFocus={() => {
            if (!value) setValue(toLocalInput(endsAt ? new Date(endsAt) : new Date(Date.now() + 3_600_000)));
          }}
          onChange={(event) => setValue(event.target.value)}
          className="flex-1 basis-[200px]"
        />
        <button type="submit" className="btn" disabled={pending || !value}>
          {t("common.save")}
        </button>
      </form>
      <p className="mt-3 text-[15px] leading-snug text-dim">{t("timer.manual")}</p>
    </Window>
  );
}
