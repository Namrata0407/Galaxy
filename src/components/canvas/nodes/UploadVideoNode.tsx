"use client";

import { useRef, useState } from "react";
import { Video, Upload } from "lucide-react";
import type { NodeProps } from "@xyflow/react";
import { NodeShell } from "./NodeShell";
import { OutputHandleRow } from "./HandleRow";
import { useWorkflowStore } from "@/stores/workflow-store";
import { uploadFileViaTransloadit } from "@/lib/transloadit-client";

export function UploadVideoNode({ id, selected, data }: NodeProps) {
  const updateNodeData = useWorkflowStore((s) => s.updateNodeData);
  const d = data as { videoUrl?: string; filename?: string; uploading?: boolean };
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function onPick(file: File) {
    setError(null);
    updateNodeData(id, { uploading: true, filename: file.name });
    try {
      const { url } = await uploadFileViaTransloadit(file);
      updateNodeData(id, { videoUrl: url, uploading: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      updateNodeData(id, { uploading: false });
    }
  }

  return (
    <NodeShell id={id} title="Upload Video" selected={selected} accentIcon={<Video size={14} />}>
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/x-m4v"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = "";
        }}
      />
      {d.videoUrl ? (
        <video
          src={d.videoUrl}
          controls
          className="nodrag h-32 w-full rounded-md border border-border object-cover"
        />
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={d.uploading}
          className="nodrag flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-panel text-xs text-muted transition-colors hover:border-accent hover:text-text disabled:opacity-60"
        >
          <Upload size={18} />
          <span>{d.uploading ? "Uploading…" : "Choose video"}</span>
          <span className="text-[10px] text-dim">mp4 · mov · webm · m4v</span>
        </button>
      )}
      {d.videoUrl ? (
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
            onClick={() => updateNodeData(id, { videoUrl: undefined, filename: undefined })}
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
        <OutputHandleRow handleId="video_url" label="Video URL" kind="video" />
      </div>
    </NodeShell>
  );
}
