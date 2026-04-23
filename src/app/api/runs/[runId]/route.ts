import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { runId } = await context.params;
  const row = await prisma.workflowRun.findUnique({
    where: { id: runId },
    include: {
      nodeRuns: { orderBy: { startedAt: "asc" } },
    },
  });
  if (!row || row.userId !== userId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    run: {
      id: row.id,
      status: row.status,
      scope: row.scope,
      startedAt: row.startedAt?.toISOString() ?? null,
      finishedAt: row.finishedAt?.toISOString() ?? null,
      durationMs: row.durationMs,
    },
    nodeRuns: row.nodeRuns.map((n) => ({
      id: n.id,
      nodeId: n.nodeId,
      nodeType: n.nodeType,
      status: n.status,
      inputs: n.inputs,
      output: n.output,
      error: n.error,
      startedAt: n.startedAt?.toISOString() ?? null,
      finishedAt: n.finishedAt?.toISOString() ?? null,
      durationMs: n.durationMs,
    })),
  });
}
