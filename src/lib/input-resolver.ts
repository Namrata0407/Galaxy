import type { NodeType } from "@/types/node";
import { NODE_HANDLES } from "@/lib/handle-types";

export type ResolvedNodeInputs = {
  text: Record<string, string>;
  images: string[];
  video: string | undefined;
  // extras: node-config fields (x/y/w/h for crop, timestamp for frame, etc.)
  config: Record<string, unknown>;
};

type FlowNode = {
  id: string;
  type: NodeType;
  data: Record<string, unknown>;
};

type FlowEdge = {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
};

/**
 * For a target node, combine its node data + upstream outputs (keyed by
 * source nodeId) into a single resolved-inputs object the task can consume.
 *
 * `upstreamOutputs[nodeId]` holds the per-handle output object from that
 * source node, e.g. text nodes produce { text: "..." }, upload-image nodes
 * produce { image_url: "..." }, etc.
 */
export function resolveNodeInputs(
  target: FlowNode,
  edges: FlowEdge[],
  upstreamOutputs: Record<string, Record<string, unknown>>,
): ResolvedNodeInputs {
  const io = NODE_HANDLES[target.type];
  const result: ResolvedNodeInputs = {
    text: {},
    images: [],
    video: undefined,
    config: { ...target.data },
  };

  for (const input of io.inputs) {
    const connected = edges.filter(
      (e) => e.target === target.id && e.targetHandle === input.id,
    );
    if (connected.length === 0) {
      const manual = target.data[input.id];
      if (input.kind === "text" && typeof manual === "string" && manual.length > 0) {
        result.text[input.id] = manual;
      }
      continue;
    }
    for (const edge of connected) {
      const out = upstreamOutputs[edge.source];
      const handleId = edge.sourceHandle ?? "text";
      const value = out?.[handleId];
      if (value == null) continue;
      if (input.kind === "text" && typeof value === "string") {
        result.text[input.id] = value;
      } else if (input.kind === "image" && typeof value === "string") {
        result.images.push(value);
      } else if (input.kind === "video" && typeof value === "string") {
        result.video = value;
      }
    }
  }

  return result;
}

/**
 * Return the synthetic "output" of an input node (text/upload) from its
 * stored data so the orchestrator can seed upstreamOutputs before scheduling
 * executable tasks.
 */
export function outputForInputNode(
  node: FlowNode,
): Record<string, unknown> | undefined {
  if (node.type === "text") {
    const text = typeof node.data.text === "string" ? node.data.text : "";
    return { text };
  }
  if (node.type === "uploadImage") {
    const url = typeof node.data.imageUrl === "string" ? node.data.imageUrl : undefined;
    if (!url) return undefined;
    return { image_url: url };
  }
  if (node.type === "uploadVideo") {
    const url = typeof node.data.videoUrl === "string" ? node.data.videoUrl : undefined;
    if (!url) return undefined;
    return { video_url: url };
  }
  return undefined;
}

export function isInputNode(nodeType: NodeType): boolean {
  return (
    nodeType === "text" || nodeType === "uploadImage" || nodeType === "uploadVideo"
  );
}
