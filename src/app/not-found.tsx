import Link from "next/link";
import { Desktop } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { getTranslator } from "@/lib/i18n/server";

export default async function NotFound() {
  const t = await getTranslator();
  return (
    <Desktop>
      <Window as="h1" title={t("notFound.title")}>
        <p>{t("notFound.text")}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link href="/projects" className="btn">
            {t("nav.projects")}
          </Link>
          <Link href="/" className="btn btn-alt">
            {t("notFound.home")}
          </Link>
        </div>
      </Window>
    </Desktop>
  );
}
