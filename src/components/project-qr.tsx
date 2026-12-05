"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function ProjectQr({
  url,
  label,
  size = 160,
}: {
  url: string;
  label?: string;
  size?: number;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1,
      color: { dark: "#0c4a6e", light: "#ffffff" },
    })
      .then((value) => {
        if (!cancelled) setDataUrl(value);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [url, size]);

  if (!dataUrl) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-xs text-sky-700/70"
        style={{ width: size, height: size }}
      >
        QR…
      </div>
    );
  }

  return (
    <figure className="inline-flex flex-col items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={label ? `QR code for ${label}` : "Project QR code"}
        width={size}
        height={size}
        className="rounded-xl border border-sky-100 bg-white p-2 shadow-sm"
      />
      {label ? (
        <figcaption className="text-xs font-medium text-sky-900/70">
          {label}
        </figcaption>
      ) : null}
    </figure>
  );
}
