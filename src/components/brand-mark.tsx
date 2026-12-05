import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  size = 36,
  tone = "light",
}: {
  className?: string;
  size?: number;
  tone?: "light" | "dark";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-semibold tracking-tight",
        tone === "light" ? "text-white" : "text-sky-950",
        className,
      )}
    >
      <Image
        src="/logo.svg"
        alt="BrébeufHx"
        width={size}
        height={size}
        className="drop-shadow-sm"
        priority
      />
      <span className="font-display text-lg md:text-xl">
        Brébeuf
        <span
          className={cn(
            "bg-clip-text text-transparent",
            tone === "light"
              ? "bg-gradient-to-r from-sky-100 to-cyan-200"
              : "bg-gradient-to-r from-sky-600 to-cyan-500",
          )}
        >
          Hx
        </span>
        <span
          className={cn(
            "ml-1 text-sm font-medium",
            tone === "light" ? "text-sky-100/80" : "text-sky-700/80",
          )}
        >
          10.0
        </span>
      </span>
    </span>
  );
}
