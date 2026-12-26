"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { HOME } from "@/lib/home";
import { useI18n } from "@/lib/i18n/client";
import type { Role } from "@/lib/types";
import { errorMessage, leaveFor, useAction } from "@/lib/use-action";
import { TextField } from "../ui/field";

const MIN_PASSWORD = 8;

/**
 * Signs in, or creates the account and joins the code's track in one go. Then
 * opens `next`, or the page where that role does its work.
 */
export function AccountForm({
  mode: initialMode,
  code,
  next,
}: {
  mode: "login" | "register";
  code?: string;
  next?: string;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState(initialMode);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<{ field: "email" | "password" | "form"; text: string }>();
  const [pending, run] = useAction();
  const creating = mode === "register";

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name: string) => String(data.get(name) ?? "");
    setError(undefined);
    if (creating && read("password").length < MIN_PASSWORD) {
      setError({ field: "password", text: t("error.WEAK_PASSWORD") });
      return;
    }
    void run(async () => {
      try {
        const { role } = await api<{ role: Role }>("POST", `/api/auth/${mode}`, {
          ...(creating && { name: read("name") }),
          email: read("email"),
          password: read("password"),
          code,
        });
        await leaveFor(next ?? HOME[role]);
      } catch (failure) {
        const known = failure instanceof ApiError ? failure.code : "UNEXPECTED";
        const aboutEmail =
          known === "EMAIL_TAKEN" ||
          (known === "INVALID_INPUT" &&
            failure instanceof ApiError &&
            failure.details.field === "email");
        setError(
          aboutEmail
            ? {
                field: "email",
                text: known === "EMAIL_TAKEN" ? t("error.EMAIL_TAKEN") : t("account.badEmail"),
              }
            : {
                field: known === "BAD_CREDENTIALS" || known === "WEAK_PASSWORD" ? "password" : "form",
                text: errorMessage(t, failure),
              },
        );
      }
    });
  }

  const errorFor = (field: string) => (error?.field === field ? error.text : undefined);

  return (
    <>
      <form onSubmit={submit} className="grid gap-4">
        {creating && (
          <TextField label={t("account.name")} name="name" required maxLength={80} autoComplete="name" />
        )}
        <TextField
          label={t("account.email")}
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          autoCapitalize="none"
          error={errorFor("email")}
        />
        <div className="relative">
          <TextField
            label={t("account.password")}
            name="password"
            type={visible ? "text" : "password"}
            required
            maxLength={72}
            autoComplete={creating ? "new-password" : "current-password"}
            autoCapitalize="none"
            hint={creating ? t("account.passwordHint") : undefined}
            error={errorFor("password")}
          />
          <button
            type="button"
            className="absolute right-0 top-0 px-1 text-[15px] underline"
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? t("account.hide") : t("account.show")}
          </button>
        </div>
        {errorFor("form") && (
          <p role="alert" className="font-semibold text-stop">
            {errorFor("form")}
          </p>
        )}
        <button type="submit" className="btn mt-1" disabled={pending}>
          {pending ? t("common.working") : creating ? t("account.create") : t("account.login")}
        </button>
      </form>
      {code ? (
        <button
          type="button"
          className="mt-4 underline"
          onClick={() => {
            setMode(creating ? "login" : "register");
            setError(undefined);
          }}
        >
          {creating ? t("account.haveOne") : t("account.needOne")}
        </button>
      ) : (
        <p className="mt-4 text-[16px] text-dim">{t("account.forgot")}</p>
      )}
    </>
  );
}
