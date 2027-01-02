"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { themeText, type DrawView } from "@/lib/themes";
import { useAction } from "@/lib/use-action";
import { useLiveEvent } from "../shell/live-event";
import { Confirm } from "../ui/confirm";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";
import { Wheel } from "./wheel";

/** How often a teammate's page asks whether someone has drawn. */
const WATCH_MS = 6_000;
/** Once there's a theme, only a second draw could change it. */
const WATCH_AGAIN_MS = 20_000;

/**
 * The team's theme: waiting, drawing, drawn. The server picks; this only shows
 * it. Whoever presses, every teammate's page plays the same draw.
 */
export function DrawWindow({
  initial,
  canDraw,
  readOnly,
}: {
  initial: DrawView | null;
  /** The phase allows it. Whether themes are out comes from the live event. */
  canDraw: boolean;
  readOnly: boolean;
}) {
  const { t, locale } = useI18n();
  const event = useLiveEvent();
  const [pending, run] = useAction();
  /** The latest from the server. */
  const [draw, setDraw] = useState(initial);
  /** The draw this page has finished showing. */
  const [shownAt, setShownAt] = useState(initial?.drawnAt);
  const [celebrate, setCelebrate] = useState(false);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setDraw(initial);
  }

  const released = event?.themes === "open";
  const open = canDraw && released;
  const spinning = pending || (draw !== null && draw.drawnAt !== shownAt);
  const final = draw?.final ?? false;

  const busy = useRef(false);
  useEffect(() => {
    busy.current = spinning;
  }, [spinning]);

  const has = draw !== null;
  useEffect(() => {
    if (!open || final) return;
    const timer = setInterval(async () => {
      if (document.hidden || busy.current) return;
      try {
        const response = await fetch("/api/draw", { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return;
        const { draw: latest } = (await response.json()) as { draw: DrawView | null };
        if (!busy.current) setDraw(latest);
      } catch {
        // Offline for a moment. The next round will tell.
      }
    }, has ? WATCH_AGAIN_MS : WATCH_MS);
    return () => clearInterval(timer);
  }, [open, final, has]);

  const press = (again: boolean) => {
    setCelebrate(false);
    return run(async () => {
      const result = await api<{ draw: DrawView }>("POST", "/api/draw", { again });
      setDraw(result.draw);
    });
  };

  const drawnAt = draw?.drawnAt;
  const stopped = useCallback(() => {
    setShownAt(drawnAt);
    setCelebrate(true);
  }, [drawnAt]);

  if (draw && !spinning) {
    const theme = themeText(draw.theme, locale);
    return (
      <Window title={t("draw.yours")} bodyClassName="relative overflow-hidden md:!p-7">
        {celebrate && <Burst />}
        <div className="relative flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <div className="flex-1 basis-[420px]" role="status">
            <p className={`font-px text-[clamp(42px,6.4vw,78px)] leading-[0.86] text-deep ${celebrate ? "land" : ""}`}>
              {theme.name}
            </p>
            {theme.text && <p className="mt-3 max-w-[56ch] text-[19px] leading-snug">{theme.text}</p>}
            {draw.carried && <p className="mt-3 max-w-[56ch] text-dim">{t("draw.carried")}</p>}
          </div>
          {open && !final && (
            <div className="grid max-w-[300px] gap-2">
              <Confirm
                trigger={
                  <button type="button" className="btn btn-alt" disabled={readOnly}>
                    {t("draw.again")}
                  </button>
                }
                title={t("draw.again")}
                action={t("draw.againSubmit")}
                onConfirm={() => {
                  void press(true);
                }}
              >
                <p>{t("draw.againLose", { name: theme.name })}</p>
                <p>{t("draw.againFinal")}</p>
              </Confirm>
              <p className="text-[15px] leading-snug text-dim">{t("draw.onceMore")}</p>
            </div>
          )}
          {final && (
            <p className="flex items-center gap-2.5 font-semibold">
              <PixelIcon name="check" className="text-go" />
              {t("draw.final")}
            </p>
          )}
        </div>
      </Window>
    );
  }

  return (
    <Window title={t("draw.title")} bodyClassName="md:!p-7">
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-9">
        <div className="max-md:order-2">
          <p className="leading-snug">{t(open ? "draw.intro" : "draw.soon")}</p>
          {open && <p className="mt-3 text-[16px] leading-snug text-dim">{t("draw.everyone")}</p>}
          <button
            type="button"
            className="btn mt-5 w-full !min-h-[62px] !text-[21px] sm:w-auto sm:!px-9"
            disabled={!open || spinning || readOnly}
            onClick={() => press(false)}
          >
            {t(spinning ? "draw.spinning" : open ? "draw.submit" : "draw.locked")}
          </button>
        </div>
        <Wheel
          spinning={spinning}
          names={draw?.wheel.map((theme) => (locale === "fr" ? theme.nameFr : theme.nameEn))}
          result={draw ? themeText(draw.theme, locale).name : undefined}
          onStop={stopped}
        />
      </div>
    </Window>
  );
}

const COLORS = ["#ff2a1a", "#0284c7", "#075985", "#7dc8f2", "#111", "#fff"];

/** Square confetti. The numbers only need to look scattered. */
function Burst() {
  return (
    <div aria-hidden className="burst pointer-events-none absolute inset-0">
      {Array.from({ length: 44 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--x": `${(i * 37) % 100}%`,
              "--drift": `${((i * 53) % 90) - 45}px`,
              "--wait": `${(i * 29) % 420}ms`,
              "--size": `${6 + ((i * 7) % 3) * 4}px`,
              background: COLORS[i % COLORS.length],
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
