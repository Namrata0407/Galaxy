"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Upload } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { OutputHandleRow } from "./HandleRow";
import { useWorkflowStore } from "@/stores/workflow-store";
import { uploadFileViaTransloadit } from "@/lib/transloadit-client";

export function UploadImageNode({ id, selected, data }: NodeProps) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const d = data as { imageUrl?: string; filename?: string; uploading?: boolean };
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function onPick(file: File) {
    setError(null);
    updateNodeData(id, { uploading: true, filename: file.name });
    try {
      const { url } = await uploadFileViaTransloadit(file);
      updateNodeData(id, { imageUrl: url, uploading: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      updateNodeData(id, { uploading: false });
    }
  }

  return (
    <NodeShell id={id} title="Upload Image" selected={selected} accentIcon={<ImageIcon size={14} />}>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
      {d.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={d.imageUrl}
          alt={d.filename ?? "uploaded"}
          className="h-32 w-full rounded-md border border-border object-cover"
        />
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={d.uploading}
          className="nodrag flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-panel text-xs text-muted transition-colors hover:border-accent hover:text-text disabled:opacity-60"
        >
          <Upload size={18} />
          <span>{d.uploading ? "Uploading…" : "Choose image"}</span>
          <span className="text-[10px] text-dim">jpg · png · webp · gif</span>
        </button>
      )}
      {d.imageUrl ? (
        <div className="mt-1.5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-[10px] text-muted hover:text-text"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={() => updateNodeData(id, { imageUrl: undefined, filename: undefined })}
            className="text-[10px] text-muted hover:text-danger"
          >
            Clear
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="mt-1.5 text-[10px] text-danger">{error}</p>
      ) : null}
      <div className="mt-2">
        <OutputHandleRow handleId="image_url" label="Image URL" kind="image" />
      </div>
    </NodeShell>
  );
}
