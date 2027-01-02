"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { errorMessage } from "@/lib/use-action";
import { CopyButton } from "../ui/copy-button";
import { TextField } from "../ui/field";
import { useAdmin } from "./use-admin";

type Login = { name: string; email: string; password: string };

/** Makes an organizer account and shows its password, once. */
export function AddOrganizer() {
  const { t } = useI18n();
  const { run, pending, refresh } = useAdmin();
  const [open, setOpen] = useState(false);
  const [emailError, setEmailError] = useState<string>();
  const [made, setMade] = useState<Login>();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEmailError(undefined);
    void run(async () => {
      try {
        setMade(
          await api<Login>("POST", "/api/admin", {
            action: "createOrganizer",
            name: String(data.get("name") ?? ""),
            email: String(data.get("email") ?? ""),
          }),
        );
        setOpen(false);
      } catch (failure) {
        if (!(failure instanceof ApiError)) throw failure;
        if (failure.code === "EMAIL_TAKEN") setEmailError(t("organizer.emailTaken"));
        else if (failure.code === "INVALID_INPUT") setEmailError(t("account.badEmail"));
        else setEmailError(errorMessage(t, failure));
      }
      // Also after a failure: on bad wifi the account can exist without its answer.
      refresh();
    });
  }

  return (
    <div className="mb-4">
      {made && (
        <div role="status" className="sheet mb-3 flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1 basis-[220px] leading-snug">
            <p>{t("organizer.made", { name: made.name })}</p>
            <p className="mt-2 break-all">{made.email}</p>
            <b className="mt-1 block font-px text-[34px] font-normal leading-none">{made.password}</b>
          </div>
          <CopyButton
            text={`${window.location.origin}/login\n${made.email}\n${made.password}`}
            label={t("organizer.copy")}
          />
        </div>
      )}
      {open ? (
        <form onSubmit={submit} className="sheet grid gap-4 p-3">
          <p className="leading-snug">{t("organizer.text")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t("organizer.name")} name="name" required maxLength={80} autoComplete="off" autoFocus />
            <TextField
              label={t("account.email")}
              name="email"
              type="email"
              required
              maxLength={200}
              autoComplete="off"
              autoCapitalize="none"
              error={emailError}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-sm" disabled={pending}>
              {pending ? t("common.working") : t("organizer.submit")}
            </button>
            <button type="button" className="btn btn-alt btn-sm" disabled={pending} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="btn btn-alt btn-sm"
          onClick={() => {
            // The next password must never be read as the last person's.
            setMade(undefined);
            setEmailError(undefined);
            setOpen(true);
          }}
        >
          {t("organizer.add")}
        </button>
      )}
    </div>
  );
}
