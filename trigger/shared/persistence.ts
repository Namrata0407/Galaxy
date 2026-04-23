import { PrismaClient, NodeRunStatus } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const prisma =
  globalForPrisma.prisma ?? new PrismaClient({ log: ["error"] });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export async function markNodeRunning(opts: {
  workflowRunId: string;
  nodeId: string;
  nodeType: string;
  inputs: unknown;
  triggerTaskRunId?: string;
}) {
  const now = new Date();
  await prisma.nodeRun.upsert({
    where: {
      workflowRunId_nodeId: {
        workflowRunId: opts.workflowRunId,
        nodeId: opts.nodeId,
      },
    },
    create: {
      workflowRunId: opts.workflowRunId,
      nodeId: opts.nodeId,
      nodeType: opts.nodeType,
      status: NodeRunStatus.RUNNING,
      inputs: opts.inputs as never,
      triggerTaskRunId: opts.triggerTaskRunId,
      startedAt: now,
    },
    update: {
      status: NodeRunStatus.RUNNING,
      inputs: opts.inputs as never,
      triggerTaskRunId: opts.triggerTaskRunId,
      startedAt: now,
      finishedAt: null,
      output: null as never,
      error: null,
      durationMs: null,
    },
  });
}

export async function markNodeSucceeded(opts: {
  workflowRunId: string;
  nodeId: string;
  output: unknown;
  startedAt?: Date;
}) {
  const now = new Date();
  const started = opts.startedAt ?? now;
  await prisma.nodeRun.update({
    where: {
      workflowRunId_nodeId: {
        workflowRunId: opts.workflowRunId,
        nodeId: opts.nodeId,
      },
    },
    data: {
      status: NodeRunStatus.SUCCEEDED,
      output: opts.output as never,
      finishedAt: now,
      durationMs: now.getTime() - started.getTime(),
    },
  });
}

export async function markNodeFailed(opts: {
  workflowRunId: string;
  nodeId: string;
  error: string;
  startedAt?: Date;
}) {
  const now = new Date();
  const started = opts.startedAt ?? now;
  await prisma.nodeRun.update({
    where: {
      workflowRunId_nodeId: {
        workflowRunId: opts.workflowRunId,
        nodeId: opts.nodeId,
      },
    },
    data: {
      status: NodeRunStatus.FAILED,
      error: opts.error,
      finishedAt: now,
      durationMs: now.getTime() - started.getTime(),
    },
  });
}

export async function markNodeSkipped(opts: {
  workflowRunId: string;
  nodeId: string;
  nodeType: string;
  reason: string;
}) {
  await prisma.nodeRun.upsert({
    where: {
      workflowRunId_nodeId: {
        workflowRunId: opts.workflowRunId,
        nodeId: opts.nodeId,
      },
    },
    create: {
      workflowRunId: opts.workflowRunId,
      nodeId: opts.nodeId,
      nodeType: opts.nodeType,
      status: NodeRunStatus.SKIPPED,
      error: opts.reason,
      startedAt: new Date(),
      finishedAt: new Date(),
      durationMs: 0,
    },
    update: {
      status: NodeRunStatus.SKIPPED,
      error: opts.reason,
      finishedAt: new Date(),
    },
  });
}
