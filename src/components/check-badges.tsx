import { Badge } from "@/components/ui/badge";
import type { CheckResult, ProjectChecks } from "@/lib/types";
import { cn } from "@/lib/utils";

const labels: Record<keyof ProjectChecks, string> = {
  github: "GitHub",
  submission: "Write-up",
  website: "Website",
  ci: "CI / Lint",
};

function tone(status: CheckResult["status"]) {
  switch (status) {
    case "pass":
      return "border-emerald-300 bg-emerald-50 text-emerald-800";
    case "warn":
      return "border-amber-300 bg-amber-50 text-amber-900";
    case "fail":
      return "border-rose-300 bg-rose-50 text-rose-800";
    case "skipped":
      return "border-sky-200 bg-sky-50 text-sky-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

export function CheckBadges({
  checks,
  compact = false,
}: {
  checks: ProjectChecks;
  compact?: boolean;
}) {
  const keys = Object.keys(labels) as Array<keyof ProjectChecks>;

  return (
    <div className={cn("flex flex-wrap gap-2", compact && "gap-1.5")}>
      {keys.map((key) => {
        const check = checks[key] ?? {
          status: "pending" as const,
          message: "Not checked yet.",
        };
        return (
          <Badge
            key={key}
            variant="outline"
            title={check.message}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-medium",
              tone(check.status),
            )}
          >
            {labels[key]}: {check.status}
          </Badge>
        );
      })}
    </div>
  );
}

export function CheckDetails({ checks }: { checks: ProjectChecks }) {
  return (
    <ul className="space-y-3">
      {(Object.keys(labels) as Array<keyof ProjectChecks>).map((key) => {
        const check = checks[key] ?? {
          status: "pending" as const,
          message: "Not checked yet.",
        };
        return (
          <li
            key={key}
            className="rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3"
          >
            <div className="mb-1 flex items-center justify-between gap-3">
              <p className="font-medium text-sky-950">{labels[key]}</p>
              <Badge
                variant="outline"
                className={cn("text-[11px]", tone(check.status))}
              >
                {check.status}
              </Badge>
            </div>
            <p className="text-sm text-sky-800/75">{check.message}</p>
          </li>
        );
      })}
    </ul>
  );
}
