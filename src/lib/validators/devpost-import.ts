import { isDevpostUrl } from "./devpost";
import type { DevpostImportPayload } from "../types";

export class DevpostImportError extends Error {
  code: "invalid_url" | "blocked" | "not_found" | "fetch_failed";
  url?: string;

  constructor(
    message: string,
    code: DevpostImportError["code"],
    url?: string,
  ) {
    super(message);
    this.name = "DevpostImportError";
    this.code = code;
    this.url = url;
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim(),
  );
}

function metaContent(html: string, property: string): string | undefined {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
      "i",
    ),
  ];
  for (const pattern of patterns) {
    const m = html.match(pattern);
    if (m?.[1]) return decodeEntities(m[1].trim());
  }
  return undefined;
}

function sectionByHeading(html: string, heading: string): string | undefined {
  const re = new RegExp(
    `<h2[^>]*>\\s*${heading}\\s*<\\/h2>([\\s\\S]*?)(?=<h2|$)`,
    "i",
  );
  const m = html.match(re);
  if (!m?.[1]) return undefined;
  const text = stripTags(m[1]);
  return text || undefined;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}

function looksLikeChallengePage(html: string, status: number): boolean {
  const lower = html.toLowerCase();
  return (
    status === 403 ||
    status === 503 ||
    lower.includes("just a moment") ||
    lower.includes("cf-browser-verification") ||
    lower.includes("attention required") ||
    lower.includes("enable javascript and cookies") ||
    (lower.includes("cloudflare") && lower.includes("challenge"))
  );
}

/**
 * Fetch a Devpost software page and convert what we can into an on-platform
 * BrébeufHx / Podium submission draft.
 */
export async function importFromDevpost(
  url: string,
  timeoutMs = 15000,
): Promise<DevpostImportPayload> {
  const trimmed = url.trim();
  const warnings: string[] = [];

  if (!isDevpostUrl(trimmed)) {
    throw new DevpostImportError(
      "Provide a Devpost software URL (https://devpost.com/software/...).",
      "invalid_url",
    );
  }

  const normalized = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let html = "";
  try {
    const response = await fetch(normalized, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; BrebeufHxJudging/1.0; +https://brebeufhx.ca)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,fr;q=0.8",
      },
      signal: controller.signal,
      redirect: "follow",
    });
    html = await response.text();

    if (response.status === 404) {
      throw new DevpostImportError(
        "That Devpost project page was not found. Check the URL.",
        "not_found",
        normalized,
      );
    }

    if (looksLikeChallengePage(html, response.status) || !response.ok) {
      throw new DevpostImportError(
        "Devpost blocked automatic import (bot protection). Your link is still fine — paste it as the optional mirror below and fill the write-up manually.",
        "blocked",
        normalized,
      );
    }
  } catch (err) {
    if (err instanceof DevpostImportError) throw err;
    throw new DevpostImportError(
      "Could not reach Devpost to import. Keep the link as a mirror and fill the write-up manually.",
      "fetch_failed",
      normalized,
    );
  } finally {
    clearTimeout(timer);
  }

  const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
  const ogTitle = metaContent(html, "og:title");
  const name = (ogTitle || titleTag || "")
    .replace(/\s*[|\-–]\s*Devpost.*/i, "")
    .trim();

  const tagline =
    metaContent(html, "og:description") ||
    metaContent(html, "description") ||
    undefined;

  const inspiration = sectionByHeading(html, "Inspiration");
  const howWeBuilt =
    sectionByHeading(html, "What it does") ||
    sectionByHeading(html, "How we built it");
  const challenges = sectionByHeading(html, "Challenges we ran into");
  const accomplishments =
    sectionByHeading(html, "Accomplishments that we're proud of") ||
    sectionByHeading(html, "Accomplishments that we’re proud of");
  const whatsNext =
    sectionByHeading(html, "What's next for") ||
    sectionByHeading(html, "What’s next");

  let description = sectionByHeading(html, "Inspiration") || tagline || undefined;
  const aboutBlock = html.match(
    /class=["'][^"']*app-description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
  );
  if (aboutBlock?.[1]) {
    description = stripTags(aboutBlock[1]) || description;
  }

  const githubMatches = [
    ...html.matchAll(
      /https?:\/\/(?:www\.)?github\.com\/[a-zA-Z0-9\-_.]+\/[a-zA-Z0-9\-_.]+/gi,
    ),
  ].map((m) => m[0].replace(/[)"'>\s]+$/, ""));
  const githubUrl = unique(githubMatches)[0];

  const websiteCandidates = [
    ...html.matchAll(
      /href=["'](https?:\/\/(?!(?:www\.)?(?:devpost|github|youtube|youtu\.be|twitter|x\.com|facebook|linkedin)\.)[^"']+)["']/gi,
    ),
  ].map((m) => m[1]);
  const websiteUrl = unique(websiteCandidates)[0];

  const videoMatch =
    html.match(
      /(?:https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)[\w\-]+)/i,
    ) || html.match(/(?:https?:\/\/(?:www\.)?vimeo\.com\/\d+)/i);
  const videoUrl = videoMatch?.[0];

  const imageUrl =
    metaContent(html, "og:image") ||
    html.match(
      /<img[^>]+class=["'][^"']*software-banner[^"']*["'][^>]+src=["']([^"']+)["']/i,
    )?.[1];

  const builtWith = unique(
    [...html.matchAll(/built[- ]with[^<]*<\/[^>]+>([\s\S]*?)(?:<\/ul>|<\/div>)/gi)].flatMap(
      (block) =>
        [...block[1].matchAll(/>([A-Za-z0-9.+#\-\s]{2,40})</g)].map((m) =>
          m[1].trim(),
        ),
    ),
  ).slice(0, 20);

  const tags = unique(
    [
      ...html.matchAll(
        /href=["'][^"']*\/software\/search\/\?query=tag%3A([^"&]+)["'][^>]*>([^<]+)</gi,
      ),
      ...html.matchAll(/class=["'][^"']*tag[^"']*["'][^>]*>([^<]+)</gi),
    ]
      .map((m) => decodeEntities((m[2] || m[1] || "").replace(/\+/g, " ")))
      .filter((t) => t.length > 1 && t.length < 40),
  ).slice(0, 15);

  const memberNames = unique(
    [
      ...html.matchAll(
        /class=["'][^"']*user-profile-link[^"']*["'][^>]*>([^<]+)</gi,
      ),
    ].map((m) => stripTags(m[1])),
  ).slice(0, 8);

  if (!name) warnings.push("Could not detect project title.");
  if (!githubUrl) warnings.push("No GitHub link found on the Devpost page.");
  if (!tags.length) warnings.push("No tags detected — add them manually.");
  if (!builtWith.length) {
    warnings.push("Built-with list not detected — add technologies manually.");
  }
  if (!inspiration && !howWeBuilt) {
    warnings.push(
      "Story sections were sparse — flesh out inspiration / how we built it here.",
    );
  }

  return {
    name: name || undefined,
    tagline,
    description,
    inspiration,
    howWeBuilt,
    challenges,
    accomplishments,
    whatsNext,
    tags,
    builtWith,
    githubUrl,
    websiteUrl,
    videoUrl,
    imageUrl,
    memberNames,
    devpostUrl: normalized,
    warnings,
  };
}
