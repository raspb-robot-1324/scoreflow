/** For searching: "Émile" is found by "emile". */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** A stable small number for a string, to vary covers between projects. */
export function hashOf(text: string): number {
  let hash = 7;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  // Spread the bits, so project-1 and project-2 don't look like twins.
  hash = Math.imul(hash ^ (hash >>> 15), 0x9e3779b1);
  return (hash ^ (hash >>> 13)) >>> 0;
}
