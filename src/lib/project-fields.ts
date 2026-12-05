export type ProjectInput = Partial<{
  name: string | null;
  tagline: string | null;
  description: string | null;
  inspiration: string | null;
  howWeBuilt: string | null;
  challenges: string | null;
  accomplishments: string | null;
  whatsNext: string | null;
  tags: string[] | string | null;
  builtWith: string[] | string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  videoUrl: string | null;
  imageUrl: string | null;
  imageUrls: string[] | string | null;
  boothNumber: string | null;
  devpostUrl: string | null;
  memberNames: string[] | string | null;
}>;

function list(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,|\n]/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function optionalUrl(value: string | null | undefined): string | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function normalizeProjectInput(body: ProjectInput) {
  return {
    name: body.name?.trim() || "",
    tagline: body.tagline?.trim() || "",
    description: body.description?.trim() || "",
    inspiration: body.inspiration?.trim() || "",
    howWeBuilt: body.howWeBuilt?.trim() || "",
    challenges: body.challenges?.trim() || "",
    accomplishments: body.accomplishments?.trim() || "",
    whatsNext: body.whatsNext?.trim() || "",
    tags: list(body.tags),
    builtWith: list(body.builtWith),
    githubUrl: body.githubUrl?.trim() || "",
    websiteUrl: optionalUrl(body.websiteUrl),
    videoUrl: optionalUrl(body.videoUrl),
    imageUrl: optionalUrl(body.imageUrl),
    imageUrls: list(body.imageUrls),
    boothNumber: body.boothNumber?.trim() || undefined,
    devpostUrl: optionalUrl(body.devpostUrl),
    memberNames: list(body.memberNames),
  };
}
