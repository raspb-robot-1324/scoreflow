import Link from "next/link";
import { redirect } from "next/navigation";
import { CodeForm } from "@/components/access/code-form";
import { CountdownWindow } from "@/components/home/countdown";
import { DeskWindow } from "@/components/home/desk-window";
import { ClosedScreen } from "@/components/shell/closed-screen";
import { Photo } from "@/components/ui/photo";
import { EDITION } from "@/lib/edition";
import { HOME } from "@/lib/home";
import { getTranslator } from "@/lib/i18n/server";
import { canBrowseProjects } from "@/lib/phase-access";
import { getStore } from "@/lib/store";
import { getViewer } from "@/lib/viewer";

export default async function HomePage() {
  const { user, event } = await getViewer();
  if (user) redirect(HOME[user.role]);
  if (event?.phase === "closed") return <ClosedScreen />;
  const t = await getTranslator();

  const open = event && canBrowseProjects(event.phase, null);
  const count = open ? (await (await getStore()).listProjects(event.id)).length : 0;

  return (
    <main className="relative flex min-h-[calc(100svh-var(--nav)-var(--task))] flex-col overflow-hidden px-gutter pb-8">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 1:1 pixel image */}
      <img
        src="/desktop/wall.png"
        alt=""
        fetchPriority="high"
        className="wall absolute inset-x-0 top-0 h-[470px] w-full object-[79%_50%] md:h-full md:object-[50%_62%]"
      />
      <h1 className="hero-text relative whitespace-nowrap pt-[52px] text-[17.4vw] md:pt-[clamp(26px,4.4vh,48px)] md:text-[min(17.5vw,34vh)]">
        {EDITION.brand} {EDITION.number}
      </h1>
      <div className="relative mt-auto flex flex-col gap-6 pt-[190px] md:flex-row md:flex-wrap md:items-end md:pt-10">
        <DeskWindow title={t("home.code")} className="md:w-[400px]">
          <CodeForm signedIn={false} />
          <p className="mt-3.5 text-[16px]">
            {t("home.haveAccount")}{" "}
            <Link href="/login" className="font-semibold underline">
              {t("nav.login")}
            </Link>
          </p>
        </DeskWindow>
        <CountdownWindow />
        <DeskWindow title={t("nav.projects")} className="md:ml-auto md:w-[290px]">
          <Photo name="3416" width={960} height={720} label={t("home.photo")} />
          <p className="mt-3 leading-snug">
            {count > 0 ? t.count("projects.sofar", count) : t("home.noProjects")}
          </p>
          {count > 0 && (
            <Link href="/projects" className="btn btn-alt btn-sm mt-3">
              {t("home.browse")}
            </Link>
          )}
        </DeskWindow>
      </div>
    </main>
  );
}
