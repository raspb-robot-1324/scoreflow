"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { themeText, type TeamPath } from "@/lib/themes";
import { useAction } from "@/lib/use-action";
import { useLiveEvent } from "../shell/live-event";
import { Confirm } from "../ui/confirm";
import { PixelIcon } from "../ui/pixel-icon";
import { Window } from "../ui/window";
import { Wheel } from "./wheel";

/** How often a teammate's page asks whether someone has chosen or drawn. */
const WATCH_MS = 6_000;
/** Once they have something, changes are rare: a teammate's, or an organizer's. */
const WATCH_AGAIN_MS = 20_000;

/**
 * The team's path: waiting, choosing a theme, or drawing a constraint. The server
 * picks the constraint; this only shows it. Whoever presses, every teammate's page
 * plays the same draw.
 */
export function DrawWindow({
  initial,
  canDraw,
  readOnly,
}: {
  initial: TeamPath;
  /** The phase allows it. Whether themes are out comes from the live event. */
  canDraw: boolean;
  readOnly: boolean;
}) {
  const { t, locale } = useI18n();
  const event = useLiveEvent();
  const [pending, run] = useAction();
  /** The latest from the server. */
  const [path, setPath] = useState(initial);
  /** The draw this page has finished showing. */
  const [shownAt, setShownAt] = useState(initial.draw?.drawnAt);
  const [celebrate, setCelebrate] = useState(false);
  /** They're on a path, and looking at the others. */
  const [changing, setChanging] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setPath(initial);
  }

  const { draw, options, kept } = path;
  const released = event?.themes === "open";
  const open = canDraw && released && options !== null;
  const spinning = (pending && drawing) || (draw !== null && draw.drawn && draw.drawnAt !== shownAt);

  const busy = useRef(false);
  useEffect(() => {
    busy.current = spinning || pending;
  }, [spinning, pending]);

  const watching = canDraw && released;
  const has = draw !== null;
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(async () => {
      if (document.hidden || busy.current) return;
      try {
        const response = await fetch("/api/draw", { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return;
        const latest = (await response.json()) as TeamPath;
        if (!busy.current) setPath(latest);
      } catch {
        // Offline for a moment. The next round will tell.
      }
    }, has ? WATCH_AGAIN_MS : WATCH_MS);
    return () => clearInterval(timer);
  }, [watching, has]);

  const send = (body: { themeId: string } | { again: boolean }) => {
    setCelebrate(false);
    // Going back to a constraint they have isn't a draw.
    setDrawing("again" in body && !kept);
    return run(async () => {
      setPath(await api<TeamPath>("POST", "/api/draw", body));
      setChanging(false);
    });
  };

  const drawnAt = draw?.drawnAt;
  const stopped = useCallback(() => {
    setShownAt(drawnAt);
    setCelebrate(true);
  }, [drawnAt]);

  if (open && !spinning && (!draw || changing)) {
    return (
      <Window title={t("path.title")} bodyClassName="md:!p-7">
        {path.removed && (
          <p className="mb-4 flex gap-3 leading-snug font-semibold" role="status">
            <PixelIcon name="warn" className="mt-1 text-blue" />
            {t("path.removed")}
          </p>
        )}
        <p className="max-w-[68ch] leading-snug">{t("path.text")}</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {options.themes.map((theme) => {
            const { name, text } = themeText(theme, locale);
            const ours = theme.id === draw?.theme.id;
            return (
              <PathCard key={theme.id} name={name} text={text}>
                <button
                  type="button"
                  className="btn w-full"
                  aria-label={t("path.takeName", { name })}
                  disabled={pending || readOnly || ours}
                  onClick={() => send({ themeId: theme.id })}
                >
                  {t(ours ? "path.ours" : "path.take")}
                </button>
              </PathCard>
            );
          })}
          {(options.mystery || kept || draw?.drawn) && (
            <PathCard
              name={t("path.mystery")}
              text={
                draw?.drawn || kept
                  ? t("path.keptText", { name: themeText(draw?.drawn ? draw.theme : kept!, locale).name })
                  : t("path.mysteryText")
              }
              mystery
            >
              {draw?.drawn || kept ? (
                <button
                  type="button"
                  className="btn w-full"
                  disabled={pending || readOnly || draw?.drawn}
                  onClick={() => send({ again: false })}
                >
                  {t(draw?.drawn ? "path.oursConstraint" : "path.back")}
                </button>
              ) : (
              <Confirm
                trigger={
                  <button type="button" className="btn w-full" disabled={pending || readOnly}>
                    {t("draw.submit")}
                  </button>
                }
                title={t("draw.submit")}
                action={t("draw.confirm")}
                onConfirm={() => {
                  void send({ again: false });
                }}
              >
                <p>{t("draw.locks")}</p>
                <p>{t("draw.everyone")}</p>
              </Confirm>
              )}
            </PathCard>
          )}
        </ul>
        {draw && (
          <button type="button" className="mt-4 underline" onClick={() => setChanging(false)}>
            {t("path.keep", { name: themeText(draw.theme, locale).name })}
          </button>
        )}
      </Window>
    );
  }

  if (draw && !spinning) {
    const theme = themeText(draw.theme, locale);
    return (
      <Window title={t(draw.drawn ? "draw.yours" : "path.yours")} bodyClassName="relative overflow-hidden md:!p-7">
        {celebrate && <Burst />}
        <div className="relative flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
          <div className="flex-1 basis-[420px]" role="status">
            <p className={`font-px text-[clamp(42px,6.4vw,78px)] leading-[0.86] text-deep ${celebrate ? "land" : ""}`}>
              {theme.name}
            </p>
            {theme.text && <p className="mt-3 max-w-[56ch] text-[19px] leading-snug">{theme.text}</p>}
            {draw.final && (
              <p className="mt-3 flex items-center gap-2.5 font-semibold">
                <PixelIcon name="check" className="text-go" />
                {t("draw.final")}
              </p>
            )}
            {draw.carried && <p className="mt-3 max-w-[56ch] text-dim">{t("draw.carried")}</p>}
          </div>
          {open && (
            <div className="grid max-w-[300px] gap-2">
              {draw.redraw && (
                <>
                  <Confirm
                    trigger={
                      <button type="button" className="btn btn-alt" disabled={readOnly || pending}>
                        {t("draw.again")}
                      </button>
                    }
                    title={t("draw.again")}
                    action={t("draw.againSubmit")}
                    onConfirm={() => {
                      void send({ again: true });
                    }}
                  >
                    <p>{t("draw.againLose", { name: theme.name })}</p>
                    <p>{t("draw.againFinal")}</p>
                  </Confirm>
                  <p className="mb-2 text-[15px] leading-snug text-dim">{t("draw.onceMore")}</p>
                </>
              )}
              <button type="button" className="btn btn-alt" disabled={readOnly || pending} onClick={() => setChanging(true)}>
                {t("path.change")}
              </button>
              <p className="text-[15px] leading-snug text-dim">{t(draw.drawn ? "path.untilDrawn" : "path.until")}</p>
            </div>
          )}
        </div>
      </Window>
    );
  }

  return (
    <Window title={t(spinning ? "draw.title" : "path.title")} bodyClassName="md:!p-7">
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-9">
        <p className="text-[19px] leading-snug max-md:order-2">{t(spinning ? "draw.spinning" : "path.soon")}</p>
        <Wheel
          spinning={spinning}
          names={draw?.drawn ? draw.wheel.map((theme) => (locale === "fr" ? theme.nameFr : theme.nameEn)) : undefined}
          result={draw?.drawn && draw.drawnAt !== shownAt ? themeText(draw.theme, locale).name : undefined}
          onStop={stopped}
        />
      </div>
    </Window>
  );
}

function PathCard({
  name,
  text,
  mystery,
  children,
}: {
  name: string;
  text: string;
  mystery?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="sheet flex flex-col gap-3 p-4">
      <p className={`font-px text-[clamp(32px,3.2vw,40px)] leading-[0.88] ${mystery ? "text-blue" : "text-deep"}`}>{name}</p>
      {text && <p className="leading-snug">{text}</p>}
      <div className="mt-auto pt-2">{children}</div>
    </li>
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
