"use client";

import { Menu } from "@base-ui/react/menu";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import type { Role, SessionUser } from "@/lib/types";
import { useAction } from "@/lib/use-action";
import { PixelIcon } from "../ui/pixel-icon";

const PREVIEWS = ["participant", "voter", "judge", "entrepreneur"] as const;

export function AccountMenu({
  user,
}: {
  user: Pick<SessionUser, "name" | "email" | "role" | "trueRole" | "viewAs">;
}) {
  const { t } = useI18n();
  const [pending, run] = useAction();

  // Changing who you are reloads the page, so nothing from before lingers.
  const go = (path: string, body?: unknown) =>
    run(async () => {
      await api("POST", path, body);
      window.location.assign("/");
    });
  const preview = (role: Role | null) => go("/api/preview", { role });

  return (
    <Menu.Root>
      <Menu.Trigger
        className="nav-item inline-flex max-w-[190px] items-center gap-2"
        aria-label={t("nav.account", { name: user.name })}
        disabled={pending}
      >
        <PixelIcon name="person" />
        <span className="hidden truncate md:inline">{user.name}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" collisionPadding={10} className="z-[70]">
          <Menu.Popup className="menu">
            <div className="px-3 pb-2.5 pt-2 leading-snug">
              <p className="font-px text-[27px] leading-none">{user.name}</p>
              <p className="mt-1.5 text-[15px] text-dim">{user.email}</p>
              <p className="text-[15px] font-semibold">{t(`role.${user.trueRole}`)}</p>
            </div>
            {user.trueRole === "admin" && (
              <Menu.Group className="border-t-2 border-lo py-1">
                <Menu.GroupLabel className="px-3 pb-1 pt-2 text-[15px] text-dim">
                  {t("preview.label")}
                </Menu.GroupLabel>
                {PREVIEWS.map((role) => (
                  <Menu.Item key={role} className="menu-item" onClick={() => preview(role)}>
                    <PixelIcon name="dot" size={1.5} className={user.viewAs === role ? "" : "invisible"} />
                    {t(`role.${role}`)}
                  </Menu.Item>
                ))}
              </Menu.Group>
            )}
            <div className="border-t-2 border-lo pt-1">
              <Menu.Item className="menu-item" onClick={() => go("/api/auth/logout")}>
                {t("nav.logout")}
              </Menu.Item>
            </div>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function PreviewBar({ role }: { role: Role }) {
  const { t } = useI18n();
  const [pending, run] = useAction();
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-black px-gutter py-2 text-center text-[16px] text-white">
      <p>{t("preview.bar", { role: t(`role.${role}`) })}</p>
      <button
        type="button"
        className="btn btn-alt btn-sm"
        disabled={pending}
        onClick={() =>
          run(async () => {
            await api("POST", "/api/preview", { role: null });
            window.location.assign("/admin");
          })
        }
      >
        {t("preview.stop")}
      </button>
    </div>
  );
}
