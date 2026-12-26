"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { ProjectImage } from "./project-image";

/** Large photo, with the others below it. Whole photo visible: often a screenshot. */
export function Photos({ urls, name }: { urls: string[]; name: string }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(0);
  if (urls.length === 0) return null;
  const current = Math.min(shown, urls.length - 1);
  return (
    <div className="mb-6">
      <div className="relative aspect-[16/10] border-3 border-ink bg-black">
        <ProjectImage
          key={urls[current]}
          src={urls[current]}
          alt={t("photos.alt", { n: current + 1, total: urls.length, name })}
          sizes="(min-width: 1100px) 780px, 100vw"
          className="object-contain"
        />
      </div>
      {urls.length > 1 && (
        <div className="mt-2 grid grid-cols-6 gap-2">
          {urls.map((url, index) => (
            <button
              key={url}
              type="button"
              aria-label={t("photos.show", { n: index + 1 })}
              aria-pressed={index === current}
              onClick={() => setShown(index)}
              className="relative aspect-square border-3 border-ink bg-black aria-pressed:outline aria-pressed:outline-3 aria-pressed:outline-blue"
            >
              <ProjectImage src={url} alt="" sizes="130px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
