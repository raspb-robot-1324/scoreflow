/**
 * Turns what people type ("github.com/me/app") into a safe absolute link.
 * Returns "" for empty input and null for anything that is not http(s), so
 * `javascript:` links can never reach a page.
 */
export function normalizeUrl(input: string | null | undefined): string | null {
  const trimmed = input?.trim() ?? "";
  if (!trimmed) return "";
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  const hostWithPort = /^[a-z0-9.-]+:\d+(\/|$)/i.test(trimmed);
  const candidate =
    hasScheme && !hostWithPort ? trimmed : `https://${trimmed.replace(/^\/+/, "")}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.toString();
  } catch {
    return null;
  }
}
