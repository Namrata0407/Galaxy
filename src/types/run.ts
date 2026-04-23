export type RunScope = "FULL" | "PARTIAL" | "SINGLE";

export type RunStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED"
  | "PARTIAL"
  | "CANCELED";

export type NodeRunStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCEEDED"
  | "FAILED"
  | "SKIPPED";

export type WorkflowRunSummary = {
  id: string;
  workflowId: string;
  scope: RunScope;
  status: RunStatus;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  targetNodeIds: string[];
};

export type NodeRunRow = {
  id: string;
  nodeId: string;
  nodeType: string;
  status: NodeRunStatus;
  inputs: unknown;
  output: unknown;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
};
