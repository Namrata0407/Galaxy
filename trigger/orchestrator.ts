import { task } from "@trigger.dev/sdk/v3";
import { RunStatus } from "@prisma/client";
import { runLlmNode, type LlmResult } from "./llm";
import { runCropNode, type CropResult } from "./crop";
import { runExtractFrameNode, type ExtractFrameResult } from "./extract-frame";
import { markNodeSkipped, prisma } from "./shared/persistence";

type FlowNode = {
  id: string;
  type:
    | "text"
    | "uploadImage"
    | "uploadVideo"
    | "llm"
    | "crop"
    | "extractFrame";
  data: Record<string, unknown>;
};

type FlowEdge = {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
};

type Graph = { nodes: FlowNode[]; edges: FlowEdge[] };

export type OrchestratorPayload = {
  workflowRunId: string;
  userId: string;
  graph: Graph;
  targetNodeIds?: string[];
};

type NodeOutputMap = Record<string, Record<string, unknown>>;

function computeAncestorClosure(targets: string[], edges: FlowEdge[]): Set<string> {
  const reverse = new Map<string, string[]>();
  for (const e of edges) {
    const list = reverse.get(e.target) ?? [];
    list.push(e.source);
    reverse.set(e.target, list);
  }
  const result = new Set<string>(targets);
  const stack = [...targets];
  while (stack.length > 0) {
    const n = stack.pop()!;
    for (const p of reverse.get(n) ?? []) {
      if (!result.has(p)) {
        result.add(p);
        stack.push(p);
      }
    }
  }
  return result;
}

function topoLayers(nodeIds: string[], edges: FlowEdge[]): string[][] {
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const id of nodeIds) {
    incoming.set(id, 0);
    outgoing.set(id, []);
  }
  for (const e of edges) {
    if (!incoming.has(e.target) || !outgoing.has(e.source)) continue;
    incoming.set(e.target, (incoming.get(e.target) ?? 0) + 1);
    outgoing.get(e.source)!.push(e.target);
  }
  const layers: string[][] = [];
  let frontier = nodeIds.filter((id) => (incoming.get(id) ?? 0) === 0);
  const remaining = new Set(nodeIds);
  while (frontier.length > 0) {
    layers.push(frontier);
    for (const n of frontier) remaining.delete(n);
    const next: string[] = [];
    for (const n of frontier) {
      for (const m of outgoing.get(n) ?? []) {
        const count = (incoming.get(m) ?? 0) - 1;
        incoming.set(m, count);
        if (count === 0 && remaining.has(m)) next.push(m);
      }
    }
    frontier = next;
  }
  if (remaining.size > 0) {
    throw new Error(`Cycle detected in nodes: ${[...remaining].join(",")}`);
  }
  return layers;
}

function seedInputOutputs(node: FlowNode): Record<string, unknown> | undefined {
  if (node.type === "text") {
    const t = typeof node.data.text === "string" ? node.data.text : "";
    return { text: t };
  }
  if (node.type === "uploadImage") {
    const u = typeof node.data.imageUrl === "string" ? node.data.imageUrl : undefined;
    return u ? { image_url: u } : undefined;
  }
  if (node.type === "uploadVideo") {
    const u = typeof node.data.videoUrl === "string" ? node.data.videoUrl : undefined;
    return u ? { video_url: u } : undefined;
  }
  return undefined;
}

type InputHandle = { id: string; kind: "text" | "image" | "video"; required: boolean; multi: boolean };

const NODE_INPUT_HANDLES: Record<FlowNode["type"], InputHandle[]> = {
  text: [],
  uploadImage: [],
  uploadVideo: [],
  llm: [
    { id: "system_prompt", kind: "text", required: false, multi: false },
    { id: "user_message", kind: "text", required: true, multi: false },
    { id: "images", kind: "image", required: false, multi: true },
  ],
  crop: [{ id: "image_url", kind: "image", required: true, multi: false }],
  extractFrame: [{ id: "video_url", kind: "video", required: true, multi: false }],
};

