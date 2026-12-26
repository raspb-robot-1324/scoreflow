/** Filled block by block, like an old installer. */
export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const blocks = Math.min(max, 40);
  const filled = max === 0 ? 0 : Math.floor((value / max) * blocks);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
      className="flex h-[30px] gap-[3px] border-3 border-ink bg-white p-[3px]"
    >
      {Array.from({ length: blocks }, (_, index) => (
        <span key={index} className={index < filled ? "flex-1 bg-deep" : "flex-1"} />
      ))}
    </div>
  );
}
