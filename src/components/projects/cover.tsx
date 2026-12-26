import { hashOf } from "@/lib/text";
import { ProjectImage } from "./project-image";

/** Desktop patterns that shipped with Windows 3.1: 8×8 pixels, one byte per row. */
const PATTERNS = [
  [127, 65, 65, 65, 65, 65, 127, 0], // Boxes
  [32, 80, 136, 80, 32, 0, 0, 0], // Diamonds
  [136, 84, 34, 69, 136, 21, 34, 81], // Weave
  [0, 0, 0, 0, 128, 128, 128, 240], // Waffle
  [0, 0, 84, 124, 124, 56, 146, 124], // Tulip
  [20, 12, 200, 121, 158, 19, 48, 40], // Spinner
  [64, 192, 200, 120, 120, 72, 0, 0], // Scottie
  [0, 80, 114, 32, 0, 5, 39, 2], // Critters
  [130, 68, 40, 17, 40, 68, 130, 1], // Quilt
  [248, 116, 34, 71, 143, 23, 34, 113], // Thatches
  [224, 128, 142, 136, 234, 10, 14, 0], // Pattern
];
/** Background, then pattern. */
const COLORS = [
  ["#075985", "#0284c7"],
  ["#0284c7", "#bae0f5"],
  ["#0b2c47", "#0369a1"],
  ["#dbe7ef", "#5aa7d6"],
  ["#0369a1", "#0b2c47"],
];
const PIXEL = 6;

function tile(rows: number[], color: string): string {
  const path = rows
    .flatMap((row, y) =>
      Array.from({ length: 8 }, (_, x) => (row & (128 >> x) ? `M${x} ${y}h1v1h-1z` : "")),
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="${color}" d="${path}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Teams without a photo get a desktop pattern and their first letter. */
export function Cover({ id, name, src, sizes }: { id: string; name: string; src?: string; sizes: string }) {
  if (src) return <ProjectImage src={src} alt="" sizes={sizes} className="object-cover" />;
  const hash = hashOf(id);
  const [background, color] = COLORS[(hash >>> 4) % COLORS.length];
  return (
    <div
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundColor: background,
        backgroundImage: tile(PATTERNS[hash % PATTERNS.length], color),
        backgroundSize: PIXEL * 8,
      }}
    >
      <span className="hero-text absolute bottom-4 left-5 text-[138px]">
        {[...name.trim()][0]?.toUpperCase() ?? "?"}
      </span>
    </div>
  );
}
