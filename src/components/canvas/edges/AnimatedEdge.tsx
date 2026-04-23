"use client";

import {
  BaseEdge,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import { useWorkflowStore } from "@/stores/workflow-store";

export function AnimatedEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  source,
  target,
  markerEnd,
  style,
}: EdgeProps) {
  const [path] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });
  const active = useWorkflowStore((s) =>
    s.runningNodeIds.has(source) || s.runningNodeIds.has(target),
  );
  return (
    <BaseEdge
      id={id}
      path={path}
      markerEnd={markerEnd}
      style={{
        stroke: active ? "#7c5cff" : "#3a3a40",
        strokeWidth: active ? 2 : 1.5,
        strokeDasharray: active ? "6 4" : undefined,
        animation: active ? "nf-dash 0.8s linear infinite" : undefined,
        ...style,
      }}
    />
  );
}
