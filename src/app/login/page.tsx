import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/access/account-form";
import { DemoPeople } from "@/components/access/demo-people";
import { Desktop } from "@/components/shell/page";
import { Window } from "@/components/ui/window";
import { isDemoEnabled } from "@/lib/env";
import { HOME } from "@/lib/home";
import { getTranslator } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { getViewer } from "@/lib/viewer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslator())("nav.login") };
}

/** Only ever sends people to a page of this site. */
function safePath(next: unknown): string | undefined {
  return typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : undefined;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safePath((await searchParams).next);
  const [t, { user, event }] = await Promise.all([getTranslator(), getViewer()]);
  if (user) redirect(next ?? HOME[user.role]);

  const people =
    isDemoEnabled() && event
      ? ((await (await getStore()).getSnapshot(event.id))?.users ?? [])
      : [];

  return (
    <Desktop>
      <Window as="h1" title={t("nav.login")}>
        <AccountForm mode="login" next={next} />
        <p className="mt-1.5 text-[16px]">
          {t("login.new")}{" "}
          <Link href="/join" className="font-semibold underline">
            {t("login.useCode")}
          </Link>
        </p>
      </Window>
      {people.length > 0 && (
        <Window title="Demo people (local only)" className="mt-6">
          <DemoPeople people={people.map(({ id, name, role }) => ({ id, name, role }))} />
        </Window>
      )}
    </Desktop>
  );
}
