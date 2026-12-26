"use client";

import { useState } from "react";

/** Pixelated by default; the real photo shows on hover or tap, as on the website. */
export function Photo({
  name,
  width,
  height,
  label,
  className,
}: {
  name: string;
  width: number;
  height: number;
  label: string;
  className?: string;
}) {
  const [real, setReal] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={real}
      aria-label={label}
      onClick={() => setReal(!real)}
      className={`photo ${className ?? ""}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and optimised */}
      <img src={`/desktop/${name}.webp`} alt="" loading="lazy" width={width} height={height} />
      {/* eslint-disable-next-line @next/next/no-img-element -- a 1:1 pixel image */}
      <img src={`/desktop/${name}-px.png`} alt="" className="px" width={width} height={height} />
    </button>
  );
}
