"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { errorMessage } from "@/lib/use-action";
import { CopyButton } from "../ui/copy-button";
import { TextField } from "../ui/field";
import { useAdmin } from "./use-admin";

type NewRole = "judge" | "admin";
type Login = { name: string; email: string; password: string; role: NewRole };

/**
 * Makes an account for a judge, or for an organizer if you're the main admin.
 * Shows its password, once.
 */
export function AddPerson({ mainAdmin }: { mainAdmin: boolean }) {
  const { t } = useI18n();
  const { run, pending, refresh } = useAdmin();
  const [adding, setAdding] = useState<NewRole>();
  const [emailError, setEmailError] = useState<string>();
  const [made, setMade] = useState<Login>();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adding) return;
    const data = new FormData(event.currentTarget);
    setEmailError(undefined);
    void run(async () => {
      try {
        setMade(
          await api<Login>("POST", "/api/admin", {
            action: "createAccount",
            role: adding,
            name: String(data.get("name") ?? ""),
            email: String(data.get("email") ?? ""),
          }),
        );
        setAdding(undefined);
      } catch (failure) {
        if (!(failure instanceof ApiError)) throw failure;
        if (failure.code === "EMAIL_TAKEN") setEmailError(t("newPerson.emailTaken"));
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
            <p>{t(`newPerson.${made.role}Made`, { name: made.name })}</p>
            <p className="mt-2 break-all">{made.email}</p>
            <b className="mt-1 block font-px text-[34px] font-normal leading-none">{made.password}</b>
          </div>
          <CopyButton
            text={`${window.location.origin}/login\n${made.email}\n${made.password}`}
            label={t("newPerson.copy")}
          />
        </div>
      )}
      {adding ? (
        <form onSubmit={submit} className="sheet grid gap-4 p-3">
          <p className="leading-snug">{t(`newPerson.${adding}Text`)}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t("newPerson.name")} name="name" required maxLength={80} autoComplete="off" autoFocus />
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
              {pending ? t("common.working") : t("newPerson.submit")}
            </button>
            <button type="button" className="btn btn-alt btn-sm" disabled={pending} onClick={() => setAdding(undefined)}>
              {t("common.cancel")}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {(mainAdmin ? (["judge", "admin"] as const) : (["judge"] as const)).map((role) => (
            <button
              key={role}
              type="button"
              className="btn btn-alt btn-sm"
              onClick={() => {
                // The next password must never be read as the last person's.
                setMade(undefined);
                setEmailError(undefined);
                setAdding(role);
              }}
            >
              {t(`newPerson.${role}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
