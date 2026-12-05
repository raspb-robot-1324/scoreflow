import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandMark({
  className,
  size = 44,
  tone = "light",
  showEdition = true,
}: {
  className?: string;
  size?: number;
  tone?: "light" | "dark";
  /** Show 10.0 beside the wordmark. */
  showEdition?: boolean;
}) {
  // Logo is a square wordmark (brain + BREBEUFHX). On dark surfaces, sit it
  // on a light plate so the dark lettering stays readable.
  const onDark = tone === "light";

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center overflow-hidden",
          onDark && "rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-white/40",
        )}
      >
        <Image
          src="/logo.png"
          alt="BrébeufHx"
          width={size}
          height={size}
          className="object-contain"
          priority
        />
      </span>
      {showEdition ? (
        <span
          className={cn(
            "font-display text-sm font-semibold tracking-wide md:text-base",
            onDark ? "text-sky-100/90" : "text-sky-800/80",
          )}
        >
          10.0
        </span>
      ) : null}
    </span>
  );
}
