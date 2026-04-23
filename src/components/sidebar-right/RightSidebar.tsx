"use client";

import { useEffect, useState } from "react";
import { Clock, ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn, formatDuration, truncate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWorkflowStore } from "@/stores/workflow-store";
import type { NodeRunRow, RunScope, WorkflowRunSummary } from "@/types/run";

export function RightSidebar({
  demoMode,
  mobileOpen,
  onClose,
}: {
  demoMode?: boolean;
  mobileOpen?: boolean;
  onClose?: () => void;
} = {}) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const currentRunId = useWorkflowStore((s) => s.currentRunId);
  const [runs, setRuns] = useState<WorkflowRunSummary[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, NodeRunRow[]>>({});
  const [loading, setLoading] = useState(false);

  async function refresh() {
    if (!workflowId || demoMode) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/runs?workflowId=${workflowId}`);
      if (!res.ok) return;
      const data = (await res.json()) as { runs: WorkflowRunSummary[] };
      setRuns(data.runs);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (demoMode) return;
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId, currentRunId, demoMode]);

  async function loadDetails(runId: string) {
    if (details[runId]) return;
    const res = await fetch(`/api/runs/${runId}`);
    if (!res.ok) return;
    const data = (await res.json()) as { nodeRuns: NodeRunRow[] };
    setDetails((d) => ({ ...d, [runId]: data.nodeRuns }));
  }

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-l border-border bg-panel transition-transform duration-200",
        "md:relative md:w-[340px] md:translate-x-0",
        "fixed inset-y-0 right-0 z-40 w-[300px] sm:w-[340px]",
        mobileOpen ? "translate-x-0" : "translate-x-full md:translate-x-0",
      )}
    >
      <div className="flex h-[48px] items-center justify-between border-b border-border px-3">
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-muted" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Workflow History
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            className="text-muted hover:text-text"
            aria-label="Refresh"
          >
            <RefreshCw size={14} className={cn(loading && "animate-spin")} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden text-muted hover:text-text"
            aria-label="Close history"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {demoMode ? (
          <div className="p-6 text-center text-xs text-muted">
            Add database + Trigger.dev keys to{" "}
            <code className="text-accent">.env.local</code> to see run history.
          </div>
        ) : null}
        {!demoMode && runs.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted">
            No runs yet. Click Run to execute the workflow.
          </div>
        ) : null}

        {runs.map((r) => {
          const isOpen = expanded === r.id;
          return (
            <div key={r.id} className="border-b border-border/60">
              <button
                type="button"
                onClick={() => {
                  const next = isOpen ? null : r.id;
                  setExpanded(next);
                  if (next) loadDetails(next);
                }}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-panel-hover"
              >
                <span className="mt-1 text-muted">
                  {isOpen ? (
                    <ChevronDown size={12} />
                  ) : (
                    <ChevronRight size={12} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    <span className="text-[10px] text-dim">
                      {scopeLabel(r.scope)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-text">
                    {r.startedAt
                      ? formatDistanceToNow(new Date(r.startedAt), {
                          addSuffix: true,
                        })
                      : "pending"}
                  </div>
                  <div className="text-[10px] text-muted">
                    {formatDuration(r.durationMs)}
                  </div>
                </div>
              </button>
              {isOpen ? (
                <div className="border-t border-border/60 bg-bg/60 px-3 py-2">
                  <NodeRunTree rows={details[r.id] ?? []} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

function scopeLabel(s: RunScope) {
  return s === "FULL" ? "Full" : s === "SINGLE" ? "Single" : "Selected";
}

function NodeRunTree({ rows }: { rows: NodeRunRow[] }) {
  if (rows.length === 0) {
    return <div className="text-[11px] text-muted">Loading…</div>;
  }
  return (
    <div className="space-y-1">
      {rows.map((row) => {
        const out = summarizeOutput(row.output);
        return (
          <div
            key={row.id}
            className="rounded border border-border/60 bg-panel px-2 py-1.5"
          >
            <div className="flex items-center gap-2">
              <StatusBadge status={row.status} />
              <span className="truncate text-[11px] text-text">
                {row.nodeId}
              </span>
              <span className="ml-auto text-[10px] text-dim">
                {formatDuration(row.durationMs)}
              </span>
            </div>
            {out ? (
              <div className="mt-1 truncate text-[10px] text-muted">
                {truncate(out, 80)}
              </div>
            ) : null}
            {row.error ? (
              <div className="mt-1 text-[10px] text-danger">{row.error}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function summarizeOutput(o: unknown): string | null {
  if (!o || typeof o !== "object") return null;
  const obj = o as Record<string, unknown>;
  if (typeof obj.output === "string") return obj.output;
  if (typeof obj.image_url === "string") return obj.image_url;
  if (typeof obj.frame_url === "string") return obj.frame_url;
  return null;
}
