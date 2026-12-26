/** Seven-segment digits from the website's countdown. Unlit parts stay visible. */
const SEGMENTS = [
  "M3 0h14l-4 5H7z",
  "M20 1v18l-2 1-3-2V7z",
  "M20 23v18l-5-6V24l3-2z",
  "M3 42h14l-4-5H7z",
  "M0 23v18l5-6V24l-3-2z",
  "M0 1v18l2 1 3-2V7z",
  "M6 18.500h8l3 2.500-3 2.500H6L3 21z",
];
const LIT = ["012345", "12", "01643", "01236", "5612", "05623", "054326", "012", "0123456", "560123"];

export function LedNumber({ value, digits = 2 }: { value: number | null; digits?: number }) {
  const text = value === null ? "" : String(value).padStart(digits, "0");
  const count = Math.max(digits, text.length);
  return (
    <svg aria-hidden viewBox={`0 0 ${count * 24 - 4} 42`} className="led block h-full w-full">
      {Array.from({ length: count }, (_, position) => (
        <g key={position} transform={`translate(${position * 24})`}>
          {SEGMENTS.map((path, segment) => (
            <path
              key={segment}
              d={path}
              className={LIT[Number(text[position] ?? NaN)]?.includes(String(segment)) ? "on" : undefined}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
