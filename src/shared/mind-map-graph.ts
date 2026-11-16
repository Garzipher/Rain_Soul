import type { MindMapEdge, MindMapLayout, MindMapNode, MindMapState } from './mind-map';

export function validateParentMove(nodes: readonly { id: string; parentId: string | null }[], nodeId: string, parentId: string | null): void {
  const parents = new Map(nodes.map(node => [node.id, node.parentId]));
  if (parents.size !== nodes.length || !parents.has(nodeId) || (parentId !== null && !parents.has(parentId))) {
    throw new Error('节点身份重复或不存在。');
  }
  for (const node of nodes) {
    const visited = new Set<string>();
    let cursor: string | null = node.id;
    while (cursor !== null) {
      if (visited.has(cursor) || !parents.has(cursor)) throw new Error('节点层级成环或父节点不存在。');
      visited.add(cursor);
      cursor = parents.get(cursor)!;
    }
  }
  let cursor = parentId;
  while (cursor !== null) {
    if (cursor === nodeId) throw new Error('不能将节点移入自身或后代。');
    cursor = parents.get(cursor)!;
  }
}

export function normalizeMindMap(nodes: readonly MindMapNode[], edges: readonly MindMapEdge[], layouts: readonly MindMapLayout[]): Pick<MindMapState, 'nodes' | 'edges' | 'layouts'> {
  const unique = new Map<string, MindMapNode>();
  for (const node of nodes) {
    if (unique.has(node.id)) throw new Error('节点身份重复。');
    unique.set(node.id, node);
  }
  for (const node of unique.values()) validateParentMove([...unique.values()], node.id, node.parentId);
  const edgeIds = new Set<string>();
  const validEdges = edges.filter(edge => {
    if (edgeIds.has(edge.id)) throw new Error('关联边身份重复。');
    edgeIds.add(edge.id);
    return unique.has(edge.sourceId) && unique.has(edge.targetId);
  });
  const layoutIds = new Set<string>();
  const validLayouts = layouts.filter(layout => {
    if (!unique.has(layout.nodeId) || layoutIds.has(layout.nodeId)) return false;
    layoutIds.add(layout.nodeId);
    return true;
  });
  return { nodes: [...unique.values()], edges: validEdges, layouts: validLayouts };
}

export function remapMindMapIds(state: Pick<MindMapState, 'nodes' | 'edges' | 'layouts' | 'viewport'>, idMap: ReadonlyMap<string, string>): Pick<MindMapState, 'nodes' | 'edges' | 'layouts' | 'viewport'> {
  const map = (id: string | null) => id === null ? null : idMap.get(id) ?? id;
  return {
    viewport: state.viewport,
    nodes: state.nodes.map(node => ({ ...node, id: map(node.id)!, scopeId: map(node.scopeId)!, parentId: map(node.parentId), referenceEntryId: map(node.referenceEntryId) })),
    edges: state.edges.map(edge => ({ ...edge, id: map(edge.id)!, scopeId: map(edge.scopeId)!, sourceId: map(edge.sourceId)!, targetId: map(edge.targetId)! })),
    layouts: state.layouts.map(layout => ({ ...layout, nodeId: map(layout.nodeId)! })),
  };
}
