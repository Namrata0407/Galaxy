"use server";

import { revalidatePath } from "next/cache";
import { ensureUserRow } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { workflowGraphSchema } from "@/lib/node-schemas";
import { z } from "zod";

const saveInputSchema = z.object({
  id: z.string().nullable(),
  name: z.string().min(1).max(200),
  graph: workflowGraphSchema,
});

export async function saveWorkflowAction(
  input: z.infer<typeof saveInputSchema>,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const userId = await ensureUserRow();
    const parsed = saveInputSchema.parse(input);
    if (parsed.id) {
      const existing = await prisma.workflow.findUnique({
        where: { id: parsed.id },
        select: { userId: true },
      });
      if (!existing || existing.userId !== userId) {
        return { ok: false, error: "Not found" };
      }
      const updated = await prisma.workflow.update({
        where: { id: parsed.id },
        data: { name: parsed.name, graph: parsed.graph as never },
      });
      revalidatePath("/");
      return { ok: true, id: updated.id };
    }
    const created = await prisma.workflow.create({
      data: {
        userId,
        name: parsed.name,
        graph: parsed.graph as never,
      },
    });
    revalidatePath("/");
    return { ok: true, id: created.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

export async function deleteWorkflowAction(id: string) {
  const userId = await ensureUserRow();
  const existing = await prisma.workflow.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) return { ok: false };
  await prisma.workflow.delete({ where: { id } });
  revalidatePath("/");
  return { ok: true };
}
