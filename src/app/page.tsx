import { redirect } from "next/navigation";
import { ensureUserRow } from "@/lib/auth";
import { IS_DEMO_MODE } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import {
  PRODUCT_MARKETING_KIT_GRAPH,
  SAMPLE_WORKFLOW_DESCRIPTION,
  SAMPLE_WORKFLOW_NAME,
} from "@/lib/sample-workflow";
import { Editor } from "./editor";

async function loadOrSeedWorkflow(userId: string) {
  const existing = await prisma.workflow.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  if (existing) return existing;
  return prisma.workflow.create({
    data: {
      userId,
      name: SAMPLE_WORKFLOW_NAME,
      description: SAMPLE_WORKFLOW_DESCRIPTION,
      graph: PRODUCT_MARKETING_KIT_GRAPH as never,
      isSample: true,
    },
  });
}

export default async function HomePage() {
  if (IS_DEMO_MODE) {
    return (
      <Editor
        workflow={{
          id: "demo-workflow",
          name: SAMPLE_WORKFLOW_NAME,
          graph: PRODUCT_MARKETING_KIT_GRAPH,
        }}
        demoMode
      />
    );
  }

  let userId: string;
  try {
    userId = await ensureUserRow();
  } catch {
    redirect("/sign-in");
  }
  const wf = await loadOrSeedWorkflow(userId);
  return (
    <Editor
      workflow={{
        id: wf.id,
        name: wf.name,
        graph: wf.graph as never,
      }}
    />
  );
}
