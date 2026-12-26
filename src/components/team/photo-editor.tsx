"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/client";
import { shrinkImage } from "@/lib/shrink-image";
import { errorMessage, useAction } from "@/lib/use-action";
import { ProjectImage } from "../projects/project-image";
import { PixelIcon } from "../ui/pixel-icon";

const MAX = 6;

export function PhotoEditor({ projectId, initial }: { projectId: string; initial: string[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [urls, setUrls] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const [uploading, setUploading] = useState(0);
  const [pending, run] = useAction();
  const path = `/api/projects/${projectId}/images`;

  // A teammate changed the photos: take the server's list.
  if (JSON.stringify(initial) !== JSON.stringify(seen)) {
    setSeen(initial);
    setUrls(initial);
  }

  async function upload(files: File[]) {
    const room = MAX - urls.length;
    if (files.length > room) toast.info(t("photos.limit", { max: MAX }));
    const chosen = files.slice(0, room);
    setUploading(chosen.length);
    for (const file of chosen) {
      try {
        const image = await shrinkImage(file);
        if (!image) throw new ApiError("IMAGE_TYPE");
        const { imageUrls } = await api<{ imageUrls: string[] }>("POST", path, image);
        setUrls(imageUrls);
      } catch (error) {
        toast.error(`${file.name}: ${errorMessage(t, error)}`);
      }
      setUploading((left) => left - 1);
    }
    router.refresh();
  }

  const act = (action: "remove" | "cover", url: string) =>
    run(async () => {
      const { imageUrls } = await api<{ imageUrls: string[] }>("PATCH", path, { action, url });
      setUrls(imageUrls);
      router.refresh();
    });

  return (
    <div id="field-imageUrls">
      <p className="mb-1.5 font-semibold leading-snug">{t("field.imageUrls")}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {urls.map((url, index) => (
          <li key={url} className="sheet flex flex-col">
            <div className="relative aspect-[16/10] bg-black">
              <ProjectImage src={url} alt="" sizes="260px" className="object-cover" />
            </div>
            <div className="flex min-h-[44px] items-stretch justify-between border-t-3 border-ink text-[15px] font-semibold">
              {index === 0 ? (
                <span className="self-center px-2.5">{t("photos.cover")}</span>
              ) : (
                <button
                  type="button"
                  className="px-2.5 text-left underline hover:bg-row"
                  disabled={pending}
                  onClick={() => act("cover", url)}
                >
                  {t("photos.makeCover")}
                </button>
              )}
              <button
                type="button"
                className="grid w-11 flex-none place-items-center hover:bg-stop hover:text-white"
                aria-label={t("photos.remove", { n: index + 1 })}
                disabled={pending}
                onClick={() => act("remove", url)}
              >
                <PixelIcon name="cross" />
              </button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, index) => (
          <li key={`uploading-${index}`} className="sheet grid min-h-[130px] place-items-center font-semibold">
            {t("photos.uploading")}
          </li>
        ))}
        {urls.length + uploading < MAX && (
          <li>
            <button
              type="button"
              className="btn btn-alt h-full min-h-[130px] w-full flex-col"
              onClick={() => input.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void upload([...event.dataTransfer.files]);
              }}
            >
              <PixelIcon name="camera" size={3} />
              {t("photos.add")}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) void upload(files);
        }}
      />
      <p className="mt-1.5 text-[15px] leading-snug text-dim">{t("photos.hint")}</p>
    </div>
  );
}
