"use client";

import { Sparkles } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { InputHandleRow, OutputHandleRow } from "./HandleRow";
import { Select } from "@/components/ui/Select";
import { GEMINI_MODELS } from "@/lib/gemini-models";
import { useWorkflowStore } from "@/stores/workflow-store";

export function LlmNode({ id, selected, data }: NodeProps) {
  const d = data as {
    model: string;
    systemPrompt?: string;
    userMessage?: string;
    output?: string;
  };
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);

  return (
    <NodeShell
      id={id}
      title="Run Any LLM"
      selected={selected}
      accentIcon={<Sparkles size={14} />}
      width={340}
    >
      <label className="mb-1.5 block text-[11px] text-muted">Model</label>
      <Select
        value={d.model}
        onChange={(v) => updateNodeData(id, { model: v })}
        options={GEMINI_MODELS.map((m) => ({ value: m.id, label: m.label }))}
      />

      <div className="mt-3 space-y-0.5">
        <InputHandleRow
          nodeId={id}
          handleId="system_prompt"
          label="System prompt"
          kind="text"
        >
          <textarea
            className="nodrag h-16 w-full resize-none rounded-md border border-border bg-panel px-2 py-1 text-[11px] text-text placeholder:text-dim focus:border-accent focus:outline-none"
            placeholder="Optional system prompt"
            value={d.systemPrompt ?? ""}
            onChange={(e) =>
              updateNodeData(id, { systemPrompt: e.target.value })
            }
          />
        </InputHandleRow>
        <InputHandleRow
          nodeId={id}
          handleId="user_message"
          label="User message"
          kind="text"
          required
        >
          <textarea
            className="nodrag h-20 w-full resize-none rounded-md border border-border bg-panel px-2 py-1 text-[11px] text-text placeholder:text-dim focus:border-accent focus:outline-none"
            placeholder="Type message or connect a Text node"
            value={d.userMessage ?? ""}
            onChange={(e) =>
              updateNodeData(id, { userMessage: e.target.value })
            }
          />
        </InputHandleRow>
        <InputHandleRow
          nodeId={id}
          handleId="images"
          label="Images (multi)"
          kind="image"
        >
          <div className="text-[10px] text-dim">Connect image outputs</div>
        </InputHandleRow>
      </div>

      {d.output ? (
        <div className="mt-3 rounded-md border border-accent/30 bg-accent/5 p-2">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-accent">
            Output
          </div>
          <div className="nodrag max-h-40 overflow-auto whitespace-pre-wrap text-[11px] text-text">
            {d.output}
          </div>
        </div>
      ) : null}

      <div className="mt-2">
        <OutputHandleRow handleId="output" label="Output" kind="text" />
      </div>
    </NodeShell>
  );
}
