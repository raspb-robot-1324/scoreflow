import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Jersey_10 } from "next/font/google";
import { PreviewBar } from "@/components/shell/account-menu";
import { LiveEvent } from "@/components/shell/live-event";
import { Taskbar, TopNav } from "@/components/shell/nav";
import { TeamBar } from "@/components/team/team-bar";
import { Toaster } from "@/components/ui/toaster";
import { EDITION_NAME } from "@/lib/edition";
import { publicEvent } from "@/lib/events";
import { I18nProvider } from "@/lib/i18n/client";
import { getLocale, getTranslator } from "@/lib/i18n/server";
import { getViewer } from "@/lib/viewer";
import "./globals.css";

const pixel = Jersey_10({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  variable: "--font-px",
});
const body = IBM_Plex_Sans({
  weight: ["400", "600"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator();
  return {
    title: { default: t("site.title"), template: `%s · ${EDITION_NAME}` },
    description: t("site.description"),
    icons: {
      icon: [{ url: "/favicon-32.png", sizes: "32x32", type: "image/png" }],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
  };
}

export const viewport: Viewport = { themeColor: "#dbe7ef", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, { user, event }] = await Promise.all([getLocale(), getViewer()]);
  const navUser = user && {
    name: user.name,
    email: user.email,
    role: user.role,
    trueRole: user.trueRole,
    viewAs: user.viewAs,
  };
  return (
    <html lang={locale} className={`${pixel.variable} ${body.variable}`}>
      <body>
        <I18nProvider locale={locale}>
          <LiveEvent initial={event && publicEvent(event)} serverNow={Date.now()}>
            <TopNav user={navUser} />
            {user?.viewAs && <PreviewBar role={user.viewAs} />}
            {user?.role === "participant" && !user.projectId && !user.viewAs && <TeamBar />}
            <div className="pb-[var(--task)]">{children}</div>
            <Taskbar user={navUser} />
          </LiveEvent>
          <Toaster />
        </I18nProvider>
      </body>
    </html>
  );
}
