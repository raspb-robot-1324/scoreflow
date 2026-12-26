"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { HOME } from "@/lib/home";
import { useI18n } from "@/lib/i18n/client";
import type { Role } from "@/lib/types";
import { errorMessage, leaveFor, useAction } from "@/lib/use-action";
import { TextField } from "../ui/field";

/**
 * The first thing people do. A code says which event and which track, so nobody
 * has to pick a role from a list.
 */
export function CodeForm({
  signedIn,
  initialCode = "",
  initialError,
}: {
  signedIn: boolean;
  initialCode?: string;
  initialError?: string;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState(initialError);
  const [pending, run] = useAction();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!code.trim()) {
      setError(t("code.empty"));
      return;
    }
    void run(async () => {
      try {
        if (signedIn) {
          const { role } = await api<{ role: Role }>("POST", "/api/join", { code });
          await leaveFor(HOME[role]);
        } else {
          await api("POST", "/api/codes", { code });
          router.push(`/join?code=${encodeURIComponent(code.trim())}`);
        }
      } catch (failure) {
        setError(errorMessage(t, failure));
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate>
      <TextField
        label={t("code.label")}
        hideLabel
        error={error}
        value={code}
        onChange={(event) => {
          setCode(event.target.value);
          setError(undefined);
        }}
        placeholder={t("code.placeholder")}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        maxLength={60}
        inputClassName="!font-px !text-[30px] !leading-none uppercase placeholder:normal-case"
      />
      <button type="submit" className="btn mt-3.5 w-full" disabled={pending}>
        {pending ? t("common.working") : t("code.submit")}
      </button>
    </form>
  );
}
