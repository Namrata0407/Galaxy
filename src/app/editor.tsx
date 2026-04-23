"use client";

import { useEffect, useState } from "react";
import { LeftSidebar } from "@/components/sidebar-left/LeftSidebar";
import { RightSidebar } from "@/components/sidebar-right/RightSidebar";
import { TopBar } from "@/components/toolbar/TopBar";
import { FlowCanvas } from "@/components/canvas/FlowCanvas";
import { useWorkflowStore } from "@/stores/workflow-store";
import { useWorkflowRunSubscription } from "@/hooks/useWorkflowRun";
import type { WorkflowGraph } from "@/lib/node-schemas";

type Props = {
  workflow: {
    id: string;
    name: string;
    graph: WorkflowGraph;
  };
  demoMode?: boolean;
};

export function Editor({ workflow, demoMode }: Props) {
  const loadWorkflow = useWorkflowStore((s) => s.loadWorkflow);
  const currentWorkflowId = useWorkflowStore((s) => s.workflowId);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  useEffect(() => {
    if (currentWorkflowId === workflow.id) return;
    loadWorkflow({
      id: workflow.id,
      name: workflow.name,
      nodes: workflow.graph.nodes as never,
      edges: workflow.graph.edges as never,
      viewport: workflow.graph.viewport,
    });
  }, [workflow, loadWorkflow, currentWorkflowId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        useWorkflowStore.getState().undo();
      } else if (
        (e.key.toLowerCase() === "z" && e.shiftKey) ||
        e.key.toLowerCase() === "y"
      ) {
        e.preventDefault();
        useWorkflowStore.getState().redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useWorkflowRunSubscription();

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden">
      {demoMode ? (
        <div className="bg-accent/15 border-b border-accent/30 px-3 py-1 text-[10px] sm:text-[11px] text-accent">
          Demo mode — the UI works, but uploads / runs / saves are disabled
          until you add API keys to <code>.env.local</code>.
        </div>
      ) : null}
      <TopBar
        demoMode={demoMode}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />
      <div className="flex flex-1 overflow-hidden relative">
        {/* Backdrop for mobile sidebars */}
        {(leftOpen || rightOpen) && (
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
            className="md:hidden fixed inset-0 top-[48px] z-30 bg-black/50 backdrop-blur-sm"
          />
        )}

        <LeftSidebar mobileOpen={leftOpen} onClose={() => setLeftOpen(false)} />
        <div className="flex-1 min-w-0 relative">
          <FlowCanvas />
        </div>
        <RightSidebar
          demoMode={demoMode}
          mobileOpen={rightOpen}
          onClose={() => setRightOpen(false)}
        />
      </div>
    </div>
  );
}
