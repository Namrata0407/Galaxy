"use server";

import { auth as trAuth, tasks } from "@trigger.dev/sdk/v3";
import { z } from "zod";
import { RunScope, RunStatus } from "@prisma/client";
import type { runWorkflow } from "../../../trigger/orchestrator";
import { ensureUserRow } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { workflowGraphSchema, runScopeSchema } from "@/lib/node-schemas";

const triggerInput = z.object({
  workflowId: z.string().min(1),
  scope: runScopeSchema,
  targetNodeIds: z.array(z.string()).default([]),
});

export async function triggerRunAction(
  input: z.infer<typeof triggerInput>,
): Promise<
  | { ok: true; runId: string; publicToken: string }
  | { ok: false; error: string }
> {
  try {
    const userId = await ensureUserRow();
    const parsed = triggerInput.parse(input);
    const wf = await prisma.workflow.findUnique({
      where: { id: parsed.workflowId },
    });
    if (!wf || wf.userId !== userId) {
      return { ok: false, error: "Workflow not found" };
    }
    const graphParsed = workflowGraphSchema.safeParse(wf.graph);
    if (!graphParsed.success) {
      return { ok: false, error: "Invalid workflow graph" };
    }
    const graph = graphParsed.data;
    const scopeEnum = parsed.scope as RunScope;

    const created = await prisma.workflowRun.create({
      data: {
        workflowId: wf.id,
        userId,
        scope: scopeEnum,
        status: RunStatus.PENDING,
        targetNodeIds: parsed.targetNodeIds,
        graphSnapshot: graph as never,
      },
    });

    const handle = await tasks.trigger<typeof runWorkflow>(
      "run-workflow",
      {
        workflowRunId: created.id,
        userId,
        graph,
        targetNodeIds: parsed.targetNodeIds.length
          ? parsed.targetNodeIds
          : undefined,
      },
      { tags: [`wr:${created.id}`, `user:${userId}`] },
    );

    const publicToken = await trAuth.createPublicToken({
      scopes: {
        read: {
          tags: [`wr:${created.id}`],
        },
      },
      expirationTime: "2h",
    });

    await prisma.workflowRun.update({
      where: { id: created.id },
      data: {
        triggerRunId: handle.id,
        triggerPublicToken: publicToken,
      },
    });

    return { ok: true, runId: created.id, publicToken };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