function resolveInputs(
  target: FlowNode,
  edges: FlowEdge[],
  outputs: NodeOutputMap,
): { ok: true; inputs: { text: Record<string, string>; images: string[]; video?: string } } | { ok: false; reason: string } {
  const resolved: { text: Record<string, string>; images: string[]; video?: string } = {
    text: {},
    images: [],
  };
  for (const input of NODE_INPUT_HANDLES[target.type]) {
    const connections = edges.filter(
      (e) => e.target === target.id && e.targetHandle === input.id,
    );
    if (connections.length === 0) {
      const manual = target.data[input.id];
      if (input.kind === "text" && typeof manual === "string" && manual.length > 0) {
        resolved.text[input.id] = manual;
      } else if (input.required) {
        return { ok: false, reason: `Missing required input: ${input.id}` };
      }
      continue;
    }
    let anyResolved = false;
    for (const edge of connections) {
      const up = outputs[edge.source];
      if (!up) continue;
      const handleId = edge.sourceHandle ?? "text";
      const v = up[handleId];
      if (v == null) continue;
      anyResolved = true;
      if (input.kind === "text" && typeof v === "string") {
        resolved.text[input.id] = v;
      } else if (input.kind === "image" && typeof v === "string") {
        resolved.images.push(v);
      } else if (input.kind === "video" && typeof v === "string") {
        resolved.video = v;
      }
    }
    if (!anyResolved && input.required) {
      return { ok: false, reason: `Upstream output missing for: ${input.id}` };
    }
  }
  return { ok: true, inputs: resolved };
}

