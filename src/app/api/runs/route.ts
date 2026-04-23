import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const userId = await requireUserId().catch(() => null);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const workflowId = searchParams.get("workflowId");
  const limit = Math.min(Number(searchParams.get("limit") ?? "30"), 100);
  const where = workflowId
    ? { workflowId, userId }
    : { userId };
  const rows = await prisma.workflowRun.findMany({
    where,
    orderBy: [
      { startedAt: { sort: "desc", nulls: "last" } },
      { id: "desc" },
    ],
    take: limit,
    select: {
      id: true,
      workflowId: true,
      scope: true,
      status: true,
      startedAt: true,
      finishedAt: true,
      durationMs: true,
      targetNodeIds: true,
    },
  });
  return NextResponse.json({
    runs: rows.map((r) => ({
      ...r,
      startedAt: r.startedAt?.toISOString() ?? null,
      finishedAt: r.finishedAt?.toISOString() ?? null,
    })),
  });
}
