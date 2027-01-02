import type { Locale } from "@/lib/i18n/translate";
import { themeText, type DrawView } from "@/lib/themes";

/** The theme a project has to follow, for whoever looks at it. */
export function ThemeNote({
  draw,
  label,
  locale,
  className,
}: {
  draw: DrawView;
  label: string;
  locale: Locale;
  className?: string;
}) {
  const { name, text } = themeText(draw.theme, locale);
  return (
    <div className={`sheet px-3.5 py-3 ${className ?? ""}`}>
      <p className="text-[15px] leading-tight text-dim">{label}</p>
      <p className="mt-1 font-px text-[31px] leading-[0.9] text-deep">{name}</p>
      {text && <p className="mt-1.5 leading-snug">{text}</p>}
    </div>
  );
}
