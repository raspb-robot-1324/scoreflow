import { EDITION, EDITION_NAME } from "@/lib/edition";
import { getTranslator } from "@/lib/i18n/server";
import { OffScreen } from "./page";

export async function ClosedScreen() {
  const t = await getTranslator();
  return (
    <OffScreen title={t("off.title")} text={t("off.text", { event: EDITION_NAME })}>
      <a href={EDITION.website} className="btn btn-alt">
        {t("off.website")}
      </a>
    </OffScreen>
  );
}
