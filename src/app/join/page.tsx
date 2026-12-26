import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/access/account-form";
import { CodeForm } from "@/components/access/code-form";
import { Desktop } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { isAppError } from "@/lib/errors";
import { HOME } from "@/lib/home";
import { getTranslator } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";
import { limitAttempts } from "@/lib/rate-limit";
import { previewCode } from "@/lib/services/membership";
import { getViewer } from "@/lib/viewer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.code") };
}

/** A printed QR code opens this page with the code already in the address. */
async function lookUp(code: string) {
  try {
    const from = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
    limitAttempts(`codes:${from || "unknown"}`, 600, 10 * 60_000);
    return { match: await previewCode(code), error: undefined };
  } catch (error) {
    if (!isAppError(error)) throw error;
    return { match: undefined, error: `error.${error.code}` as MessageKey };
  }
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const param = (await searchParams).code;
  const code = (typeof param === "string" ? param : "").slice(0, 60);
  const [t, { user }] = await Promise.all([getTranslator(), getViewer()]);
  const { match, error } = code ? await lookUp(code) : {};

  // They already used this code: nothing left to do here.
  if (user && match?.role === user.role && match.event.id === user.eventId) {
    redirect(HOME[user.role]);
  }

  if (!user && match) {
    return (
      <Desktop>
        <Window as="h1" title={t(`role.${match.role}`)}>
          <p className="font-px text-[34px] leading-[0.95]">{t(`join.${match.role}.title`)}</p>
          <p className="mb-5 mt-2">{t(`join.${match.role}.text`)}</p>
          <AccountForm mode="register" code={code} />
          <Link href="/join" className="mt-2 block w-fit underline">
            {t("join.otherCode")}
          </Link>
        </Window>
      </Desktop>
    );
  }

  const settled = user && user.role !== "unassigned";
  return (
    <Desktop>
      <Window as="h1" title={t("nav.code")}>
        <p className="mb-5">
          {settled
            ? t("join.already", { role: t(`role.${user.role}`) })
            : user
              ? t("join.signedIn", { name: user.name })
              : t("join.intro")}
        </p>
        <CodeForm
          key={code}
          signedIn={Boolean(user)}
          initialCode={code}
          initialError={error && t(error)}
        />
        {settled && (
          <Link href={HOME[user.role]} className="mt-4 block w-fit underline">
            {t("join.back")}
          </Link>
        )}
        {!user && (
          <p className="mt-4 text-[16px]">
            {t("home.haveAccount")}{" "}
            <Link href="/login" className="font-semibold underline">
              {t("nav.login")}
            </Link>
          </p>
        )}
      </Window>
    </Desktop>
  );
}
