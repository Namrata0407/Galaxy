"use client";

import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkflowStore } from "@/stores/workflow-store";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ReactNode } from "react";

export function NodeShell({
  id,
  title,
  accentIcon,
  children,
  width = 280,
  selected,
}: {
  id: string;
  title: string;
  accentIcon?: ReactNode;
  children: ReactNode;
  width?: number;
  selected?: boolean;
}) {
  const running = useWorkflowStore((s) => s.runningNodeIds.has(id));
  const status = useWorkflowStore((s) => s.nodeStatuses[id]);
  const error = useWorkflowStore((s) => s.nodeErrors[id]);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  return (
    <div
      data-running={running || undefined}
      className={cn(
        "relative rounded-node border bg-node text-text shadow-lg shadow-black/20 transition-colors",
        selected ? "border-accent" : "border-border",
        running && "nf-pulse",
      )}
      style={{ width }}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {accentIcon ? (
            <span className="text-accent flex-shrink-0">{accentIcon}</span>
          ) : null}
          <span className="truncate text-xs font-semibold uppercase tracking-wider text-muted">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {status ? <StatusBadge status={status} /> : null}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNode(id);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className="nodrag text-muted hover:text-danger transition-colors"
            aria-label="Delete node"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className="px-3 py-3">{children}</div>
      {error ? (
        <div className="border-t border-danger/40 bg-danger/10 px-3 py-1.5 text-[11px] text-danger/90">
          {error}
        </div>
      ) : null}
    </div>
  );
}
