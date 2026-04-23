"use client";

import { useRef, useState, useTransition } from "react";
import {
  Clock,
  Download,
  Menu,
  Play,
  Redo2,
  Save,
  Undo2,
  Upload as UploadIcon,
  Zap,
} from "lucide-react";
import { UserButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/Button";
import { useWorkflowStore } from "@/stores/workflow-store";
import { saveWorkflowAction } from "@/server/actions/workflow-actions";
import { triggerRunAction } from "@/server/actions/run-actions";

export function TopBar({
  demoMode,
  onToggleLeft,
  onToggleRight,
}: {
  demoMode?: boolean;
  onToggleLeft?: () => void;
  onToggleRight?: () => void;
} = {}) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const name = useWorkflowStore((s) => s.name);
  const setName = useWorkflowStore((s) => s.setName);
  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const viewport = useWorkflowStore((s) => s.viewport);
  const toJSON = useWorkflowStore((s) => s.toJSON);
  const loadJSON = useWorkflowStore((s) => s.loadJSON);
  const startRun = useWorkflowStore((s) => s.startRun);
  const currentRunId = useWorkflowStore((s) => s.currentRunId);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);

  const [saving, startSaving] = useTransition();
  const [running, startRunning] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  async function onSave() {
    startSaving(async () => {
      try {
        const result = await saveWorkflowAction({
          id: workflowId,
          name,
          graph: { nodes: nodes as never, edges: edges as never, viewport },
        });
        if (result.ok) {
          useWorkflowStore.setState({ workflowId: result.id });
          setMsg("Saved");
          setTimeout(() => setMsg(null), 2000);
        } else {
          setMsg(`Save failed: ${result.error}`);
        }
      } catch (err) {
        setMsg(err instanceof Error ? err.message : "Save failed");
      }
    });
  }

  async function doRun(scope: "FULL" | "PARTIAL" | "SINGLE") {
    if (!workflowId) {
      setMsg("Save the workflow first");
      setTimeout(() => setMsg(null), 2500);
      return;
    }
    const selected = nodes.filter((n) => n.selected).map((n) => n.id);
    let targetIds: string[] = [];
    if (scope === "SINGLE") {
      if (selected.length !== 1) {
        setMsg("Select exactly 1 node for Single run");
        setTimeout(() => setMsg(null), 2500);
        return;
      }
      targetIds = selected;
    } else if (scope === "PARTIAL") {
      if (selected.length === 0) {
        setMsg("Select at least 1 node for Selected run");
        setTimeout(() => setMsg(null), 2500);
        return;
      }
      targetIds = selected;
    }
    startRunning(async () => {
      // Persist latest edits first.
      const save = await saveWorkflowAction({
        id: workflowId,
        name,
        graph: { nodes: nodes as never, edges: edges as never, viewport },
      });
      if (!save.ok) {
        setMsg(`Save failed: ${save.error}`);
        return;
      }
      const res = await triggerRunAction({
        workflowId: save.id,
        scope,
        targetNodeIds: targetIds,
      });
      if (!res.ok) {
        setMsg(res.error);
        return;
      }
      const pending =
        targetIds.length > 0 ? targetIds : nodes.map((n) => n.id);
      startRun({
        runId: res.runId,
        publicToken: res.publicToken,
        runningNodeIds: pending,
      });
    });
  }

  function onExport() {
    const json = toJSON();
    const blob = new Blob([JSON.stringify(json, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(json.name || "workflow").toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onImportPick(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        name?: string;
        nodes: unknown;
        edges: unknown;
      };
      if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
        throw new Error("Invalid workflow JSON");
      }
      loadJSON(parsed as never);
      useWorkflowStore.setState({ workflowId: null });
      setMsg("Imported (unsaved — click Save)");
      setTimeout(() => setMsg(null), 3000);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Import failed");
    }
  }

  return (
    <div className="flex h-[48px] items-center gap-2 border-b border-border bg-panel px-2 sm:px-3">
      <button
        type="button"
        onClick={onToggleLeft}
        className="md:hidden flex-shrink-0 p-1.5 text-muted hover:text-text"
        aria-label="Open nodes menu"
      >
        <Menu size={18} />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <div className="hidden sm:flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-accent/15 text-accent">
          <Zap size={14} />
        </div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 max-w-sm bg-transparent text-sm text-text focus:outline-none"
        />
        <div className="hidden sm:flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            className="p-1.5 text-muted hover:text-text"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            onClick={redo}
            className="p-1.5 text-muted hover:text-text"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 size={14} />
          </button>
        </div>
      </div>

      {msg ? (
        <span className="hidden md:inline-block text-[11px] text-muted truncate max-w-sm">
          {msg}
        </span>
      ) : null}

      <div className="flex items-center gap-1 sm:gap-1.5">
        <input
          ref={importRef}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImportPick(f);
            e.target.value = "";
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => importRef.current?.click()}
          className="hidden md:inline-flex"
        >
          <UploadIcon size={12} /> Import
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onExport}
          className="hidden md:inline-flex"
        >
          <Download size={12} /> Export
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onSave}
          disabled={saving}
        >
          <Save size={12} />
          <span className="hidden sm:inline">
            {saving ? "Saving…" : "Save"}
          </span>
        </Button>
        <RunMenu
          disabled={running || !!currentRunId || !!demoMode}
          onRun={doRun}
        />
        <button
          type="button"
          onClick={onToggleRight}
          className="md:hidden flex-shrink-0 p-1.5 text-muted hover:text-text"
          aria-label="Open history"
        >
          <Clock size={16} />
        </button>
        <div className="hidden sm:block ml-1.5 h-6 w-px bg-border" />
        {demoMode ? (
          <div className="h-7 w-7 flex-shrink-0 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-[10px] text-accent">
            D
          </div>
        ) : (
          <UserButton afterSignOutUrl="/sign-in" />
        )}
      </div>
    </div>
  );
}

function RunMenu({
  disabled,
  onRun,
}: {
  disabled: boolean;
  onRun: (scope: "FULL" | "PARTIAL" | "SINGLE") => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <div className="flex">
        <Button
          variant="primary"
          size="sm"
          disabled={disabled}
          onClick={() => onRun("FULL")}
          className="rounded-r-none"
        >
          <Play size={12} />
          <span className="hidden sm:inline">Run</span>
        </Button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className="h-7 rounded-r-md border-l border-white/10 bg-accent px-1.5 text-white hover:bg-accent-hover disabled:opacity-50"
          aria-label="Run options"
        >
          ▾
        </button>
      </div>
      {open ? (
        <div
          className="absolute right-0 top-full z-20 mt-1 w-52 rounded-md border border-border bg-panel py-1 shadow-lg"
          onMouseLeave={() => setOpen(false)}
        >
          <RunOption
            label="Run all"
            hint="Full workflow"
            onClick={() => {
              setOpen(false);
              onRun("FULL");
            }}
          />
          <RunOption
            label="Run selected"
            hint="Selected nodes + upstream"
            onClick={() => {
              setOpen(false);
              onRun("PARTIAL");
            }}
          />
          <RunOption
            label="Run single"
            hint="1 selected node"
            onClick={() => {
              setOpen(false);
              onRun("SINGLE");
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function RunOption({
  label,
  hint,
  onClick,
}: {
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full px-3 py-1.5 text-left hover:bg-panel-hover"
    >
      <div className="text-xs text-text">{label}</div>
      <div className="text-[10px] text-dim">{hint}</div>
    </button>
  );
}
