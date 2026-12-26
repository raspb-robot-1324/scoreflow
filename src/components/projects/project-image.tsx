"use client";

import Image from "next/image";
import { useState } from "react";

const BUCKET = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/`;

/**
 * A team's photo, resized for the screen when it lives in our bucket. If the
 * resizing service refuses, the original loads instead of a broken picture.
 */
export function ProjectImage({
  src,
  alt,
  sizes,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const [original, setOriginal] = useState(!src.startsWith(BUCKET));
  if (original) {
    // eslint-disable-next-line @next/next/no-img-element -- outside our bucket
    return <img src={src} alt={alt} loading="lazy" className={`h-full w-full ${className ?? ""}`} />;
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      onError={() => setOriginal(true)}
    />
  );
}
