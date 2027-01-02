"use client";

import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";

/** Shown until the server has answered: names never reach the page before that. */
const UNKNOWN = ["? ? ?", "?", "? ?"];
const STEPS = 30;
const FASTEST_MS = 55;
const HOLD_MS = 650;
const BULBS = 17;

/** Quick at first, then slower and slower. About five seconds in all. */
const paceOf = (step: number) => FASTEST_MS + Math.round(430 * (step / STEPS) ** 3.2);

/** A fruit machine with one reel. It always stops on `result`. */
export function Wheel({
  spinning,
  names,
  result,
  onStop,
}: {
  spinning: boolean;
  names?: string[];
  result?: string;
  onStop: () => void;
}) {
  const [step, setStep] = useState(0);
  const known = spinning && result !== undefined;

  useEffect(() => {
    if (!spinning) return;
    setStep(0);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      if (known) onStop();
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let at = 0;
    const next = () => {
      at += 1;
      setStep(at);
      if (known && at === STEPS) timer = setTimeout(onStop, HOLD_MS);
      else timer = setTimeout(next, known ? paceOf(at) : FASTEST_MS);
    };
    timer = setTimeout(next, FASTEST_MS);
    return () => clearTimeout(timer);
  }, [spinning, known, onStop]);

  const list = names?.length ? names : UNKNOWN;
  /** Counted back from the result, so the order is the same all the way. */
  const nameAt = (position: number) => {
    if (!spinning) return "? ? ?";
    const start = result === undefined ? 0 : Math.max(0, list.indexOf(result));
    const offset = start + position - STEPS;
    return list[((offset % list.length) + list.length) % list.length];
  };
  const pace = known ? paceOf(step) : FASTEST_MS;
  const stopped = known && step === STEPS;

  return (
    <div aria-hidden className={cx("machine", spinning && "on", stopped && "stopped")}>
      <Bulbs />
      <div className="reel">
        <div
          key={step}
          className={spinning && step > 0 ? "strip" : undefined}
          style={{ animationDuration: `${Math.min(pace, 260)}ms` }}
        >
          {[-1, 0, 1].map((offset) => (
            <p key={offset}>
              <span>{nameAt(step + offset)}</span>
            </p>
          ))}
        </div>
      </div>
      <Bulbs />
    </div>
  );
}

const Bulbs = () => (
  <div className="bulbs">
    {Array.from({ length: BULBS }, (_, i) => (
      <i key={i} style={{ animationDelay: `${(i % 3) * 120}ms` }} />
    ))}
  </div>
);
