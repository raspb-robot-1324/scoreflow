"use client";

import { useId, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { useI18n } from "@/lib/i18n/client";

let top = 5;

/** Drag it by the title bar, fold it with the button. Same as on the website. */
export function DeskWindow({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const body = useId();
  const frame = useRef<HTMLElement>(null);
  const moved = useRef({ x: 0, y: 0 });
  const [open, setOpen] = useState(true);

  function raise() {
    top = Math.min(top + 1, 38);
    if (frame.current) frame.current.style.zIndex = String(top);
  }

  function startDrag(event: React.PointerEvent<HTMLElement>) {
    const win = frame.current;
    const desk = win?.closest("main");
    if (!win || !desk || window.innerWidth < 760) return;
    if ((event.target as Element).closest("button")) return;
    event.preventDefault();

    const bar = event.currentTarget;
    const box = win.getBoundingClientRect();
    const area = desk.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    const from = { ...moved.current };
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    const move = (next: PointerEvent) => {
      moved.current = {
        x: from.x + clamp(next.clientX - start.x, area.left + 80 - box.right, area.right - 80 - box.left),
        y: from.y + clamp(next.clientY - start.y, area.top - box.top, area.bottom - 60 - box.top),
      };
      win.style.transform = `translate(${moved.current.x}px, ${moved.current.y}px)`;
    };
    const end = () => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", end);
      bar.removeEventListener("pointercancel", end);
    };
    bar.setPointerCapture(event.pointerId);
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", end);
    bar.addEventListener("pointercancel", end);
  }

  return (
    <section ref={frame} onPointerDown={raise} className={cx("win relative", className)}>
      <header
        className="win-bar touch-pan-y select-none md:touch-none md:cursor-grab md:active:cursor-grabbing"
        onPointerDown={startDrag}
      >
        <h2 className="win-title">{title}</h2>
        <button
          type="button"
          className="win-min"
          aria-label={t("window.minimize", { title })}
          aria-expanded={open}
          aria-controls={body}
          onClick={() => setOpen(!open)}
        >
          <i />
        </button>
      </header>
      <div id={body} hidden={!open} className="win-body">
        {children}
      </div>
    </section>
  );
}
