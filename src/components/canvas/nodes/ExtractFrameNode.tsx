"use client";

import { Film } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { InputHandleRow, OutputHandleRow } from "./HandleRow";
import { useWorkflowStore } from "@/stores/workflow-store";

export function ExtractFrameNode({ id, selected, data }: NodeProps) {
  const d = data as { timestamp: string; output?: string };
  const update = useWorkflowStore((s) => s.updateNodeData);
  return (
    <NodeShell
      id={id}
      title="Extract Frame"
      selected={selected}
      accentIcon={<Film size={14} />}
      width={290}
    >
      <InputHandleRow
        nodeId={id}
        handleId="video_url"
        label="Video"
        kind="video"
        required
      >
        <div className="text-[10px] text-dim">Connect a video output</div>
      </InputHandleRow>

      <div className="mt-2">
        <label className="mb-0.5 block text-[10px] text-muted">
          Timestamp (seconds or percentage, e.g. 5 or 50%)
        </label>
        <input
          type="text"
          className="nodrag h-7 w-full rounded-md border border-border bg-panel px-2 text-[11px] text-text focus:border-accent focus:outline-none"
          value={d.timestamp ?? "0"}
          placeholder="0"
          onChange={(e) => update(id, { timestamp: e.target.value })}
        />
      </div>

      {d.output ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={d.output}
          alt="frame"
          className="mt-3 h-24 w-full rounded-md border border-border object-cover"
        />
      ) : null}

      <div className="mt-2">
        <OutputHandleRow handleId="frame_url" label="Frame" kind="image" />
      </div>
    </NodeShell>
  );
}
