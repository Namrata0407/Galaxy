export type MiniEdge = { source: string; target: string };

export function wouldCreateCycle(
  edges: MiniEdge[],
  source: string,
  target: string,
): boolean {
  if (source === target) return true;
  const graph = new Map<string, string[]>();
  for (const e of edges) {
    const list = graph.get(e.source) ?? [];
    list.push(e.target);
    graph.set(e.source, list);
  }
  const list = graph.get(target) ?? [];
  list.push(source);
  graph.set(target, list);

  const visiting = new Set<string>();
  const visited = new Set<string>();
  let hasCycle = false;

  const visit = (n: string) => {
    if (hasCycle || visited.has(n)) return;
    if (visiting.has(n)) {
      hasCycle = true;
      return;
    }
    visiting.add(n);
    for (const next of graph.get(n) ?? []) visit(next);
    visiting.delete(n);
    visited.add(n);
  };

  for (const n of graph.keys()) {
    if (hasCycle) break;
    visit(n);
  }
  return hasCycle;
}

export function topoLayers(
  nodeIds: string[],
  edges: MiniEdge[],
): string[][] {
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const id of nodeIds) {
    incoming.set(id, 0);
    outgoing.set(id, []);
  }
  for (const e of edges) {
    if (!incoming.has(e.target) || !outgoing.has(e.source)) continue;
    incoming.set(e.target, (incoming.get(e.target) ?? 0) + 1);
    outgoing.get(e.source)!.push(e.target);
  }

  const layers: string[][] = [];
  let frontier = nodeIds.filter((id) => (incoming.get(id) ?? 0) === 0);
  const remaining = new Set(nodeIds);

  while (frontier.length > 0) {
    layers.push(frontier);
    for (const n of frontier) remaining.delete(n);
    const next: string[] = [];
    for (const n of frontier) {
      for (const m of outgoing.get(n) ?? []) {
        const count = (incoming.get(m) ?? 0) - 1;
        incoming.set(m, count);
        if (count === 0 && remaining.has(m)) next.push(m);
      }
    }
    frontier = next;
  }

  if (remaining.size > 0) {
    throw new Error(`Graph has a cycle involving: ${[...remaining].join(", ")}`);
  }
  return layers;
}

export function computeAncestorClosure(
  targets: string[],
  edges: MiniEdge[],
): Set<string> {
  const reverse = new Map<string, string[]>();
  for (const e of edges) {
    const list = reverse.get(e.target) ?? [];
    list.push(e.source);
    reverse.set(e.target, list);
  }
  const result = new Set<string>(targets);
  const stack = [...targets];
  while (stack.length > 0) {
    const n = stack.pop()!;
    for (const p of reverse.get(n) ?? []) {
      if (!result.has(p)) {
        result.add(p);
        stack.push(p);
      }
    }
  }
  return result;
}

export function descendantsOf(
  sources: string[],
  edges: MiniEdge[],
): Set<string> {
  const outgoing = new Map<string, string[]>();
  for (const e of edges) {
    const list = outgoing.get(e.source) ?? [];
    list.push(e.target);
    outgoing.set(e.source, list);
  }
  const result = new Set<string>();
  const stack = [...sources];
  while (stack.length > 0) {
    const n = stack.pop()!;
    for (const c of outgoing.get(n) ?? []) {
      if (!result.has(c)) {
        result.add(c);
        stack.push(c);
      }
    }
  }
  return result;
}