export const runWorkflow = task({
  id: "run-workflow",
  retry: { maxAttempts: 1 },
  maxDuration: 900,
  run: async (payload: OrchestratorPayload) => {
    const { graph, workflowRunId, targetNodeIds } = payload;
    const allIds = graph.nodes.map((n) => n.id);
    const scopedIds =
      targetNodeIds && targetNodeIds.length > 0
        ? [...computeAncestorClosure(targetNodeIds, graph.edges)]
        : allIds;
    const scopedSet = new Set(scopedIds);
    const scopedEdges = graph.edges.filter(
      (e) => scopedSet.has(e.source) && scopedSet.has(e.target),
    );

    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: { status: RunStatus.RUNNING, startedAt: new Date() },
    });

    const layers = topoLayers(scopedIds, scopedEdges);
    const outputs: NodeOutputMap = {};
    const failed = new Set<string>();
    const skipped = new Set<string>();
    const succeeded = new Set<string>();

    for (const n of graph.nodes) {
      if (!scopedSet.has(n.id)) continue;
      const seed = seedInputOutputs(n);
      if (seed) {
        outputs[n.id] = seed;
        succeeded.add(n.id);
      }
    }

    for (const layer of layers) {
      type BatchSpec = {
        task:
          | typeof runLlmNode
          | typeof runCropNode
          | typeof runExtractFrameNode;
        payload: unknown;
        nodeId: string;
        nodeType: FlowNode["type"];
      };
      const specs: BatchSpec[] = [];

      for (const nodeId of layer) {
        const node = graph.nodes.find((n) => n.id === nodeId);
        if (!node) continue;
        if (node.type === "text" || node.type === "uploadImage" || node.type === "uploadVideo") {
          // Seed nodes — already placed in outputs if data present; if missing, mark SKIPPED for required downstream handling.
          if (!outputs[node.id]) {
            await markNodeSkipped({
              workflowRunId,
              nodeId: node.id,
              nodeType: node.type,
              reason: "Input node has no data",
            });
            skipped.add(node.id);
          }
          continue;
        }

        // Determine if any upstream dependency failed/skipped.
        const upstreamSources = scopedEdges
          .filter((e) => e.target === node.id)
          .map((e) => e.source);
        const brokenUpstream = upstreamSources.some(
          (s) => failed.has(s) || skipped.has(s),
        );
        if (brokenUpstream) {
          await markNodeSkipped({
            workflowRunId,
            nodeId: node.id,
            nodeType: node.type,
            reason: "Upstream node failed or was skipped",
          });
          skipped.add(node.id);
          continue;
        }

        const resolved = resolveInputs(node, scopedEdges, outputs);
        if (!resolved.ok) {
          await markNodeSkipped({
            workflowRunId,
            nodeId: node.id,
            nodeType: node.type,
            reason: resolved.reason,
          });
          skipped.add(node.id);
          continue;
        }

        if (node.type === "llm") {
          const model =
            typeof node.data.model === "string" && node.data.model
              ? node.data.model
              : "gemini-2.5-flash";
          specs.push({
            task: runLlmNode,
            nodeId: node.id,
            nodeType: "llm",
            payload: {
              workflowRunId,
              nodeId: node.id,
              model,
              systemPrompt: resolved.inputs.text.system_prompt,
              userMessage: resolved.inputs.text.user_message ?? "",
              imageUrls: resolved.inputs.images,
            },
          });
        } else if (node.type === "crop") {
          const imageUrl = resolved.inputs.images[0];
          if (!imageUrl) {
            await markNodeSkipped({
              workflowRunId,
              nodeId: node.id,
              nodeType: "crop",
              reason: "No image_url input",
            });
            skipped.add(node.id);
            continue;
          }
          const num = (v: unknown, def: number) =>
            typeof v === "number"
              ? v
              : typeof v === "string" && v.length > 0
                ? Number(v)
                : def;
          specs.push({
            task: runCropNode,
            nodeId: node.id,
            nodeType: "crop",
            payload: {
              workflowRunId,
              nodeId: node.id,
              imageUrl,
              xPercent: num(node.data.xPercent, 0),
              yPercent: num(node.data.yPercent, 0),
              widthPercent: num(node.data.widthPercent, 100),
              heightPercent: num(node.data.heightPercent, 100),
            },
          });
        } else if (node.type === "extractFrame") {
          const videoUrl = resolved.inputs.video;
          if (!videoUrl) {
            await markNodeSkipped({
              workflowRunId,
              nodeId: node.id,
              nodeType: "extractFrame",
              reason: "No video_url input",
            });
            skipped.add(node.id);
            continue;
          }
          const timestamp =
            typeof node.data.timestamp === "string"
              ? node.data.timestamp
              : "0";
          specs.push({
            task: runExtractFrameNode,
            nodeId: node.id,
            nodeType: "extractFrame",
            payload: {
              workflowRunId,
              nodeId: node.id,
              videoUrl,
              timestamp,
            },
          });
        }
      }

      if (specs.length === 0) continue;

      // Group specs by task type so we can use batchTriggerAndWait per group.
      // Trigger.dev forbids wrapping triggerAndWait in Promise.all/allSettled,
      // but allows multiple batchTriggerAndWait calls sequentially. Within each
      // batch, child runs execute concurrently on the Trigger.dev side.
      const byTask = new Map<
        string,
        { task: BatchSpec["task"]; items: BatchSpec[] }
      >();
      for (const s of specs) {
        const taskId = (s.task as { id: string }).id;
        const entry = byTask.get(taskId);
        if (entry) entry.items.push(s);
        else byTask.set(taskId, { task: s.task, items: [s] });
      }

      for (const { task, items } of byTask.values()) {
        const batchResp = await (task as {
          batchTriggerAndWait: (
            items: { payload: unknown; options?: { tags?: string[] } }[],
          ) => Promise<{
            runs: {
              ok: boolean;
              output?: unknown;
              error?: unknown;
            }[];
          }>;
        }).batchTriggerAndWait(
          items.map((s) => ({
            payload: s.payload,
            options: { tags: [`wr:${workflowRunId}`, `node:${s.nodeId}`] },
          })),
        );

        for (let i = 0; i < items.length; i++) {
          const spec = items[i];
          const r = batchResp.runs[i];
          if (r && r.ok) {
            const out = (r.output as LlmResult | CropResult | ExtractFrameResult).output;
            outputs[spec.nodeId] = out;
            succeeded.add(spec.nodeId);
          } else {
            failed.add(spec.nodeId);
          }
        }
      }
    }

    const finishedAt = new Date();
    const status: RunStatus =
      failed.size === 0 && skipped.size === 0
        ? RunStatus.SUCCEEDED
        : succeeded.size === 0
          ? RunStatus.FAILED
          : RunStatus.PARTIAL;

    const startedAtRow = await prisma.workflowRun.findUnique({
      where: { id: workflowRunId },
      select: { startedAt: true },
    });
    const durationMs = startedAtRow?.startedAt
      ? finishedAt.getTime() - startedAtRow.startedAt.getTime()
      : null;

    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: { status, finishedAt, durationMs },
    });

    return {
      status,
      succeeded: [...succeeded],
      failed: [...failed],
      skipped: [...skipped],
    };
  },
});
