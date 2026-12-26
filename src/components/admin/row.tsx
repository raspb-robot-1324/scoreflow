"use client";

import { useId, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { PixelIcon } from "../ui/pixel-icon";

/** A line that unfolds, with the website's plus and minus boxes. */
export function Row({
  name,
  lead,
  summary,
  aside,
  children,
}: {
  name: string;
  lead?: React.ReactNode;
  summary?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const panel = useId();
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div className="flex items-center gap-2 py-2 pl-1.5 pr-3 sm:gap-3 sm:pl-3 sm:pr-3.5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          aria-label={t(open ? "row.close" : "row.open", { name })}
          onClick={() => setOpen(!open)}
          className="grid h-11 w-9 flex-none place-items-center"
        >
          <span className="grid h-[23px] w-[23px] place-items-center border-2 border-ink bg-white">
            <PixelIcon name={open ? "minus" : "plus"} />
          </span>
        </button>
        {lead}
        <div className="flex flex-1 flex-col gap-x-3 sm:flex-row sm:items-center">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => setOpen(!open)}
            className="flex-1 text-left leading-snug"
          >
            <b className="block">{name}</b>
            {summary && <span className="block text-[15px] text-dim">{summary}</span>}
          </button>
          {aside && (
            <div className="flex-none text-[15px] font-semibold leading-snug sm:text-right sm:text-[16px] sm:leading-tight">
              {aside}
            </div>
          )}
        </div>
      </div>
      {open && (
        <div id={panel} className="px-4 pb-5 pt-1 sm:pl-[60px]">
          {children}
        </div>
      )}
    </li>
  );
}
