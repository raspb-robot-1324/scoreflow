import { cx } from "@/lib/cx";

/** Drawn on a grid, to match the pixel lettering. */
const BITMAPS = {
  check: ["........#", ".......##", "#.....##.", "##...##..", ".##.##...", "..###....", "...#....."],
  cross: ["#.....#", "##...##", ".##.##.", "..###..", ".##.##.", "##...##", "#.....#"],
  right: ["...#....", "...##...", "#######.", "########", "#######.", "...##...", "...#...."],
  left: ["....#...", "...##...", ".#######", "########", ".#######", "...##...", "....#..."],
  up: ["...#...", "..###..", ".#####.", "#######", "..###..", "..###..", "..###.."],
  down: ["#######", "#######", ".#####.", "..###..", "...#..."],
  out: ["....####", ".....###", "#...####", "#..##..#", "#.##....", "#.....#.", "#.....#.", "#######."],
  copy: [".######", ".#....#", "####..#", "#..#..#", "#..####", "#..#...", "####..."],
  plus: ["..##..", "..##..", "######", "######", "..##..", "..##.."],
  minus: ["######", "######"],
  warn: ["....#....", "...###...", "...#.#...", "..##.##..", "..##.##..", ".#######.", ".###.###.", "#########"],
  person: ["..###..", "..###..", "..###..", ".......", ".#####.", "#######", "#######"],
  dot: ["####", "####", "####", "####"],
  camera: [".........", "..###....", "#########", "###...###", "##..#..##", "##.###.##", "##..#..##", "###...###", "#########"],
} as const;

export type IconName = keyof typeof BITMAPS;

export function PixelIcon({
  name,
  size = 2,
  className,
}: {
  name: IconName;
  /** Screen pixels per grid square: whole numbers stay crisp. */
  size?: number;
  className?: string;
}) {
  const rows: readonly string[] = BITMAPS[name];
  const width = rows[0].length;
  const path = rows
    .flatMap((row, y) =>
      [...row.matchAll(/#+/g)].map(
        ({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`,
      ),
    )
    .join("");
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${rows.length}`}
      width={width * size}
      height={rows.length * size}
      shapeRendering="crispEdges"
      className={cx("inline-block flex-none", className)}
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}
