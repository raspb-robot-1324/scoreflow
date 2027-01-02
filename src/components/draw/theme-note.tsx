import { getLocale, getTranslator } from "@/lib/i18n/server";
import { themeText, type DrawView } from "@/lib/themes";

const BOX = "sheet px-3.5 py-3";

/** A reminder of the team's own theme or constraint. */
export async function ThemeNote({ draw, className }: { draw: DrawView; className?: string }) {
  const [t, locale] = await Promise.all([getTranslator(), getLocale()]);
  const { name, text } = themeText(draw.theme, locale);
  return (
    <div className={`${BOX} ${className ?? ""}`}>
      <p className="text-[15px] leading-tight text-dim">{t(draw.drawn ? "draw.yours" : "path.yours")}</p>
      <p className="mt-1 font-px text-[31px] leading-[0.9] text-deep">{name}</p>
      {text && <p className="mt-1.5 leading-snug">{text}</p>}
    </div>
  );
}

/** Which path the project took, spelled out for whoever judges it. */
export async function PathNote({ draw, className }: { draw: DrawView | null; className?: string }) {
  const [t, locale] = await Promise.all([getTranslator(), getLocale()]);
  const path = !draw ? "none" : draw.drawn ? "constraint" : "theme";
  const theme = draw && themeText(draw.theme, locale);
  return (
    <div className={`${BOX} ${className ?? ""}`}>
      <p className="font-semibold leading-tight">{t(`jury.${path}`)}</p>
      {theme && <p className="mt-2 font-px text-[31px] leading-[0.9] text-deep">{theme.name}</p>}
      {theme?.text && <p className="mt-1.5 leading-snug">{theme.text}</p>}
      <p className="mt-2 text-[16px] leading-snug text-dim">{t(`jury.${path}.text`)}</p>
    </div>
  );
}
