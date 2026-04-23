"use client";

import { useMemo, useState } from "react";
import {
  ChevronsLeft,
  ChevronsRight,
  Crop,
  Film,
  Image as ImageIcon,
  Search,
  Sparkles,
  Type,
  Video,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NODE_DESCRIPTIONS, NODE_LABELS } from "@/lib/handle-types";
import type { NodeType } from "@/types/node";
import { useWorkflowStore } from "@/stores/workflow-store";

const iconFor: Record<NodeType, React.ReactNode> = {
  text: <Type size={16} />,
  uploadImage: <ImageIcon size={16} />,
  uploadVideo: <Video size={16} />,
  llm: <Sparkles size={16} />,
  crop: <Crop size={16} />,
  extractFrame: <Film size={16} />,
};

const NODE_ORDER: NodeType[] = [
  "text",
  "uploadImage",
  "uploadVideo",
  "llm",
  "crop",
  "extractFrame",
];

export function LeftSidebar({
  mobileOpen,
  onClose,
}: {
  mobileOpen?: boolean;
  onClose?: () => void;
} = {}) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const addNode = useWorkflowStore((s) => s.addNode);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NODE_ORDER;
    return NODE_ORDER.filter(
      (t) =>
        NODE_LABELS[t].toLowerCase().includes(q) ||
        NODE_DESCRIPTIONS[t].toLowerCase().includes(q),
    );
  }, [query]);

  function onDragStart(e: React.DragEvent, type: NodeType) {
    e.dataTransfer.setData("application/nextflow-node", type);
    e.dataTransfer.effectAllowed = "move";
  }

  function onQuickAdd(type: NodeType) {
    addNode(type, {
      x: 100 + Math.random() * 200,
      y: 100 + Math.random() * 200,
    });
    onClose?.();
  }

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-border bg-panel transition-all duration-200",
        // Desktop: inline column, optional narrow/wide
        "md:relative md:translate-x-0",
        collapsed ? "md:w-[56px]" : "md:w-[280px]",
        // Mobile: slide-over from left
        "fixed inset-y-0 left-0 z-40 w-[260px] md:z-auto",
        mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
      )}
    >
      <div className="flex h-[48px] items-center justify-between border-b border-border px-3">
        {!collapsed ? (
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Nodes
          </span>
        ) : null}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden md:inline-flex text-muted hover:text-text"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronsRight size={16} />
            ) : (
              <ChevronsLeft size={16} />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden text-muted hover:text-text"
            aria-label="Close sidebar"
          >
            <ChevronsLeft size={16} />
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="border-b border-border p-3">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search nodes"
              className="h-8 w-full rounded-md border border-border bg-node pl-7 pr-2 text-xs text-text placeholder:text-dim focus:border-accent focus:outline-none"
            />
          </div>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto p-2">
        {!collapsed ? (
          <div className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-dim">
            Quick Access
          </div>
        ) : null}
        <div className="flex flex-col gap-1">
          {filtered.map((type) => (
            <button
              key={type}
              type="button"
              draggable
              onDragStart={(e) => onDragStart(e, type)}
              onClick={() => onQuickAdd(type)}
              className={cn(
                "group flex items-center gap-2 rounded-md border border-transparent px-2 py-2 text-left transition-colors hover:border-border hover:bg-node",
                collapsed && "justify-center",
              )}
              title={collapsed ? NODE_LABELS[type] : undefined}
            >
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
                {iconFor[type]}
              </span>
              {!collapsed ? (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-text">
                    {NODE_LABELS[type]}
                  </div>
                  <div className="truncate text-[10px] text-muted">
                    {NODE_DESCRIPTIONS[type]}
                  </div>
                </div>
              ) : null}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
