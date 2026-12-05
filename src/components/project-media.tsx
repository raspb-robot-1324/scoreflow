"use client";

import { ProjectQr } from "@/components/project-qr";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";

export function ProjectMedia({
  projectId,
  name,
  boothNumber,
  imageUrl,
  imageUrls,
}: {
  projectId: string;
  name: string;
  boothNumber?: string;
  imageUrl?: string;
  imageUrls?: string[];
}) {
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const images = [
    ...(imageUrl ? [imageUrl] : []),
    ...((imageUrls ?? []).filter((u) => u && u !== imageUrl)),
  ];

  return (
    <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 space-y-3">
        {boothNumber ? (
          <Badge className="bg-sky-700 text-white">Booth {boothNumber}</Badge>
        ) : null}
        {images.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {images.slice(0, 4).map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt={`${name} gallery`}
                className="aspect-video w-full rounded-xl border border-sky-100 object-cover"
              />
            ))}
          </div>
        ) : null}
      </div>
      {origin ? (
        <ProjectQr
          url={`${origin}/projects/${projectId}`}
          label={boothNumber ? `Booth ${boothNumber}` : "Open project"}
          size={120}
        />
      ) : null}
    </div>
  );
}
