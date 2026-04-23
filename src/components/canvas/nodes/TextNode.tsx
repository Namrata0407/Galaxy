"use client";

import { Type } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { OutputHandleRow } from "./HandleRow";
import { useWorkflowStore } from "@/stores/workflow-store";

export function TextNode({ id, selected, data }: NodeProps) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const text = (data as { text?: string }).text ?? "";
  return (
    <NodeShell id={id} title="Text" selected={selected} accentIcon={<Type size={14} />}>
      <textarea
        className="nodrag h-24 w-full resize-none rounded-md border border-border bg-panel px-2 py-1.5 text-xs text-text placeholder:text-dim focus:border-accent focus:outline-none"
        placeholder="Enter text…"
        value={text}
        onChange={(e) => updateNodeData(id, { text: e.target.value })}
      />
      <div className="mt-2">
        <OutputHandleRow handleId="text" label="Text" kind="text" />
      </div>
    </NodeShell>
  );
}
