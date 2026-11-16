export type MindMapScopeKind = 'work' | 'course' | 'knowledgeTopic';
export interface MindMapScope { id: string; kind: MindMapScopeKind; title: string; }
export interface MindMapNode { id: string; scopeId: string; parentId: string | null; title: string; note: string; referenceEntryId: string | null; readOnly: boolean; deletedAt: string | null; }
export interface MindMapEdge { id: string; scopeId: string; sourceId: string; targetId: string; label: string; controlPoints: Array<{ x: number; y: number }>; deletedAt: string | null; }
export interface MindMapLayout { nodeId: string; x: number; y: number; collapsed: boolean; }
export interface MindMapViewport { x: number; y: number; zoom: number; }
export interface MindMapState { scope: MindMapScope; nodes: MindMapNode[]; edges: MindMapEdge[]; layouts: MindMapLayout[]; viewport: MindMapViewport; }
export type MindMapAction =
  | { type: 'createNode'; scopeId: string; parentId: string | null; title: string }
  | { type: 'renameNode'; id: string; title: string }
  | { type: 'updateNodeNote'; id: string; note: string }
  | { type: 'moveNode'; id: string; parentId: string | null }
  | { type: 'setNodeLayout'; nodeId: string; x: number; y: number; collapsed: boolean }
  | { type: 'setViewport'; x: number; y: number; zoom: number }
  | { type: 'createEdge'; scopeId: string; sourceId: string; targetId: string; label: string; controlPoints: Array<{ x: number; y: number }> }
  | { type: 'updateEdge'; id: string; label: string; controlPoints: Array<{ x: number; y: number }> }
  | { type: 'deleteEdge'; id: string }
  | { type: 'deleteNode'; id: string };
