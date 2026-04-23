"use client";

import { Handle, Position, useStore as useRfStore } from "@xyflow/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { HandleKind } from "@/types/node";

const kindColor: Record<HandleKind, string> = {
  text: "bg-sky-400 border-sky-500",
  image: "bg-emerald-400 border-emerald-500",
  video: "bg-fuchsia-400 border-fuchsia-500",
};

export function InputHandleRow({
  nodeId,
  handleId,
  label,
  kind,
  required,
  children,
}: {
  nodeId: string;
  handleId: string;
  label: string;
  kind: HandleKind;
  required?: boolean;
  children?: ReactNode;
}) {
  const connected = useRfStore((s) => {
    for (const e of s.edges.values()) {
      if (e.target === nodeId && e.targetHandle === handleId) return true;
    }
    return false;
  });
  return (
    <div className="relative -mx-3 px-3 py-1.5">
      <Handle
        id={handleId}
        type="target"
        position={Position.Left}
        className={cn(
          "!left-0 !top-1/2 !-translate-x-1/2 !-translate-y-1/2 !h-3 !w-3 !rounded-full !border-2",
          kindColor[kind],
        )}
      />
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          {label}
          {required ? <span className="text-danger"> *</span> : null}
        </span>
        {connected ? (
          <span className="text-[10px] text-accent">linked</span>
        ) : null}
      </div>
      <div className={cn("mt-1", connected && "opacity-50 pointer-events-none")}>
        {children}
      </div>
    </div>
  );
}

export function OutputHandleRow({
  handleId,
  label,
  kind,
}: {
  handleId: string;
  label: string;
  kind: HandleKind;
}) {
  return (
    <div className="relative -mx-3 flex items-center justify-end px-3 py-1.5 text-[11px] text-muted">
      <span>{label}</span>
      <Handle
        id={handleId}
        type="source"
        position={Position.Right}
        className={cn(
          "!right-0 !top-1/2 !translate-x-1/2 !-translate-y-1/2 !h-3 !w-3 !rounded-full !border-2",
          kindColor[kind],
        )}
      />
    </div>
  );
}
