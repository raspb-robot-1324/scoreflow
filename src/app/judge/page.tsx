import type { Metadata } from "next";
import Link from "next/link";
import { RouteList } from "@/components/judging/route-list";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Page } from "@/components/shell/page";
import { Progress } from "@/components/ui/progress";
import { Window } from "@/components/ui/window";
import { getTranslator } from "@/lib/i18n/server";
import { loadRoute } from "@/lib/judge-route";
import { canScore } from "@/lib/phase-access";
import { requireViewer } from "@/lib/viewer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.judge") };
}

export default async function JudgePage() {
  const [t, { user, event }] = await Promise.all([
    getTranslator(),
    requireViewer(["judge", "admin"], "/judge"),
  ]);
  if (event?.phase === "closed" && user.role === "judge") return <ClosedScreen />;

  const stops = event ? await loadRoute(event, user.id) : [];
  const toScore = stops.filter((stop) => !stop.vetoed);
  const done = toScore.filter((stop) => stop.score !== null).length;
  const next = toScore.find((stop) => stop.score === null);
  const open = canScore(event?.phase, user);

  if (stops.length === 0) {
    return (
      <Page title={t("nav.judge")}>
        <Window title={t("judge.none.title")} className="max-w-[560px]">
          <p>{t("judge.none.text")}</p>
        </Window>
      </Page>
    );
  }

  return (
    <Page title={t("nav.judge")}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <Window title={t("judge.route")}>
          <RouteList judgeId={user.id} stops={stops} open={open} />
        </Window>
        <Window title={t("judge.progress")} className="max-lg:row-start-1">
          <p className="mb-2.5 leading-snug">
            {!open
              ? t("judge.notYet")
              : next
                ? t("judge.doneOf", { done, total: toScore.length })
                : t("judge.allDone")}
          </p>
          <Progress value={done} max={toScore.length} label={t("judge.progress")} />
          {open && next && (
            <Link href={`/judge/${next.id}`} className="btn mt-4 w-full">
              {next.booth ? t("judge.nextBooth", { booth: next.booth }) : t("judge.next", { name: next.name })}
            </Link>
          )}
        </Window>
      </div>
    </Page>
  );
}
