import { headers } from "next/headers";
import QRCode from "qrcode";

/** The address people are using right now, so codes work on any domain. */
export async function siteOrigin(): Promise<string> {
  const list = await headers();
  const host = list.get("x-forwarded-host") ?? list.get("host") ?? "localhost";
  const protocol =
    list.get("x-forwarded-proto") ?? (/^(localhost|127\.|\[::1)/.test(host) ? "http" : "https");
  return `${protocol}://${host}`;
}

/** Drawn as vector squares: sharp on a phone and on a printed sign. */
export function Qr({ value, label, className }: { value: string; label: string; className?: string }) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  let path = "";
  for (let y = 0; y < modules.size; y += 1) {
    for (let x = 0; x < modules.size; x += 1) {
      if (modules.get(y, x)) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`-3 -3 ${modules.size + 6} ${modules.size + 6}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect x="-3" y="-3" width="100%" height="100%" fill="#fff" />
      <path d={path} fill="#111" />
    </svg>
  );
}
