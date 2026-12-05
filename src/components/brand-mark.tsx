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
  const onDark = tone === "light";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-semibold tracking-tight",
        onDark ? "text-white" : "text-sky-950",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex items-center justify-center overflow-hidden",
          onDark && "rounded-lg bg-white/95 p-0.5 shadow-sm ring-1 ring-white/40",
        )}
      >
        <Image
          src="/logo.png"
          alt=""
          width={size}
          height={size}
          className="object-contain"
          priority
        />
      </span>
      <span className="font-display text-lg md:text-xl">
        Brébeuf
        <span
          className={cn(
            "bg-clip-text text-transparent",
            onDark
              ? "bg-gradient-to-r from-sky-100 to-cyan-200"
              : "bg-gradient-to-r from-sky-600 to-cyan-500",
          )}
        >
          Hx
        </span>
        <span
          className={cn(
            "ml-1 text-sm font-medium",
            onDark ? "text-sky-100/80" : "text-sky-700/80",
          )}
        >
          10.0
        </span>
      </span>
    </span>
  );
}
