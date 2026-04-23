"use client";

import { useEffect } from "react";
import { useRealtimeRunsWithTag } from "@trigger.dev/react-hooks";
import { useWorkflowStore } from "@/stores/workflow-store";
import type { NodeRunStatus } from "@/types/run";

const TERMINAL_FAIL = new Set([
  "FAILED",
  "CANCELED",
  "CRASHED",
  "INTERRUPTED",
  "SYSTEM_FAILURE",
  "EXPIRED",
  "TIMED_OUT",
]);

const PENDING_STATUSES = new Set([
  "WAITING_FOR_DEPLOY",
  "PENDING_VERSION",
  "QUEUED",
  "DEQUEUED",
  "DELAYED",
  "FROZEN",
  "WAITING",
]);

const RUNNING_STATUSES = new Set(["EXECUTING", "REATTEMPTING"]);

function toNodeStatus(s: string): NodeRunStatus | null {
  if (PENDING_STATUSES.has(s)) return "PENDING";
  if (RUNNING_STATUSES.has(s)) return "RUNNING";
  if (s === "COMPLETED") return "SUCCEEDED";
  if (TERMINAL_FAIL.has(s)) return "FAILED";
  return null;
}

function isActive(s: string): boolean {
  return PENDING_STATUSES.has(s) || RUNNING_STATUSES.has(s);
}

/**
 * Subscribes to every Trigger.dev task run tagged `wr:<workflowRunId>`.
 * Each task run is additionally tagged `node:<nodeId>` so we can map it
 * back to a canvas node.
 */
export function useWorkflowRunSubscription() {
  const runId = useWorkflowStore((s) => s.currentRunId);
  const publicToken = useWorkflowStore((s) => s.currentRunPublicToken);
  const setNodeStatus = useWorkflowStore((s) => s.setNodeStatus);
  const clearRun = useWorkflowStore((s) => s.clearRun);

  const tag = runId ? `wr:${runId}` : "wr:__none__";
  const { runs } = useRealtimeRunsWithTag(tag, {
    accessToken: publicToken ?? undefined,
    enabled: Boolean(runId && publicToken),
  });

  useEffect(() => {
    if (!runId) return;
    for (const run of runs ?? []) {
      const nodeTag = run.tags?.find((t: string) => t.startsWith("node:"));
      const nodeId = nodeTag?.slice("node:".length);
      if (!nodeId) continue;
      const status = toNodeStatus(run.status as string);
      if (!status) continue;
      const output =
        run.output && typeof run.output === "object" && "output" in run.output
          ? (run.output as { output: unknown }).output
          : run.output;
      const error = (run as { error?: { message?: string } }).error?.message;
      setNodeStatus(nodeId, status, output, error);
    }

    if (runs && runs.length > 0) {
      const anyActive = runs.some((r) => isActive(r.status as string));
      const taskIds = new Set(runs.map((r) => r.taskIdentifier));
      if (!anyActive && taskIds.has("run-workflow")) {
        const timeout = setTimeout(() => clearRun(), 1500);
        return () => clearTimeout(timeout);
      }
    }
  }, [runs, runId, setNodeStatus, clearRun]);
}
