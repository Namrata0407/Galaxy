import { cn } from "@/lib/utils";
import type { NodeRunStatus, RunStatus } from "@/types/run";

type AnyStatus = NodeRunStatus | RunStatus;

const colors: Record<string, string> = {
  PENDING: "bg-border text-muted",
  RUNNING: "bg-warning/20 text-warning border border-warning/40",
  SUCCEEDED: "bg-success/20 text-success border border-success/40",
  FAILED: "bg-danger/20 text-danger border border-danger/40",
  PARTIAL: "bg-warning/20 text-warning border border-warning/40",
  CANCELED: "bg-border text-muted",
  SKIPPED: "bg-border text-muted",
};

export function StatusBadge({
  status,
  className,
}: {
  status: AnyStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded px-1.5 text-[10px] font-medium uppercase tracking-wide",
        colors[status] ?? colors.PENDING,
        className,
      )}
    >
      {status.toLowerCase()}
    </span>
  );
}
