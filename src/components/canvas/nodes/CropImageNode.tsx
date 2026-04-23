"use client";

import { Crop } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { InputHandleRow, OutputHandleRow } from "./HandleRow";
import { useWorkflowStore } from "@/stores/workflow-store";

export function CropImageNode({ id, selected, data }: NodeProps) {
  const d = data as {
    xPercent: number;
    yPercent: number;
    widthPercent: number;
    heightPercent: number;
    output?: string;
  };
  const update = useWorkflowStore((s) => s.updateNodeData);

  const fields: [keyof typeof d, string, number][] = [
    ["xPercent", "X %", 0],
    ["yPercent", "Y %", 0],
    ["widthPercent", "Width %", 100],
    ["heightPercent", "Height %", 100],
  ];

  return (
    <NodeShell
      id={id}
      title="Crop Image"
      selected={selected}
      accentIcon={<Crop size={14} />}
      width={300}
    >
      <InputHandleRow
        nodeId={id}
        handleId="image_url"
        label="Image"
        kind="image"
        required
      >
        <div className="text-[10px] text-dim">Connect an image output</div>
      </InputHandleRow>

      <div className="mt-2 grid grid-cols-2 gap-2">
        {fields.map(([key, label, def]) => (
          <div key={key as string}>
            <label className="mb-0.5 block text-[10px] text-muted">
              {label}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              className="nodrag h-7 w-full rounded-md border border-border bg-panel px-2 text-[11px] text-text focus:border-accent focus:outline-none"
              value={(d[key] as number) ?? def}
              onChange={(e) =>
                update(id, { [key]: Number(e.target.value) || 0 })
              }
            />
          </div>
        ))}
      </div>

      {d.output ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={d.output}
          alt="cropped"
          className="mt-3 h-24 w-full rounded-md border border-border object-cover"
        />
      ) : null}

      <div className="mt-2">
        <OutputHandleRow handleId="image_url" label="Cropped image" kind="image" />
      </div>
    </NodeShell>
  );
}
