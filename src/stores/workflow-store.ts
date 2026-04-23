"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type Connection,
  type Viewport,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
} from "@xyflow/react";
import { nanoid } from "nanoid";
import type { NodeType } from "@/types/node";
import type { NodeRunStatus } from "@/types/run";
import { NODE_HANDLES, handleKind } from "@/lib/handle-types";
import { wouldCreateCycle } from "@/lib/dag";

export type WorkflowNode = Node;
export type WorkflowEdge = Edge;

type Snapshot = {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

type WorkflowState = {
  workflowId: string | null;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  viewport: Viewport;

  // Execution state (not persisted)
  runningNodeIds: Set<string>;
  currentRunId: string | null;
  currentRunPublicToken: string | null;
  nodeStatuses: Record<string, NodeRunStatus>;
  nodeOutputs: Record<string, unknown>;
  nodeErrors: Record<string, string>;

  // Undo/redo
  past: Snapshot[];
  future: Snapshot[];

  // Actions
  loadWorkflow: (wf: {
    id: string;
    name: string;
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
    viewport?: Viewport;
  }) => void;
  setName: (name: string) => void;
  addNode: (type: NodeType, position: { x: number; y: number }) => string;
  updateNodeData: (id: string, patch: Record<string, unknown>) => void;
  deleteNode: (id: string) => void;
  deleteEdge: (id: string) => void;
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  setViewport: (v: Viewport) => void;

  isValidConnection: (c: Connection | Edge) => boolean;

  startRun: (opts: { runId: string; publicToken: string; runningNodeIds?: string[] }) => void;
  clearRun: () => void;
  setNodeStatus: (
    nodeId: string,
    status: NodeRunStatus,
    output?: unknown,
    error?: string,
  ) => void;

  undo: () => void;
  redo: () => void;
  pushSnapshot: () => void;

  toJSON: () => { name: string; nodes: WorkflowNode[]; edges: WorkflowEdge[]; viewport: Viewport };
  loadJSON: (json: { name?: string; nodes: WorkflowNode[]; edges: WorkflowEdge[]; viewport?: Viewport }) => void;
};

const defaultViewport: Viewport = { x: 0, y: 0, zoom: 1 };

function defaultDataFor(type: NodeType): Record<string, unknown> {
  switch (type) {
    case "text":
      return { text: "" };
    case "uploadImage":
      return {};
    case "uploadVideo":
      return {};
    case "llm":
      return { model: "gemini-2.5-flash" };
    case "crop":
      return { xPercent: 0, yPercent: 0, widthPercent: 100, heightPercent: 100 };
    case "extractFrame":
      return { timestamp: "0" };
  }
}

export const useWorkflowStore = create<WorkflowState>()(
  persist(
    (set, get) => ({
      workflowId: null,
      name: "Untitled workflow",
      nodes: [],
      edges: [],
      viewport: defaultViewport,

      runningNodeIds: new Set<string>(),
      currentRunId: null,
      currentRunPublicToken: null,
      nodeStatuses: {},
      nodeOutputs: {},
      nodeErrors: {},

      past: [],
      future: [],

      loadWorkflow: (wf) => {
        set({
          workflowId: wf.id,
          name: wf.name,
          nodes: wf.nodes,
          edges: wf.edges,
          viewport: wf.viewport ?? defaultViewport,
          past: [],
          future: [],
          runningNodeIds: new Set(),
          currentRunId: null,
          currentRunPublicToken: null,
          nodeStatuses: {},
          nodeOutputs: {},
          nodeErrors: {},
        });
      },

      setName: (name) => set({ name }),

      addNode: (type, position) => {
        const id = `${type}-${nanoid(6)}`;
        const node: WorkflowNode = {
          id,
          type,
          position,
          data: defaultDataFor(type),
        };
        get().pushSnapshot();
        set((s) => ({ nodes: [...s.nodes, node] }));
        return id;
      },

      updateNodeData: (id, patch) => {
        set((s) => ({
          nodes: s.nodes.map((n) =>
            n.id === id ? { ...n, data: { ...n.data, ...patch } } : n,
          ),
        }));
      },

      deleteNode: (id) => {
        get().pushSnapshot();
        set((s) => ({
          nodes: s.nodes.filter((n) => n.id !== id),
          edges: s.edges.filter((e) => e.source !== id && e.target !== id),
        }));
      },

      deleteEdge: (id) => {
        get().pushSnapshot();
        set((s) => ({ edges: s.edges.filter((e) => e.id !== id) }));
      },

      onNodesChange: (changes) => {
        const destructive = changes.some(
          (c) => c.type === "remove",
        );
        if (destructive) get().pushSnapshot();
        set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) }));
      },

      onEdgesChange: (changes) => {
        const destructive = changes.some((c) => c.type === "remove");
        if (destructive) get().pushSnapshot();
        set((s) => ({ edges: applyEdgeChanges(changes, s.edges) }));
      },

      onConnect: (connection) => {
        if (!get().isValidConnection(connection)) return;
        get().pushSnapshot();
        set((s) => ({
          edges: addEdge(
            { ...connection, id: `e-${nanoid(8)}`, type: "animated" },
            s.edges,
          ),
        }));
      },

      setViewport: (v) => set({ viewport: v }),

      isValidConnection: (c) => {
        const source = "source" in c ? c.source : undefined;
        const target = "target" in c ? c.target : undefined;
        const sourceHandle = "sourceHandle" in c ? c.sourceHandle : undefined;
        const targetHandle = "targetHandle" in c ? c.targetHandle : undefined;
        if (!source || !target || !sourceHandle || !targetHandle) return false;
        if (source === target) return false;
        const { nodes, edges } = get();
        const src = nodes.find((n) => n.id === source);
        const tgt = nodes.find((n) => n.id === target);
        if (!src || !tgt) return false;
        const sKind = handleKind(src.type as NodeType, "out", sourceHandle);
        const tKind = handleKind(tgt.type as NodeType, "in", targetHandle);
        if (!sKind || !tKind || sKind !== tKind) return false;
        // Enforce single-input unless handle is marked multi
        const tgtSpec = NODE_HANDLES[tgt.type as NodeType].inputs.find(
          (i) => i.id === targetHandle,
        );
        if (!tgtSpec?.multi) {
          const occupied = edges.some(
            (e) => e.target === target && e.targetHandle === targetHandle,
          );
          if (occupied) return false;
        }
        if (wouldCreateCycle(edges, source, target)) return false;
        return true;
      },

      startRun: ({ runId, publicToken, runningNodeIds }) => {
        set({
          currentRunId: runId,
          currentRunPublicToken: publicToken,
          runningNodeIds: new Set(runningNodeIds ?? []),
          nodeStatuses: Object.fromEntries(
            (runningNodeIds ?? []).map((id) => [id, "PENDING"] as const),
          ),
          nodeOutputs: {},
          nodeErrors: {},
        });
      },

      clearRun: () => {
        set({
          currentRunId: null,
          currentRunPublicToken: null,
          runningNodeIds: new Set(),
        });
      },

      setNodeStatus: (nodeId, status, output, error) => {
        set((s) => {
          const next = new Set(s.runningNodeIds);
          if (status === "RUNNING") next.add(nodeId);
          else next.delete(nodeId);
          return {
            runningNodeIds: next,
            nodeStatuses: { ...s.nodeStatuses, [nodeId]: status },
            nodeOutputs:
              output !== undefined
                ? { ...s.nodeOutputs, [nodeId]: output }
                : s.nodeOutputs,
            nodeErrors:
              error !== undefined
                ? { ...s.nodeErrors, [nodeId]: error }
                : s.nodeErrors,
          };
        });
        // Also mirror LLM output directly into node data for inline display.
        if (status === "SUCCEEDED" && output && typeof output === "object") {
          const o = output as Record<string, unknown>;
          const s = get();
          const node = s.nodes.find((n) => n.id === nodeId);
          if (!node) return;
          if (node.type === "llm" && typeof o.output === "string") {
            get().updateNodeData(nodeId, { output: o.output });
          } else if (node.type === "crop" && typeof o.image_url === "string") {
            get().updateNodeData(nodeId, { output: o.image_url });
          } else if (
            node.type === "extractFrame" &&
            typeof o.frame_url === "string"
          ) {
            get().updateNodeData(nodeId, { output: o.frame_url });
          }
        }
      },

      pushSnapshot: () => {
        set((s) => ({
          past: [
            ...s.past.slice(-49),
            { nodes: s.nodes, edges: s.edges },
          ],
          future: [],
        }));
      },

      undo: () => {
        set((s) => {
          const prev = s.past[s.past.length - 1];
          if (!prev) return s;
          return {
            nodes: prev.nodes,
            edges: prev.edges,
            past: s.past.slice(0, -1),
            future: [{ nodes: s.nodes, edges: s.edges }, ...s.future],
          };
        });
      },

      redo: () => {
        set((s) => {
          const next = s.future[0];
          if (!next) return s;
          return {
            nodes: next.nodes,
            edges: next.edges,
            past: [...s.past, { nodes: s.nodes, edges: s.edges }],
            future: s.future.slice(1),
          };
        });
      },

      toJSON: () => ({
        name: get().name,
        nodes: get().nodes,
        edges: get().edges,
        viewport: get().viewport,
      }),

      loadJSON: (json) => {
        get().pushSnapshot();
        set({
          name: json.name ?? "Imported workflow",
          nodes: json.nodes,
          edges: json.edges,
          viewport: json.viewport ?? defaultViewport,
        });
      },
    }),
    {
      name: "nextflow-editor",
      storage: createJSONStorage(() => (typeof window !== "undefined" ? localStorage : undefined!)),
      partialize: (s) => ({
        workflowId: s.workflowId,
        name: s.name,
        nodes: s.nodes,
        edges: s.edges,
        viewport: s.viewport,
      }),
    },
  ),
);
